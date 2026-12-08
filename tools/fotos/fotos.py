# Fotos dos jogadores: pega na Wikidata a foto oficial (P18, arquivo da Wikimedia Commons, licença livre) de cada jogador
# já identificado em tools/fama/wikidata.json e confere se é a pessoa certa (clube ou ano de nascimento).
# Uso: python3 tools/fotos/fotos.py  → tools/fotos/fotos.json {"<modo>|<chave da carta>": {"f": arquivo, "q": QID}}
# Depois: python3 tools/fotos/aplicar.py grava o campo "ft" (arquivo da Commons) nas bases.
import json, os, re, sys, time, unicodedata, urllib.parse, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.join(ROOT, 'tools', 'fotos')
UA = {'User-Agent': 'AcabouODinheiroData/1.0 (https://github.com/emiverj/acabou-o-dinheiro)', 'Accept': 'application/sparql-results+json'}
W = json.load(open(os.path.join(ROOT, 'tools/fama/wikidata.json'), encoding='utf-8'))
def load(f, var):
    s = open(os.path.join(ROOT, f), encoding='utf-8').read(); i = s.index(var + ' = ') + len(var) + 3
    return json.loads(s[i:s.rindex(']') + 1])
def norm(s): return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().lower())
def sparql(q):
    for t in range(6):
        try:
            req = urllib.request.Request('https://query.wikidata.org/sparql', data=urllib.parse.urlencode({'query': q}).encode(), headers=UA)
            with urllib.request.urlopen(req, timeout=120) as r: return json.load(r)['results']['bindings']
        except Exception as e: print('  tentativa', t + 1, e, flush=True); time.sleep(5 + 15 * t)
    raise RuntimeError('consulta falhou')
# nome do clube na base → pedaço que aparece no nome em inglês do clube na Wikidata
ALIAS = {'PSG': 'parissaintgermain', 'Bayern de Munique': 'bayern', 'Inter': 'inter', 'Milan': 'milan', 'Atlético de Madrid': 'atleticomadrid', 'Athletic Club': 'athletic',
         'SSC Napoli': 'napoli', 'Lyon': 'lyon', 'Celta': 'celta', 'Fenerbahçe': 'fenerbahce', 'Beşiktaş': 'besiktas', 'SL Benfica': 'benfica', 'Sporting CP': 'sporting',
         'Real Betis': 'betis', 'Al-Nassr': 'nassr', 'Al-Hilal': 'hilal', 'Al-Sadd': 'sadd', 'Al-Jazira': 'jazira', 'Villarreal CF': 'villarreal', 'Stade Rennais FC': 'rennes',
         'RC Lens': 'lens', 'AS Monaco': 'monaco', 'Deportivo La Coruña': 'deportivo', 'CA Osasuna': 'osasuna', '1. FSV Mainz 05': 'mainz', 'TSG Hoffenheim': 'hoffenheim',
         'Bayer Leverkusen': 'leverkusen', 'Club Brugge': 'brugge', 'Eintracht Frankfurt': 'frankfurt', 'SC Freiburg': 'freiburg', 'Rayo Vallecano': 'rayo', 'AFC Bournemouth': 'bournemouth',
         'Atlético-MG': 'atleticomineiro', 'Athletico-PR': 'athletico', 'Vasco': 'vasco', 'Grêmio': 'gremio', 'São Paulo': 'saopaulo', 'Bragantino': 'bragantino', 'Remo': 'remo',
         'Boca Juniors': 'boca', 'River Plate': 'riverplate', 'Vélez Sarsfield': 'velez', 'LDU Quito': 'ligadeportivauniversitaria', 'Nacional': 'nacional', 'Peñarol': 'penarol'}
cards = []  # (chave da foto, qid, como conferir: ('ok',) | ('clube', nome) )
for p in load('players.js', 'PLAYERS'):
    w = W.get('europa|' + p['n']) or {}
    if w.get('q'): cards.append((f"europa|{p['n']}|{p['t']}", w['q'], ('clube', p['t']), w.get('sl') or 0))
for p in load('players_br.js', 'PLAYERS_BR'):
    w = W.get(f"brasileirao|{p['n']}|{p['t']}") or {}
    if w.get('q'): cards.append((f"brasileirao|{p['n']}|{p['t']}", w['q'], ('clube', p['t']), w.get('sl') or 0))
pid = {(x['name'], x['year']): x['pid'] for x in json.load(open(os.path.join(ROOT, 'tools/copa/final.json'), encoding='utf-8'))}
for p in load('players_copa.js', 'PLAYERS_COPA'):
    w = W.get('copa|' + pid.get((p['n'], p['y']), '')) or {}
    if w.get('q'): cards.append((f"copa|{p['n']}|{p['y']}", w['q'], ('ok',), w.get('sl') or 0))  # identificado pelo ano de nascimento
V = json.load(open(os.path.join(ROOT, 'tools/liberta/verificacao.json'), encoding='utf-8'))
for p in load('players_liberta.js', 'PLAYERS_LIBERTA'):
    v = V.get(f"{p['n']}|{p['t']}|{p['y']}") or {}
    w = W.get(f"libertadores|{p['n']}|{p['c']}") or {}
    q = v.get('q') or w.get('q')
    if q: cards.append((f"libertadores|{p['n']}|{p['t']}|{p['y']}", q, ('ok',) if v.get('status') == 'confirmado' else ('clube', p['t']), w.get('sl') or 0))
qs = sorted({c[1] for c in cards}); print(len(cards), 'cartas,', len(qs), 'pessoas na Wikidata', flush=True)
Q = '''SELECT ?p ?img (GROUP_CONCAT(DISTINCT ?tl; separator="|") AS ?teams) WHERE {
  VALUES ?p { %s } OPTIONAL { ?p wdt:P18 ?img }
  OPTIONAL { ?p wdt:P54 ?t. ?t rdfs:label ?tl. FILTER(lang(?tl) = "en") } } GROUP BY ?p ?img'''
info = {}
for i in range(0, len(qs), 150):
    for b in sparql(Q % ' '.join('wd:' + q for q in qs[i:i + 150])):
        q = b['p']['value'].rsplit('/', 1)[1]; d = info.setdefault(q, {'img': None, 'teams': ''})
        if 'img' in b and not d['img']: d['img'] = urllib.parse.unquote(b['img']['value'].rsplit('/', 1)[1])
        d['teams'] = b.get('teams', {}).get('value', d['teams'])
    print(' ', min(i + 150, len(qs)), '/', len(qs), flush=True); time.sleep(1.5)
out, sem_foto, duvida = {}, 0, []
for key, q, how, sl in cards:
    d = info.get(q) or {}
    if not d.get('img'): sem_foto += 1; continue
    if how[0] == 'clube':
        alvo = ALIAS.get(how[1], norm(how[1])); times = [norm(t) for t in d['teams'].split('|')]
        if not any(alvo in t for t in times) and sl < 25: duvida.append(key); continue  # clube não bate e jogador pouco conhecido: pode ser homônimo
    out[key] = {'f': d['img'], 'q': q}
json.dump(out, open(os.path.join(HERE, 'fotos.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
print('com foto:', len(out), '| sem foto na Wikidata:', sem_foto, '| descartadas (possível homônimo):', len(duvida))
print('exemplos descartados:', duvida[:15])
