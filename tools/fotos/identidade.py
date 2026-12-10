# Fotos v2, passo 1: quem é quem na Wikidata, com conferência rígida (evita trocar o Gérson do Cruzeiro pelo Gérson de 1970).
#  - Europa/Brasileirão (jogadores atuais): nascido em 1982 ou depois E o clube da carta aparece entre os clubes dele (P54);
#    nome com duas palavras ou mais também passa se a nacionalidade bater. Sem QID ou reprovado: busca pelo nome + clube.
#  - Copa / Libertadores (versões históricas): nascimento compatível com o ano da carta (15 a 45 anos antes) e,
#    na Libertadores sem conferência manual, o clube também precisa bater.
# Saída: tools/fotos/ident.json {"<chave da foto>": {"q": QID, "cat": categoria da Commons, "img": foto principal, "b": ano}}
import json, os, re, time, unicodedata, urllib.parse, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.join(ROOT, 'tools', 'fotos')
UA = {'User-Agent': 'AcabouODinheiroData/1.0 (https://github.com/emiverj/acabou-o-dinheiro)', 'Accept': 'application/sparql-results+json'}
W = json.load(open(os.path.join(ROOT, 'tools/fama/wikidata.json'), encoding='utf-8'))
def load(f, var):
    s = open(os.path.join(ROOT, f), encoding='utf-8').read(); i = s.index(var + ' = ') + len(var) + 3
    return json.loads(s[i:s.rindex(']') + 1])
def norm(s): return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().lower())
def sparql(q):
    for t in range(8):
        try:
            req = urllib.request.Request('https://query.wikidata.org/sparql', data=urllib.parse.urlencode({'query': q}).encode(), headers=UA)
            with urllib.request.urlopen(req, timeout=120) as r: return json.load(r)['results']['bindings']
        except Exception as e: print('  tentativa', t + 1, e, flush=True); time.sleep(10 + 20 * t)
    raise RuntimeError('consulta falhou')
ALIAS = {}
src = open(os.path.join(HERE, 'fotos.py'), encoding='utf-8').read()
ALIAS = eval(src[src.index('ALIAS = ') + 8: src.index('}', src.index('ALIAS = ')) + 1])
PAIS = {'Brasil': 'brazil', 'Argentina': 'argentina', 'Uruguai': 'uruguay', 'França': 'france', 'Espanha': 'spain', 'Inglaterra': 'england', 'Alemanha': 'germany', 'Portugal': 'portugal',
        'Itália': 'italy', 'Holanda': 'netherlands', 'Bélgica': 'belgium', 'Colômbia': 'colombia', 'Chile': 'chile', 'Paraguai': 'paraguay', 'Equador': 'ecuador', 'Peru': 'peru'}
cards = []  # (chave, qid ou None, regra, dados)
for p in load('players.js', 'PLAYERS'): cards.append((f"europa|{p['n']}|{p['t']}", (W.get('europa|' + p['n']) or {}).get('q'), 'atual', p))
for p in load('players_br.js', 'PLAYERS_BR'): cards.append((f"brasileirao|{p['n']}|{p['t']}", (W.get(f"brasileirao|{p['n']}|{p['t']}") or {}).get('q'), 'atual', p))
pid = {(x['name'], x['year']): x['pid'] for x in json.load(open(os.path.join(ROOT, 'tools/copa/final.json'), encoding='utf-8'))}
for p in load('players_copa.js', 'PLAYERS_COPA'): cards.append((f"copa|{p['n']}|{p['y']}", (W.get('copa|' + pid.get((p['n'], p['y']), '')) or {}).get('q'), 'hist', p))
V = json.load(open(os.path.join(ROOT, 'tools/liberta/verificacao.json'), encoding='utf-8'))
for p in load('players_liberta.js', 'PLAYERS_LIBERTA'):
    v = V.get(f"{p['n']}|{p['t']}|{p['y']}") or {}
    cards.append((f"libertadores|{p['n']}|{p['t']}|{p['y']}", v.get('q') or (W.get(f"libertadores|{p['n']}|{p['c']}") or {}).get('q'), 'hist' if v.get('status') == 'confirmado' else 'histclube', p))
INFO = 'SELECT ?p (SAMPLE(?img) AS ?i) (SAMPLE(?cat) AS ?c) (MIN(YEAR(?b)) AS ?y) (GROUP_CONCAT(DISTINCT ?tl; separator="|") AS ?teams) (GROUP_CONCAT(DISTINCT ?nl; separator="|") AS ?nat) WHERE { VALUES ?p { %s } OPTIONAL { ?p wdt:P18 ?img } OPTIONAL { ?p wdt:P373 ?cat } OPTIONAL { ?p wdt:P569 ?b } OPTIONAL { ?p wdt:P54 ?t. ?t rdfs:label ?tl. FILTER(lang(?tl) = "en") } OPTIONAL { ?p wdt:P1532|wdt:P27 ?n. ?n rdfs:label ?nl. FILTER(lang(?nl) = "en") } } GROUP BY ?p'
def info(qs):
    out = {}
    qs = sorted(set(q for q in qs if q))
    for i in range(0, len(qs), 120):
        for b in sparql(INFO % ' '.join('wd:' + q for q in qs[i:i + 120])):
            q = b['p']['value'].rsplit('/', 1)[1]
            out[q] = {'img': urllib.parse.unquote(b['i']['value'].rsplit('/', 1)[1]) if 'i' in b else None, 'cat': b.get('c', {}).get('value'),
                      'y': int(b['y']['value']) if 'y' in b else None, 'teams': [norm(t) for t in b.get('teams', {}).get('value', '').split('|') if t],
                      'nat': [norm(t) for t in b.get('nat', {}).get('value', '').split('|') if t]}
        print('  info', min(i + 120, len(qs)), '/', len(qs), flush=True); time.sleep(2)
    return out
def clube_ok(d, clube): alvo = ALIAS.get(clube, norm(clube)); return any(alvo in t for t in d['teams'])
def passa(regra, p, d):
    if not d: return False
    y = d['y']
    if regra == 'atual':
        if not y or y < 1982: return False
        if clube_ok(d, p['t']): return True
        return len(p['n'].split()) >= 2 and PAIS.get(p['c'], norm(p['c'])) in d['nat']
    if not y or not (p['y'] - 45 <= y <= p['y'] - 15): return False
    return regra == 'hist' or clube_ok(d, p['t'])
I = info([c[1] for c in cards])
res, falha = {}, []
for key, q, regra, p in cards:
    if q and passa(regra, p, I.get(q)): res[key] = {'q': q, **{k: I[q][k] for k in ('img', 'cat', 'y')}}
    else: falha.append((key, regra, p))
print('aprovados de primeira:', len(res), '| para buscar pelo nome:', len(falha), flush=True)
# busca pelo nome (rótulo ou apelido em pt/en/es) entre jogadores de futebol nascidos na faixa certa
BUSCA = 'SELECT DISTINCT ?p ?nm WHERE { VALUES ?nm { %s } ?p rdfs:label|skos:altLabel ?nm. ?p wdt:P106 wd:Q937857. }'
nomes = sorted({p['n'] for _, _, p in falha})
achados = {}
for i in range(0, len(nomes), 60):
    vals = ' '.join(f'"{n}"@{l}' for n in nomes[i:i + 60] for l in ('pt', 'en', 'es'))
    for b in sparql(BUSCA % vals.replace('\\', '')):
        achados.setdefault(b['nm']['value'], set()).add(b['p']['value'].rsplit('/', 1)[1])
    print('  busca', min(i + 60, len(nomes)), '/', len(nomes), flush=True); time.sleep(2)
I2 = info([q for s in achados.values() for q in s if q not in I]); I.update(I2)
rec = 0
for key, regra, p in falha:
    ok = [q for q in achados.get(p['n'], ()) if passa(regra, p, I.get(q))]
    if regra == 'atual': ok = [q for q in ok if clube_ok(I[q], p['t'])]  # na busca, só com o clube batendo
    if len(ok) == 1: q = ok[0]; res[key] = {'q': q, **{k: I[q][k] for k in ('img', 'cat', 'y')}}; rec += 1
print('recuperados pela busca:', rec, '| total identificados:', len(res), 'de', len(cards))
json.dump(res, open(os.path.join(HERE, 'ident.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
