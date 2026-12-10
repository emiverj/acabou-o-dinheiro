# Planilha dos OVR: todas as cartas dos quatro modos, para o Marcos atualizar as notas.
#
#   python3 tools/planilha_ovr.py exportar   → gera tools/ovr.xlsx (uma aba por modo, com o OVR atual de cada carta)
#   python3 tools/planilha_ovr.py importar   → lê tools/ovr.xlsx, grava as notas novas em tools/ajustes_marcos.json e aplica nas bases
#
# Na planilha, preencha só a coluna amarela "OVR novo" (deixe em branco quem não muda). A coluna "Chave" identifica a carta:
# não mexa nela. As notas importadas valem por cima de qualquer gerador (nota.py, build_js.py, build.py, rescale.py).
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
XLSX = os.path.join(HERE, 'ovr.xlsx'); AJ = os.path.join(HERE, 'ajustes_marcos.json')
MODOS = [('europa', 'Europa', 'players.js', 'PLAYERS', False), ('brasileirao', 'Brasileirão', 'players_br.js', 'PLAYERS_BR', False),
         ('copa', 'Copa do Mundo', 'players_copa.js', 'PLAYERS_COPA', True), ('libertadores', 'Libertadores', 'players_liberta.js', 'PLAYERS_LIBERTA', True)]
POS = {'GK': 'GOL', 'CB': 'ZAG', 'RB': 'LD', 'LB': 'LE', 'RWB': 'ALD', 'LWB': 'ALE', 'CDM': 'VOL', 'CM': 'MC', 'CAM': 'MEI', 'RM': 'MD', 'LM': 'ME',
       'RW': 'PD', 'LW': 'PE', 'CF': 'SA', 'ST': 'ATA'}

NOMES_COR = {'silver': 'Prata', 'gold': 'Ouro', 'elite': 'Especial', 'verde': 'Verdinha', 'bronze': 'Bronze', 'ouro-escuro': 'Ouro escuro',
             'ouro-esp': 'Ouro especial', 'icone': 'Ícone', 'prime': 'Ícone prime'}
def cores():
    """Faixas de cor de cada modo, lidas do MODES no db.js (a mesma regra do site)."""
    import re
    s = open(os.path.join(ROOT, 'db.js'), encoding='utf-8').read()
    return {m: json.loads(c.replace("'", '"')) for m, c in re.findall(r"(\w+): \{ name:.*?cores: (\[\[.*?\]\])", s)}
def cor(C, modo, o): return NOMES_COR.get(next(c for m, c in C[modo] if o >= m), '')

def load(f, var):
    s = open(os.path.join(ROOT, f), encoding='utf-8').read(); i = s.index(var + ' = ') + len(var) + 3
    return json.loads(s[i:s.rindex(']') + 1])

def cartas(modo, f, var, copa, aj):
    """Cartas da base com a chave original (a mesma do apply_especiais.py)."""
    D = load(f, var); base = lambda d: f"{d['n']}|{d['t']}" + (f"|{d['y']}" if copa else '')
    ren = {f"{a['n']}|{k.split('|', 1)[1]}": k for k, a in aj.items() if a.get('n')}
    rep = {}
    for d in D: rep[base(d)] = rep.get(base(d), 0) + 1
    for d in D:
        key = base(d) + (f"|h{d.get('h')}" if rep[base(d)] > 1 else '')
        yield ren.get(key, key), d

def exportar():
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment
    from openpyxl.worksheet.datavalidation import DataValidation
    C = cores()
    AJS = json.load(open(AJ, encoding='utf-8')); wb = Workbook(); wb.remove(wb.active)
    amarelo = PatternFill('solid', fgColor='FFF2A8'); cinza = PatternFill('solid', fgColor='E8ECF2'); negrito = Font(bold=True)
    for modo, nome, f, var, copa in MODOS:
        ws = wb.create_sheet(nome)
        cab = ['Chave', 'Jogador', 'Seleção' if modo == 'copa' else 'Clube', 'Ano', 'Posição', 'Outras posições', 'País', 'Cor da carta', 'OVR atual', 'OVR novo']
        ws.append(cab)
        for c in ws[1]: c.font = negrito; c.fill = cinza; c.alignment = Alignment(horizontal='center')
        ws['J1'].fill = amarelo
        L = sorted(cartas(modo, f, var, copa, AJS.get(modo, {})), key=lambda kd: (-kd[1]['o'], kd[1]['n']))
        for key, d in L:
            ws.append([key, d['n'], d['t'], d.get('y') or '', POS.get(d['p'], d['p']), ' '.join(POS.get(a, a) for a in d.get('a', [])),
                       d.get('c', ''), cor(C, modo, d['o']), d['o'], None])
        for r in range(2, len(L) + 2): ws.cell(r, 10).fill = amarelo
        dv = DataValidation(type='whole', operator='between', formula1='40', formula2='99', allow_blank=True,
                            error='O OVR precisa ser um número inteiro de 40 a 99.', errorTitle='OVR inválido')
        ws.add_data_validation(dv); dv.add(f'J2:J{len(L) + 1}')
        for col, w in zip('ABCDEFGHIJ', [34, 26, 22, 7, 9, 16, 14, 16, 10, 10]): ws.column_dimensions[col].width = w
        ws.column_dimensions['A'].hidden = True
        ws.freeze_panes = 'B2'; ws.auto_filter.ref = f'A1:J{len(L) + 1}'
    wb.save(XLSX); print('planilha gerada:', XLSX)

def importar():
    from openpyxl import load_workbook
    wb = load_workbook(XLSX, data_only=True); AJS = json.load(open(AJ, encoding='utf-8')); mud = 0; erros = []
    for modo, nome, f, var, copa in MODOS:
        if nome not in wb.sheetnames: continue
        ws = wb[nome]; validas = {k for k, _ in cartas(modo, f, var, copa, AJS.get(modo, {}))}
        for row in ws.iter_rows(min_row=2, values_only=True):
            key, jog, atual, novo = row[0], row[1], row[8], row[9]
            if novo in (None, ''): continue
            try: novo = int(novo)
            except (TypeError, ValueError): erros.append(f'{nome}: {jog} ({novo!r} não é número)'); continue
            if not 40 <= novo <= 99: erros.append(f'{nome}: {jog} ({novo} fora de 40–99)'); continue
            if key not in validas: erros.append(f'{nome}: {jog} (carta não encontrada; a coluna Chave foi alterada?)'); continue
            if novo == atual: continue
            AJS.setdefault(modo, {}).setdefault(key, {})['o'] = novo; mud += 1
    json.dump(AJS, open(AJ, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(mud, 'notas novas gravadas em tools/ajustes_marcos.json')
    for e in erros: print('  ignorada:', e)
    import apply_especiais; apply_especiais.run()
    exportar()  # a planilha volta com o OVR atual já atualizado e a coluna amarela vazia

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'exportar': exportar()
    elif cmd == 'importar': importar()
    else: print('uso: python3 tools/planilha_ovr.py exportar | importar')
