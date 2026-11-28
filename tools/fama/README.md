# Fama dos jogadores (Wikidata)

`fetch.py` procura cada jogador das três bases no Wikidata e grava em `wikidata.json` em quantas Wikipédias ele tem artigo (`sl`, de *sitelinks*). É uma medida objetiva de fama, pensada para entrar na nota própria do jogo e para cortar jogadores pouco conhecidos de um pote.

- Rode no seu computador: `python3 tools/fama/fetch.py` (leva uns 20 a 30 minutos; dá para interromper e rodar de novo, porque ele continua de onde parou).
- No ambiente de nuvem do Claude, o Wikidata limita as requisições (erro 429), por isso o script ainda não foi rodado até o fim.
- Na Copa, a identificação usa o ano de nascimento (ano da Copa menos a idade). Na Europa e no Brasileirão, usa o país do jogador. Confira os casos de nome único (Pedro, Vitinha...).
