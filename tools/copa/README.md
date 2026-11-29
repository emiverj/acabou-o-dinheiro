# Dados do modo Copa do Mundo

Scripts usados para gerar `players_copa.js`: `model.py` (notas por versão), `select.py` (escolha das ~890 versões e régua final), `talent.py` (picos curados), `user_ovr.json` (notas ajustadas pelo Marcos, prevalecem), `sq2026.txt` (convocações de 2026).
Copas até 1966: só entram curados (`talent.py`), vencedores de Bola de Ouro ou Chuteira de Ouro e os nomes em `fama_manter.json` (edite essa lista para resgatar alguém). Depois de editar, rode `python3 tools/copa/build_js.py`.
Fontes: Fjelstul World Cup Database e openfootball/worldcup (GitHub).
