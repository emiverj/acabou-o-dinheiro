# Créditos das fotos: busca autor e licença de cada arquivo da Wikimedia Commons usado nas bases (campo "ft" = QID;
# o arquivo de origem de cada QID está em tools/fotos/escolhidas.json)
# e gera creditos.html (página linkada no rodapé). Cache em tools/fotos/creditos.json.
# Uso: python3 tools/fotos/creditos.py  (rode depois de tools/apply_especiais.py)
import html, json, os, re, time, urllib.parse, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FC = os.path.join(ROOT, 'tools', 'fotos', 'creditos.json')
UA = {'User-Agent': 'AcabouODinheiroData/1.0 (https://github.com/emiverj/acabou-o-dinheiro)'}
def load(f, var):
    s = open(os.path.join(ROOT, f), encoding='utf-8').read(); i = s.index(var + ' = ') + len(var) + 3
    return json.loads(s[i:s.rindex(']') + 1])
ESC = json.load(open(os.path.join(ROOT, 'tools', 'fotos', 'escolhidas.json'), encoding='utf-8'))  # QID -> arquivo da Commons
usos = {}
for f, v, modo in (('players.js', 'PLAYERS', 'Europa'), ('players_br.js', 'PLAYERS_BR', 'Brasileirão'), ('players_copa.js', 'PLAYERS_COPA', 'Copa do Mundo'), ('players_liberta.js', 'PLAYERS_LIBERTA', 'Libertadores')):
    for p in load(f, v):
        arq = (ESC.get(p.get('ft')) or {}).get('f') if p.get('ft') else None
        if arq: usos.setdefault(arq, {}).setdefault(p['n'], set()).add(modo)
C = json.load(open(FC, encoding='utf-8')) if os.path.exists(FC) else {}
falta = [f for f in usos if f not in C]
txt = lambda h: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', h or ''))).strip()
for i in range(0, len(falta), 50):
    lote = falta[i:i + 50]
    q = urllib.parse.urlencode({'action': 'query', 'format': 'json', 'formatversion': 2, 'prop': 'imageinfo', 'iiprop': 'extmetadata',
                                'iiextmetadatafilter': 'Artist|LicenseShortName|LicenseUrl', 'titles': '|'.join('File:' + f for f in lote)})
    for t in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request('https://en.wikipedia.org/w/api.php', data=q.encode(), headers=UA), timeout=60) as r: d = json.load(r); break
        except Exception as e: print('tentativa', t + 1, e); time.sleep(5 + 10 * t)
    norm = {n['to']: n['from'] for n in d['query'].get('normalized', [])}
    for pg in d['query']['pages']:
        m = (pg.get('imageinfo') or [{}])[0].get('extmetadata', {})
        nome = norm.get(pg['title'], pg['title'])[5:]
        C[nome] = {'a': txt(m.get('Artist', {}).get('value'))[:140] or 'autor não informado', 'l': m.get('LicenseShortName', {}).get('value', ''), 'u': m.get('LicenseUrl', {}).get('value', '')}
    print(min(i + 50, len(falta)), '/', len(falta), flush=True); time.sleep(1)
    json.dump(C, open(FC, 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
json.dump(C, open(FC, 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
e = html.escape
linhas = []
for f in sorted(usos, key=lambda f: sorted(usos[f])[0].lower()):
    c = C.get(f, {}); quem = ', '.join(f"{n} ({', '.join(sorted(m))})" for n, m in sorted(usos[f].items()))
    lic = f'<a href="{e(c["u"])}" rel="noopener" target="_blank">{e(c["l"])}</a>' if c.get('u') else e(c.get('l', ''))
    linhas.append(f'<li><b>{e(quem)}</b> · <a href="https://commons.wikimedia.org/wiki/File:{e(urllib.parse.quote(f.replace(" ", "_")))}" rel="noopener" target="_blank">{e(f)}</a> · {e(c.get("a", ""))} · {lic}</li>')
open(os.path.join(ROOT, 'creditos.html'), 'w', encoding='utf-8').write(f'''<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Créditos das fotos · Acabou o dinheiro?</title>
<style>:root{{color-scheme:light dark}}body{{font:15px/1.5 system-ui,sans-serif;max-width:900px;margin:0 auto;padding:24px 16px;background:#0f1512;color:#eae6d8}}
a{{color:#8fd8ff}}li{{margin:4px 0;overflow-wrap:anywhere}}h1{{font-size:24px}}@media (prefers-color-scheme:light){{body{{background:#fbfaf5;color:#1b1f1c}}a{{color:#1f57d6}}}}</style></head>
<body><p><a href="/">← Voltar ao jogo</a></p><h1>Créditos das fotos</h1>
<p>As fotos dos jogadores vêm da <a href="https://commons.wikimedia.org" target="_blank" rel="noopener">Wikimedia Commons</a>, ligadas a cada jogador pela Wikidata, e são usadas conforme a licença de cada arquivo (autor e licença abaixo). Clique no nome do arquivo para ver a página original. As fotos são exibidas recortadas (cabeça e ombros) e sem o fundo; as versões recortadas seguem a mesma licença do original. {len(usos)} arquivos.</p>
<ul>
{chr(10).join(linhas)}
</ul></body></html>
''')
print('creditos.html com', len(usos), 'arquivos')
