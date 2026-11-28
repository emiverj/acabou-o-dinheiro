# Fama dos jogadores (Wikidata)

`fetch.py` consulta em lote o serviço de consultas do Wikidata (query.wikidata.org) e grava em `wikidata.json`, para cada jogador: em quantas Wikipédias ele tem artigo (`sl`), ano de nascimento (`b`), nacionalidades (`nat`) e prêmios registrados (`aw`). Os jogos pela seleção (`cap`) vêm incompletos no Wikidata e não são usados.

- `python3 tools/fama/fetch.py` (todas as bases) ou `python3 tools/fama/fetch.py europa copa ...`. Leva poucos minutos e é incremental.
- Identificação: na Copa, pelo ano de nascimento; na Europa, no Brasileirão e na Libertadores, pelo país. Não encontrados ficam com `"q": null` (hoje: 14 da Europa, 30 do Brasileirão, 3 da Copa, quase todos apelidos como "Dibu Martínez").
- Usado pela Nota AOD (`tools/nota`).
