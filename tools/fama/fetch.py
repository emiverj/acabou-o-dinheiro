# Busca no Wikidata (serviço de consultas em lote) os dados "de fama" de cada jogador das bases:
#   sl  = em quantas Wikipédias ele tem artigo (sitelinks)  ·  b = ano de nascimento
#   cap = jogos pela seleção principal  ·  gol = gols pela seleção  ·  aw = prêmios registrados (P166)
# Uso: python3 tools/fama/fetch.py [europa|brasileirao|copa|libertadores ...]   → grava tools/fama/wikidata.json
# É incremental: quem já foi encontrado não é buscado de novo (apague a chave no JSON para refazer).
import json, os, sys, time, urllib.parse, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'tools/fama/wikidata.json')
UA = {'User-Agent': 'AcabouODinheiroData/1.0 (https://github.com/emiverj/acabou-o-dinheiro)', 'Accept': 'application/sparql-results+json'}
LANGS = ['en', 'pt', 'es', 'de', 'fr', 'it', 'nl']

def load(f, var):
    s = open(os.path.join(ROOT, f), encoding='utf-8').read(); i = s.index(var + ' = ') + len(var) + 3
    return json.loads(s[i:s.rindex(']') + 1])

def sparql(q):
    for t in range(6):
        try:
            req = urllib.request.Request('https://query.wikidata.org/sparql', data=urllib.parse.urlencode({'query': q}).encode(), headers=UA)
            with urllib.request.urlopen(req, timeout=90) as r: return json.load(r)['results']['bindings']
        except Exception as e:
            print('  tentativa', t + 1, e, flush=True); time.sleep(5 + 10 * t)
    raise RuntimeError('consulta falhou')

Q = '''SELECT ?l ?p ?sl ?born (GROUP_CONCAT(DISTINCT ?natL; separator="|") AS ?nat) (MAX(?caps) AS ?cap) (MAX(?ng) AS ?gol) (COUNT(DISTINCT ?aw) AS ?awn) WHERE {
  VALUES ?l { %s }
  ?p rdfs:label|skos:altLabel ?l; wdt:P106 ?occ; wikibase:sitelinks ?sl.
  FILTER(?occ IN (wd:Q937857, wd:Q18515558, wd:Q628099))
  OPTIONAL { ?p wdt:P569 ?born }
  OPTIONAL { ?p wdt:P1532|wdt:P27 ?nt. ?nt rdfs:label ?natL. FILTER(lang(?natL) = "pt") }
  OPTIONAL { ?p p:P54 ?st. ?st ps:P54 ?team; pq:P1350 ?caps. ?team wdt:P31 wd:Q6979593. OPTIONAL { ?st pq:P1351 ?ng } }
  OPTIONAL { ?p wdt:P166 ?aw }
} GROUP BY ?l ?p ?sl ?born'''

def year(x):
    try: return int(x.lstrip('+')[:4])
    except ValueError: return None

def lit(s): return '"' + s.replace('\\', '\\\\').replace('"', '\\"') + '"'

def fetch(names):
    vals = ' '.join(lit(n) + '@' + lg for n in names for lg in LANGS)
    out = {}
    for b in sparql(Q % vals):
        n = b['l']['value']; v = lambda k, f=str: f(b[k]['value']) if k in b and b[k]['value'] != '' else None
        out.setdefault(n, []).append({'q': b['p']['value'].rsplit('/', 1)[1], 'sl': v('sl', int), 'b': v('born', year),
                                      'nat': (v('nat') or '').split('|'), 'cap': v('cap', lambda x: int(float(x))), 'gol': v('gol', lambda x: int(float(x))), 'aw': v('awn', int)})
    return out

# ---- quem buscar (chave estável por modo) ----
def jobs_for(mode):
    J = []
    if mode == 'europa':
        for p in load('players.js', 'PLAYERS'): J.append(('europa|' + p['n'], [p['n']], None, p['c']))
    elif mode == 'brasileirao':
        for p in load('players_br.js', 'PLAYERS_BR'): J.append(('brasileirao|' + p['n'] + '|' + p['t'], [p['n']], None, p['c']))
    elif mode == 'copa':
        seen = set()
        for x in json.load(open(os.path.join(ROOT, 'tools/copa/final.json'))):
            if x['pid'] in seen: continue
            seen.add(x['pid'])
            J.append(('copa|' + x['pid'], list(dict.fromkeys([x['name'], x['key']])), x['year'] - x['age'] if x.get('age') else None, None))
    elif mode == 'libertadores':
        f = os.path.join(ROOT, 'tools/liberta/lendas.json')
        if os.path.exists(f):
            for x in json.load(open(f)): J.append(('libertadores|' + x['id'], x['busca'], x.get('nasc'), x.get('pais')))
    return J

def choose(cands, by, country):
    best = None
    for c in cands:
        sc = c['sl'] or 0
        if by and c['b']:
            if abs(c['b'] - by) > 1: continue
            sc += 1000
        if country:
            if country in c['nat']: sc += 500
            elif any(c['nat']) and country not in ('Inglaterra', 'Escócia', 'País de Gales', 'Irlanda do Norte'): sc -= 200
        if not best or sc > best[0]: best = (sc, c)
    return best[1] if best else None

if __name__ == '__main__':
    modes = sys.argv[1:] or ['europa', 'brasileirao', 'copa', 'libertadores']
    cache = json.load(open(OUT)) if os.path.exists(OUT) else {}
    for mode in modes:
        todo = [j for j in jobs_for(mode) if not (cache.get(j[0]) or {}).get('q')]
        print(mode, len(todo), 'a buscar', flush=True)
        for i in range(0, len(todo), 30):
            batch = todo[i:i + 30]
            res = fetch(sorted({n for j in batch for n in j[1]}))
            for key, names, by, country in batch:
                cands = [c for n in names for c in res.get(n, [])]
                cache[key] = choose(cands, by, country) or {'q': None}
            json.dump(cache, open(OUT, 'w'), ensure_ascii=False, indent=0, sort_keys=True)
            print(' ', min(i + 30, len(todo)), '/', len(todo), flush=True); time.sleep(1.5)
        found = [k for k in cache if k.startswith(mode + '|') and cache[k].get('q')]
        print(mode, 'encontrados:', len(found))
