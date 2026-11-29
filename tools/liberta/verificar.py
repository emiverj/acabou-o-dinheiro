# Confere no Wikidata se cada carta da Libertadores (jogador + clube + ano do título) bate com a carreira do jogador:
# procura o jogador pelo nome e checa se ele tem passagem pelo clube (P54) num período que inclui o ano.
# Uso: python3 tools/liberta/verificar.py   → tools/liberta/verificacao.json (e coluna "Wikidata" na planilha de revisão)
import json, os, re, sys, time, unicodedata, urllib.parse, urllib.request, collections
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0, HERE)
from planilha import ler_lendas
UA = {'User-Agent': 'AcabouODinheiroData/1.0 (https://github.com/emiverj/acabou-o-dinheiro)', 'Accept': 'application/sparql-results+json'}
def norm(s): return unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().lower()
# como reconhecer cada clube pelo nome no Wikidata (todas as palavras precisam aparecer; nenhuma das proibidas)
CLUBE = {'Peñarol': (['penarol'], ['women', 'feminin']), 'Santos': (['santos'], ['laguna', 'women', 'feminin', 'b team']), 'Independiente': (['independiente'], ['santa fe', 'medellin', 'valle', 'rivadavia', 'petrolero', 'women']),
 'Racing': (['racing'], ['montevideo', 'ferrol', 'santander', 'strasbourg', 'women', 'genk', 'beirut']), 'Estudiantes': (['estudiantes'], ['merida', 'rio cuarto', 'tecos', 'caseros', 'buenos aires', 'women']),
 'Nacional': (['nacional'], ['atletico', 'potosi', 'women', 'madeira', 'asuncion', 'manaus', 'feminin']), 'Cruzeiro': (['cruzeiro'], ['women', 'feminin']), 'Boca Juniors': (['boca juniors'], ['women']),
 'Olimpia': (['olimpia'], ['women', 'honduras']), 'Flamengo': (['flamengo'], ['women', 'feminin']), 'Grêmio': (['gremio'], ['women', 'feminin', 'prudente', 'anapolis', 'barueri']), 'Argentinos Juniors': (['argentinos juniors'], ['women']),
 'River Plate': (['river plate'], ['montevideo', 'asuncion', 'women', 'ecuador', 'aracaju']), 'Atlético Nacional': (['atletico nacional'], ['women']), 'Colo-Colo': (['colo-colo'], ['women']), 'São Paulo': (['sao paulo'], ['women', 'feminin']),
 'Vélez Sarsfield': (['velez'], ['women']), 'Vasco': (['vasco'], ['women', 'feminin', 'acre']), 'Palmeiras': (['palmeiras'], ['women', 'feminin', 'goiania']), 'Once Caldas': (['once caldas'], []),
 'Internacional': (['internacional'], ['women', 'feminin', 'santa maria', 'lages', 'limeira']), 'LDU Quito': (['liga deportiva universitaria'], ['loja', 'portoviejo', 'women']), 'Corinthians': (['corinthians'], ['women', 'feminin', 'alagoano', 'paranaense', 'casual']),
 'Atlético-MG': (['atletico mineiro'], ['women', 'feminin']), 'San Lorenzo': (['san lorenzo'], ['women', 'mallorca']), 'Fluminense': (['fluminense'], ['women', 'feminin', 'feira', 'piaui']), 'Botafogo': (['botafogo'], ['women', 'feminin', 'sp', 'paraiba', 'ribeirao'])}
def eh_clube(label, clube):
    l = norm(label); inc, exc = CLUBE[clube]
    return all(w in l for w in inc) and not any(w in l for w in exc)

Q = '''SELECT ?l ?p ?sl ?team ?tl ?s ?e WHERE {
  VALUES ?l { %s }
  ?p rdfs:label|skos:altLabel ?l; wdt:P106 wd:Q937857; wikibase:sitelinks ?sl.
  ?p p:P54 ?st. ?st ps:P54 ?team. ?team rdfs:label ?tl. FILTER(lang(?tl) = "en")
  OPTIONAL { ?st pq:P580 ?s } OPTIONAL { ?st pq:P582 ?e }
}'''
def sparql(q):
    for t in range(6):
        try:
            req = urllib.request.Request('https://query.wikidata.org/sparql', data=urllib.parse.urlencode({'query': q}).encode(), headers=UA)
            with urllib.request.urlopen(req, timeout=120) as r: return json.load(r)['results']['bindings']
        except Exception as e: print('  tentativa', t + 1, e, flush=True); time.sleep(5 + 10 * t)
    raise RuntimeError('consulta falhou')
yr = lambda b, k: int(b[k]['value'].lstrip('+')[:4]) if k in b and b[k]['value'][:1] in '+12' else None

R = ler_lendas(); nomes = sorted({r['n'] for r in R})
cand = collections.defaultdict(lambda: collections.defaultdict(list))  # nome → entidade → [(time, ini, fim)]
for i in range(0, len(nomes), 20):
    lote = nomes[i:i + 20]
    vals = ' '.join(f'"{n}"@{lg}' for n in lote for lg in ('en', 'pt', 'es'))
    for b in sparql(Q % vals):
        cand[b['l']['value']][b['p']['value'].rsplit('/', 1)[1]].append((b['tl']['value'], yr(b, 's'), yr(b, 'e')))
    print(min(i + 20, len(nomes)), '/', len(nomes), flush=True); time.sleep(1)
out = {}
for r in R:
    k = f"{r['n']}|{r['t']}|{r['y']}"; best = ('sem_registro', None)
    for q, tm in cand.get(r['n'], {}).items():
        no_clube = [(s, e) for t, s, e in tm if eh_clube(t, r['t'])]
        if not no_clube: continue
        if any((s is None or s <= r['y']) and (e is None or e >= r['y']) for s, e in no_clube if s or e): best = ('confirmado', q); break
        if any(s is None and e is None for s, e in no_clube): best = ('clube_sem_datas', q) if best[0] != 'confirmado' else best
        elif best[0] == 'sem_registro': best = ('outro_periodo', q); best_per = no_clube
    out[k] = {'status': best[0], 'q': best[1]}
    if best[0] == 'outro_periodo':
        tm = cand[r['n']][best[1]]; out[k]['periodos'] = sorted({(s, e) for t, s, e in tm if eh_clube(t, r['t'])}, key=lambda x: x[0] or 0)
json.dump(out, open(os.path.join(HERE, 'verificacao.json'), 'w'), ensure_ascii=False, indent=0)
c = collections.Counter(v['status'] for v in out.values()); print(dict(c))
