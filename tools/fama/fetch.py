# Busca no Wikidata a "fama" de cada jogador: em quantas Wikipédias ele tem artigo (sitelinks).
# Uso: python3 tools/fama/fetch.py  (gera tools/fama/wikidata.json; é incremental, pode rodar de novo)
import json, os, re, sys, time, urllib.parse, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'tools/fama/wikidata.json')
UA = {'User-Agent': 'AcabouODinheiroData/1.0 (https://github.com/emiverj/acabou-o-dinheiro)'}
FOOT = {'Q937857', 'Q628099', 'Q18515558'}  # jogador de futebol, treinador, goleiro

def load(f, var):
    s = open(os.path.join(ROOT, f), encoding='utf-8').read(); i = s.index(var + ' = ') + len(var) + 3
    return json.loads(s[i:s.rindex(']') + 1])

def api(**q):
    q['format'] = 'json'
    url = 'https://www.wikidata.org/w/api.php?' + urllib.parse.urlencode(q)
    for t in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r: return json.load(r)
        except Exception as e:
            time.sleep(2 + 3 * t)
    raise RuntimeError('falhou: ' + url)

def entity(q):
    url = 'https://www.wikidata.org/wiki/Special:EntityData/%s.json' % q
    for t in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                time.sleep(0.3); return json.load(r)['entities'].popitem()[1]
        except Exception: time.sleep(3 + 5 * t)
    return {}

def ids(claims, p): return [c['mainsnak'].get('datavalue', {}).get('value', {}).get('id') for c in claims.get(p, [])]
def born(claims):
    for c in claims.get('P569', []):
        v = c['mainsnak'].get('datavalue', {}).get('value', {}).get('time')
        if v: return int(v[1:5])

cache = json.load(open(OUT)) if os.path.exists(OUT) else {}
def save(): json.dump(cache, open(OUT, 'w'), ensure_ascii=False, indent=0, sort_keys=True)

# quem buscar: chave = modo|nome|ano-de-nascimento-aproximado (Copa) ou modo|nome|país
jobs = []
for p in load('players.js', 'PLAYERS'): jobs.append(('europa|' + p['n'], p['n'], None, p['c']))
for p in load('players_br.js', 'PLAYERS_BR'): jobs.append(('brasileirao|' + p['n'] + '|' + p['t'], p['n'], None, p['c']))
F = json.load(open(os.path.join(ROOT, 'tools/copa/final.json')))
seen = set()
for x in F:
    if x['pid'] in seen: continue
    seen.add(x['pid'])
    by = x['year'] - x['age'] if x.get('age') else None
    jobs.append(('copa|' + x['pid'], x['name'], by, None))
    if x['key'] != x['name']: jobs[-1] = ('copa|' + x['pid'], x['name'] + '\t' + x['key'], by, None)

COUNTRY = {}
def country_label(q):
    if q not in COUNTRY:
        COUNTRY[q] = entity(q).get('labels', {}).get('pt', {}).get('value', '')
    return COUNTRY[q]

todo = [j for j in jobs if j[0] not in cache]
print(len(jobs), 'jogadores,', len(todo), 'a buscar', flush=True)
for n, (key, names, by, country) in enumerate(todo):
    cands = []
    FW = ('football', 'soccer', 'futebol', 'futbol', 'fútbol', 'goalkeeper', 'goleiro')
    for nm in names.split('\t'):
        for lang in ('en', 'pt'):
            r = api(action='wbsearchentities', search=nm, language=lang, uselang=lang, type='item', limit=10)
            cands += [s['id'] for s in r.get('search', []) if s['id'] not in cands and any(w in s.get('description', '').lower() for w in FW)]
            time.sleep(0.3)
            if cands: break
    cands = cands[:4]
    best = None
    if cands:
        ents = {q: entity(q) for q in cands}
        for q, e in ents.items():
            cl = e.get('claims', {})
            if not FOOT & set(ids(cl, 'P106')): continue
            b = born(cl); sl = len([k for k in e.get('sitelinks', {}) if k.endswith('wiki') and k not in ('commonswiki', 'specieswiki')])
            score = sl
            if by and b:
                if abs(b - by) > 1: continue
                score += 1000
            if country:
                nat = [country_label(c) for c in (ids(cl, 'P1532') or ids(cl, 'P27'))[:2] if c]
                if country in nat: score += 500
                # jogador em atividade: nascido depois de 1980
                if b and b < 1980: continue
            if not best or score > best['score']: best = {'q': q, 'sl': sl, 'b': b, 'score': score}
    cache[key] = best or {'q': None, 'sl': 0}
    if n % 25 == 0: save(); print(n, key, cache[key], flush=True)
save(); print('ok')
