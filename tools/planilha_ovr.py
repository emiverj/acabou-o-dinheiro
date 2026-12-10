# Planilha dos OVR: todas as cartas dos quatro modos, para o Marcos atualizar as notas.
#
#   python3 tools/planilha_ovr.py exportar          → gera tools/ovr.xlsx (uma aba por modo, com os dados atuais de cada carta)
#   python3 tools/planilha_ovr.py importar [arquivo] → lê a planilha, grava o que mudou em tools/ajustes_marcos.json e aplica nas bases
#
# Na planilha, edite direto as colunas amarelas: OVR, Posição, Outras posições (siglas separadas por espaço: GOL ZAG LD LE ALD/ADD
# ALE/ADE VOL MC MEI MD ME PD PE SA ATA) e Clube/Seleção (transferência). A coluna oculta "Chave" identifica a carta (se ela
# estragar, a carta é achada pelo nome e clube). As mudanças valem por cima de qualquer gerador (nota.py, build_js.py, build.py, rescale.py).
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
XLSX = os.path.join(HERE, 'ovr.xlsx'); AJ = os.path.join(HERE, 'ajustes_marcos.json')
MODOS = [('europa', 'Europa', 'players.js', 'PLAYERS', False), ('brasileirao', 'Brasileirão', 'players_br.js', 'PLAYERS_BR', False),
         ('copa', 'Copa do Mundo', 'players_copa.js', 'PLAYERS_COPA', True), ('libertadores', 'Libertadores', 'players_liberta.js', 'PLAYERS_LIBERTA', True)]
SIGLA = {'ADD': 'RWB', 'ADE': 'LWB'}  # siglas que o Marcos também usa para os alas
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
    from apply_especiais import chave_atual
    ren = {chave_atual(k, a): k for k, a in aj.items() if a.get('n') or a.get('t')}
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
        cab = ['Chave', 'Jogador', 'Seleção' if modo == 'copa' else 'Clube', 'Ano', 'Posição', 'Outras posições', 'País', 'Cor da carta', 'OVR']
        ws.append(cab)
        for c in ws[1]: c.font = negrito; c.fill = cinza; c.alignment = Alignment(horizontal='center')
        for col in 'CEFI': ws[col + '1'].fill = amarelo
        L = sorted(cartas(modo, f, var, copa, AJS.get(modo, {})), key=lambda kd: (-kd[1]['o'], kd[1]['n']))
        for key, d in L:
            ws.append([key, d['n'], d['t'], d.get('y') or '', POS.get(d['p'], d['p']), ' '.join(POS.get(a, a) for a in d.get('a', [])),
                       d.get('c', ''), cor(C, modo, d['o']), d['o']])
        for r in range(2, len(L) + 2):
            for col in (3, 5, 6, 9): ws.cell(r, col).fill = amarelo
        dv = DataValidation(type='whole', operator='between', formula1='40', formula2='99', allow_blank=True,
                            error='O OVR precisa ser um número inteiro de 40 a 99.', errorTitle='OVR inválido')
        ws.add_data_validation(dv); dv.add(f'I2:I{len(L) + 1}')
        for col, w in zip('ABCDEFGHI', [34, 26, 22, 7, 9, 16, 14, 16, 8]): ws.column_dimensions[col].width = w
        ws.column_dimensions['A'].hidden = True
        ws.freeze_panes = 'B2'; ws.auto_filter.ref = f'A1:I{len(L) + 1}'
    wb.save(XLSX); print('planilha gerada:', XLSX)

def importar(arq=None):
    from openpyxl import load_workbook
    rev = {v: k for k, v in POS.items()} | SIGLA
    wb = load_workbook(arq or XLSX, data_only=True); AJS = json.load(open(AJ, encoding='utf-8')); mud = []; erros = []
    for modo, nome, f, var, copa in MODOS:
        if nome not in wb.sheetnames: continue
        ws = wb[nome]; cab = [str(c.value or '').strip() for c in ws[1]]
        col = lambda *ns: next((cab.index(n) for n in ns if n in cab), None)
        cO, cP, cA, cT = col('OVR novo', 'OVR', 'OVR atual'), col('Posição'), col('Outras posições'), col('Clube', 'Seleção')
        cO2 = col('OVR atual') if cab[cO] == 'OVR novo' else None   # planilha antiga: "OVR novo" em branco = sem mudança
        atual = dict(cartas(modo, f, var, copa, AJS.get(modo, {})))
        por_nome = {}
        for k, d in atual.items(): por_nome.setdefault(f"{d['n']}|{d['t']}" + (f"|{d['y']}" if copa else ''), []).append(k)
        aj = AJS.setdefault(modo, {})
        for row in ws.iter_rows(min_row=2, values_only=True):
            if not any(row): continue
            key = row[0]
            if key not in atual:  # chave estragada: acha pelo nome e clube que estavam na carta
                cands = [k for k in atual if atual[k]['n'] == row[1] and (not copa or atual[k].get('y') == row[3])]
                if len(cands) == 1: key = cands[0]
                else: erros.append(f'{nome}: {row[1]} (não achei a carta)'); continue
            d = atual[key]; ch = {}
            o = row[cO]
            if cO2 is not None and o in (None, ''): o = d['o']
            try: o = int(o)
            except (TypeError, ValueError): erros.append(f'{nome}: {row[1]} (OVR {o!r} não é número)'); o = d['o']
            if not 40 <= o <= 99: erros.append(f'{nome}: {row[1]} (OVR {o} fora de 40–99)'); o = d['o']
            if o != d['o']: ch['o'] = o
            if cP is not None and row[cP]:
                p = rev.get(str(row[cP]).strip().upper())
                if not p: erros.append(f'{nome}: {row[1]} (posição {row[cP]!r} desconhecida)')
                elif p != d['p']: ch['p'] = p
            if cA is not None:
                sig = str(row[cA] or '').replace(',', ' ').replace('/', ' ').upper().split(); a = []
                for x in sig:
                    if x not in rev: erros.append(f'{nome}: {row[1]} (outra posição {x!r} desconhecida)'); a = None; break
                    if rev[x] not in a: a.append(rev[x])
                if a is not None:
                    a = [x for x in a if x != ch.get('p', d['p'])]
                    if a != d.get('a', []): ch['a'] = a
            if cT is not None and row[cT] and str(row[cT]).strip() != d['t']: ch['t'] = str(row[cT]).strip()
            if ch:
                aj.setdefault(key, {}).update(ch)
                mud.append(f"{nome}: {d['n']} ({d['t']}) " + ', '.join(f"{c} {d.get(c, '')}→{v}" for c, v in ch.items()))
    json.dump(AJS, open(AJ, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(len(mud), 'cartas mudadas (gravadas em tools/ajustes_marcos.json)')
    for m in mud: print('  ', m)
    for e in erros: print('  ignorada:', e)
    import importlib, apply_especiais; importlib.reload(apply_especiais).run()  # recarrega: o módulo leu o ajustes_marcos.json antigo
    exportar()  # a planilha volta com os dados novos

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'exportar': exportar()
    elif cmd == 'importar': importar(sys.argv[2] if len(sys.argv) > 2 else None)
    else: print('uso: python3 tools/planilha_ovr.py exportar | importar')
