# Busca na Wikipédia (páginas "2026–27 <clube> season") os jogos e gols de cada jogador da base Europa na temporada atual.
# Uso: python3 tools/nota/wiki_stats.py  → tools/nota/wiki_stats.json  {"Nome|Clube": {"jogos": n, "gols": n, "jogos_clube": n}}
import json, os, re, sys, time, unicodedata, urllib.parse, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); HERE = os.path.join(ROOT, 'tools', 'nota')
SEASON = '2026–27'
UA = {'User-Agent': 'AcabouODinheiroData/1.0 (https://github.com/emiverj/acabou-o-dinheiro)'}
WIKI = {'Real Madrid': 'Real Madrid CF', 'FC Barcelona': 'FC Barcelona', 'PSG': 'Paris Saint-Germain FC', 'Atlético de Madrid': 'Atlético Madrid', 'Bayern de Munique': 'FC Bayern Munich',
 'Manchester City': 'Manchester City F.C.', 'Arsenal': 'Arsenal F.C.', 'Liverpool': 'Liverpool F.C.', 'Manchester United': 'Manchester United F.C.', 'Inter': 'Inter Milan',
 'Borussia Dortmund': 'Borussia Dortmund', 'Tottenham': 'Tottenham Hotspur F.C.', 'SSC Napoli': 'SSC Napoli', 'AS Roma': 'AS Roma', 'Fenerbahçe': 'Fenerbahçe S.K.', 'Chelsea': 'Chelsea F.C.',
 'Nottingham Forest': 'Nottingham Forest F.C.', 'Newcastle': 'Newcastle United F.C.', 'Milan': 'AC Milan', 'Juventus': 'Juventus FC', 'Athletic Club': 'Athletic Bilbao', 'Aston Villa': 'Aston Villa F.C.',
 'RB Leipzig': 'RB Leipzig', 'FC Porto': 'FC Porto', 'Everton': 'Everton F.C.', 'Sunderland': 'Sunderland A.F.C.', 'VfB Stuttgart': 'VfB Stuttgart', 'Real Betis': 'Real Betis', 'Sporting CP': 'Sporting CP',
 'Crystal Palace': 'Crystal Palace F.C.', 'Villarreal CF': 'Villarreal CF', 'Atalanta': 'Atalanta BC', 'Galatasaray': 'Galatasaray S.K. (football)', 'Bayer Leverkusen': 'Bayer 04 Leverkusen', 'Como': 'Como 1907',
 'Beşiktaş': 'Beşiktaş J.K.', 'Lyon': 'Olympique Lyonnais', 'SL Benfica': 'S.L. Benfica', 'RC Lens': 'RC Lens', 'Brentford': 'Brentford F.C.', 'Stade Rennais FC': 'Stade Rennais FC', 'Brighton': 'Brighton & Hove Albion F.C.',
 'Club Brugge': 'Club Brugge KV', 'TSG Hoffenheim': 'TSG 1899 Hoffenheim', 'Real Sociedad': 'Real Sociedad', 'Fiorentina': 'ACF Fiorentina', 'Olympiacos FC': 'Olympiacos F.C.', 'PSV': 'PSV Eindhoven',
 'Rayo Vallecano': 'Rayo Vallecano', 'Lecce': 'US Lecce', 'Ipswich Town': 'Ipswich Town F.C.', 'SC Freiburg': 'SC Freiburg', 'Bologna': 'Bologna FC 1909', 'SS Lazio': 'SS Lazio', 'Eintracht Frankfurt': 'Eintracht Frankfurt',
 'Sassuolo': 'US Sassuolo Calcio', 'CA Osasuna': 'CA Osasuna', 'Deportivo La Coruña': 'Deportivo de La Coruña', 'AS Monaco': 'AS Monaco FC', 'AFC Bournemouth': 'AFC Bournemouth', '1. FSV Mainz 05': '1. FSV Mainz 05',
 'Leeds United': 'Leeds United F.C.', 'Celta': 'RC Celta de Vigo', 'Inter Miami': 'Inter Miami CF', 'Al-Nassr': 'Al-Nassr FC', 'Al-Hilal': 'Al-Hilal SFC', 'Al-Jazira': 'Al Jazira Club', 'Al-Sadd': 'Al Sadd SC'}
def norm(s): return re.sub(r'[^a-z ]', '', unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().lower()).strip()
def load(f, var):
    s = open(os.path.join(ROOT, f), encoding='utf-8').read(); i = s.index(var + ' = ') + len(var) + 3
    return json.loads(s[i:s.rindex(']') + 1])
def raw(title):
    url = 'https://en.wikipedia.org/w/index.php?' + urllib.parse.urlencode({'title': title, 'action': 'raw', 'redirect': 'yes'})
    for t in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r: return r.read().decode('utf-8')
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            time.sleep(5 + 10 * t)
        except Exception: time.sleep(5 + 10 * t)
    return None
# lê as tabelas renderizadas (HTML) da seção de estatísticas: vale para qualquer formato de tabela
from bs4 import BeautifulSoup
CACHE = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'acabou_wiki_cache')
def html(title):
    os.makedirs(CACHE, exist_ok=True); fc = os.path.join(CACHE, re.sub(r'[^\w]+', '_', title) + '.html')
    if os.path.exists(fc): return open(fc, encoding='utf-8').read() or None
    page = html_net(title); open(fc, 'w', encoding='utf-8').write(page or ''); time.sleep(1.5); return page
def html_net(title):
    url = 'https://en.wikipedia.org/api/rest_v1/page/html/' + urllib.parse.quote(title.replace(' ', '_'))
    for t in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r: return r.read().decode('utf-8')
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            time.sleep(5 + 10 * t)
        except Exception: time.sleep(5 + 10 * t)
    return None
def cell_num(t):
    t = re.sub(r'\[[^\]]*\]', '', t).strip()
    m = re.fullmatch(r'(\d+)\s*(?:\+\s*(\d+)|\((\d+)\))?', t)
    return int(m.group(1)) + int(m.group(2) or m.group(3) or 0) if m else None
def grade(rows):
    # expande rowspan/colspan: devolve a matriz de textos de cada linha, coluna a coluna
    G, pend = [], {}
    for tr in rows:
        linha, col, cells = [], 0, tr.find_all(['td', 'th'], recursive=False)
        it = iter(cells)
        while True:
            if col in pend:
                txt, n = pend[col]; linha.append(txt); pend[col] = (txt, n - 1)
                if n - 1 == 0: del pend[col]
                col += 1; continue
            c = next(it, None)
            if c is None: break
            txt = c.get_text(' ', strip=True)
            if c.name == 'th': txt = (txt + ' ' + ' '.join(i.get('alt', '') for i in c.find_all('img'))).strip()  # cabeçalhos com emoji (👕 jogos, ⚽ gols)
            cs = int(c.get('colspan', 1) or 1); rs = int(c.get('rowspan', 1) or 1)
            for k in range(cs):
                linha.append(txt)
                if rs > 1: pend[col + k] = (txt, rs - 1)
            col += cs
        while col in pend:
            txt, n = pend[col]; linha.append(txt); pend[col] = (txt, n - 1)
            if n - 1 == 0: del pend[col]
            col += 1
        G.append((linha, all(c.name == 'th' for c in cells)))
    return G
def parse(page):
    # junta, por jogador, os jogos (tabelas de aparições) e os gols (tabelas de artilharia ou colunas de gols)
    soup = BeautifulSoup(page, 'lxml'); J, Gl, nomes = {}, {}, {}
    def put(D, nome, v):
        k = norm(nome)
        if k and k not in D: D[k] = v; nomes[k] = nome  # vale a primeira tabela da seção (a geral); as seguintes só completam
    for sec in soup.find_all('section'):
        h = sec.find(['h2', 'h3'])
        if not h or not re.search(r'statistic|appearance', h.get_text().lower()): continue
        for tb in sec.find_all('table'):
            prev = tb.find_previous(['h2', 'h3', 'h4']); kind = (prev.get_text(' ', strip=True).lower() if prev else '')
            body = tb.find('tbody') or tb
            G = grade(body.find_all('tr', recursive=False))
            head = [l for l, th in G[:4] if th]
            if not head: continue
            ncol = max(len(l) for l in head)
            lab = [' '.join(dict.fromkeys(l[i] for l in head if i < len(l))).lower() for i in range(ncol)]
            pc = next((i for i, l in enumerate(lab) if re.search(r'player|name', l)), None)
            if pc is None: continue
            ap = [i for i, l in enumerate(lab) if re.search(r'\bapps?\b|appearances|👕|\bgp\b|\bmp\b|matches played', l)]
            gl = [i for i, l in enumerate(lab) if re.search(r'\bgoals?\b(?! against)|⚽|\bgls\b', l)]
            tot = [i for i, l in enumerate(lab) if re.search(r'\btotal\b', l) and 'career' not in l and '%' not in l]
            if not ap and not gl:  # tabela sem rótulo de jogos/gols: decide pelo título da seção e usa a coluna de total
                if not tot: continue
                if 'appearance' in kind or 'squad stat' in kind: ap = tot[:1]
                elif 'goal' in kind and 'goalkeep' not in kind and 'clean' not in kind: gl = tot[:1]
                else: continue
                tot_ap, tot_gl = ap, gl
            else:
                tot_ap = [i for i in ap if i in tot]; tot_gl = [i for i in gl if i in tot]
            for linha, th in G:
                if th or len(linha) <= max(ap + gl + [pc]): continue
                nome = re.sub(r'[*^†‡§#]+|\(.*?\)', '', linha[pc]).strip()
                if len(nome) < 3 or nome.lower().startswith('total') or re.fullmatch(r'[\d\s]+', nome): continue
                num = lambda idx: [cell_num(linha[i]) or 0 for i in idx]
                if ap:
                    A = num(tot_ap or ap); apps = A[0] if tot_ap else sum(A)
                    if apps <= 70: put(J, nome, apps)
                if gl:
                    g = num(tot_gl or gl); gols = g[0] if tot_gl else sum(g)
                    if gols <= 70: put(Gl, nome, gols)
    out = {}
    for k, apps in J.items():
        gols = Gl.get(k, 0)
        if gols <= apps * 2 + 2: out[k] = {'nome': nomes[k], 'jogos': apps, 'gols': gols}
    return out
P = load('players.js', 'PLAYERS'); clubes = sorted({p['t'] for p in P})
res, status = {}, {}
for c in clubes:
    w = WIKI.get(c); txt = html(f'{SEASON} {w} season') if w else None
    tab = parse(txt) if txt else {}
    status[c] = len(tab)
    if not tab: continue
    jc = max(v['jogos'] for v in tab.values())  # jogos do clube ≈ quem mais jogou (aproximação)
    for p in [p for p in P if p['t'] == c]:
        n = norm(p['n'])
        cand = tab.get(n) or next((v for k, v in tab.items() if len(n) > 4 and (n in k or k in n)), None) \
            or next((v for k, v in tab.items() if len(n.split()) > 1 and len(k.split()) > 1 and n.split()[-1] == k.split()[-1] and n[0] == k[0]), None)
        if cand: res[f"{p['n']}|{c}"] = {'jogos': cand['jogos'], 'gols': cand['gols'], 'jogos_clube': jc, 'wiki': cand['nome']}
    print(f'{c}: {len(tab)} jogadores na página', flush=True)
json.dump(res, open(os.path.join(HERE, 'wiki_stats.json'), 'w'), ensure_ascii=False, indent=0)
print('encontrados', len(res), 'de', len(P), '| clubes sem página/tabela:', [c for c, n in status.items() if not n])
