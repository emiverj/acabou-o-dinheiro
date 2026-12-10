# Padroniza as fotos antigas (de antes do v3) no enquadramento das novas, para as cartas parecerem uma coleção só:
# rosto = 31% da largura, centro do rosto no meio, olhos a 38% da altura, e brilho do rosto parecido com o das fotos v3.
# Só mexe em img/fotos/<QID>.webp que não são v3 nem já padronizadas (marca 'pad': 1 em escolhidas.json).
#   python3 tools/fotos/padroniza.py           prévia: grava cache/padroniza/ e folhas antes/depois em cache/padroniza/rev_NNN.jpg
#   python3 tools/fotos/padroniza.py --aplicar  grava por cima de img/fotos (só os que passaram na prévia e não estão em padroniza_fora.json)
import json, os, sys
import cv2, numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
import v3_proc as V
FOTOS = os.path.join(ROOT, 'img', 'fotos'); PREV = os.path.join(HERE, 'cache', 'padroniza'); FE = os.path.join(HERE, 'escolhidas.json')
FORA = os.path.join(HERE, 'padroniza_fora.json')

def rosto(rgba):
    a = rgba[..., 3:4].astype(np.float32) / 255
    rgb = (rgba[..., :3] * a + 128 * (1 - a)).astype(np.uint8)
    big = cv2.resize(cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR), None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)  # rosto pequeno some no detector
    fs = [r for r in V.rostos(big) if r['c'] >= 0.7]
    if not fs: return None
    r = fs[0]
    return {k: (v / 2 if k != 'c' else v) for k, v in r.items()}

def luz(rgba, r):
    x, y, w, h = [int(v) for v in r['box']]
    f = rgba[max(y, 0):y + h, max(x, 0):x + w]
    m = f[..., 3] > 200
    return float(cv2.cvtColor(f[..., :3], cv2.COLOR_RGB2GRAY)[m].mean()) if m.sum() > 50 else None

def padroniza(rgba, r, alvo, retro):
    L = V.LADO; x, y, w, h = r['box']
    H, W = rgba.shape[:2]; al = rgba[..., 3] > 128
    if al.mean() > 0.97: return None, 'foto com fundo'
    olhos = ((r['od'][0] + r['oe'][0]) / 2, (r['od'][1] + r['oe'][1]) / 2); cx = x + w / 2
    s = 0.31 * L / w
    # onde o corpo encosta na borda da foto, ele tem que continuar encostando na borda da carta (sem corte reto à mostra)
    if al[-2:].mean() > 0.15: s = max(s, 0.62 * L / max(H - olhos[1], 1))
    if al[:, :2].mean() > 0.15: s = max(s, 0.5 * L / max(cx, 1))
    if al[:, -2:].mean() > 0.15: s = max(s, 0.5 * L / max(W - cx, 1))
    if not 0.55 <= s <= 2.6: return None, f'escala {s:.2f}'
    if abs(s * W / L - 1) < 0.04 and abs(L / 2 - s * cx) < 6 and abs(0.38 * L - s * olhos[1]) < 6: return None, 'já está no padrão'
    M = np.float32([[s, 0, L / 2 - s * cx], [0, s, 0.38 * L - s * olhos[1]]])
    out = cv2.warpAffine(rgba, M, (L, L), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    if (out[:int(.5 * L), :, 3] > 0).mean() < 0.05: return None, 'cabeça sumiu'
    if not retro and alvo:
        lz = luz(rgba, r)
        if lz:
            g = float(np.clip(np.log(alvo / 255) / np.log(max(lz, 1) / 255), 0.8, 1.25))  # gama que leva o rosto ao brilho típico
            lut = (np.linspace(0, 1, 256) ** g * 255).astype(np.uint8)
            out[..., :3] = lut[out[..., :3]]
    return out, None

def main(aplicar):
    E = json.load(open(FE, encoding='utf-8'))
    fora = set(json.load(open(FORA))) if os.path.exists(FORA) else set()
    retro = set()
    import v3
    for f, var in v3.BASES.values():
        for p in v3.load(f, var):
            if p.get('rt') and p.get('ft'): retro.add(p['ft'])
    qs = sorted(f[:-5] for f in os.listdir(FOTOS) if f.endswith('.webp'))
    novas = [q for q in qs if (E.get(q) or {}).get('v3')]
    lz = []
    for q in novas[:150]:
        im = np.asarray(Image.open(os.path.join(FOTOS, q + '.webp')).convert('RGBA')).copy(); r = rosto(im)
        if r and q not in retro and (v := luz(im, r)): lz.append(v)
    alvo = float(np.median(lz)) if lz else None
    fila = [q for q in qs if not (E.get(q) or {}).get('v3') and not (E.get(q) or {}).get('pad')]
    print(f'{len(fila)} fotos antigas, brilho alvo {alvo}', flush=True)
    os.makedirs(PREV, exist_ok=True); feitos = []; pulos = {}
    for q in fila:
        if aplicar:
            if q in fora or not os.path.exists(os.path.join(PREV, q + '.webp')): continue
            Image.open(os.path.join(PREV, q + '.webp')).save(os.path.join(FOTOS, q + '.webp'), 'WEBP', quality=90, method=6)
            if E.get(q): E[q]['pad'] = 1
            else: E[q] = {'pad': 1}
            feitos.append(q); continue
        im = np.asarray(Image.open(os.path.join(FOTOS, q + '.webp')).convert('RGBA')).copy()
        r = rosto(im)
        if not r: pulos[q] = 'sem rosto'; continue
        out, erro = padroniza(im, r, alvo, q in retro)
        if erro: pulos[q] = erro; continue
        Image.fromarray(out, 'RGBA').save(os.path.join(PREV, q + '.webp'), 'WEBP', quality=90, method=6); feitos.append(q)
    if aplicar:
        json.dump(E, open(FE + '.tmp', 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True); os.replace(FE + '.tmp', FE)
        print('aplicadas:', len(feitos)); return
    json.dump(pulos, open(os.path.join(PREV, 'pulos.json'), 'w'), ensure_ascii=False, indent=0)
    for s in range(0, len(feitos), 48):  # folhas: antes | depois, sobre o azul da carta
        W = Image.new('RGB', (8 * 250, 6 * 140), 'white'); d = ImageDraw.Draw(W)
        for i, q in enumerate(feitos[s:s + 48]):
            x, y = (i % 8) * 250, (i // 8) * 140
            for j, fn in enumerate((os.path.join(FOTOS, q + '.webp'), os.path.join(PREV, q + '.webp'))):
                bg = Image.new('RGBA', (118, 118), (20, 30, 70, 255)); bg.alpha_composite(Image.open(fn).convert('RGBA').resize((118, 118)))
                W.paste(bg.convert('RGB'), (x + j * 122, y + 18))
            d.text((x + 2, y + 2), f'{s + i} {q}', fill='black')
        W.save(os.path.join(PREV, f'rev_{s // 48:03d}.jpg'), quality=85)
    print('prévia:', len(feitos), '| puladas:', len(pulos))

if __name__ == '__main__': main('--aplicar' in sys.argv)
