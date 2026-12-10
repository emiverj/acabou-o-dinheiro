# Fotos v3, processamento de uma imagem (sem rede): rosto de frente, nitidez, enquadramento e remoção de fundo.
# Critérios do Marcos: foto mais atual possível, rosto de frente, fundo removido por inteiro e recorte limpo
# (cabeça e ombros, sem resto de fundo). Usado por tools/fotos/v3.py; também roda sozinho para testar:
#   python3 tools/fotos/v3_proc.py foto1.jpg foto2.jpg ...   → grava <nome>_v3.webp ao lado e imprime a avaliação
# Rosto: YuNet (OpenCV, modelos/face_detection_yunet_2023mar.onnx, licença MIT). Fundo: rembg com o BiRefNet-portrait.
import os, sys
import cv2, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
YUNET = os.path.join(HERE, 'modelos', 'face_detection_yunet_2023mar.onnx')
LADO = 384          # tamanho final do .webp (quadrado, transparente)
_det = None; _seg = None
def rostos(img):
    """Lista de rostos [(x, y, w, h, olho_d, olho_e, nariz, boca_d, boca_e, conf)] em ordem de tamanho."""
    global _det
    h, w = img.shape[:2]; k = min(1.0, 1600 / max(h, w))
    im = cv2.resize(img, (int(w * k), int(h * k))) if k < 1 else img
    if _det is None: _det = cv2.FaceDetectorYN.create(YUNET, '', (320, 320), 0.7, 0.3, 50)
    _det.setInputSize((im.shape[1], im.shape[0]))
    _, f = _det.detect(im)
    if f is None: return []
    out = []
    for r in f:
        v = r[:14] / k
        out.append({'box': v[:4], 'od': v[4:6], 'oe': v[6:8], 'na': v[8:10], 'bd': v[10:12], 'be': v[12:14], 'c': float(r[14])})
    return sorted(out, key=lambda r: -r['box'][2])
def avalia(img):
    """Avalia o rosto principal. Devolve dict com 'ok' e o motivo quando reprova."""
    fs = rostos(img)
    if not fs: return {'ok': False, 'motivo': 'sem rosto'}
    r = fs[0]; x, y, w, h = r['box']
    if r['c'] < 0.75: return {'ok': False, 'motivo': 'rosto incerto'}
    if w < 110: return {'ok': False, 'motivo': f'rosto pequeno ({int(w)} px)'}
    od, oe, na = r['od'], r['oe'], r['na']
    dist = np.hypot(*(oe - od))
    if dist < 1: return {'ok': False, 'motivo': 'olhos'}
    meio = (od + oe) / 2
    giro = abs(na[0] - meio[0]) / dist                      # 0 = de frente; ~0.5 = perfil
    incl = abs(np.degrees(np.arctan2(oe[1] - od[1], oe[0] - od[0])))
    incl = min(incl, 180 - incl)
    if giro > 0.22: return {'ok': False, 'motivo': f'rosto virado ({giro:.2f})'}
    if incl > 14: return {'ok': False, 'motivo': f'cabeça inclinada ({incl:.0f}°)'}
    # outro rosto grande perto: foto em grupo, o recorte pegaria a outra pessoa
    for o in fs[1:]:
        ox, oy, ow, oh = o['box']
        if ow > 0.45 * w and abs((ox + ow / 2) - (x + w / 2)) < 2.2 * w: return {'ok': False, 'motivo': 'outra pessoa ao lado'}
    g = cv2.cvtColor(img[int(max(0, y)):int(y + h), int(max(0, x)):int(x + w)], cv2.COLOR_BGR2GRAY)
    if g.size == 0: return {'ok': False, 'motivo': 'rosto fora da imagem'}
    nit = cv2.Laplacian(cv2.resize(g, (160, int(160 * h / w))), cv2.CV_64F).var()
    if nit < 55: return {'ok': False, 'motivo': f'foto borrada ({nit:.0f})'}
    nota = min(w, 400) / 400 * 40 + min(nit, 600) / 600 * 30 + (1 - giro / 0.22) * 20 + (1 - incl / 14) * 10
    return {'ok': True, 'r': r, 'giro': round(float(giro), 3), 'incl': round(float(incl), 1), 'nit': int(nit), 'tam': int(w), 'nota': round(float(nota), 1)}
def enquadra(img, a):
    """Recorte quadrado de cabeça e ombros: rosto no centro, olhos a 38% da altura, rosto = 31% da largura."""
    H, W = img.shape[:2]; r = a['r']; x, y, w, h = r['box']
    lado = w / 0.31; cx = x + w / 2; olhos = (r['od'][1] + r['oe'][1]) / 2
    x0, y0 = cx - lado / 2, olhos - 0.38 * lado
    if y - 0.22 * h < 0: return None                       # a própria foto corta o alto da cabeça
    # se não couber dos lados ou embaixo, completa com transparente (o fundo sai mesmo); o rosto fica no lugar
    pad = int(lado)
    big = cv2.copyMakeBorder(img, pad, pad, pad, pad, cv2.BORDER_REPLICATE)
    c = big[int(y0) + pad:int(y0 + lado) + pad, int(x0) + pad:int(x0 + lado) + pad]
    falta = np.zeros(c.shape[:2], np.uint8)                # 255 onde não havia imagem
    yy, xx = np.mgrid[0:c.shape[0], 0:c.shape[1]]
    falta[(yy + y0 < 0) | (yy + y0 >= H) | (xx + x0 < 0) | (xx + x0 >= W)] = 255
    if falta[int(.3 * lado):].mean() / 255 > 0.30: return None  # falta muito corpo (foto fechada demais)
    return c, falta
def tira_fundo(crop, falta):
    global _seg
    from rembg import new_session, remove
    if _seg is None:
        import onnxruntime as ort
        o = ort.SessionOptions(); o.enable_cpu_mem_arena = False   # sem isso a memória cresce a cada foto
        _seg = new_session(os.environ.get('V3_MODELO', 'birefnet-portrait'), sess_opts=o)
    im = Image.fromarray(cv2.cvtColor(crop, cv2.COLOR_BGR2RGB))
    m = np.asarray(remove(im, session=_seg, only_mask=True)).astype(np.float32) / 255
    m[falta > 0] = 0
    # só a pessoa do meio: maior pedaço ligado ao centro do rosto; somem ilhas e restos de fundo
    b = (m > 0.5).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(b, 8)
    if n <= 1: return None
    cy, cx = int(0.45 * b.shape[0]), b.shape[1] // 2
    alvo = lab[cy, cx] or (1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])))
    keep = (lab == alvo).astype(np.uint8)
    keep = cv2.morphologyEx(keep, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    zona = cv2.dilate(keep, np.ones((9, 9), np.uint8))
    m = m * zona
    m[m < 0.08] = 0; m[m > 0.94] = 1
    # cor das bordas: puxa a cor de dentro da pessoa para não sobrar halo do fundo
    rgb = np.asarray(im).astype(np.float32)
    solido = (m > 0.9).astype(np.float32)
    blur_c = cv2.GaussianBlur(rgb * solido[..., None], (0, 0), 3); blur_w = cv2.GaussianBlur(solido, (0, 0), 3)[..., None]
    dentro = np.where(blur_w > 1e-3, blur_c / np.maximum(blur_w, 1e-3), rgb)
    borda = ((m > 0) & (m < 0.9))[..., None]
    rgb = np.where(borda, dentro, rgb)
    return np.dstack([rgb, m * 255]).clip(0, 255).astype(np.uint8)
def confere(rgba):
    """Reprova máscara estranha: rosto comido, pessoa pequena demais, cabeça cortada no alto, fundo sobrando nas laterais."""
    a = rgba[..., 3].astype(np.float32) / 255; L = a.shape[0]
    cob = a.mean()
    rosto = a[int(.30 * L):int(.52 * L), int(.42 * L):int(.58 * L)].mean()
    topo = a[:int(.03 * L)].mean()
    base = a[int(.94 * L):].mean()
    lados = (a[:int(.5 * L), :int(.04 * L)].mean() + a[:int(.5 * L), -int(.04 * L):].mean()) / 2
    if rosto < 0.97: return 'máscara comeu o rosto'
    if not 0.22 < cob < 0.80: return f'máscara estranha ({cob:.2f})'
    if topo > 0.12: return 'cabeça cortada no alto'
    if base < 0.25: return 'sem ombros'
    if lados > 0.10: return 'sobra de fundo nas laterais'
    return None
def processa(img):
    """img BGR → (rgba LADO×LADO, avaliação) ou (None, avaliação com motivo)."""
    a = avalia(img)
    if not a['ok']: return None, a
    e = enquadra(img, a)
    if e is None: a.update(ok=False, motivo='não cabe cabeça e ombros'); return None, a
    rgba = tira_fundo(*e)
    if rgba is None: a.update(ok=False, motivo='fundo não saiu'); return None, a
    rgba = np.asarray(Image.fromarray(rgba, 'RGBA').resize((LADO, LADO), Image.LANCZOS))
    erro = confere(rgba)
    if erro: a.update(ok=False, motivo=erro); return None, a
    return rgba, a
def grava(rgba, destino):
    Image.fromarray(rgba, 'RGBA').save(destino, 'WEBP', quality=86, method=6)
if __name__ == '__main__':
    for f in sys.argv[1:]:
        img = cv2.imread(f)
        if img is None: print(f, 'não abriu'); continue
        rgba, a = processa(img)
        if rgba is not None: grava(rgba, os.path.splitext(f)[0] + '_v3.webp')
        print(os.path.basename(f), 'OK' if rgba is not None else 'REPROVADA: ' + a.get('motivo', ''), {k: a[k] for k in ('giro', 'incl', 'nit', 'tam', 'nota') if k in a}, flush=True)
