# Aplica nas quatro bases, nesta ordem:
#  1. tools/ajustes_marcos.json — ajustes finais do Marcos por carta (OVR "o", posição "p", outras posições "a", clube "t", lenda "l",
#     cobrador "pk", novo nome "n" ou "remover": 1). Valem por cima de qualquer gerador (nota.py, build_js.py, build.py, rescale.py).
#  2. tools/especiais.json — apelido "x" + emoji "xi" + habilidade "h" de cada carta (editados na planilha do Marcos).
#     Quem não está no arquivo fica sem apelido e sem habilidade.
# Homônimos no mesmo clube/ano levam a altura no fim da chave ("Danilo|Botafogo|h177").
# Chave: "Nome|Clube" (Europa/Brasileirão), "Nome|Seleção|Ano" (Copa) ou "Nome|Clube|Ano" (Libertadores), sempre com o nome original da carta.
# As antigas características (k) não existem mais: são apagadas aqui.
#  3. Fotos v2 — "ft" = QID da Wikidata quando a pessoa foi identificada (tools/fotos/identidade.py -> ident.json) e o recorte
#     sem fundo existe em img/fotos/<QID>.webp (tools/fotos/recorte.py + fundo.py).
#     Versões da mesma pessoa (Copa/Libertadores, campo id) sem foto própria herdam a foto de outra versão.
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ESP = json.load(open(os.path.join(ROOT, 'tools', 'especiais.json'), encoding='utf-8'))
FAJ = os.path.join(ROOT, 'tools', 'ajustes_marcos.json')
AJ = json.load(open(FAJ, encoding='utf-8')) if os.path.exists(FAJ) else {}
# fotos v2: pessoa identificada (tools/fotos/ident.json) com recorte pronto em img/fotos/<QID>.webp -> ft = QID
_F = os.path.join(ROOT, 'tools', 'fotos')
_ID = json.load(open(os.path.join(_F, 'ident.json'), encoding='utf-8')) if os.path.exists(os.path.join(_F, 'ident.json')) else {}
FT = {k: v['q'] for k, v in _ID.items() if os.path.exists(os.path.join(ROOT, 'img', 'fotos', v['q'] + '.webp'))}
# lendas (todas as cartas da pessoa são de 2014 para trás): foto com tom retrô na carta (rt:1)
_ANO = {}
for _k, _v in _ID.items():
    _m = _k.split('|')[0]; _ANO[_v['q']] = max(_ANO.get(_v['q'], 0), 2026 if _m in ('europa', 'brasileirao') else int(_k.rsplit('|', 1)[1]))
RETRO = {q for q, a in _ANO.items() if a <= 2014}
def fkey(modo, d):  # chave da foto: Europa/Brasileirão Nome|Clube, Copa Nome|Ano, Libertadores Nome|Clube|Ano
    return modo + '|' + d['n'] + '|' + (str(d['y']) if modo == 'copa' else d['t'] + (f"|{d['y']}" if modo == 'libertadores' else ''))
BASES = (('players.js', 'PLAYERS = ', 0, 'europa'), ('players_br.js', 'PLAYERS_BR = ', 0, 'brasileirao'),
         ('players_copa.js', 'PLAYERS_COPA = ', 1, 'copa'), ('players_liberta.js', 'PLAYERS_LIBERTA = ', 1, 'libertadores'))

def chave_atual(k, a):
    """Chave que a carta passa a ter depois de renomeada ("n") ou transferida ("t"); volta para a chave original."""
    p = k.split('|'); p[0] = a.get('n', p[0]); p[1] = a.get('t', p[1])
    return '|'.join(p)

def run(only=None):
    for f, k, copa, modo in BASES:
        if only and f not in only: continue
        if not os.path.exists(os.path.join(ROOT, f)): continue
        p = os.path.join(ROOT, f); s = open(p, encoding='utf-8').read(); i = s.index(k) + len(k); j = s.rindex(']') + 1
        D = json.loads(s[i:j]); aj = AJ.get(modo, {}); out = []; n = na = 0
        base = lambda d: f"{d['n']}|{d['t']}" + (f"|{d['y']}" if copa else '')
        rep = {}
        ren = {chave_atual(k, a): k for k, a in aj.items() if a.get('n') or a.get('t')}
        for d in D: rep[base(d)] = rep.get(base(d), 0) + 1
        for d in D:
            # homônimos no mesmo clube (ex.: dois Danilo no Botafogo) ganham a altura na chave: "Danilo|Botafogo|h177"
            key = base(d) + (f"|h{d.get('h')}" if rep[base(d)] > 1 else '')
            key = ren.get(key, key)  # carta já renomeada numa aplicação anterior: volta para a chave original
            a = aj.get(key)
            if a:
                if a.get('remover'): continue
                na += 1
                for c in ('n', 'o', 'p', 'a', 't'):
                    if c in a: d[c] = a[c]
                for c in ('l', 'pk'):
                    if c in a:
                        if a[c]: d[c] = 1
                        else: d.pop(c, None)
            d.pop('k', None)
            e = ESP.get(key)
            if e and e.get('x'): d['x'], d['xi'] = e['x'], e.get('xi', ''); n += 1
            else: d.pop('x', None); d.pop('xi', None)
            if e and e.get('h'): d['hb'] = e['h']
            else: d.pop('hb', None)
            out.append(d)
        for d in out:
            ft = FT.get(fkey(modo, d))
            if ft: d['ft'] = ft
            else: d.pop('ft', None)
            if ft and ft in RETRO: d['rt'] = 1
            else: d.pop('rt', None)
        por = {}
        for d in out:
            if d.get('ft') and d.get('id') is not None: por.setdefault(d['id'], d['ft'])
        for d in out:
            if not d.get('ft') and d.get('id') in por: d['ft'] = por[d['id']]
        open(p, 'w', encoding='utf-8').write(s[:i] + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + s[j:])
        print(f, len(out), 'cartas ·', n, 'com apelido ·', sum(1 for d in out if d.get('hb')), 'com habilidade ·', na, 'ajustes do Marcos ·', sum(1 for d in out if d.get('ft')), 'com foto')

if __name__ == '__main__': run()
