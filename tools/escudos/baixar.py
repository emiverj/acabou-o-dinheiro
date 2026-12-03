"""Baixa de football-logos.cc os escudos pendentes (p:1 no escudos.js) e libera cada um no jogo.

Uso (na pasta do projeto):  python3 tools/escudos/baixar.py
Para cada escudo pendente: lê a página do clube/seleção, acha o PNG 256x256, salva em escudos/<id>.png
e tira o p:1 da linha no escudos.js. Pode rodar de novo quando quiser: só mexe no que ainda falta.
Pede crédito: o rodapé do site já cita football-logos.cc.
"""
import pathlib
import re
import sys
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
JS = ROOT / 'escudos.js'
OUT = ROOT / 'escudos'

# id no jogo -> (país, slug) em football-logos.cc/<país>/<slug>/
FONTE = {
    # Série B 2026
    'athletic-mg': ('brazil', 'athletic'), 'botafogo-sp': ('brazil', 'botafogo-sp'), 'crb': ('brazil', 'crb'),
    'criciuma': ('brazil', 'criciuma'), 'londrina': ('brazil', 'londrina'), 'nautico': ('brazil', 'nautico'),
    'novorizontino': ('brazil', 'novorizontino'), 'operario-pr': ('brazil', 'operario-ferroviario'),
    'ponte-preta': ('brazil', 'ponte-preta'), 'sao-bernardo': ('brazil', 'sao-bernardo'),
    'sport': ('brazil', 'sport-recife'), 'vila-nova': ('brazil', 'vila-nova'),
    # América do Sul
    'river-plate': ('argentina', 'river-plate'), 'racing': ('argentina', 'racing-club'),
    'independiente': ('argentina', 'independiente'), 'san-lorenzo': ('argentina', 'san-lorenzo-de-almagro'),
    'velez': ('argentina', 'velez-sarsfield'), 'olimpia': ('paraguay', 'olimpia'),
    'colo-colo': ('chile', 'colo-colo'), 'universidad-de-chile': ('chile', 'universidad-de-chile'),
    'atletico-nacional': ('colombia', 'atletico-nacional'), 'millonarios': ('colombia', 'millonarios'),
    'alianza-lima': ('peru', 'alianza-lima'),
    # Seleções
    'sel-espanha': ('spain', 'spain-national-team'), 'sel-argentina': ('argentina', 'argentina-national-team'),
    'sel-franca': ('france', 'france-national-team'), 'sel-inglaterra': ('england', 'england-national-team'),
    'sel-marrocos': ('morocco', 'morocco-national-team'), 'sel-portugal': ('portugal', 'portuguese-football-federation'),
    'sel-brasil': ('brazil', 'brazil-national-team'), 'sel-belgica': ('belgium', 'belgium-national-team'),
    'sel-holanda': ('netherlands', 'dutch-national-team'), 'sel-colombia': ('colombia', 'colombia-national-team'),
    'sel-alemanha': ('germany', 'germany-national-team'), 'sel-suica': ('switzerland', 'switzerland-national-team'),
    'sel-mexico': ('mexico', 'mexico-national-team'), 'sel-italia': ('italy', 'italy-national-team'),
    'sel-croacia': ('croatia', 'croatia-national-team'), 'sel-estados-unidos': ('usa', 'usa-national-team'),
    'sel-japao': ('japan', 'japan-national-team'), 'sel-senegal': ('senegal', 'senegal-national-team'),
    'sel-noruega': ('norway', 'norway-national-team'), 'sel-uruguai': ('uruguay', 'uruguay-national-team'),
    'sel-dinamarca': ('denmark', 'denmark-national-team'), 'sel-austria': ('austria', 'austria-national-team'),
    'sel-ira': ('iran', 'iran-national-team'), 'sel-equador': ('ecuador', 'ecuador-national-team'),
    'sel-canada': ('canada', 'canada-national-team'),
}

UA = {'User-Agent': 'Mozilla/5.0 (acabou-o-dinheiro; escudos)'}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        return r.read()


def main():
    js = JS.read_text(encoding='utf-8')
    ok, falhou = [], []
    for cid, (pais, slug) in FONTE.items():
        linha = re.search(r"^  '%s': C\(.*, 1\),$" % re.escape(cid), js, re.M)
        if not linha:
            continue  # já liberado (ou fora da lista)
        try:
            req = urllib.request.Request(f'https://football-logos.cc/{pais}/{slug}/', headers=UA)
            with urllib.request.urlopen(req, timeout=30) as r:
                html, final = r.read().decode('utf-8', 'replace'), r.geturl()
            slug2 = final.rstrip('/').split('/')[-1]  # a página pode redirecionar (ex.: Portugal)
            m = None
            for tam in ('256x256', '512x512', '700x700', '128x128'):  # prefere 256; o resto é reduzido depois
                for sl in (slug, slug2):
                    m = re.search(r'https://assets\.football-logos\.cc/logos/%s/%s/%s\.[0-9a-f]+\.png' % (re.escape(pais), tam, re.escape(sl)), html)
                    if m:
                        break
                if m:
                    break
            if not m:
                raise RuntimeError('PNG do escudo não achado na página')
            png = get(m.group(0))
            if not png.startswith(b'\x89PNG'):
                raise RuntimeError('o arquivo baixado não é PNG')
            (OUT / f'{cid}.png').write_bytes(png)
            js = js.replace(linha.group(0), linha.group(0)[:-len(', 1),')] + '),')
            ok.append(cid)
        except Exception as e:  # segue para o próximo
            falhou.append(f'{cid}: {e}')
    JS.write_text(js, encoding='utf-8')
    print(f'{len(ok)} escudos baixados e liberados')
    for f in falhou:
        print('  falhou', f)
    return 1 if falhou else 0


if __name__ == '__main__':
    sys.exit(main())
