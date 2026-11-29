# Nota própria do "Acabou o dinheiro?" (Nota AOD) para bases de jogadores em atividade (Europa; serve também para o Brasileirão).
#
# Ingredientes (cada um vira um escore padronizado dentro do grupo de posição: GOL, DEF, MEI, ATA):
#   valor   valor de mercado (em milhões de euros, escala log)          ← planilha
#   minutos minutos jogados na temporada / minutos possíveis do clube     ← planilha (ou, sem planilha, jogos / jogos do clube, da Wikipédia)
#   ga90    gols + assistências por 90 minutos (só MEI e ATA)              ← planilha
#   fama    em quantas Wikipédias o jogador tem artigo, descontada a idade ← automático (tools/fama/wikidata.json)
#   atual   a nota que o jogo usa hoje (âncora; peso 0 para não depender dela)
# Pesos em PESOS abaixo. Se um ingrediente falta para um jogador, o peso dele é redistribuído entre os outros.
# A nota final mantém a régua do modo (78–94 na Europa): a ordem vem do escore e a distribuição de notas é a mesma de hoje.
# Ajustes manuais do Marcos (tools/nota/ajustes_<modo>.json, {"Nome|Clube": +2}) são somados no fim.
#
# Uso:
#   python3 tools/nota/nota.py europa            → prévia em tools/nota/previa_europa.md (não mexe no jogo)
#   python3 tools/nota/nota.py europa --aplicar  → grava as novas notas em players.js (atributos acompanham a nota)
# Dados: tools/nota/dados_europa.xlsx (gerada por tools/nota/planilha.py, é só preencher) ou dados_europa.csv com colunas nome;clube;valor_mi;minutos;minutos_possiveis;gols;assist
import csv, json, math, os, statistics, sys, collections
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.join(ROOT, 'tools', 'nota')
PESOS = {'valor': 0.30, 'atual': 0.40, 'ga90': 0.12, 'minutos': 0.10, 'fama': 0.08}  # com valor de mercado: valor + nota atual pesam 70%; a temporada, 22%
# sem valor de mercado (dados só da Wikipédia), a nota atual vira a âncora principal
PESOS_SEM_VALOR = {'minutos': 0.15, 'ga90': 0.25, 'fama': 0.08, 'atual': 0.52}
SUAVE = 0.5          # fração do caminho até a nota da fórmula que cada atualização anda
MAX_MUDANCA = 3      # cada atualização mexe no máximo 3 pontos por jogador (a nota acompanha a temporada aos poucos)
MIN_JOGOS_TIME = 8   # temporada muito no começo (ou tabela incompleta): o jogador fica com a nota atual
BASES = {'europa': ('players.js', 'PLAYERS'), 'brasileirao': ('players_br.js', 'PLAYERS_BR')}
GRUPO = {'GK': 'GOL', 'CB': 'DEF', 'LB': 'DEF', 'RB': 'DEF', 'LWB': 'DEF', 'RWB': 'DEF', 'CDM': 'MEI', 'CM': 'MEI', 'CAM': 'MEI', 'LM': 'MEI', 'RM': 'MEI',
         'LW': 'ATA', 'RW': 'ATA', 'ST': 'ATA', 'CF': 'ATA'}
ANO = 2026

def load(f, var):
    s = open(os.path.join(ROOT, f), encoding='utf-8').read(); i = s.index(var + ' = ') + len(var) + 3; j = s.rindex(']') + 1
    return s, i, j, json.loads(s[i:j])

def num(x):
    try: return float(str(x).replace(',', '.'))
    except (TypeError, ValueError): return None

def main(modo, aplicar):
    f, var = BASES[modo]; src, i, j, P = load(f, var)
    W = json.load(open(os.path.join(ROOT, 'tools/fama/wikidata.json')))
    key = (lambda p: f"{modo}|{p['n']}") if modo == 'europa' else (lambda p: f"{modo}|{p['n']}|{p['t']}")
    dados = {}
    fcsv, fxl = os.path.join(HERE, f'dados_{modo}.csv'), os.path.join(HERE, f'dados_{modo}.xlsx')
    if os.path.exists(fcsv):
        for r in csv.DictReader(open(fcsv, encoding='utf-8'), delimiter=';'): dados[f"{r['nome']}|{r['clube']}"] = r
    elif os.path.exists(fxl):  # planilha gerada por tools/nota/planilha.py (colunas com os nomes abaixo, na 1ª aba)
        from openpyxl import load_workbook
        ws = load_workbook(fxl, data_only=True).worksheets[0]; rows = list(ws.iter_rows(values_only=True))
        col = {str(c).split(' (')[0].strip().lower(): i for i, c in enumerate(rows[0]) if c}
        pega = lambda r, k: r[col[k]] if k in col else None
        for r in rows[1:]:
            if not r or not pega(r, 'jogador'): continue
            d = {'nome': pega(r, 'jogador'), 'clube': pega(r, 'clube'), 'valor_mi': pega(r, 'valor de mercado'), 'minutos': pega(r, 'minutos jogados'),
                 'minutos_possiveis': pega(r, 'minutos possíveis'), 'gols': pega(r, 'gols'), 'assist': pega(r, 'assistências')}  # noqa
            if any(d[k] not in (None, '') for k in ('valor_mi', 'minutos')): dados[f"{d['nome']}|{d['clube']}"] = d
    # sem planilha para o jogador: usa jogos e gols da temporada tirados da Wikipédia (tools/nota/wiki_stats.py)
    fw = os.path.join(HERE, 'wiki_stats.json'); wiki = json.load(open(fw, encoding='utf-8')) if os.path.exists(fw) and modo == 'europa' else {}
    aj = {}
    faj = os.path.join(HERE, f'ajustes_{modo}.json')
    if os.path.exists(faj): aj = json.load(open(faj, encoding='utf-8'))
    # ingredientes brutos
    ing = []
    for p in P:
        w = W.get(key(p)) or {}; d = dados.get(f"{p['n']}|{p['t']}", {})
        x = {'atual': p['o']}
        if w.get('sl'):
            idade = ANO - w['b'] if w.get('b') else 27
            # fama esperada cresce com a carreira: desconta ~3% por ano acima de 24
            x['fama'] = math.log1p(w['sl']) - 0.03 * max(0, idade - 24)
        if num(d.get('valor_mi')):
            # valor de mercado corrigido pela idade: depois dos 27 o mercado desconta o jogador todo ano, mesmo jogando bem
            idade = ANO - w['b'] if w.get('b') else 27
            x['valor'] = math.log1p(num(d['valor_mi'])) + 0.18 * min(8, max(0, idade - 27))
        if num(d.get('minutos')) and num(d.get('minutos_possiveis')): x['minutos'] = min(1, num(d['minutos']) / max(1, num(d['minutos_possiveis'])))
        if GRUPO[p['p']] in ('MEI', 'ATA') and num(d.get('minutos')) and num(d['minutos']) >= 450:
            x['ga90'] = ((num(d.get('gols')) or 0) + (num(d.get('assist')) or 0)) * 90 / num(d['minutos'])
        wk = wiki.get(f"{p['n']}|{p['t']}")
        if wk and 'minutos' not in x and (wk.get('jogos_clube') or 0) >= 8:  # tabela zerada ou incompleta: ignora
            x['minutos'] = min(1, wk['jogos'] / wk['jogos_clube'])  # participação: jogos do jogador / jogos do clube
            if GRUPO[p['p']] in ('MEI', 'ATA') and wk['jogos'] >= 4: x['ga90'] = wk['gols'] / wk['jogos']  # gols por jogo
        ing.append(x)
    # padroniza por grupo de posição
    z = [dict() for _ in P]
    for g in set(GRUPO.values()):
        idx = [k for k, p in enumerate(P) if GRUPO[p['p']] == g]
        for nome in PESOS:
            vals = [ing[k][nome] for k in idx if nome in ing[k]]
            if len(vals) < 5: continue
            m, sd = statistics.mean(vals), statistics.pstdev(vals) or 1
            for k in idx:
                if nome in ing[k]: z[k][nome] = (ing[k][nome] - m) / sd
    W_ = PESOS if any('valor' in x for x in z) else PESOS_SEM_VALOR
    score = []
    for k in range(len(P)):
        tot = sum(W_.get(n, 0) for n in z[k]); score.append(sum(W_.get(n, 0) * v for n, v in z[k].items()) / tot if tot else 0)
    # régua: mesma distribuição de notas de hoje, ordem pelo escore
    notas = sorted((p['o'] for p in P), reverse=True)
    ordem = sorted(range(len(P)), key=lambda k: -score[k])
    nova = [0] * len(P)
    for r, k in enumerate(ordem):
        # anda só uma parte do caminho até a nota indicada pela fórmula (SUAVE), para ninguém despencar ou disparar de uma vez
        alvo = P[k]['o'] + int(round(SUAVE * (notas[r] - P[k]['o'])))
        if 'minutos' not in ing[k] and 'valor' not in ing[k]: alvo = P[k]['o']  # sem dados: não mexe
        alvo = max(P[k]['o'] - MAX_MUDANCA, min(P[k]['o'] + MAX_MUDANCA, alvo))
        nova[k] = alvo + int(aj.get(f"{P[k]['n']}|{P[k]['t']}", 0))
    usados = collections.Counter(n for x in z for n in x)
    # relatório
    mud = sorted(range(len(P)), key=lambda k: -(nova[k] - P[k]['o']))
    lin = [f'# Prévia da Nota AOD — {modo}', '',
           f'Ingredientes com dados: ' + ', '.join(f'{n} ({usados[n]} jogadores)' for n in PESOS) + '.',
           ('Pesos usados: ' + ', '.join(f'{n} {int(v * 100)}%' for n, v in W_.items()) + f'. Cada atualização anda {int(SUAVE * 100)}% do caminho até a nota da fórmula, no máximo {MAX_MUDANCA} pontos; sem dados da temporada, a nota não muda.'), '',
           '## Quem mais sobe', '', '| Jogador | Clube | Hoje | Nova |', '|---|---|---|---|']
    lin += [f"| {P[k]['n']} | {P[k]['t']} | {P[k]['o']} | {nova[k]} |" for k in mud[:25]]
    lin += ['', '## Quem mais cai', '', '| Jogador | Clube | Hoje | Nova |', '|---|---|---|---|']
    lin += [f"| {P[k]['n']} | {P[k]['t']} | {P[k]['o']} | {nova[k]} |" for k in mud[::-1][:25]]
    out = os.path.join(HERE, f'previa_{modo}.md'); open(out, 'w', encoding='utf-8').write('\n'.join(lin) + '\n')
    print('prévia em', os.path.relpath(out, ROOT), '· mudaram', sum(1 for k in range(len(P)) if nova[k] != P[k]['o']), 'de', len(P))
    if aplicar:
        if not dados and not wiki: sys.exit('Sem dados de temporada (planilha ou Wikipédia): não aplico só com fama.')
        for k, p in enumerate(P):
            dl = nova[k] - p['o']; p['o'] = nova[k]; p['s'] = [max(25, min(99, v + dl)) for v in p['s']]
        open(os.path.join(ROOT, f), 'w', encoding='utf-8').write(src[:i] + json.dumps(P, ensure_ascii=False, separators=(',', ':')) + src[j:])
        print('notas aplicadas em', f, '— confira tiers/special no db.js e o livro de regras')

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'europa', '--aplicar' in sys.argv)
