# Plano: versão em espanhol do Acabou o dinheiro?

Status em 23/12/2026: nome, Márcio Braga e apelidos decididos; etapa 1 (medição) pronta no código, valendo quando for publicada.

## Objetivo

Descobrir se o jogo pega entre quem fala espanhol, sem gastar com anúncio. O jogo é o mesmo: mesmo site, mesmo motor, mesmo Supabase. Muda o idioma e o que aparece primeiro.

A ideia veio de um estudo de caso de produto digital que validou num mercado, levou a mesma oferta para outros e acompanhou tudo num painel próprio. Aproveitamos isso. Anúncio pago e empréstimo ficam de fora.

## O que o código mostra hoje

| Ponto | Situação | O que significa |
|---|---|---|
| Texto a traduzir | Até umas 12 mil palavras: `app.js` ~8.600, `rules.js` ~2.500, `engine.js` ~950 | Estimativa automática, puxada para cima. O livro de regras é o maior bloco único |
| Idioma | Textos escritos direto no código, sem camada de tradução | É a obra principal |
| Histórico da sala | O anfitrião monta a frase em português e transmite (`addLog`: 7 chamadas no `engine.js`, 2 no `app.js`) | Numa sala mista, todos leriam o idioma do anfitrião |
| Países e clubes | Os nomes em português também são chave de regra (`casaOf`, `clubPersona`, `CLUB_ALIAS`) | Traduzir só na tela, nunca nas bases |
| Apelidos | 121 diferentes nos quatro modos | Ficam como estão (decisão do Marcos) |
| Medição | Registrava sala criada, leilão iniciado, solo e campeonato finalizado | Faltavam o idioma e o ponto em que a pessoa desiste (etapa 1) |

## Por onde entrar

| Modo | Cartas | Jogadores de países hispânicos | Escudos para escolher |
|---|---|---|---|
| Libertadores | 442 | 235 (53%) | 21 sul-americanos, além dos brasileiros |
| Copa do Mundo | 845 | 198 (23%) | 25 seleções, 6 delas hispânicas |
| Europa | 340 | 74 (22%) | 6 clubes espanhóis |
| Brasileirão | 443 | 111 (25%) | Só clubes brasileiros |

**Recomendação:** começar pela Argentina e pelo Uruguai, com a Libertadores como modo de abertura. Boca, River, Independiente, Estudiantes, Peñarol e Nacional já têm muitas cartas. A Copa vem em segundo e serve para qualquer país. O Brasileirão vai para o fim da lista. A Espanha fica para depois: sem um modo próprio, tem menos apelo.

## Decisões do Marcos (23/12/2026)

1. **Nome:** ¿Se acabó el dinero?
2. **Márcio Braga:** fica, com foto, frase e áudio. Na versão em espanhol, a frase leva a tradução embaixo.
3. **Apelidos:** ficam todos como estão, sem traduzir nem esconder.

Ainda em aberto, seguindo a sugestão se ele não disser o contrário:

4. **Tratamento:** espanhol neutro, com "tú".
5. **Moeda:** `$ 100`, só na tela. O valor do jogo não muda.

## Etapas

### 1. Medir (antes de traduzir)
- [x] Incluir `idioma` e o código da visita em todos os eventos.
- [x] Registrar a visita (por onde entrou, idioma do navegador) e cada etapa a que o técnico chega, com 25%, 50% e 75% do elenco no leilão.
- [x] Consultas prontas: funil por idioma (8), por modo (9), onde param (10) e de onde vêm (11), em `tools/supabase_eventos.sql`.
- [ ] Publicar e deixar rodar por 2 semanas.
- [ ] Anotar os números da versão em português. Eles são a régua do teste.
- [ ] Decidir se vale um painel visual ou se as consultas bastam.

### 2. Preparar o código
- [ ] Criar `i18n.js`, com uma função `t('chave', dados)` e os dicionários `pt` e `es`.
- [ ] Trocar as frases do `addLog` por código mais dados (`{k:'vendido', p, t, v}`), para cada tela montar no seu idioma.
- [ ] Fazer o mesmo com as mensagens de erro do motor.
- [ ] Traduzir países, seleções e posições só na exibição.
- [ ] Conferir se a versão em português continua idêntica.

### 3. Traduzir
- [ ] Primeiro o caminho principal: início, lobby, leilão, tática, partida, resultado e convite.
- [ ] Depois o livro de regras, as habilidades e o guia inicial.
- [ ] Traduzir a imagem do resultado (`share.js`), que é a melhor propaganda do jogo.
- [ ] Esconder o Pix, que não serve para quem está fora do Brasil.
- [ ] Pedir a um falante nativo que jogue uma partida inteira e aponte o que soa estranho.

### 4. Publicar em `/es/`
- [ ] Criar uma página própria, com título, descrição e imagem de prévia em espanhol. WhatsApp e X leem a página sem rodar o jogo, então só trocar o idioma por JavaScript não basta.
- [ ] Manter um botão PT/ES e lembrar a escolha.
- [ ] Fazer o link de convite abrir no idioma de quem convidou.
- [ ] Mostrar o idioma em "Salas abertas".
- [ ] Traduzir o aviso legal do rodapé.

### 5. Testar com público orgânico (4 semanas)
- [ ] 3 a 5 partidas fechadas com hispanofalantes para achar erros.
- [ ] Mandar o jogo a 10 ou 15 streamers pequenos de futebol da Argentina e do Uruguai, com uma sala pronta para jogar ao vivo.
- [ ] Publicar vídeos curtos de disputa: "Riquelme por $ 60, ¿lo pagás?".
- [ ] Postar em comunidades só onde as regras permitirem divulgação.

## Como decidir

Comparar com a versão em português no mesmo período:

| Pergunta | Continuar se |
|---|---|
| Quem chega joga? | A taxa de visita → leilão for ao menos metade da brasileira |
| Quem começa termina? | A taxa de leilão → campeonato ficar próxima da brasileira |
| Volta e chama gente? | Houver salas com 2 ou mais humanos em todas as 4 semanas, sem convite nosso |

São pontos de partida, não regra de mercado. Ajustar depois da etapa 1.

**Se passar:** pensar num modo do Campeonato Argentino ou da La Liga e em apoio que funcione fora do Brasil.
**Se não passar:** manter `/es/` no ar, já que quase não dá custo, e voltar o foco para o Brasil.

## Riscos

- **Limite do servidor.** O plano gratuito do Supabase aceita 200 conexões simultâneas, 100 mensagens por segundo e 2 milhões de mensagens por mês, somando os dois idiomas. Um streamer grande pode bater nisso: olhar o consumo antes de divulgar.
- **Marcas.** Escudos e logos oficiais já são um risco assumido. Atrair público em outros países aumenta a chance de alguém reclamar.
- **Privacidade.** Os eventos guardam o nome do técnico. Para o público da Europa, o mais simples é não registrar nomes na versão em espanhol.
- **Manutenção.** Toda regra nova passa a exigir texto em dois idiomas.

## Próximo passo

Etapa 2: separar os textos do código. Pode andar enquanto a medição junta dados.

Fonte dos limites: https://supabase.com/docs/guides/realtime/limits
