# Planilha de revisão do modo Libertadores (uma linha por carta: jogador + clube + ano do título).
#   python3 tools/liberta/planilha.py exportar   → tools/liberta/revisao_libertadores.xlsx a partir de lendas.py
#   python3 tools/liberta/planilha.py importar   → reescreve lendas.py com a planilha e gera players_liberta.js (build.py)
# Colunas editáveis: Jogador, País, Clube, Ano, Posição, Outras posições, Nota e Ação ("remover" tira a carta).
# Para acrescentar uma carta, preencha uma linha nova no fim. Posições: GOL ZAG LE LD ALE ALD VOL MC MEI ME MD PE PD ATA SA.
import collections, json, os, subprocess, sys
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
FX = os.path.join(HERE, 'revisao_libertadores.xlsx'); FPY = os.path.join(HERE, 'lendas.py')
PT = {'GK': 'GOL', 'CB': 'ZAG', 'LB': 'LE', 'RB': 'LD', 'LWB': 'ALE', 'RWB': 'ALD', 'CDM': 'VOL', 'CM': 'MC', 'CAM': 'MEI', 'LM': 'ME', 'RM': 'MD', 'LW': 'PE', 'RW': 'PD', 'ST': 'ATA', 'CF': 'SA'}
EN = {v: k for k, v in PT.items()}
PAISES = ['Brasil', 'Argentina', 'Uruguai', 'Paraguai', 'Colômbia', 'Chile', 'Equador', 'Peru', 'Venezuela', 'Espanha', 'Itália']

def ler_lendas():
    import importlib; import lendas; importlib.reload(lendas)
    rows = []
    for ln in lendas.DATA.strip().splitlines():
        if not ln.strip() or ln.startswith('#'): continue
        n, pos, alts, pais, clube, anos = [x.strip() for x in ln.split('|')]
        for a in anos.split():
            y, o = a.split(':'); rows.append(dict(n=n, p=pos, a=alts.split(), c=pais, t=clube, y=int(y), o=int(o)))
    return rows

def exportar():
    R = sorted(ler_lendas(), key=lambda r: (r['y'], r['t'], -r['o'], r['n']))
    wb = Workbook(); ws = wb.active; ws.title = 'Cartas'
    ws.append(['Ano do título', 'Clube campeão', 'Jogador', 'País', 'Posição', 'Outras posições', 'Nota', 'Ação', 'Comentário', 'Conferência'])
    V = json.load(open(os.path.join(HERE, 'verificacao.json'))) if os.path.exists(os.path.join(HERE, 'verificacao.json')) else {}
    WEB = set(json.load(open(os.path.join(HERE, 'conferidos_web.json')))) if os.path.exists(os.path.join(HERE, 'conferidos_web.json')) else set()
    def conf(r):
        k = f"{r['n']}|{r['t']}|{r['y']}"
        if k in WEB: return '✓ conferido na web (escalação/notícias)'
        return {'confirmado': '✓ Wikidata: estava no clube nesse ano'}.get((V.get(k) or {}).get('status'), 'sem confirmação automática (cadastro incompleto na Wikidata)')
    for r in R: ws.append([r['y'], r['t'], r['n'], r['c'], PT[r['p']], ' '.join(PT[x] for x in r['a']), r['o'], '', '', conf(r)])
    for c in ws[1]: c.font = Font(bold=True, color='FFFFFF'); c.fill = PatternFill('solid', fgColor='3A1F6B')
    for col, w in zip('ABCDEFGHIJ', [9, 22, 28, 12, 9, 14, 7, 11, 40, 44]): ws.column_dimensions[col].width = w
    for row in ws.iter_rows(min_row=2):
        for c in row: c.fill = PatternFill('solid', fgColor='FFF4CC') if 2 < c.column < 10 else PatternFill()
        row[9].font = Font(color='1F7A3A' if str(row[9].value).startswith('✓') else '999999')
    ws.freeze_panes = 'D2'; ws.auto_filter.ref = ws.dimensions
    dv = DataValidation(type='list', formula1='"remover"', allow_blank=True); ws.add_data_validation(dv); dv.add(f'H2:H{ws.max_row + 300}')
    dp = DataValidation(type='list', formula1='"' + ','.join(PT.values()) + '"', allow_blank=False); ws.add_data_validation(dp); dp.add(f'E2:E{ws.max_row + 300}')
    # resumo por título
    t = wb.create_sheet('Títulos'); t.append(['Ano', 'Campeão', 'Cartas', 'Goleiros', 'Maior nota'])
    for c in t[1]: c.font = Font(bold=True)
    by = collections.defaultdict(list)
    for r in R: by[(r['y'], r['t'])].append(r)
    for (y, cl), L in sorted(by.items()): t.append([y, cl, len(L), sum(1 for r in L if r['p'] == 'GK'), max(r['o'] for r in L)])
    t.column_dimensions['B'].width = 22
    h = wb.create_sheet('Como revisar')
    for linha in ['Como revisar', '', 'Cada linha é uma carta: o jogador no elenco campeão daquele ano.',
                  'Confira: (1) se ele estava mesmo no elenco campeão; (2) a posição; (3) a nota (régua 82 a 98; 90+ vira especial).',
                  'Errado? Corrija a célula. Não estava no elenco? Escolha "remover" na coluna Ação.',
                  'Faltou alguém? Acrescente uma linha no fim com ano, clube, jogador, país, posição e nota.',
                  'Dúvida ou sugestão sem certeza? Escreva na coluna Comentário que eu confiro.',
                  'Posições: ' + ' '.join(PT.values()) + '. Países usados: ' + ', '.join(PAISES) + '.']:
        h.append([linha])
    h['A1'].font = Font(bold=True, size=14); h.column_dimensions['A'].width = 130
    wb.save(FX); print(os.path.relpath(FX, ROOT), len(R), 'cartas,', len(by), 'títulos')

def importar():
    ws = load_workbook(FX, data_only=True)['Cartas']; rows = list(ws.iter_rows(values_only=True))[1:]
    G = collections.OrderedDict(); avisos = []; coment = []
    for i, r in enumerate(rows, start=2):
        if not r or not r[2]: continue
        y, cl, n, pais, pos, alts, o, acao, com = (list(r) + [None] * 9)[:9]
        if com: coment.append(f'linha {i} ({n} {y}): {com}')
        if str(acao or '').strip().lower() == 'remover': continue
        pos = EN.get(str(pos or '').strip().upper())
        al = [EN.get(x.upper()) for x in str(alts or '').replace(',', ' ').split()]
        if not pos or None in al or not y or not o: avisos.append(f'linha {i}: {n} com posição, ano ou nota inválidos — ficou de fora'); continue
        k = (str(n).strip(), pos, ' '.join(al), str(pais).strip(), str(cl).strip())
        G.setdefault(k, []).append((int(y), int(o)))
    linhas, dec = [], None
    for k in sorted(G, key=lambda k: (min(y for y, _ in G[k]), k[4], k[0])):
        d = min(y for y, _ in G[k]) // 10 * 10
        if d != dec: dec = d; linhas.append(f'# ---------- anos {str(d)[2:]} ----------')
        linhas.append(f"{k[0]} | {k[1]} | {k[2]} | {k[3]} | {k[4]} | " + ' '.join(f'{y}:{o}' for y, o in sorted(G[k])))
    src = open(FPY, encoding='utf-8').read(); head = src[:src.index("DATA = r'''")]
    open(FPY, 'w', encoding='utf-8').write(head + "DATA = r'''\n" + '\n'.join(linhas) + "\n'''\n")
    print('lendas.py:', sum(len(v) for v in G.values()), 'cartas'); [print('  aviso:', a) for a in avisos]; [print('  comentário:', c) for c in coment]
    subprocess.run([sys.executable, os.path.join(HERE, 'build.py')], check=True)

if __name__ == '__main__':
    {'exportar': exportar, 'importar': importar}.get(sys.argv[1] if len(sys.argv) > 1 else '', lambda: print('use: exportar | importar'))()
