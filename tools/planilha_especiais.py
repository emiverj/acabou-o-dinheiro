# Planilha dos especiais (apelido, emoji e habilidade de cada carta especial), para ver e editar.
#
#   python3 tools/planilha_especiais.py exportar   → gera tools/especiais.xlsx a partir de tools/especiais.json
#   python3 tools/planilha_especiais.py importar   → lê tools/especiais.xlsx, grava tools/especiais.json e aplica nas bases
#
# Na planilha, edite só as colunas Apelido, Emoji e Habilidade (a lista de habilidades vem pronta no menu da célula).
# Sem apelido, a carta mostra a habilidade em destaque (o emoji é ignorado). Sem apelido e sem habilidade, a carta deixa de ser especial. Para dar especial a uma carta nova, acrescente uma linha
# com Chave no formato "Nome|Clube" (Europa/Brasileirão) ou "Nome|Seleção-ou-Clube|Ano" (Copa/Libertadores).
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

def exportar():
    E = json.load(open(FJSON, encoding='utf-8')); H = habilidades(); nome = {h[0]: f'{h[2]} {h[1]}' for h in H}
    wb = Workbook(); ws = wb.active; ws.title = 'Especiais'
    cab = ['Modo', 'Jogador', 'Time', 'Ano', 'Nota', 'Posição', 'Apelido', 'Emoji', 'Habilidade', 'Chave (não mexer)']
    ws.append(cab)
    vistos = set()
    for modo, f, var, ver in BASES:
        for p in sorted(load(f, var), key=lambda p: (-p['o'], p['n'])):
            k = f"{p['n']}|{p['t']}" + (f"|{p['y']}" if ver else '')
            if k not in E or k in vistos: continue
            vistos.add(k); e = E[k]
            ws.append([modo, p['n'], p['t'], p.get('y') or '', p['o'], POS.get(p['p'], p['p']), e.get('x', ''), e.get('xi', ''), nome.get(e.get('h'), ''), k])
    for k, e in E.items():  # especiais cuja carta não está em nenhuma base (nome ou clube mudou)
        if k not in vistos: ws.append(['(sem carta)', k.split('|')[0], k.split('|')[1], '', '', '', e.get('x', ''), e.get('xi', ''), nome.get(e.get('h'), ''), k])
    # aparência e menu de habilidades
    for c in ws[1]: c.font = Font(bold=True, color='FFFFFF'); c.fill = PatternFill('solid', fgColor='1F3A5F')
    for col, w in zip('ABCDEFGHIJ', [14, 26, 22, 7, 7, 9, 24, 8, 20, 40]): ws.column_dimensions[col].width = w
    for row in ws.iter_rows(min_row=2):
        for c in row[6:9]: c.fill = PatternFill('solid', fgColor='FFF4CC')
        row[7].alignment = Alignment(horizontal='center')
        row[9].font = Font(color='888888')
    ws.freeze_panes = 'C2'; ws.auto_filter.ref = ws.dimensions
    lista = wb.create_sheet('Habilidades'); lista.append(['Habilidade', 'O que faz no jogo'])
    for c in lista[1]: c.font = Font(bold=True)
    for h in H: lista.append([f'{h[2]} {h[1]}', h[3]])
    lista.column_dimensions['A'].width = 22; lista.column_dimensions['B'].width = 90
    dv = DataValidation(type='list', formula1=f"=Habilidades!$A$2:$A${len(H) + 1}", allow_blank=True)
    ws.add_data_validation(dv); dv.add(f'I2:I{ws.max_row + 200}')
    wb.save(FXLSX); print('planilha:', os.path.relpath(FXLSX, ROOT), '·', ws.max_row - 1, 'especiais')

def importar():
    H = habilidades(); por_nome = {}
    for hid, n, i, _ in H: por_nome[f'{i} {n}'.lower()] = hid; por_nome[n.lower()] = hid; por_nome[hid] = hid
    ws = load_workbook(FXLSX, data_only=True)['Especiais']
    E = {}; avisos = []
    for r in ws.iter_rows(min_row=2, values_only=True):
        if not r or not r[9]: continue
        k, x, xi, h = str(r[9]).strip(), str(r[6] or '').strip().strip('"“”'), str(r[7] or '').strip(), str(r[8] or '').strip()
        hid = por_nome.get(h.lower()) if h else None
        if h and not hid: avisos.append(f'habilidade desconhecida "{h}" em {k}')
        if not x and not hid: continue  # sem apelido e sem habilidade: a carta deixa de ser especial
        E[k] = ({'x': x, 'xi': xi or '★'} if x else {}) | ({'h': hid} if hid else {})
    open(FJSON, 'w', encoding='utf-8').write(json.dumps(E, ensure_ascii=False, indent=0))
    print('especiais.json:', len(E), 'especiais'); [print('  aviso:', a) for a in avisos]
    import importlib.util as u
    sp = u.spec_from_file_location('ae', os.path.join(ROOT, 'tools', 'apply_especiais.py')); m = u.module_from_spec(sp); sp.loader.exec_module(m); m.run()

if __name__ == '__main__':
    {'exportar': exportar, 'importar': importar}.get(sys.argv[1] if len(sys.argv) > 1 else '', lambda: print(__doc__ or 'use: exportar | importar'))()
