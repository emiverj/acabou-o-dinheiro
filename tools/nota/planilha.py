# Gera a planilha para preencher os dados de desempenho da Nota AOD: python3 tools/nota/planilha.py [europa]
# Saída: tools/nota/dados_<modo>.xlsx, já com jogador, clube, posição e nota atual. Preencha as colunas amarelas e
# depois rode  python3 tools/nota/nota.py <modo>  (prévia) e  python3 tools/nota/nota.py <modo> --aplicar.
import json, os, sys
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BASES = {'europa': ('players.js', 'PLAYERS'), 'brasileirao': ('players_br.js', 'PLAYERS_BR')}
POS = {'GK': 'GOL', 'CB': 'ZAG', 'LB': 'LE', 'RB': 'LD', 'LWB': 'ALE', 'RWB': 'ALD', 'CDM': 'VOL', 'CM': 'MC', 'CAM': 'MEI', 'LM': 'ME', 'RM': 'MD', 'LW': 'PE', 'RW': 'PD', 'ST': 'ATA', 'CF': 'SA'}
modo = sys.argv[1] if len(sys.argv) > 1 else 'europa'
f, var = BASES[modo]; s = open(os.path.join(ROOT, f), encoding='utf-8').read(); i = s.index(var + ' = ') + len(var) + 3
P = json.loads(s[i:s.rindex(']') + 1])
wb = Workbook(); ws = wb.active; ws.title = 'Dados'
cab = ['Jogador', 'Clube', 'País', 'Posição', 'Nota atual', 'Valor de mercado (milhões de €)', 'Minutos jogados', 'Minutos possíveis (jogos do clube × 90)', 'Gols', 'Assistências', 'Observação']
ws.append(cab)
for p in sorted(P, key=lambda p: (p['t'], -p['o'])): ws.append([p['n'], p['t'], p['c'], POS.get(p['p'], p['p']), p['o'], None, None, None, None, None, None])
for c in ws[1]: c.font = Font(bold=True, color='FFFFFF'); c.fill = PatternFill('solid', fgColor='1F3A5F'); c.alignment = Alignment(wrap_text=True, vertical='center')
ws.row_dimensions[1].height = 45
for col, w in zip('ABCDEFGHIJK', [26, 22, 14, 9, 10, 16, 12, 18, 8, 12, 30]): ws.column_dimensions[col].width = w
for row in ws.iter_rows(min_row=2):
    for c in row[5:10]: c.fill = PatternFill('solid', fgColor='FFF4CC')
ws.freeze_panes = 'C2'; ws.auto_filter.ref = ws.dimensions
ajuda = wb.create_sheet('Como preencher')
for linha in [
    ['Como preencher'],
    [''],
    ['Preencha só as colunas amarelas. Não mude Jogador nem Clube (é por eles que a nota volta para o jogo).'],
    ['Valor de mercado: em milhões de euros, do Transfermarkt (ex.: 180 para € 180 mi; 0,8 para € 800 mil).'],
    ['Minutos jogados, gols e assistências: temporada atual, somando todas as competições do clube.'],
    ['Minutos possíveis: total de minutos que o clube jogou na mesma temporada (número de jogos × 90). Pode repetir o mesmo valor para o elenco inteiro.'],
    ['Goleiros e defensores: gols e assistências podem ficar em branco (só contam para meias e atacantes).'],
    ['Jogador sem dados: deixe em branco; a calculadora usa o que tiver (fama e nota atual) e redistribui o peso.'],
    [''],
    ['Pesos da Nota AOD: valor de mercado 40% · minutos 20% · gols + assistências por 90 min 15% · fama (Wikipédias) 10% · nota atual 15%.'],
    ['A comparação é feita dentro de cada posição (goleiro com goleiro etc.) e a régua do modo não muda.'],
]: ajuda.append(linha)
ajuda['A1'].font = Font(bold=True, size=14); ajuda.column_dimensions['A'].width = 140
out = os.path.join(ROOT, 'tools', 'nota', f'dados_{modo}.xlsx'); wb.save(out); print(os.path.relpath(out, ROOT), len(P), 'jogadores')
