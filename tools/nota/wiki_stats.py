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
    t = t.strip().replace('\u2013', '-').replace('–', '-')
    m = re.fullmatch(r'(\d+)\s*(?:\+\s*(\d+)|\((\d+)\))?', t)
    if not m: return None
    return int(m.group(1)) + int(m.group(2) or m.group(3) or 0)
def parse(page):
    soup = BeautifulSoup(page, 'lxml'); out = {}
    for sec in soup.find_all('section'):
        h = sec.find(['h2', 'h3'])
        if not h or 'statistic' not in h.get_text().lower() and 'appearances' not in h.get_text().lower(): continue
        for tb in sec.find_all('table'):
            head = ' '.join(th.get_text(' ') for th in tb.find_all('th')[:40]).lower()
            if not re.search(r'apps|appearances|goals|total', head): continue
            total = 'total' in head
            for tr in tb.find_all('tr'):
                tds = tr.find_all(['td', 'th'])
                links = [a for td in tds for a in td.find_all('a') if a.get('title') and not a.find('img') and len(a.get_text(strip=True)) > 2]
                if not links: continue
                nome = links[0].get_text(strip=True)
                nums = [n for n in (cell_num(td.get_text(' ', strip=True)) for td in tds) if n is not None]
                if len(nums) < 3: continue
                nums = nums[1:] if nums[0] <= 99 and len(nums) % 2 == 1 else nums  # tira o número da camisa
                if len(nums) < 2: continue
                apps, gols = (nums[-2], nums[-1]) if total else (sum(nums[0::2]), sum(nums[1::2]))
                if apps > 80 or gols > 80: continue
                k = norm(nome)
                if k not in out or out[k]['jogos'] < apps: out[k] = {'nome': nome, 'jogos': apps, 'gols': gols}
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
        n = norm(p['n']); cand = tab.get(n) or next((v for k, v in tab.items() if n and (n in k or k in n or n.split()[-1] == k.split()[-1])), None)
        if cand: res[f"{p['n']}|{c}"] = {'jogos': cand['jogos'], 'gols': cand['gols'], 'jogos_clube': jc, 'wiki': cand['nome']}
    print(f'{c}: {len(tab)} jogadores na página', flush=True)
json.dump(res, open(os.path.join(HERE, 'wiki_stats.json'), 'w'), ensure_ascii=False, indent=0)
print('encontrados', len(res), 'de', len(P), '| clubes sem página/tabela:', [c for c, n in status.items() if not n])
