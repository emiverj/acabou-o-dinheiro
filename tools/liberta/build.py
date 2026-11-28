# Gera players_liberta.js (modo Libertadores) a partir de tools/liberta/lendas.py.
# Uso: python3 tools/liberta/build.py   (depois aplica os especiais de tools/especiais.json)
import json, hashlib, os, re, sys, collections
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE); from lendas import DATA
ISO = {'Brasil': 'br', 'Argentina': 'ar', 'Uruguai': 'uy', 'Paraguai': 'py', 'Colômbia': 'co', 'Chile': 'cl', 'Equador': 'ec', 'Peru': 'pe',
       'Venezuela': 've', 'Espanha': 'es', 'Itália': 'it'}
# atributos [RIT, FIN, PAS, DRI, DEF, FIS] a partir da nota e da posição (mesmo molde do modo Copa)
T = {'CB': [-8, -34, -14, -14, 3, 2], 'LB': [2, -22, -6, -4, -4, -4], 'RB': [2, -22, -6, -4, -4, -4], 'LWB': [3, -20, -5, -3, -6, -4], 'RWB': [3, -20, -5, -3, -6, -4],
     'CDM': [-10, -14, -2, -5, 0, 2], 'CM': [-8, -6, 1, 0, -10, -4], 'CAM': [-4, -2, 2, 2, -40, -16], 'LM': [4, -5, -2, 1, -30, -12], 'RM': [4, -5, -2, 1, -30, -12],
     'LW': [6, -3, -4, 2, -42, -16], 'RW': [6, -3, -4, 2, -42, -16], 'ST': [-2, 2, -14, -6, -45, 0], 'CF': [-2, 1, -6, -1, -44, -4]}
PK = {'Zico', 'Juan Román Riquelme', 'Rogério Ceni', 'José Luis Chilavert', 'Marcos Assunção', 'Alex', 'Juninho Pernambucano', 'Ronaldinho', 'Neymar',
      'Giorgian de Arrascaeta', 'Andrés D\'Alessandro', 'Raí', 'Martín Palermo', 'Germán Cano', 'Raphael Veiga', 'Pelé', 'Nelinho', 'Fernandão'}
def noise(k, i): return (int(hashlib.md5(f'{k}{i}'.encode()).hexdigest(), 16) % 7) - 3

rows = []
for ln in DATA.strip().splitlines():
    if not ln.strip() or ln.startswith('#'): continue
    n, pos, alts, pais, clube, anos = [x.strip() for x in ln.split('|')]
    for a in anos.split():
        y, o = a.split(':'); rows.append(dict(n=n, p=pos, a=alts.split(), c=pais, t=clube, y=int(y), o=int(o)))

# mesma pessoa = mesmo nome e mesmo país (Danilo, Júnior e Palhinha têm homônimos de país igual: separa pela posição/época)
SAME_NAME_DIFF = {('Danilo', 'Brasil'), ('Júnior', 'Brasil'), ('Palhinha', 'Brasil')}
def person(r):
    if (r['n'], r['c']) in SAME_NAME_DIFF:
        return f"{r['n']}|{r['c']}|{r['t'] if r['n'] != 'Danilo' else r['t'] + str(r['y'] // 10)}"
    return f"{r['n']}|{r['c']}"
# Danilo do Santos 2011 e do Flamengo 2025 são a mesma pessoa (lateral/zagueiro); o do São Paulo e o do Corinthians também
JOIN = {'Danilo|Brasil|Santos201': 'Danilo|Brasil|LAT', 'Danilo|Brasil|Flamengo202': 'Danilo|Brasil|LAT',
        'Danilo|Brasil|São Paulo200': 'Danilo|Brasil|MEI', 'Danilo|Brasil|Corinthians201': 'Danilo|Brasil|MEI', 'Júnior|Brasil|São Paulo': 'Júnior|Brasil|Palmeiras'}
ids = {}; out = []
for r in sorted(rows, key=lambda r: (-r['o'], r['y'])):
    key = person(r); key = JOIN.get(key, key)
    pid = ids.setdefault(key, len(ids) + 1)
    o, pos = r['o'], r['p']
    if pos == 'GK': s = [o - 30 + noise(key, 0), o - 40, o - 14, o - 4, 40, o - 6]
    else:
        s = [o + d + noise(key + str(r['y']), i) for i, d in enumerate(T[pos])]
        s = [min(v, o + (6 if i == 0 else 3)) for i, v in enumerate(s)]
    s = [int(max(25, min(99, round(v)))) for v in s]
    if pos == 'GK': kk = 'Paredão' if o >= 88 else 'Seguro'
    elif pos == 'CB': kk = 'Xerife' if o >= 87 else 'Muralha'
    elif pos in ('LB', 'RB', 'LWB', 'RWB'): kk = 'Incansável'
    elif pos == 'CDM': kk = 'Rouba-bola'
    elif pos in ('CM', 'CAM'): kk = 'Garçom' if o >= 88 else 'Visão de jogo'
    elif pos in ('LW', 'RW', 'LM', 'RM'): kk = 'Decisivo' if o >= 88 else 'Bailarino'
    else: kk = 'Matador' if o >= 87 else 'Chute no ângulo'
    d = {'n': r['n'], 'o': o, 'p': pos, 'a': r['a'], 's': s, 'c': r['c'], 't': r['t'], 'h': None, 'w': None, 'k': [kk], 'f': ISO[r['c']], 'y': r['y'], 'id': pid}
    if r['n'] in PK: d['pk'] = 1
    out.append(d)

# lista para a busca de fama (tools/fama/fetch.py libertadores)
json.dump([{'id': k, 'busca': [k.split('|')[0]], 'pais': k.split('|')[1]} for k in ids], open(os.path.join(HERE, 'lendas.json'), 'w'), ensure_ascii=False, indent=0)
open(os.path.join(ROOT, 'players_liberta.js'), 'w', encoding='utf-8').write(
    '// Base do modo Libertadores: campeões da América de 1960 a 2025. Cada carta é uma versão (jogador + ano do título + clube), régua própria 82–98.\n'
    '// Notas próprias do jogo (tools/liberta/lendas.py). y = ano do título · id = pessoa (todas as versões do mesmo jogador têm o mesmo id) · s = [RIT, FIN, PAS, DRI, DEF, FIS] estimados\n'
    'export const PLAYERS_LIBERTA = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
c = collections.Counter(d['p'] for d in out)
print(len(out), 'versões ·', len(ids), 'jogadores · GK', c['GK'], '· notas', sorted(collections.Counter(d['o'] for d in out).items()))
import importlib.util as _u; _sp = _u.spec_from_file_location('ae', os.path.join(ROOT, 'tools', 'apply_especiais.py')); _m = _u.module_from_spec(_sp); _sp.loader.exec_module(_m); _m.run(['players_liberta.js'])
