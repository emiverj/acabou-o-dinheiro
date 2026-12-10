# Fotos v3: refaz as fotos das cartas com os critérios do Marcos (dez/2026):
#   1. a foto mais atual possível (jogador em atividade: a mais recente; lenda: a mais recente da época de jogador)
#   2. fundo removido por inteiro (nunca grava foto com fundo)
#   3. rosto de frente (sem perfil, sem cabeça inclinada, sem outra pessoa colada)
#   4. recorte limpo de cabeça e ombros, sem resto de fundo
# Duas etapas, porque a Wikimedia bloqueia downloads da nuvem e a remoção de fundo precisa de ~8 GB de memória:
#   python tools/fotos/v3.py busca [modos]   (computador do Marcos) identidade que falta, lista as fotos da Commons da
#       mais nova para a mais velha, baixa, confere o rosto e grava até 2 recortes por pessoa em tools/fotos/v3_cortes/
#       (<QID>_<n>.webp, 640 px; transparente onde a foto não alcança) e a lista em tools/fotos/v3_busca.json.
#       Retoma de onde parou. modos: europa,brasileirao,copa,libertadores (padrão: todos, nessa ordem).
#   python tools/fotos/v3.py repesca [modos] (computador do Marcos) refaz quem ficou sem recorte, baixando o original
#       quando o rosto sai pequeno na miniatura.
#   python3 tools/fotos/v3.py fundo           (nuvem) tira o fundo dos recortes (BiRefNet-portrait), confere a máscara,
#       grava img/fotos/<QID>.webp (384 px) e escolhidas.json, e monta folhas de revisão em cache/v3_revisao/.
#       Quem fica sem foto boa perde a foto antiga (carta com camisa) e vai para v3_sem_foto.json.
#   Foto antiga só sai sem substituta quando o Marcos a reprovou (v3_reprovadas.json); nos outros casos fica a antiga.
#   Fotos aprovadas pelo Marcos (tools/fotos/v3_aprovadas.json) ficam como estão: busca e fundo pulam essas pessoas.
import json, os, re, sys, time, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
FB = os.path.join(HERE, 'v3_busca.json'); CORTES = os.path.join(HERE, 'v3_cortes')
MODOS = ['europa', 'brasileirao', 'copa', 'libertadores']
BASES = {'europa': ('players.js', 'PLAYERS'), 'brasileirao': ('players_br.js', 'PLAYERS_BR'), 'copa': ('players_copa.js', 'PLAYERS_COPA'), 'libertadores': ('players_liberta.js', 'PLAYERS_LIBERTA')}
def load(f, var):
    s = open(os.path.join(ROOT, f), encoding='utf-8').read(); i = s.index(var + ' = ') + len(var) + 3
    return json.loads(s[i:s.rindex(']') + 1])
def jload(f, d): return json.load(open(f, encoding='utf-8')) if os.path.exists(f) else d
def jsave(o, f): json.dump(o, open(f + '.tmp', 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True); os.replace(f + '.tmp', f)
def chave(m, p): return f"{m}|{p['n']}|{p['t']}" if m in ('europa', 'brasileirao') else (f"copa|{p['n']}|{p['y']}" if m == 'copa' else f"libertadores|{p['n']}|{p['t']}|{p['y']}")
def aprovadas(): return set(jload(os.path.join(HERE, 'v3_aprovadas.json'), {}).get('q', []))  # o Marcos aprovou: não mexer
def reprovadas(): return set(jload(os.path.join(HERE, 'v3_reprovadas.json'), []))  # foto antiga reprovada pelo Marcos: sai mesmo sem substituta
def pessoas(modos):
    """QID → dados da pessoa (categoria, foto principal, nascimento, primeira e última carta, se é lenda), na ordem dos modos."""
    I = jload(os.path.join(HERE, 'ident.json'), {}); P = {}
    for m in modos:
        for p in load(*BASES[m]):
            v = I.get(chave(m, p))
            if not v: continue
            ano = 2026 if m in ('europa', 'brasileirao') else p['y']
            d = P.setdefault(v['q'], {'cat': v.get('cat'), 'img': v.get('img'), 'nasc': v.get('y'), 'ini': ano, 'fim': ano, 'nome': p['n'], 'modo': m})
            d['ini'] = min(d['ini'], ano); d['fim'] = max(d['fim'], ano)
    for d in P.values(): d['lenda'] = d['fim'] <= 2014
    return P

# ---------------------------------------------------------------- identidade de quem ainda não tem QID (Europa e Brasileirão)
NOME_COMPLETO = {'Fermín': 'Fermín López', 'Grimaldo': 'Alejandro Grimaldo', 'Zubimendi': 'Martín Zubimendi', 'Oyarzabal': 'Mikel Oyarzabal',
                 'Éderson': 'Éderson (footballer, born 1999)', 'Anguissa': 'André-Frank Zambo Anguissa', 'Giuliano': 'Giuliano Simeone',
                 'Balde': 'Alejandro Balde', 'Moleiro': 'Alberto Moleiro', 'Murillo': 'Murillo (footballer, born 2002)', 'Palhinha': 'João Palhinha',
                 'Vivian': 'Dani Vivian', 'Fornals': 'Pablo Fornals', 'Pubill': 'Marc Pubill', 'Abde': 'Abde Ezzalzouli', 'Kim Min Jae': 'Kim Min-jae'}
def identidade(R, modos):
    import unicodedata
    norm = lambda s: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().lower())
    src = open(os.path.join(HERE, 'fotos.py'), encoding='utf-8').read()
    ALIAS = eval(src[src.index('ALIAS = ') + 8: src.index('}', src.index('ALIAS = ')) + 1])
    FI = os.path.join(HERE, 'ident.json'); I = jload(FI, {}); novos = 0
    for m in [m for m in modos if m in ('europa', 'brasileirao')]:
        falta = [p for p in load(*BASES[m]) if chave(m, p) not in I]
        print(f'identidade {m}: {len(falta)} sem QID', flush=True)
        for p in falta:
            s = R.api(host='www.wikidata.org', action='wbsearchentities', search=NOME_COMPLETO.get(p['n'], p['n']), language='en', limit=8, type='item') or {}
            ids = [x['id'] for x in s.get('search', [])]
            if not ids: print('  não achei', p['n'], flush=True); continue
            e = (R.api(host='www.wikidata.org', action='wbgetentities', ids='|'.join(ids), props='claims') or {}).get('entities', {})
            val = lambda c, k: (c.get(k) or [{}])[0].get('mainsnak', {}).get('datavalue', {}).get('value')
            ok = []
            for q, d in e.items():
                c = d.get('claims', {})
                if not any(x['mainsnak'].get('datavalue', {}).get('value', {}).get('id') == 'Q937857' for x in c.get('P106', [])): continue
                b = (val(c, 'P569') or {}).get('time', ''); y = int(b[1:5]) if b else None
                if not y or y < 1982: continue
                ok.append((q, y, val(c, 'P18'), val(c, 'P373'), [x['mainsnak'].get('datavalue', {}).get('value', {}).get('id') for x in c.get('P54', [])]))
            if not ok: print('  sem jogador compatível', p['n'], flush=True); continue
            if len(ok) > 1:  # mais de um: fica com quem tem o clube da carta
                lab = (R.api(host='www.wikidata.org', action='wbgetentities', ids='|'.join(sorted({t for o in ok for t in o[4] if t})[:50]), props='labels', languages='en') or {}).get('entities', {})
                alvo = ALIAS.get(p['t'], norm(p['t']))
                ok = [o for o in ok if any(alvo in norm(lab.get(t, {}).get('labels', {}).get('en', {}).get('value', '')) for t in o[4])] or ok[:0]
                if len(ok) != 1: print('  ambíguo', p['n'], flush=True); continue
            q, y, img, cat, _ = ok[0]
            I[chave(m, p)] = {'q': q, 'img': img, 'cat': cat, 'y': y}; novos += 1
            print('  achei', p['n'], q, flush=True); time.sleep(1)
        jsave(I, FI)
    print('identidades novas:', novos, flush=True)

# ---------------------------------------------------------------- busca e recorte (computador do Marcos)
BOM = re.compile(r'\bvs?\b\.?|versus|match|game|spiel|partid|jogo|derb|final|friendly|amistos|qualif|league|liga|cup|copa|coupe|pokal|serie|'
                 r'champions|euro|world|mundial|training|treino|warm|celebrat|goal|national|selecci|sele[cç][aã]o', re.I)
MAU = re.compile(r'press|conference|coletiva|pressekonf|award|gala|pr[eê]mi|ceremon|event|visit|meeting|interview|entrevist|signing|'
                 r'presentation|launch|wedding|concert|festival|coach|t[eé]cnico|manager|\btv\b|studio|parliament|minist|embass|book|charity|'
                 r'premiere|fashion|mayor|president|ambassador|commentat|pundit|homenag|tribute|museum|exhibit|forum|summit|school|hospital|'
                 r'campaign|poster|stamp|cromo|album|autograph|selfie|\bfans?\b|torcedor|statue|estatua|mural|grafit|\bcard\b|sticker|figurinha|'
                 r'team photo|squad|logo|signature|trophy|flag|\bkit\b|jersey|\.svg$|\.gif$|\.pdf$|\.tiff?$|\.ogv|\.webm', re.I)
ANO = re.compile(r'(?<!\d)(19[3-9]\d|20[0-2]\d)(?!\d)')
def ano_de(meta, f):
    import html
    dt = re.sub(r'<[^>]+>', '', html.unescape(((meta or {}).get('DateTimeOriginal') or {}).get('value', '')))
    m = ANO.findall(dt) or ANO.findall(f)
    return int(m[0]) if m else None
def membros(R, cat, tipo, n):
    time.sleep(2)
    d = R.api(host='commons.wikimedia.org', action='query', list='categorymembers', cmtitle='Category:' + cat, cmtype=tipo, cmlimit=n,
              **({'cmsort': 'timestamp', 'cmdir': 'desc'} if tipo == 'file' else {}))
    ns = 6 if tipo == 'file' else 14
    return [m['title'].split(':', 1)[-1] for m in (d or {}).get('query', {}).get('categorymembers', []) if m.get('ns') == ns]
def info(R, fs):
    out = {}
    for i in range(0, len(fs), 50):
        d = R.api(host='commons.wikimedia.org', action='query', prop='imageinfo', iiprop='size|url|extmetadata', iiextmetadatafilter='DateTimeOriginal',
                  titles='|'.join('File:' + t for t in fs[i:i + 50]))
        if not d: continue
        nm = {n['to']: n['from'] for n in d['query'].get('normalized', [])}
        for pg in d['query']['pages']:
            ii = (pg.get('imageinfo') or [{}])[0]; t = nm.get(pg['title'], pg['title'])[5:]
            em = ii.get('extmetadata'); em = em if isinstance(em, dict) else {}
            out[t] = {'y': ano_de(em, t), 'w': ii.get('width', 0), 'h': ii.get('height', 0), 'url': ii.get('url')}
    return out
def candidatas(R, d):
    fs = [d['img']] if d['img'] else []
    if d['cat']:
        fs += membros(R, d['cat'], 'file', 200)
        subs = [s for s in membros(R, d['cat'], 'subcat', 100) if not MAU.search(s)]
        anos = lambda s: max([int(a) for a in ANO.findall(s)] or [0])
        for s in [s for s in subs if not anos(s) and re.search(r'by (year|season|date)|per year', s, re.I)][:2]:
            subs += [t for t in membros(R, s, 'subcat', 100) if not MAU.search(t)]   # "X by year" → "X in 2025"
        subs.sort(key=lambda s: (-anos(s), -bool(BOM.search(s))))
        for s in subs[:4]: fs += membros(R, s, 'file', 60)
    fs = [f for f in dict.fromkeys(fs) if f and not MAU.search(f)]
    meta = info(R, fs[:250])
    if fs and not meta: return None                          # a Wikimedia não respondeu: tenta de novo depois
    lim0 = (d['nasc'] or d['ini'] - 28) + 16; lim1 = d['fim'] + 3 if d['lenda'] else 2100
    cand = []
    for f in fs[:250]:
        m = meta.get(f)
        if not m or min(m['w'], m['h']) < 700: continue
        y = m['y']
        if y and not lim0 <= y <= lim1: continue
        if d['lenda'] and not y: continue
        cand.append((-(y or 0), -bool(BOM.search(f)), f, m))
    cand.sort(key=lambda c: c[:2])
    return [(f, m) for _, _, f, m in cand]
def baixa_img(R, f, m, original=False):
    import hashlib
    if (original or m['w'] <= 1600) and m.get('url'): url = m['url']
    else:
        n = f.replace(' ', '_'); h = hashlib.md5(n.encode()).hexdigest(); q = urllib.parse.quote(n)
        url = f'https://upload.wikimedia.org/wikipedia/commons/thumb/{h[0]}/{h[:2]}/{q}/1280px-{q}' + ('.png' if n.lower().endswith(('.tif', '.tiff')) else '')
    return R.baixa(url)
def busca(modos):
    import recorte as R, v3_proc as V, cv2, numpy as np
    identidade(R, modos)
    P = pessoas(modos); B = jload(FB, {}); os.makedirs(CORTES, exist_ok=True)
    A = aprovadas(); fila = [q for q in P if q not in B and q not in A]
    print(f'{len(P)} pessoas, {len(fila)} para buscar', flush=True)
    for n, q in enumerate(fila):
        d = P[q]; achou = []; motivos = []; baixadas = 0
        cs = candidatas(R, d)
        if cs is None: print(n + 1, '/', len(fila), q, d['nome'], '· Wikimedia não respondeu, fica para a próxima', flush=True); continue
        for f, m in cs:
            if baixadas >= 14 or len(achou) >= 2: break
            if achou and (m['y'] or 0) < (achou[0]['y'] or 0): break   # só a foto mais nova que preste
            img = baixa_img(R, f, m); baixadas += 1
            if img is None: motivos.append('download falhou'); continue
            a = V.avalia(img)
            if not a['ok'] and a['motivo'].startswith('rosto pequeno') and m['w'] > 1900:
                img2 = baixa_img(R, f, m, original=True); baixadas += 1   # foto de jogo: no original o rosto é 3 a 4 vezes maior
                if img2 is not None: img = img2; a = V.avalia(img)
            if not a['ok']: motivos.append(a['motivo']); continue
            e = V.enquadra(img, a)
            if e is None: motivos.append('não cabe cabeça e ombros'); continue
            c, falta = e
            rgba = np.dstack([cv2.cvtColor(c, cv2.COLOR_BGR2RGB), 255 - falta])
            from PIL import Image
            Image.fromarray(rgba, 'RGBA').resize((640, 640), Image.LANCZOS).save(os.path.join(CORTES, f'{q}_{len(achou)}.webp'), 'WEBP', quality=88)
            achou.append({'f': f, 'y': m['y'], 'nota': a['nota'], 'giro': a['giro'], 'tam': a['tam']})
        if R.FALHAS and not achou: R.FALHAS.clear(); print(n + 1, '/', len(fila), q, d['nome'], '· download barrado, fica para a próxima', flush=True); continue
        R.FALHAS.clear()
        B[q] = {'nome': d['nome'], 'modo': d['modo'], 'c': achou, 'sem': sorted(set(motivos))[:6] if not achou else []}
        jsave(B, FB)
        print(n + 1, '/', len(fila), q, d['nome'], '·', f"{len(achou)} recorte(s), {achou[0]['y']}" if achou else 'nenhuma foto boa', flush=True)
    print('fim', flush=True)

# ---------------------------------------------------------------- fundo, escolha e revisão (nuvem)
def fundo():
    import v3_proc as V, numpy as np
    from PIL import Image, ImageDraw, ImageFont
    B = jload(FB, {}); FE = os.path.join(HERE, 'escolhidas.json'); E = jload(FE, {})
    FS = os.path.join(HERE, 'v3_sem_foto.json'); SEM = jload(FS, {})
    OUT = os.path.join(ROOT, 'img', 'fotos'); REV = os.path.join(HERE, 'cache', 'v3_revisao'); os.makedirs(REV, exist_ok=True)
    feitos = []; A = aprovadas(); RP = reprovadas()
    for n, (q, b) in enumerate(sorted(B.items(), key=lambda kv: (MODOS.index(kv[1]['modo']), kv[1]['nome']))):
        if (E.get(q) or {}).get('v3') or q in SEM or q in A: continue
        ok = None; mot = list(b['sem'])
        for i, c in enumerate(b['c']):
            fn = os.path.join(CORTES, f'{q}_{i}.webp')
            if not os.path.exists(fn): continue
            im = np.asarray(Image.open(fn).convert('RGBA')); falta = (im[..., 3] < 128).astype(np.uint8) * 255
            rgba = V.tira_fundo(np.ascontiguousarray(im[..., 2::-1]), falta)
            if rgba is None: mot.append('fundo não saiu'); continue
            rgba = np.asarray(Image.fromarray(rgba, 'RGBA').resize((V.LADO, V.LADO), Image.LANCZOS))
            erro = V.confere(rgba)
            if erro: mot.append(erro); continue
            ok = (c, rgba); break
        if ok:
            c, rgba = ok; V.grava(rgba, os.path.join(OUT, q + '.webp'))
            E[q] = {'f': c['f'], 's': c['nota'], 'y': c['y'], 'v3': 1}; SEM.pop(q, None); feitos.append(q)
        elif q in RP or not os.path.exists(os.path.join(OUT, q + '.webp')):
            if os.path.exists(os.path.join(OUT, q + '.webp')): os.remove(os.path.join(OUT, q + '.webp'))
            E[q] = None; SEM[q] = {'nome': b['nome'], 'modo': b['modo'], 'motivos': sorted(set(mot))}
        if (n + 1) % 20 == 0: jsave(E, FE); jsave(SEM, FS); print(n + 1, '/', len(B), flush=True)
    jsave(E, FE); jsave(SEM, FS)
    # folhas de revisão: cada foto nova sobre fundo escuro e sobre magenta (resto de fundo aparece na hora)
    try: F = ImageFont.truetype('DejaVuSans.ttf', 15)
    except OSError: F = ImageFont.load_default(16)
    for s in range(0, len(feitos), 40):
        W = Image.new('RGB', (8 * 260, 5 * 150), 'white'); dr = ImageDraw.Draw(W)
        for i, q in enumerate(feitos[s:s + 40]):
            a = Image.open(os.path.join(OUT, q + '.webp')).convert('RGBA').resize((120, 120))
            x, y = (i % 8) * 260, (i // 8) * 150
            for j, cor in enumerate([(20, 30, 70), (255, 0, 255)]):
                bg = Image.new('RGBA', (120, 120), cor + (255,)); bg.alpha_composite(a); W.paste(bg.convert('RGB'), (x + j * 124, y + 22))
            dr.text((x + 2, y + 2), f"{B[q]['nome'][:22]} {E[q]['y'] or ''}", fill='black', font=F)
        W.save(os.path.join(REV, f'rev_{s // 40:03d}.jpg'), quality=85)
    print('fotos novas:', len(feitos), '| sem foto boa:', len(SEM), flush=True)
if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    modos = sys.argv[2].split(',') if len(sys.argv) > 2 else MODOS
    if cmd == 'busca': busca(modos)
    elif cmd == 'repesca':  # refaz quem ficou sem recorte (com download do original quando o rosto sai pequeno)
        B = jload(FB, {}); jsave({q: v for q, v in B.items() if v['c']}, FB); busca(modos)
    elif cmd == 'fundo': fundo()
    else: print(__doc__ or 'uso: v3.py busca [modos] | v3.py fundo')
