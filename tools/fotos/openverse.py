# Fotos v2, fonte extra: Openverse (fotos de licença livre do Flickr e de outros acervos) para quem ficou sem foto da Commons.
# Só licenças que permitem uso comercial e modificação (CC BY, CC BY-SA, CC0, domínio público).
# Conferência de identidade: o título ou as tags da foto precisam trazer o nome do jogador (sobrenome + clube/seleção
# quando o nome é curto). Depois, revisão visual obrigatória das folhas, como nas fotos da Commons.
# Chave da foto: QID quando a pessoa está identificada na Wikidata; senão "ov-<hash do nome|clube>".
# Saída: tools/fotos/openverse.json {"<chave da carta>": {"q": id, "f": url, "id": id do Openverse, "a": autor,
#        "l": licença, "u": url da licença, "p": página da foto}}; recorte em cache/cortes/<id>.png (fundo.py tira o fundo).
# Uso: python3 tools/fotos/openverse.py [--so N]
import hashlib, json, os, re, sys, time, unicodedata, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import recorte as R
ROOT = R.ROOT; HERE = R.HERE
FO = os.path.join(HERE, 'openverse.json'); OV = json.load(open(FO, encoding='utf-8')) if os.path.exists(FO) else {}
ESC = R.ESC; I = R.I
def norm(s): return re.sub(r'[^a-z0-9 ]', ' ', unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower())
def load(f, var):
    s = open(os.path.join(ROOT, f), encoding='utf-8').read(); i = s.index(var + ' = ') + len(var) + 3
    return json.loads(s[i:s.rindex(']') + 1])
def fkey(modo, d): return modo + '|' + d['n'] + '|' + (str(d['y']) if modo == 'copa' else d['t'] + (f"|{d['y']}" if modo == 'libertadores' else ''))
# pessoas sem foto: agrupa as cartas pela pessoa (QID ou nome|clube)
alvo = {}
for f, v, modo in (('players.js', 'PLAYERS', 'europa'), ('players_br.js', 'PLAYERS_BR', 'brasileirao'), ('players_copa.js', 'PLAYERS_COPA', 'copa'), ('players_liberta.js', 'PLAYERS_LIBERTA', 'libertadores')):
    for d in load(f, v):
        k = fkey(modo, d); q = (I.get(k) or {}).get('q')
        if q and ESC.get(q): continue  # já tem foto da Commons
        pid = q or 'ov-' + hashlib.md5((d['n'] + '|' + d['t']).encode()).hexdigest()[:10]
        a = alvo.setdefault(pid, {'n': d['n'], 'ctx': set(), 'keys': set(), 'ano': 0, 'nasc': (I.get(k) or {}).get('y')})
        a['ctx'].update({d['t'], d['c']}); a['keys'].add(k); a['ano'] = max(a['ano'], 2026 if modo in ('europa', 'brasileirao') else d['y'])
print(len(alvo), 'pessoas sem foto')
def busca(q):
    u = 'https://api.openverse.org/v1/images/?' + urllib.parse.urlencode({'q': q, 'license_type': 'commercial,modification', 'page_size': 20, 'mature': 'false'})
    for t in range(4):
        d = R.get(u)
        if d is not None: return d.get('results', [])
        time.sleep(10)
    return []
def bate(r, a):  # o texto da foto fala desse jogador?
    txt = norm(' '.join([r.get('title') or ''] + [t.get('name', '') for t in (r.get('tags') or [])]))
    toks = [t for t in norm(a['n']).split() if len(t) > 1]
    if not toks or not all(re.search(r'\b' + t + r'\b', txt) for t in toks): return False
    if len(toks) >= 2: return True
    return any(norm(c).strip() and norm(c).strip() in txt for c in a['ctx'])  # nome curto (Hulk, Pedro): exige clube/seleção no texto
so = int(sys.argv[sys.argv.index('--so') + 1]) if '--so' in sys.argv else None
feitos = 0
for pid, a in sorted(alvo.items()):
    if pid in {v['q'] for v in OV.values()} or OV.get('_tentou_' + pid): continue
    if so and feitos >= so: break
    clube = sorted(a['ctx'], key=len)[-1]
    res = busca(f"{a['n']} {clube}") or busca(a['n'])
    cands = [r for r in res if bate(r, a) and r.get('url')][:8]
    melhor = None
    for i, r in enumerate(cands):
        img = R.baixa(r.get('thumbnail') if False else r['url'])
        if img is None: continue
        av = R.avalia(img)
        if not av or av['box'][2] < 85 or av['nit'] < 40 or av['olhos'] < 1: continue
        ano = R.ano_do_arquivo(r.get('title') or '', None)
        s = min(av['box'][2], 260) / 260 * 50 + min(av['nit'], 400) / 400 * 15 + (25 if av['olhos'] >= 2 else 8)
        if ano: s -= min(20, abs(a['ano'] - ano) * 0.8)
        c = R.recorta(img, av)
        if c is not None and (not melhor or s > melhor[0]): melhor = (s, r, c)
    OV['_tentou_' + pid] = 1
    if melhor and melhor[0] >= 45:
        s, r, c = melhor
        R.cv2.imwrite(os.path.join(R.CORTES, pid + '.png'), c)
        for k in a['keys']:
            OV[k] = {'q': pid, 'f': r['url'], 'id': r['id'], 'a': r.get('creator') or 'autor não informado', 'l': f"CC {r['license'].upper()} {r.get('license_version') or ''}".strip() if r['license'] not in ('cc0', 'pdm') else ('CC0' if r['license'] == 'cc0' else 'Domínio público'),
                     'u': r.get('license_url') or '', 'p': r.get('foreign_landing_url') or '', 's': round(s, 1)}
    feitos += 1
    if feitos % 5 == 0:
        json.dump(OV, open(FO, 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
        print(feitos, '· com foto', len({v['q'] for k, v in OV.items() if not k.startswith('_')}), flush=True)
    time.sleep(1)
json.dump(OV, open(FO, 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
print('fim · pessoas com foto do Openverse:', len({v['q'] for k, v in OV.items() if not k.startswith('_')}))
