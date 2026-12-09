# Fotos v2, contexto: a foto da carta tem de ser do jogador EM JOGO ou se preparando para entrar em campo
# (uniforme, aquecimento, treino), nunca de terno, entrevista, evento ou roupa casual.
# Para cada QID da lista (fotos reprovadas na revisão visual), procura candidatas na categoria da Commons e em até
# 3 subcategorias, ordena pelo nome do arquivo (partida, "vs", competição, treino) e descarta evento, entrevista,
# prêmio etc.; lendas (cartas só até 2014) só com foto datada da época de jogador. Grava até 4 recortes por pessoa
# em cache/contexto/<QID>_<n>.png e a lista em contexto.json. A escolha final é visual (escolhe.py do revisor).
# Uso: python3 tools/fotos/contexto.py lista.json [--exportar]   (lista de QIDs; retoma de onde parou)
import html, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import recorte as R
I = R.I
P = {}
for k, v in I.items():
    m = k.split('|')[0]; ano = 2026 if m in ('europa', 'brasileirao') else int(k.rsplit('|', 1)[1])
    d = P.setdefault(v['q'], {'cat': v['cat'], 'img': v['img'], 'nasc': v['y'], 'fim': 0, 'ini': 9999})
    d['fim'] = max(d['fim'], ano); d['ini'] = min(d['ini'], ano)
BOM = re.compile(r'\bvs?\b\.?|versus|match|game|spiel|gegen|contre|contra|partid|jogo|derb|cl[aá]sico|final|friendly|amistos|qualif|'
                 r'league|liga|cup|copa|coupe|pokal|serie|brasileir|libertadores|sudamericana|champions|euro|world|mundial|'
                 r'training|treino|entrenamiento|warm|aquecimento|celebrat|goal|gol\b|\bfc\b|\bsc\b|\bcf\b|national|selecci|sele[cç][aã]o|'
                 r'\d{1,2}[-_ ]\d{1,2}\b|\bvs\b', re.I)
MAU = re.compile(r'press|conference|coletiva|rueda|pressekonf|konferenz|award|gala|pr[eê]mi|ceremon|cerim|event|visit|meeting|reuni|'
                 r'interview|entrevist|signing|assinatura|apresenta|presentation|launch|lan[cç]amento|wedding|concert|festival|'
                 r'coach|trainer|t[eé]cnico|entrenador|manager|\btv\b|studio|est[uú]dio|parliament|minist|embass|book|livro|charity|'
                 r'premiere|red carpet|fashion|portrait of|retrato|mayor|prefeit|president|presidente|ambassador|embaixador|'
                 r'commentat|pundit|tribuna|homenag|tribute|inaugura|museum|museu|exhibit|expo|forum|summit|congress|school|escola|'
                 r'hospital|campaign|campanha|poster|cartaz|stamp|cromo|album|álbum|autograph|selfie|fan\b|fans|torcedor', re.I)
def ano_de(meta, f):
    dt = re.sub(r'<[^>]+>', '', html.unescape(((meta or {}).get('DateTimeOriginal') or {}).get('value', '')))
    m = re.findall(r'(?<!\d)(1[89]\d\d|20[0-2]\d)(?!\d)', dt) or re.findall(r'(?<!\d)(19[0-9]\d|20[0-2]\d)(?!\d)', f)
    return int(m[0]) if m else None
def info(titulos):
    out = {}
    for i in range(0, len(titulos), 50):
        d = R.api(action='query', prop='imageinfo', iiprop='extmetadata', iiextmetadatafilter='DateTimeOriginal|ImageDescription',
                  titles='|'.join('File:' + t for t in titulos[i:i + 50]))
        if not d: continue
        nm = {n['to']: n['from'] for n in d['query'].get('normalized', [])}
        for pg in d['query']['pages']:
            em = (pg.get('imageinfo') or [{}])[0].get('extmetadata'); em = em if isinstance(em, dict) else {}
            t = nm.get(pg['title'], pg['title'])[5:]
            desc = re.sub(r'<[^>]+>', ' ', html.unescape((em.get('ImageDescription') or {}).get('value', '')))[:400]
            out[t] = (ano_de(em, t), desc)
    return out
def membros(cat, tipo):
    import time; time.sleep(6)
    d = R.api(host='commons.wikimedia.org', action='query', list='categorymembers', cmtitle='Category:' + cat, cmtype=tipo, cmlimit=80)
    return [m['title'].split(':', 1)[1] for m in (d or {}).get('query', {}).get('categorymembers', [])]
OUTD = os.path.join(R.CACHE, 'contexto'); os.makedirs(OUTD, exist_ok=True)
# --exportar: grava também uma cópia JPEG versionada (contexto_cortes/) para a revisão em outra máquina
EXP = os.path.join(R.HERE, 'contexto_cortes') if '--exportar' in sys.argv else None
if EXP: os.makedirs(EXP, exist_ok=True)
FO = os.path.join(R.HERE, 'contexto.json'); OUT = json.load(open(FO, encoding='utf-8')) if os.path.exists(FO) else {}
ALVO = json.load(open(sys.argv[1], encoding='utf-8'))
for n, q in enumerate(ALVO):
    if q in OUT or q not in P: continue
    d = P[q]; lend = d['fim'] <= 2014
    lim0 = (d['nasc'] or d['ini'] - 28) + 16; lim1 = d['fim'] + 3 if lend else 2100
    atual = (R.ESC.get(q) or {}).get('f'); rej = set(R.REJ.get(q, [])) | {atual, (R.ESC.get(q) or {}).get('antes')}
    fs = ([d['img']] if d['img'] else [])
    if d['cat']:
        fs += membros(d['cat'], 'file')
        subs = [s for s in membros(d['cat'], 'subcat') if not MAU.search(s)]
        subs.sort(key=lambda s: -bool(BOM.search(s)))
        for s in subs[:3]: fs += membros(s, 'file')[:40]
    fs = [f for f in dict.fromkeys(fs) if f not in rej and not R.RUIM.search(f) and not MAU.search(f)]
    meta = info(fs[:120])
    cand = []
    for f in fs[:120]:
        y, desc = meta.get(f, (None, ''))
        if MAU.search(desc): continue
        if y and not (lim0 <= y <= lim1): continue
        if lend and not y: continue
        cand.append((-(2 * bool(BOM.search(f)) + bool(BOM.search(desc))), f, y))
    cand.sort()
    achou = []
    for _, f, y in cand[:3]:
        img = R.baixa(R.thumbs([f], 500)[f]['thumburl'])
        if img is None: continue
        a = R.avalia(img)
        if a and a['box'][2] < 110 and max(img.shape[:2]) >= 500:  # rosto pequeno (foto de jogo): versão maior
            img2 = R.baixa(R.thumbs([f], 1280)[f]['thumburl']); a2 = R.avalia(img2) if img2 is not None else None
            if a2: img, a = img2, a2
        if not a or a['box'][2] < 90 or a['nit'] < 25: continue
        c = R.recorta(img, a)
        if c is None: continue
        k = len(achou); R.cv2.imwrite(os.path.join(OUTD, f'{q}_{k}.png'), c)
        if EXP: R.cv2.imwrite(os.path.join(EXP, f'{q}_{k}.jpg'), c, [R.cv2.IMWRITE_JPEG_QUALITY, 88])
        achou.append({'f': f, 'y': y, 's': round(min(a['box'][2], 260) / 260 * 50 + min(a['nit'], 400) / 400 * 15 + (25 if a['olhos'] >= 2 else 8 if a['olhos'] else 0), 1)})
        if len(achou) == 4: break
    OUT[q] = achou
    json.dump(OUT, open(FO, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print(n + 1, '/', len(ALVO), q, len(achou), flush=True)
print('fim')
