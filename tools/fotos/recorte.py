# Fotos v2, passo 2: para cada pessoa identificada (tools/fotos/ident.json), escolhe a melhor foto da Wikimedia Commons
# (a foto principal da Wikidata e, se ela não servir, outras da categoria do jogador), acha o rosto e recorta
# cabeça e ombros num quadrado (estilo foto de perfil), salvando img/fotos/<QID>.webp (256 px).
# Regras: um rosto de frente (dois olhos), grande o bastante e nítido; jogador atual prefere foto recente;
# versão histórica prefere foto perto do ano da carta. Sem foto boa: o jogador fica sem foto (melhor que foto ruim).
# Saída: tools/fotos/escolhidas.json {QID: {"f": arquivo da Commons, "s": nota}}. Cache das miniaturas em tools/fotos/cache/ (fora do git).
# O recorte (512 px) fica em tools/fotos/cache/cortes/<QID>.png; o fundo é tirado depois por tools/fotos/fundo.py.
# Uso: python3 tools/fotos/recorte.py [--sem-galeria] [--refazer QID ...]
#   --sem-galeria: só a foto principal (rápido); quem ficar sem foto é marcado para a passada com galeria.
import json, os, re, sys, time, urllib.parse, urllib.request
import cv2, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.join(ROOT, 'tools', 'fotos'); CACHE = os.path.join(HERE, 'cache'); OUT = os.path.join(ROOT, 'img', 'fotos')
CORTES = os.path.join(CACHE, 'cortes')
os.makedirs(CORTES, exist_ok=True); os.makedirs(OUT, exist_ok=True)
UA = {'User-Agent': 'AcabouODinheiroData/1.0 (https://github.com/emiverj/acabou-o-dinheiro)'}
I = json.load(open(os.path.join(HERE, 'ident.json'), encoding='utf-8'))
FE = os.path.join(HERE, 'escolhidas.json'); ESC = json.load(open(FE, encoding='utf-8')) if os.path.exists(FE) else {}
SEM_GAL = '--sem-galeria' in sys.argv
# fotos reprovadas na revisão visual (pessoa errada, rosto cortado, foto ruim): {QID: [arquivos]}; com --refazer, escolhe outra
FREJ = os.path.join(HERE, 'rejeitadas.json'); REJ = json.load(open(FREJ, encoding='utf-8')) if os.path.exists(FREJ) else {}
REFAZER = set(sys.argv[sys.argv.index('--refazer') + 1:]) if '--refazer' in sys.argv else set()
FACE = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
FACE2 = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_alt2.xml')
EYE = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_eye.xml')
RUIM = re.compile(r'logo|signature|assinatura|autograph|stadium|estadio|estádio|team|squad|equipe|selecao|seleção|trophy|taça|map|flag|bandeira|kit|jersey|statue|estatua|grave|tumulo|plaque|placa|mural|grafit|card|stamp|selo|\.svg$|\.gif$|\.pdf$|\.ogv|\.webm', re.I)
def get(url, binary=False, tries=6):
    for t in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r: return r.read() if binary else json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (400, 404): return None
            ra = e.headers.get('Retry-After') if e.headers else None  # a Wikimedia diz quanto esperar
            time.sleep(int(ra) + 2 if ra and ra.isdigit() else 30 + 30 * t)
        except Exception: time.sleep(5 + 10 * t)
    return None
# informação das imagens pela API da Wikipédia (enxerga os arquivos da Commons); a lista da categoria só existe na Commons,
# que limita muito as consultas: só é usada quando a foto principal não serve, com pausa entre as chamadas
def api(host='en.wikipedia.org', **p): return get(f'https://{host}/w/api.php?' + urllib.parse.urlencode({'format': 'json', 'formatversion': 2, **p}))
def categoria(cat):
    time.sleep(6)
    d = api(host='commons.wikimedia.org', action='query', list='categorymembers', cmtitle='Category:' + cat, cmtype='file', cmlimit=40)
    return [m['title'][5:] for m in (d or {}).get('query', {}).get('categorymembers', [])]
import hashlib
# endereço da miniatura montado direto (sem a API): upload.wikimedia.org/wikipedia/commons/thumb/a/ab/<arquivo>/<w>px-<arquivo>
def thumbs(files, w):
    out = {}
    for f in files:
        n = f.replace(' ', '_'); h = hashlib.md5(n.encode()).hexdigest(); q = urllib.parse.quote(n)
        out[f] = {'thumburl': f'https://upload.wikimedia.org/wikipedia/commons/thumb/{h[0]}/{h[:2]}/{q}/{w}px-{q}' + ('.png' if n.lower().endswith(('.tif', '.tiff')) else ''), 'width': 99999}
    return out
FALHAS = []  # downloads barrados (limite da Wikimedia): a pessoa fica para a próxima rodada, não vira 'sem foto'
def baixa(url):
    fn = os.path.join(CACHE, re.sub(r'[^A-Za-z0-9._-]', '_', url.rsplit('/', 1)[1])[-150:])
    if not os.path.exists(fn):
        b = get(url, binary=True)
        if not b: FALHAS.append(url); return None
        open(fn, 'wb').write(b); time.sleep(1.5)
    return cv2.imread(fn)
def ano_do_arquivo(f, ts):
    m = re.findall(r'(?<!\d)(19[3-9]\d|20[0-2]\d)(?!\d)', f)
    return int(m[0]) if m else (int(ts[:4]) if ts else None)
def avalia(img):
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY); H, W = g.shape
    fs = list(FACE.detectMultiScale(g, 1.1, 6, minSize=(40, 40))) + list(FACE2.detectMultiScale(g, 1.1, 5, minSize=(40, 40)))
    if not fs: return None
    # junta detecções repetidas e conta os olhos de cada rosto (estampa de camisa não tem olho)
    rost = []
    for (x, y, w, h) in sorted(fs, key=lambda r: -r[2] * r[3]):
        if any(abs(x + w / 2 - (a + c / 2)) < c / 2 and abs(y + h / 2 - (b + d / 2)) < d / 2 for a, b, c, d, _ in rost): continue
        roi = g[y:y + int(h * .6), x:x + w]
        olhos = len(EYE.detectMultiScale(roi, 1.1, 4, minSize=(max(8, w // 10), max(8, w // 10))))
        rost.append((x, y, w, h, olhos))
    com = [r for r in rost if r[4] >= 1] or rost[:1]
    x, y, w, h, olhos = com[0]
    if len([r for r in com if r[4] >= 1 and r[2] > 0.6 * w]) > 1: return None  # duas pessoas do mesmo tamanho: ambígua
    nit = cv2.Laplacian(g[y:y + h, x:x + w], cv2.CV_64F).var()
    return {'box': (int(x), int(y), int(w), int(h)), 'olhos': olhos, 'nit': float(nit), 'W': W, 'H': H}
def recorta(img, a, lado=512):
    x, y, w, h = a['box']; H, W = img.shape[:2]
    S = 2.15 * h; cx = x + w / 2; top = y - 0.5 * h
    S = min(S, W, H)  # foto apertada: recorte um pouco mais justo
    if S < 1.55 * h: return None
    x0 = min(max(0, cx - S / 2), W - S); y0 = min(max(0, top), H - S)
    c = img[int(y0):int(y0 + S), int(x0):int(x0 + S)]
    return cv2.resize(c, (lado, lado), interpolation=cv2.INTER_AREA if c.shape[0] >= lado else cv2.INTER_CUBIC)
PRINC = set()
def principal_ok(f): return f in PRINC
def escolhe(cands, d, melhor):
    info = thumbs(cands, 500) if cands else {}
    for i, f in enumerate(cands):
        ii = info.get(f)
        if not ii or not ii.get('thumburl'): continue
        img = baixa(ii['thumburl'])
        if img is None: continue
        a = avalia(img)
        if not a: continue
        x, y, w, h = a['box']
        # rosto pequeno numa miniatura de 500: tenta a versão maior
        if w < 110 and ii.get('width', 0) > 900:
            big = thumbs([f], 1280).get(f)
            img2 = baixa(big['thumburl']) if big and big.get('thumburl') else None
            a2 = avalia(img2) if img2 is not None else None
            if a2: img, a = img2, a2; x, y, w, h = a['box']
        if w < 85 or a['nit'] < 40: continue
        if not principal_ok(f) and a['olhos'] < 1: continue  # foto da galeria: exige olho visível (evita perna, torcida, estampa)
        ano = ano_do_arquivo(f, None)
        s = min(w, 260) / 260 * 50 + min(a['nit'], 400) / 400 * 15 + (25 if a['olhos'] >= 2 else 8 if a['olhos'] == 1 else 0) + (10 if i == 0 else 0)
        if ano: s -= min(20, abs(d['ano'] - ano) * (1.5 if d['ano'] >= 2020 else 0.8))
        if d['nasc'] and ano and ano - d['nasc'] < 15: continue  # foto de criança
        c = recorta(img, a)
        if c is None: continue
        if not melhor or s > melhor[0]: melhor = (s, f, c)
        if i == 0 and s >= 80: break  # a foto principal já é ótima
    return melhor
def main():
    global P
    # pessoas: uma foto por QID; ano de referência = o mais recente entre as cartas dela (atual: 2026)
    P = {}
    for k, v in I.items():
        modo = k.split('|')[0]; ano = 2026 if modo in ('europa', 'brasileirao') else int(k.rsplit('|', 1)[1])
        d = P.setdefault(v['q'], {'img': v['img'], 'cat': v['cat'], 'ano': ano, 'nasc': v['y']}); d['ano'] = max(d['ano'], ano)
    feitos = 0
    for n, (q, d) in enumerate(sorted(P.items())):
        if q in ESC and q not in REFAZER and ((ESC[q] is None and (SEM_GAL or ESC.get('_g_' + q))) or ESC[q] is not None and os.path.exists(os.path.join(CORTES, q + '.png'))): continue
        FALHAS.clear()
        rej = set(REJ.get(q, []))
        principal = [d['img']] if d['img'] and not RUIM.search(d['img']) and d['img'] not in rej else []
        PRINC.clear(); PRINC.update(principal)
        melhor = escolhe(principal, d, None)
        if (not melhor or melhor[0] < 80) and d['cat'] and not SEM_GAL:
            ESC['_g_' + q] = 1
            extra = [f for f in categoria(d['cat']) if f not in principal and f not in rej and not RUIM.search(f)][:12]
            melhor = escolhe(extra, d, melhor)
        if melhor and melhor[0] >= 45:
            cv2.imwrite(os.path.join(CORTES, q + '.png'), melhor[2]); ESC[q] = {'f': melhor[1], 's': round(melhor[0], 1)}
        elif not FALHAS: ESC[q] = None
        feitos += 1
        if feitos % 5 == 0:
            json.dump(ESC, open(FE, 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
            print(n + 1, '/', len(P), '· com foto', sum(1 for v in ESC.values() if v), flush=True)
    json.dump(ESC, open(FE, 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
    print('fim:', len(P), 'pessoas ·', sum(1 for v in ESC.values() if v), 'com foto')


if __name__ == '__main__': main()
