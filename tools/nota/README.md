# Nota própria (Nota AOD)

`nota.py` calcula a nota de cada jogador sem depender de rating de videogame. Ingredientes e pesos ficam no topo do script:

| Ingrediente | Peso | De onde vem |
|---|---|---|
| Valor de mercado | 40% | planilha `dados_<modo>.csv` |
| Minutos jogados (% do possível) | 20% | planilha |
| Gols + assistências por 90 min (meias e atacantes) | 15% | planilha |
| Fama (Wikipédias com artigo, descontada a idade) | 10% | automático (`tools/fama/wikidata.json`) |
| Nota atual (âncora) | 15% | a base de hoje; ponha 0 para não usar |

Tudo é comparado dentro do grupo de posição (goleiros com goleiros etc.). A régua do modo não muda: a ordem vem da fórmula e a quantidade de jogadores em cada nota é a mesma de hoje.

1. Preencha `tools/nota/dados_europa.csv` (veja `dados_europa.exemplo.csv`; separador `;`, nome e clube iguais aos do `players.js`).
2. `python3 tools/nota/nota.py europa` gera a prévia em `tools/nota/previa_europa.md`.
3. Ajustes finos: `tools/nota/ajustes_europa.json` com `{"Nome|Clube": 2}` soma pontos depois da fórmula.
4. `python3 tools/nota/nota.py europa --aplicar` grava em `players.js`.

Sem a planilha, o script só gera a prévia (fama + nota atual) e se recusa a aplicar.
