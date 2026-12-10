# Planilha dos apelidos e habilidades: todas as cartas dos quatro modos, uma aba por modo.
#
#   python3 tools/planilha_especiais.py exportar            → gera tools/especiais.xlsx a partir das bases e de tools/especiais.json
#   python3 tools/planilha_especiais.py importar [arquivo]  → lê a planilha, grava tools/especiais.json, aplica nas bases e reexporta
#
# Na planilha, edite só as colunas amarelas: Apelido e Habilidade (a lista de habilidades vem pronta no menu da célula).
# Apagar o apelido tira o apelido; apagar os dois tira o especial. A coluna Observação avisa quem está na faixa de especial
# sem habilidade. O emoji antigo (xi) não aparece mais no site e é mantido sozinho.
import json, os, re, sys
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FJSON = os.path.join(ROOT, 'tools', 'especiais.json')
FXLSX = os.path.join(ROOT, 'tools', 'especiais.xlsx')
BASES = [('Europa', 'players.js', 'PLAYERS', 0), ('Brasileirão', 'players_br.js', 'PLAYERS_BR', 0),
         ('Copa do Mundo', 'players_copa.js', 'PLAYERS_COPA', 1), ('Libertadores', 'players_liberta.js', 'PLAYERS_LIBERTA', 1)]
POS = {'GK': 'GOL', 'CB': 'ZAG', 'LB': 'LE', 'RB': 'LD', 'LWB': 'ALE', 'RWB': 'ALD', 'CDM': 'VOL', 'CM': 'MC', 'CAM': 'MEI', 'LM': 'ME', 'RM': 'MD',
       'LW': 'PE', 'RW': 'PD', 'ST': 'ATA', 'CF': 'SA'}

def load(f, var):
    s = open(os.path.join(ROOT, f), encoding='utf-8').read(); i = s.index(var + ' = ') + len(var) + 3
    return json.loads(s[i:s.rindex(']') + 1])

def habilidades():
    # lê o catálogo HAB direto do engine.js (id, nome, ícone, descrição)
    src = open(os.path.join(ROOT, 'engine.js'), encoding='utf-8').read()
    bloco = src[src.index('export const HAB = {'):]; bloco = bloco[:bloco.index('\n};')]
    return [(m[0], m[1], m[2], m[3]) for m in re.findall(r"(\w+): \{ n: '([^']+)', i: '([^']+)', d: '([^']+)'", bloco)]

def specials():
    # corte de especial de cada modo (special no MODES do db.js)
    src = open(os.path.join(ROOT, 'db.js'), encoding='utf-8').read()
    return {m: int(v) for m, v in re.findall(r"^  (\w+): \{ name:.*?special: (\d+)", src, re.M)}

MODO_ID = {'Europa': 'europa', 'Brasileirão': 'brasileirao', 'Copa do Mundo': 'copa', 'Libertadores': 'libertadores'}
CAB = ['Jogador', 'Time', 'Ano', 'OVR', 'Posição', 'Apelido', 'Habilidade', 'Observação', 'Chave (não mexer)']
AMARELO, CINZA = PatternFill('solid', fgColor='FFF4CC'), PatternFill('solid', fgColor='EEF1F6')

def exportar():
    E = json.load(open(FJSON, encoding='utf-8')); H = habilidades(); nome = {h[0]: h[1] for h in H}; SP = specials()
    wb = Workbook(); wb.remove(wb.active); vistos = set(); tot = com = 0
    for modo, f, var, ver in BASES:
        ws = wb.create_sheet(modo); ws.append(CAB); corte = SP.get(MODO_ID[modo], 999)
        for p in sorted(load(f, var), key=lambda p: (-p['o'], p['n'], p.get('y') or 0)):
            k = f"{p['n']}|{p['t']}" + (f"|{p['y']}" if ver else '')
            e = E.get(k, {}); vistos.add(k); tot += 1; com += bool(e.get('x'))
            obs = 'Faixa de especial: precisa de habilidade' if p['o'] >= corte and not e.get('h') else ('Faixa de especial' if p['o'] >= corte else '')
            ws.append([p['n'], p['t'], p.get('y') or '', p['o'], POS.get(p['p'], p['p']), e.get('x', ''), nome.get(e.get('h'), ''), obs, k])
            if e.get('x'):
                for c in ws[ws.max_row][:5]: c.font = Font(bold=True)
        estilo(ws, len(H))
    sobra = [(k, e) for k, e in E.items() if k not in vistos]
    if sobra:  # especiais cuja carta não está em nenhuma base (nome ou clube mudou): ficam guardados
        ws = wb.create_sheet('Sem carta'); ws.append(CAB)
        for k, e in sobra: ws.append([k.split('|')[0], k.split('|')[1], k.split('|')[2] if k.count('|') > 1 else '', '', '', e.get('x', ''), nome.get(e.get('h'), ''), 'Carta não encontrada nas bases', k])
        estilo(ws, len(H))
    lista = wb.create_sheet('Habilidades'); lista.append(['Habilidade', 'O que faz no jogo'])
    for c in lista[1]: c.font = Font(bold=True)
    for h in H: lista.append([h[1], h[3]])
    lista.column_dimensions['A'].width = 20; lista.column_dimensions['B'].width = 90
    wb.save(FXLSX); print('planilha:', os.path.relpath(FXLSX, ROOT), '·', tot, 'cartas ·', com, 'com apelido')

def estilo(ws, nh):
    for c in ws[1]: c.font = Font(bold=True, color='FFFFFF'); c.fill = PatternFill('solid', fgColor='1F3A5F')
    for col, w in zip('ABCDEFGHI', [28, 24, 7, 6, 9, 26, 18, 36, 40]): ws.column_dimensions[col].width = w
    for row in ws.iter_rows(min_row=2):
        row[5].fill = AMARELO; row[6].fill = AMARELO
        row[3].alignment = row[2].alignment = row[4].alignment = Alignment(horizontal='center')
        if row[7].value and 'precisa' in str(row[7].value): row[7].font = Font(color='B42318', bold=True)
        else: row[7].font = Font(color='667085')
        row[8].font = Font(color='999999')
    ws.column_dimensions['I'].hidden = True
    ws.freeze_panes = 'B2'; ws.auto_filter.ref = ws.dimensions
    dv = DataValidation(type='list', formula1=f"=Habilidades!$A$2:$A${nh + 1}", allow_blank=True)
    ws.add_data_validation(dv); dv.add(f'G2:G{ws.max_row + 200}')

def importar(arq=None):
    H = habilidades(); por_nome = {}
    for hid, n, i, _ in H: por_nome[f'{i} {n}'.lower()] = hid; por_nome[n.lower()] = hid; por_nome[hid] = hid
    velho = json.load(open(FJSON, encoding='utf-8'))
    wb = load_workbook(arq or FXLSX, data_only=True)
    E, avisos, apl = {}, [], {}
    for ws in wb.worksheets:
        if ws.title == 'Habilidades': continue
        cab = [str(c.value or '').strip() for c in ws[1]]
        if 'Chave (não mexer)' not in cab or 'Apelido' not in cab: continue
        ik, ix, ih = cab.index('Chave (não mexer)'), cab.index('Apelido'), cab.index('Habilidade')
        for r in ws.iter_rows(min_row=2, values_only=True):
            if not r or not r[ik]: continue
            k, x, h = str(r[ik]).strip(), str(r[ix] or '').strip().strip('"“”'), str(r[ih] or '').strip()
            hid = por_nome.get(h.lower()) if h else None
            if h and not hid: avisos.append(f'habilidade desconhecida "{h}" em {k}')
            if not x and not hid: continue  # sem apelido e sem habilidade: a carta deixa de ser especial
            e = ({'x': x, 'xi': velho.get(k, {}).get('xi') or '★'} if x else {}) | ({'h': hid} if hid else {})
            if k in E and E[k] != e: avisos.append(f'{k} aparece com valores diferentes em duas abas (ficou o da aba {ws.title})')
            E[k] = e
            apl.setdefault(k.split('|')[0], set()).add(x or '(sem apelido)')
    for n, xs in apl.items():  # só conta cartas que têm especial; '(sem apelido)' entra quando a carta tem só habilidade
        if len(xs - {'(sem apelido)'}) and len(xs) > 1: avisos.append(f'{n} tem apelidos diferentes entre versões/modos: {", ".join(sorted(xs))}')
    mud = sorted(k for k in set(E) | set(velho) if E.get(k) != velho.get(k))
    E = {k: E[k] for k in [k for k in velho if k in E] + [k for k in E if k not in velho]}  # mantém a ordem do arquivo
    open(FJSON, 'w', encoding='utf-8').write(json.dumps(E, ensure_ascii=False, indent=0))
    print('especiais.json:', len(E), 'especiais ·', len(mud), 'mudanças')
    for k in mud: print('  ', k, ':', velho.get(k), '→', E.get(k))
    [print('  aviso:', a) for a in avisos]
    import importlib.util as u
    sp = u.spec_from_file_location('ae', os.path.join(ROOT, 'tools', 'apply_especiais.py')); m = u.module_from_spec(sp); sp.loader.exec_module(m); m.run()
    exportar()

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'exportar': exportar()
    elif cmd == 'importar': importar(sys.argv[2] if len(sys.argv) > 2 else None)
    else: print('use: exportar | importar [arquivo]')
