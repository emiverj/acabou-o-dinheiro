# Fotos v2, lendas: quem só tem cartas de 2014 para trás deve aparecer com foto DA ÉPOCA de jogador, não de hoje.
# Para cada lenda cuja foto escolhida é de depois da carreira (ou sem data), procura na categoria da Commons uma foto
# datada entre os 15 anos de idade e 3 anos depois da última carta (data da foto pela Commons ou ano no nome do arquivo),
# com rosto de frente. Achou: troca o recorte (cache/cortes/<QID>.png) e marca "era" em escolhidas.json
# (a foto antiga fica em "antes", para voltar se a nova for reprovada). Não achou: mantém a atual e marca "_era_<QID>".
# O tom retrô vem depois, no site (filtro #retro do index.html, cartas com rt:1 gravado pelo apply_especiais.py).
# Uso: python3 tools/fotos/lendas.py   (depois: fundo.py <QIDs trocados>, apply_especiais.py, creditos.py)
import html, json, os, re, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import recorte as R
ESC, I = R.ESC, R.I
P = {}
for k, v in I.items():
    m = k.split('|')[0]; ano = 2026 if m in ('europa', 'brasileirao') else int(k.rsplit('|', 1)[1])
    d = P.setdefault(v['q'], {'cat': v['cat'], 'img': v['img'], 'nasc': v['y'], 'fim': 0, 'ini': 9999})
    d['fim'] = max(d['fim'], ano); d['ini'] = min(d['ini'], ano)
LEND = {q: d for q, d in P.items() if d['fim'] <= 2014}
def ano_de(meta, f):
    dt = re.sub(r'<[^>]+>', '', html.unescape(((meta or {}).get('DateTimeOriginal') or {}).get('value', '')))
    m = re.findall(r'(?<!\d)(1[89]\d\d|20[0-2]\d)(?!\d)', dt) or re.findall(r'(?<!\d)(19[0-9]\d|20[0-2]\d)(?!\d)', f)
    return int(m[0]) if m else None
def info(titulos):  # data das fotos pela API da Wikipédia (rápida), em lotes de 50
    out = {}
    for i in range(0, len(titulos), 50):
        d = R.api(action='query', prop='imageinfo', iiprop='extmetadata', iiextmetadatafilter='DateTimeOriginal', titles='|'.join('File:' + t for t in titulos[i:i + 50]))
        if not d: continue
        nm = {n['to']: n['from'] for n in d['query'].get('normalized', [])}
        for pg in d['query']['pages']:
            em = (pg.get('imageinfo') or [{}])[0].get('extmetadata'); t = nm.get(pg['title'], pg['title'])[5:]
            out[t] = ano_de(em if isinstance(em, dict) else {}, t)
    return out
alvo = [q for q, d in sorted(LEND.items()) if ESC.get(q) and not ESC[q].get('era') and not ESC.get('_era_' + q)]
datas = info([ESC[q]['f'] for q in alvo])
feitos = trocados = 0
for q in alvo:
    d = LEND[q]; lim0 = (d['nasc'] or d['ini'] - 28) + 15; lim1 = d['fim'] + 3
    y = datas.get(ESC[q]['f'])
    if y and lim0 <= y <= lim1: ESC[q]['era'] = 1; continue  # a foto atual já é da época
    cands = [f for f in ([d['img']] if d['img'] else []) + (R.categoria(d['cat']) if d['cat'] else []) if not R.RUIM.search(f) and f not in set(R.REJ.get(q, []))]
    cands = list(dict.fromkeys(cands))[:40]
    dd = info(cands); boa = [f for f in cands if dd.get(f) and lim0 <= dd[f] <= lim1]
    melhor = None
    for f in boa[:12]:
        ii = R.thumbs([f], 500)[f]; img = R.baixa(ii['thumburl'])
        if img is None: continue
        a = R.avalia(img)
        if not a or a['box'][2] < 70 or a['nit'] < 30 or a['olhos'] < 1: continue
        s = min(a['box'][2], 260) / 260 * 50 + min(a['nit'], 400) / 400 * 15 + (25 if a['olhos'] >= 2 else 8)
        c = R.recorta(img, a)
        if c is not None and (not melhor or s > melhor[0]): melhor = (s, f, c)
    if melhor and melhor[0] >= 40:
        R.cv2.imwrite(os.path.join(R.CORTES, q + '.png'), melhor[2])
        ESC[q] = {'f': melhor[1], 's': round(melhor[0], 1), 'era': 1, 'antes': ESC[q]['f']}; trocados += 1
        print('trocou', q, melhor[1], dd[melhor[1]], flush=True)
    else: ESC['_era_' + q] = 1
    feitos += 1
    if feitos % 5 == 0:
        json.dump(ESC, open(R.FE, 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
        print(feitos, '/', len(alvo), '· trocadas', trocados, flush=True)
json.dump(ESC, open(R.FE, 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
print('fim · lendas', len(alvo), '· trocadas', trocados)
