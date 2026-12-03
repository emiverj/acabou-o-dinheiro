// Escudos que os técnicos podem escolher para representar o time na sala.
// Um clube por técnico em cada sala. Arquivos em escudos/<id>.<ext>.
// Fontes: Europa — github.com/luukhopman/football-logos; Série A 2026 — pacote npm football-badges (MIT);
// Série B — pacote npm react-brasileirao-logos (ISC), convertido para SVG.
// Série B ainda sem arquivo (entram quando o Marcos mandar): Athletic, Botafogo-SP, CRB, Criciúma, Londrina,
// Náutico, Novorizontino, Operário-PR, Ponte Preta, São Bernardo, Sport, Vila Nova.
// Para incluir um clube: coloque o arquivo em escudos/ e acrescente uma linha abaixo.

const C = (n, g, ext, pais) => ({ n, g, ext, pais });
export const CRESTS = {
  // Brasileirão Série A 2026
  'athletico-paranaense': C('Athletico-PR', 'a', 'svg'),
  'atletico-mineiro': C('Atlético-MG', 'a', 'svg'),
  'bahia': C('Bahia', 'a', 'svg'),
  'botafogo': C('Botafogo', 'a', 'svg'),
  'chapecoense': C('Chapecoense', 'a', 'svg'),
  'clube-do-remo': C('Remo', 'a', 'svg'),
  'corinthians': C('Corinthians', 'a', 'svg'),
  'coritiba': C('Coritiba', 'a', 'svg'),
  'cruzeiro': C('Cruzeiro', 'a', 'svg'),
  'flamengo': C('Flamengo', 'a', 'svg'),
  'fluminense': C('Fluminense', 'a', 'svg'),
  'gremio': C('Grêmio', 'a', 'svg'),
  'internacional': C('Internacional', 'a', 'svg'),
  'mirassol': C('Mirassol', 'a', 'svg'),
  'palmeiras': C('Palmeiras', 'a', 'svg'),
  'rb-bragantino': C('Red Bull Bragantino', 'a', 'svg'),
  'santos': C('Santos', 'a', 'svg'),
  'sao-paulo': C('São Paulo', 'a', 'svg'),
  'vasco-da-gama': C('Vasco', 'a', 'svg'),
  'vitoria': C('Vitória', 'a', 'svg'),
  // Brasileirão Série B 2026
  'america-mg': C('América-MG', 'b', 'svg'),
  'atletico-go': C('Atlético-GO', 'b', 'svg'),
  'avai': C('Avaí', 'b', 'svg'),
  'ceara': C('Ceará', 'b', 'svg'),
  'cuiaba': C('Cuiabá', 'b', 'svg'),
  'fortaleza': C('Fortaleza', 'b', 'svg'),
  'goias': C('Goiás', 'b', 'svg'),
  'juventude': C('Juventude', 'b', 'svg'),
  // Europa: os grandes das 5 ligas
  'arsenal': C('Arsenal', 'eu', 'png', 'Inglaterra'),
  'chelsea': C('Chelsea', 'eu', 'png', 'Inglaterra'),
  'liverpool': C('Liverpool', 'eu', 'png', 'Inglaterra'),
  'manchester-city': C('Manchester City', 'eu', 'png', 'Inglaterra'),
  'manchester-united': C('Manchester United', 'eu', 'png', 'Inglaterra'),
  'tottenham': C('Tottenham', 'eu', 'png', 'Inglaterra'),
  'newcastle': C('Newcastle', 'eu', 'png', 'Inglaterra'),
  'real-madrid': C('Real Madrid', 'eu', 'png', 'Espanha'),
  'barcelona': C('Barcelona', 'eu', 'png', 'Espanha'),
  'atletico-de-madrid': C('Atlético de Madrid', 'eu', 'png', 'Espanha'),
  'athletic-bilbao': C('Athletic Bilbao', 'eu', 'png', 'Espanha'),
  'sevilla': C('Sevilla', 'eu', 'png', 'Espanha'),
  'valencia': C('Valencia', 'eu', 'png', 'Espanha'),
  'juventus': C('Juventus', 'eu', 'png', 'Itália'),
  'milan': C('Milan', 'eu', 'png', 'Itália'),
  'inter': C('Inter', 'eu', 'png', 'Itália'),
  'napoli': C('Napoli', 'eu', 'png', 'Itália'),
  'roma': C('Roma', 'eu', 'png', 'Itália'),
  'lazio': C('Lazio', 'eu', 'png', 'Itália'),
  'bayern': C('Bayern de Munique', 'eu', 'png', 'Alemanha'),
  'borussia-dortmund': C('Borussia Dortmund', 'eu', 'png', 'Alemanha'),
  'bayer-leverkusen': C('Bayer Leverkusen', 'eu', 'png', 'Alemanha'),
  'rb-leipzig': C('RB Leipzig', 'eu', 'png', 'Alemanha'),
  'schalke': C('Schalke 04', 'eu', 'png', 'Alemanha'),
  'psg': C('PSG', 'eu', 'png', 'França'),
  'olympique-de-marseille': C('Olympique de Marseille', 'eu', 'png', 'França'),
  'lyon': C('Lyon', 'eu', 'png', 'França'),
  'monaco': C('Monaco', 'eu', 'png', 'França'),
  'lille': C('Lille', 'eu', 'png', 'França'),
};
export const CREST_GROUPS = [['a', 'Série A'], ['b', 'Série B'], ['eu', 'Europa']];
export const crestSrc = id => CRESTS[id] ? `escudos/${id}.${CRESTS[id].ext}` : '';
export const validCrest = id => (typeof id === 'string' && CRESTS[id]) ? id : null;
