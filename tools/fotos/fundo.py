# Fotos v2, passo 3: tira o fundo dos recortes (tools/fotos/cache/cortes/<QID>.png) com o rembg (modelo isnet-general-use)
# e grava img/fotos/<QID>.webp (256 px, com transparência), para a foto ficar "solta" sobre a carta.
# Se a máscara sair estranha, tenta o modelo de pessoas (u2net_human_seg); se ainda assim falhar, NÃO grava
# (regra do Marcos: foto com fundo aparente não entra; o jogador fica com a camisa e a foto deve ser revista).
# Uso: python3 tools/fotos/fundo.py [QID ...]   (sem argumentos: só os que ainda não têm .webp)
import json, os, sys
import cv2, numpy as np
from rembg import new_session, remove
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.join(ROOT, 'tools', 'fotos'); CORTES = os.path.join(HERE, 'cache', 'cortes'); OUT = os.path.join(ROOT, 'img', 'fotos')
ESC = json.load(open(os.path.join(HERE, 'escolhidas.json'), encoding='utf-8'))
S = new_session('isnet-general-use'); S2 = None
alvo = sys.argv[1:] or [q for q, v in ESC.items() if v and not os.path.exists(os.path.join(OUT, q + '.webp'))]
for i, q in enumerate(alvo):
    src = os.path.join(CORTES, q + '.png')
    if not os.path.exists(src): continue
    im = Image.open(src).convert('RGB')
    out = remove(im, session=S, alpha_matting=True, alpha_matting_foreground_threshold=240, alpha_matting_background_threshold=15, alpha_matting_erode_size=8)
    a = np.asarray(out)[:, :, 3] / 255.0
    r = a.shape[0] / 256  # rosto no meio do recorte: buraco ali = máscara comeu o rosto
    ruim = lambda a: not (0.18 < a.mean() < 0.85) or a[-20:].mean() < 0.15 or a[int(90 * r):int(150 * r), int(100 * r):int(156 * r)].mean() < 0.85
    if ruim(a):  # máscara duvidosa: tenta o modelo de pessoas
        S2 = S2 or new_session('u2net_human_seg')
        out = remove(im, session=S2); a = np.asarray(out)[:, :, 3] / 255.0
        if ruim(a): print('sem recorte limpo:', q, flush=True); continue
    out.resize((256, 256), Image.LANCZOS).save(os.path.join(OUT, q + '.webp'), 'WEBP', quality=84, method=6)
    if (i + 1) % 50 == 0: print(i + 1, '/', len(alvo), flush=True)
print('fim', len(alvo))
