// Camisas ilustradas por clube (cores e padrão aproximados, sem escudos)
// p = cor principal, s = secundária, t = cor do nome, pat = padrão
// o = opções: c = terceira cor (padrões de 3 cores, filetes), col = gola, cuff = punhos, sl = mangas, w = largura das listras
const K = (p, s, t, pat = 'solid', o = {}) => ({ p, s, t, pat, o });
export const KITS = {
  // Europa (camisas 1 da temporada atual, sem escudos nem patrocínios)
  'Real Madrid': K('#f7f7f7', '#1d2b5c', '#1d2b5c', 'solid', { col: '#c9a227', cuff: '#c9a227' }),
  'Manchester City': K('#6cabdd', '#ffffff', '#1c2c5b', 'solid', { col: '#1c2c5b' }),
  'FC Barcelona': K('#a50044', '#004d98', '#ffd23f', 'stripes', { w: 22, col: '#ffd23f' }),
  'Bayern de Munique': K('#dc052d', '#ffffff', '#ffffff', 'solid', { col: '#ffffff', cuff: '#ffffff' }),
  'PSG': K('#0a2342', '#da291c', '#ffffff', 'centerband', { c: '#ffffff', col: '#da291c' }),
  'Manchester United': K('#da291c', '#111111', '#ffffff', 'solid', { col: '#111111', cuff: '#ffffff' }),
  'Arsenal': K('#db0007', '#ffffff', '#ffffff', 'sleeves', { col: '#063672', cuff: '#063672' }),
  'Liverpool': K('#c8102e', '#ffffff', '#ffffff', 'solid', { col: '#ffffff', cuff: '#ffffff' }),
  'Atlético de Madrid': K('#ffffff', '#cb3524', '#272e61', 'stripes', { w: 16, col: '#272e61', cuff: '#272e61' }),
  'Inter': K('#111111', '#0068a8', '#ffd23f', 'stripes', { w: 18, col: '#111111' }),
  'Milan': K('#111111', '#fb090b', '#ffffff', 'stripes', { w: 18, col: '#111111' }),
  'Borussia Dortmund': K('#fde100', '#111111', '#111111', 'solid', { col: '#111111', cuff: '#111111' }),
  'SSC Napoli': K('#12a0d7', '#ffffff', '#ffffff', 'solid', { col: '#0b2a4a', cuff: '#ffffff' }),
  'Chelsea': K('#034694', '#ffffff', '#ffffff', 'solid', { col: '#ffffff', cuff: '#ffffff' }),
  'Juventus': K('#ffffff', '#111111', '#c9a227', 'stripes', { w: 16, col: '#111111' }),
  'FC Porto': K('#ffffff', '#1c3f94', '#1c3f94', 'stripes', { w: 16, col: '#1c3f94' }),
  'Atalanta': K('#111111', '#1e71b8', '#ffffff', 'stripes', { w: 16 }),
  'AS Roma': K('#8e1f2f', '#f0bc42', '#f0bc42', 'solid', { col: '#f0bc42', cuff: '#f0bc42' }),
  'Tottenham': K('#ffffff', '#132257', '#132257', 'solid', { col: '#132257', cuff: '#132257' }),
  'Everton': K('#003399', '#ffffff', '#ffffff', 'solid', { col: '#ffffff' }),
  'Aston Villa': K('#670e36', '#95bfe5', '#f2c94c', 'sleeves', { col: '#95bfe5' }),
  'Athletic Club': K('#ffffff', '#ee2523', '#111111', 'stripes', { w: 16, col: '#111111' }),
  'Galatasaray': K('#fdb912', '#a90432', '#ffffff', 'halves', { col: '#a90432' }),
  'Sunderland': K('#ffffff', '#eb172b', '#111111', 'stripes', { w: 16, col: '#111111' }),
  'VfB Stuttgart': K('#ffffff', '#e32219', '#e32219', 'hband', { col: '#e32219' }),
  'Bayer Leverkusen': K('#111111', '#e32221', '#ffffff', 'solid', { col: '#e32221', cuff: '#e32221' }),
  'Club Brugge': K('#111111', '#0066b3', '#ffffff', 'stripes', { w: 16 }),
  'TSG Hoffenheim': K('#1961b5', '#ffffff', '#ffffff', 'solid', { col: '#ffffff' }),
  'Como': K('#1c4b9c', '#ffffff', '#ffffff', 'solid', { col: '#ffffff' }),
  'Real Sociedad': K('#ffffff', '#0067b1', '#0067b1', 'stripes', { w: 16, col: '#0067b1' }),
  'Lecce': K('#ffd200', '#d71920', '#d71920', 'stripes', { w: 16 }),
  'RB Leipzig': K('#ffffff', '#dd0741', '#dd0741', 'solid', { col: '#0c2043', cuff: '#dd0741' }),
  'Nottingham Forest': K('#dd0000', '#ffffff', '#ffffff', 'solid', { col: '#ffffff' }),
  'Fenerbahçe': K('#163962', '#ffed00', '#ffed00', 'stripes', { w: 16, col: '#ffed00' }),
  'Newcastle': K('#ffffff', '#111111', '#c9a227', 'stripes', { w: 16, col: '#111111' }),
  'Fiorentina': K('#50248f', '#ffffff', '#ffffff', 'solid', { col: '#ffffff' }),
  'Olympiacos FC': K('#ffffff', '#e3001b', '#e3001b', 'stripes', { w: 16, col: '#e3001b' }),
  'Real Betis': K('#ffffff', '#00954c', '#111111', 'stripes', { w: 16, col: '#00954c' }),
  'SC Freiburg': K('#e2001a', '#111111', '#ffffff', 'solid', { col: '#111111' }),
  'Sporting CP': K('#ffffff', '#008057', '#111111', 'hoops', { w: 16, col: '#008057' }),
  'Beşiktaş': K('#ffffff', '#111111', '#111111', 'solid', { col: '#111111', cuff: '#111111' }),
  'Lyon': K('#ffffff', '#e2001a', '#1a5ba6', 'chestbands', { c: '#1a5ba6', col: '#1a5ba6' }),
  'Crystal Palace': K('#1b458f', '#c4122e', '#ffffff', 'stripes', { w: 16 }),
  'Bologna': K('#1a2f48', '#a21c26', '#ffffff', 'stripes', { w: 16 }),
  'SS Lazio': K('#87d8f7', '#ffffff', '#0b2a4a', 'solid', { col: '#0b2a4a' }),
  'Villarreal CF': K('#ffe667', '#005187', '#005187', 'solid', { col: '#005187' }),
  'SL Benfica': K('#e83030', '#ffffff', '#ffffff', 'solid', { col: '#ffffff' }),
  'Eintracht Frankfurt': K('#111111', '#e1000f', '#ffffff', 'sleeves', { col: '#ffffff' }),
  'RC Lens': K('#ffe500', '#ec1c24', '#ec1c24', 'solid', { sl: '#ec1c24', col: '#ec1c24' }),
  'Sassuolo': K('#00a752', '#111111', '#ffffff', 'stripes', { w: 16 }),
  'Brentford': K('#ffffff', '#e30613', '#111111', 'stripes', { w: 16, col: '#111111' }),
  'CA Osasuna': K('#d91a21', '#0a346f', '#ffffff', 'solid', { col: '#0a346f' }),
  'AS Monaco': K('#e7182c', '#ffffff', '#111111', 'diag', { col: '#ffffff' }),
  'PSV': K('#ffffff', '#ed1c24', '#111111', 'stripes', { w: 16, col: '#ed1c24' }),
  'Stade Rennais FC': K('#e13327', '#111111', '#ffffff', 'yoke', { col: '#111111' }),
  'Brighton': K('#ffffff', '#0057b8', '#111111', 'stripes', { w: 16, col: '#0057b8' }),
  'AFC Bournemouth': K('#111111', '#da291c', '#ffffff', 'stripes', { w: 16 }),
  '1. FSV Mainz 05': K('#c3141e', '#ffffff', '#ffffff', 'solid', { col: '#ffffff' }),
  'Rayo Vallecano': K('#ffffff', '#e53027', '#111111', 'sash', { col: '#e53027' }),
  'Leeds United': K('#ffffff', '#ffcd00', '#1d428a', 'solid', { col: '#1d428a', cuff: '#ffcd00' }),
  'Celta': K('#8ac3ee', '#ffffff', '#0b2a4a', 'solid', { col: '#c8102e' }),
  'Base': K('#2f6b45', '#f3ecd8', '#f3ecd8', 'hoops'),
  'Inter Miami': K('#f7b5cd', '#111111', '#111111', 'solid', { col: '#111111', cuff: '#111111' }),
  'Al-Nassr': K('#ffd200', '#1d3f9a', '#1d3f9a', 'solid', { col: '#1d3f9a', cuff: '#1d3f9a' }),
  'Ipswich Town': K('#1f4fa8', '#ffffff', '#ffffff', 'solid', { col: '#ffffff' }),
  'Al-Hilal': K('#1b4fa0', '#ffffff', '#ffffff', 'solid', { col: '#ffffff' }),
  'Deportivo La Coruña': K('#ffffff', '#1d4fa0', '#1d4fa0', 'stripes', { w: 16, col: '#1d4fa0' }),
  'Al-Jazira': K('#c8102e', '#111111', '#ffffff', 'solid', { col: '#111111' }),
  'Al-Sadd': K('#ffffff', '#111111', '#111111', 'solid', { col: '#111111' }),
  // Seleções (modo Copa do Mundo): camisa 1 atual de cada seleção
  'Brasil': K('#ffd23f', '#0b8a43', '#0b8a43', 'solid', { col: '#0b8a43', cuff: '#0b8a43' }),
  'Argentina': K('#ffffff', '#75aadb', '#111111', 'stripes', { w: 18, col: '#111111' }),
  'Alemanha': K('#ffffff', '#111111', '#111111', 'solid', { col: '#111111', cuff: '#111111' }),
  'Alemanha Ocidental': K('#ffffff', '#111111', '#111111', 'solid', { col: '#111111', cuff: '#111111' }),
  'França': K('#1f3a8a', '#ffffff', '#ffffff', 'solid', { col: '#c8102e', cuff: '#ffffff' }),
  'Itália': K('#1e6fd9', '#ffffff', '#ffffff', 'solid', { col: '#ffffff', cuff: '#ffffff' }),
  'Inglaterra': K('#ffffff', '#1d2b5c', '#1d2b5c', 'solid', { col: '#1d2b5c', cuff: '#c8102e' }),
  'Espanha': K('#c8102e', '#ffd23f', '#ffd23f', 'solid', { col: '#ffd23f', cuff: '#ffd23f' }),
  'Holanda': K('#ff6a13', '#111111', '#111111', 'solid', { col: '#111111', cuff: '#111111' }),
  'Bélgica': K('#c8102e', '#111111', '#ffd23f', 'solid', { col: '#111111', cuff: '#ffd23f' }),
  'Uruguai': K('#6cace4', '#111111', '#111111', 'solid', { col: '#111111', cuff: '#111111' }),
  'Portugal': K('#b5121b', '#0b6b3a', '#ffd23f', 'solid', { col: '#0b6b3a', cuff: '#0b6b3a' }),
  'Croácia': K('#ffffff', '#d0202e', '#1d2b5c', 'checks', { col: '#1d2b5c', cuff: '#1d2b5c' }),
  'Polônia': K('#ffffff', '#d0202e', '#d0202e', 'solid', { col: '#d0202e', cuff: '#d0202e' }),
  'Hungria': K('#c8102e', '#ffffff', '#ffffff', 'solid', { col: '#0b6b3a', cuff: '#ffffff' }),
  'Suécia': K('#ffd23f', '#1d4fa0', '#1d4fa0', 'solid', { col: '#1d4fa0', cuff: '#1d4fa0' }),
  'Coreia do Sul': K('#d0202e', '#111111', '#ffffff', 'solid', { col: '#111111', cuff: '#1d3f9a' }),
  'União Soviética': K('#cc0000', '#ffffff', '#ffffff', 'solid', { col: '#ffffff', cuff: '#ffffff' }),
  'Suíça': K('#d0202e', '#ffffff', '#ffffff', 'solid', { col: '#ffffff' }),
  'Tchecoslováquia': K('#d0202e', '#1d4fa0', '#ffffff', 'solid', { col: '#ffffff', cuff: '#1d4fa0' }),
  'Iugoslávia': K('#1d4fa0', '#ffffff', '#ffffff', 'solid', { col: '#d0202e', cuff: '#ffffff' }),
  'Estados Unidos': K('#ffffff', '#1d2b5c', '#1d2b5c', 'solid', { col: '#1d2b5c', cuff: '#c8102e' }),
  'Marrocos': K('#c8102e', '#0b6b3a', '#ffffff', 'solid', { col: '#0b6b3a', cuff: '#0b6b3a' }),
  'Chile': K('#d0202e', '#1d3f9a', '#ffffff', 'solid', { col: '#1d3f9a', cuff: '#ffffff' }),
  'Áustria': K('#d0202e', '#ffffff', '#ffffff', 'solid', { col: '#ffffff', cuff: '#ffffff' }),
  'México': K('#0b6b3a', '#ffffff', '#ffffff', 'solid', { col: '#c8102e', cuff: '#ffffff' }),
  'Colômbia': K('#ffd23f', '#1d3f9a', '#1d3f9a', 'solid', { col: '#1d3f9a', cuff: '#c8102e' }),
  'Dinamarca': K('#d0202e', '#ffffff', '#ffffff', 'solid', { col: '#ffffff', cuff: '#ffffff' }),
  'Turquia': K('#d0202e', '#ffffff', '#ffffff', 'solid', { col: '#ffffff', cuff: '#ffffff' }),
  'Nigéria': K('#0b8a43', '#ffffff', '#ffffff', 'solid', { col: '#ffffff', cuff: '#ffffff' }),
  'Romênia': K('#ffd23f', '#1d3f9a', '#1d3f9a', 'solid', { col: '#1d3f9a', cuff: '#c8102e' }),
  'Bulgária': K('#ffffff', '#0b8a43', '#d0202e', 'solid', { col: '#0b8a43', cuff: '#d0202e' }),
  'Japão': K('#1d3f9a', '#ffffff', '#ffffff', 'solid', { col: '#ffffff', cuff: '#d0202e' }),
  'Gana': K('#ffffff', '#111111', '#111111', 'solid', { col: '#111111', cuff: '#ffd23f' }),
  'Escócia': K('#1d2b5c', '#ffffff', '#ffffff', 'solid', { col: '#ffffff', cuff: '#ffffff' }),
  'Camarões': K('#0b8a43', '#d0202e', '#ffd23f', 'solid', { col: '#d0202e', cuff: '#ffd23f' }),
  'Rússia': K('#ffffff', '#1d3f9a', '#d0202e', 'solid', { col: '#1d3f9a', cuff: '#d0202e' }),
  'Costa do Marfim': K('#ff8200', '#0b8a43', '#ffffff', 'solid', { col: '#0b8a43', cuff: '#ffffff' }),
  'Noruega': K('#d0202e', '#1d2b5c', '#ffffff', 'solid', { col: '#1d2b5c', cuff: '#ffffff' }),
  'Egito': K('#c8102e', '#111111', '#ffffff', 'solid', { col: '#111111', cuff: '#ffffff' }),
  'Peru': K('#ffffff', '#d0202e', '#d0202e', 'sash', { col: '#d0202e' }),
  'Equador': K('#ffd23f', '#1d3f9a', '#1d3f9a', 'solid', { col: '#1d3f9a', cuff: '#d0202e' }),
  'Irlanda do Norte': K('#0b6b3a', '#ffffff', '#ffffff', 'solid', { col: '#ffffff' }),
  'Eslováquia': K('#ffffff', '#1d3f9a', '#1d3f9a', 'solid', { col: '#1d3f9a', cuff: '#d0202e' }),
  'República Tcheca': K('#d0202e', '#1d3f9a', '#ffffff', 'solid', { col: '#ffffff', cuff: '#1d3f9a' }),
  'Irã': K('#ffffff', '#d0202e', '#0b8a43', 'solid', { col: '#0b8a43', cuff: '#d0202e' }),
  'Austrália': K('#ffd23f', '#0b6b3a', '#0b6b3a', 'solid', { col: '#0b6b3a', cuff: '#0b6b3a' }),
  'Senegal': K('#ffffff', '#0b8a43', '#0b8a43', 'solid', { col: '#0b8a43', cuff: '#ffd23f' }),
  'Paraguai': K('#ffffff', '#d0202e', '#1d3f9a', 'stripes', { w: 16, col: '#1d3f9a' }),
  'Canadá': K('#d0202e', '#ffffff', '#ffffff', 'solid', { col: '#ffffff', cuff: '#ffffff' }),
  // Brasileirão
  'Palmeiras': K('#006437', '#ffffff', '#ffffff', 'solid', { col: '#ffffff', cuff: '#ffffff' }),
  'Flamengo': K('#c4161c', '#111111', '#ffffff', 'hoops', { w: 15, col: '#111111' }),
  'Cruzeiro': K('#1b3f94', '#ffffff', '#ffffff', 'solid', { col: '#ffffff', cuff: '#ffffff' }),
  'Corinthians': K('#ffffff', '#111111', '#111111', 'solid', { col: '#111111', cuff: '#111111' }),
  'Vasco': K('#111111', '#ffffff', '#ffffff', 'sash', { col: '#ffffff' }),
  'Botafogo': K('#ffffff', '#111111', '#111111', 'stripes', { w: 14, col: '#111111' }),
  'Bahia': K('#ffffff', '#1d4fa0', '#1d4fa0', 'solid', { col: '#d0202e', cuff: '#1d4fa0' }),
  'Fluminense': K('#ffffff', '#7a1c33', '#ffffff', 'stripes3', { c: '#0b6b3a', col: '#ffffff', cuff: '#7a1c33' }),
  'Santos': K('#ffffff', '#111111', '#111111', 'solid', { col: '#111111', cuff: '#111111' }),
  'Atlético-MG': K('#ffffff', '#111111', '#111111', 'stripes', { w: 14, col: '#111111' }),
  'Athletico-PR': K('#c8102e', '#111111', '#ffffff', 'stripes', { w: 16, col: '#111111' }),
  'Bragantino': K('#ffffff', '#d0202e', '#d0202e', 'solid', { col: '#d0202e', cuff: '#d0202e' }),
  'São Paulo': K('#ffffff', '#d0202e', '#111111', 'chestbands', { c: '#111111', col: '#111111', cuff: '#d0202e' }),
  'Grêmio': K('#ffffff', '#0d80bf', '#ffffff', 'stripes3', { c: '#111111', col: '#111111', cuff: '#0d80bf' }),
  'Internacional': K('#d0202e', '#ffffff', '#ffffff', 'solid', { col: '#ffffff', cuff: '#ffffff' }),
  'Vitória': K('#d0202e', '#111111', '#ffffff', 'stripes', { w: 16, col: '#111111' }),
  'Coritiba': K('#ffffff', '#00544e', '#00544e', 'chestbands', { c: '#00544e', col: '#00544e' }),
  'Mirassol': K('#ffd200', '#0a7d3e', '#0a7d3e', 'solid', { col: '#0a7d3e', cuff: '#0a7d3e' }),
  'Remo': K('#0b1f4d', '#ffffff', '#ffffff', 'solid', { col: '#ffffff', cuff: '#ffffff' }),
  'Chapecoense': K('#0a8a3e', '#ffffff', '#ffffff', 'solid', { col: '#ffffff', cuff: '#ffffff' }),
  // Libertadores
  'Peñarol': K('#111111', '#ffd200', '#ffd200', 'stripes', { w: 16, col: '#ffd200' }),
  'Independiente': K('#d0202e', '#ffffff', '#ffffff', 'solid', { col: '#ffffff', cuff: '#ffffff' }),
  'Racing': K('#ffffff', '#7fc4ef', '#0b2a4a', 'stripes', { w: 16, col: '#0b2a4a' }),
  'Estudiantes': K('#ffffff', '#d0202e', '#111111', 'stripes', { w: 16, col: '#d0202e' }),
  'Nacional': K('#ffffff', '#1d3f9a', '#1d3f9a', 'solid', { col: '#d0202e', cuff: '#1d3f9a' }),
  'Boca Juniors': K('#0b3c8c', '#ffd200', '#ffd200', 'hband', { col: '#ffd200' }),
  'Olimpia': K('#ffffff', '#111111', '#111111', 'hband', { col: '#111111' }),
  'Argentinos Juniors': K('#d0202e', '#ffffff', '#ffffff', 'solid', { col: '#ffffff', cuff: '#ffffff' }),
  'River Plate': K('#ffffff', '#d0202e', '#111111', 'sash', { col: '#111111' }),
  'Atlético Nacional': K('#ffffff', '#0a8a3e', '#0a8a3e', 'stripes', { w: 16, col: '#0a8a3e' }),
  'Colo-Colo': K('#ffffff', '#111111', '#111111', 'solid', { col: '#111111', cuff: '#111111' }),
  'Vélez Sarsfield': K('#ffffff', '#1d3f9a', '#1d3f9a', 'chevron'),
  'Once Caldas': K('#ffffff', '#111111', '#111111', 'solid', { col: '#111111', cuff: '#111111' }),
  'LDU Quito': K('#ffffff', '#d0202e', '#1d3f9a', 'solid', { col: '#1d3f9a', cuff: '#d0202e' }),
  'San Lorenzo': K('#1d3f9a', '#d0202e', '#ffffff', 'stripes', { w: 16 }),
};
const DEFAULT = K('#3a4a42', '#f3ecd8', '#f3ecd8');

let uid = 0;
const escx = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
const SHIRT = 'M62,22 L82,12 Q100,24 118,12 L138,22 L186,52 L168,86 L148,76 L148,186 Q100,194 52,186 L52,76 L32,86 L14,52 Z';

// Camisa vista de costas com o nome do jogador
const SLEEVE_L = 'M62,22 L14,52 L32,86 L52,76 Z', SLEEVE_R = 'M138,22 L186,52 L168,86 L148,76 Z';
function lum(hex) { const n = parseInt(hex.slice(1), 16); const r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
export function jerseySVG(club, name) {
  const k = KITS[club] || DEFAULT, id = 'cj' + (++uid), o = k.o || {}, c = o.c || k.s;
  const R = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
  let pat = '';
  switch (k.pat) {
    case 'stripes': { const w = o.w || 13; let n = 0; for (let x = 100 - w / 2 - Math.ceil(70 / (2 * w)) * 2 * w; x < 200; x += 2 * w) pat += R(x, 0, w, 200, o.c && (n++ % 2) ? o.c : k.s); break; } // listras verticais (alternando s e c, se houver c)
    case 'pinstripes': for (let x = 20; x < 200; x += 14) pat += R(x, 0, 3, 200, k.s); break;
    case 'stripes3': { let n = 0; for (let x = 18; x < 200; x += 30) pat += R(x, 0, 11, 200, k.s) + R(x + 15, 0, 11, 200, c); break; } // ex.: Fluminense, Grêmio
    case 'hoops': { const w = o.w || 15; for (let y = 30; y < 200; y += 2 * w) pat += R(0, y, 200, w, k.s); break; }
    case 'halves': pat = R(100, 0, 100, 200, k.s); break;
    case 'sash': pat = (o.c ? `<polygon points="34,40 76,40 176,190 134,190" fill="${o.c}"/>` : '') + `<polygon points="40,40 70,40 170,190 140,190" fill="${k.s}"/>`; break;
    case 'hband': pat = (o.c ? R(0, 72, 200, 46, o.c) : '') + R(0, 78, 200, 34, k.s); break;
    case 'chestbands': pat = R(0, 84, 200, 17, k.s) + R(0, 105, 200, 17, c); break; // faixas no peito (ex.: São Paulo)
    case 'chevron': pat = `<polygon points="62,22 100,96 138,22 124,22 100,70 76,22" fill="${k.s}"/>`; break;
    case 'band': pat = R(88, 0, 24, 200, k.s); break;
    case 'centerband': pat = R(76, 0, 48, 200, c) + R(84, 0, 32, 200, k.s); break; // faixa central com filetes (ex.: PSG)
    case 'sleeves': pat = `<path d="${SLEEVE_L}" fill="${k.s}"/><path d="${SLEEVE_R}" fill="${k.s}"/>`; break;
    case 'diag': pat = `<polygon points="0,170 200,40 200,200 0,200" fill="${k.s}"/>`; break; // metade em diagonal (ex.: Monaco)
    case 'checks': for (let y = 0; y < 200; y += 16) for (let x = (y / 16) % 2 ? 16 : 0; x < 200; x += 32) pat += R(x, y, 16, 16, k.s); break; // xadrez (Croácia)
    case 'yoke': pat = `<path d="M0,0 L200,0 L200,62 Q100,74 0,62 Z" fill="${k.s}"/>`; break; // ombros de outra cor
  }
  if (o.sl) pat += `<path d="${SLEEVE_L}" fill="${o.sl}"/><path d="${SLEEVE_R}" fill="${o.sl}"/>`;
  const parts = String(name).split(' ');
  const last = parts.slice(-1)[0].toUpperCase();
  const label = last.length > 3 ? last : String(name).toUpperCase();
  const fs = Math.max(12, Math.min(26, Math.floor(118 / Math.max(4, label.length) * 1.55)));
  // cor do nome: a cor de detalhe do clube, com contorno contrastante para ler bem sobre listras
  const fill = k.t, edge = lum(fill) > 0.6 ? 'rgba(10,14,12,.85)' : 'rgba(255,255,255,.9)';
  const busy = ['stripes', 'pinstripes', 'stripes3', 'hoops', 'halves', 'sash', 'band', 'centerband', 'checks', 'diag'].includes(k.pat);
  return `<svg class="jersey" viewBox="0 0 200 200" aria-hidden="true">
    <defs><clipPath id="${id}"><path d="${SHIRT}"/></clipPath>
    <linearGradient id="${id}g" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity=".10"/><stop offset="1" stop-color="#000" stop-opacity=".26"/></linearGradient>
    <linearGradient id="${id}v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient></defs>
    <g clip-path="url(#${id})"><rect width="200" height="200" fill="${k.p}"/>${pat}
      <path d="M14,52 L32,86 L36,84 L18,50 Z M186,52 L168,86 L164,84 L182,50 Z" fill="${o.cuff || k.s}" opacity=".9"/>
      <rect width="200" height="200" fill="url(#${id}g)"/><rect width="200" height="200" fill="url(#${id}v)"/></g>
    <path d="${SHIRT}" fill="none" stroke="rgba(0,0,0,.5)" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M82,12 Q100,26 118,12 L114,10 Q100,20 86,10 Z" fill="${o.col || k.s}" stroke="rgba(0,0,0,.35)" stroke-width="1.5"/>
    <text x="100" y="${54 + fs * 0.6}" text-anchor="middle" font-family="'Saira Condensed', 'Archivo Narrow', sans-serif" font-weight="800" font-size="${fs}" letter-spacing="${fs > 18 ? 2 : 1}"
      fill="${fill}" stroke="${edge}" stroke-width="${busy ? 4 : 1.6}" stroke-linejoin="round" paint-order="stroke">${escx(label)}</text>
  </svg>`;
}

// Cores de cada escudo da sala (transmissão do jogo, placar e destaque da tela do técnico): a camisa do clube quando existe,
// senão as duas cores principais abaixo. Escudo novo sem camisa ilustrada precisa entrar aqui.
const CREST_ALIAS = { barcelona: 'FC Barcelona', 'athletic-bilbao': 'Athletic Club', napoli: 'SSC Napoli', roma: 'AS Roma' };
const CREST_COLORS = {
  'rb-bragantino': ['#ffffff', '#d6001c'], 'america-mg': ['#007a3d', '#111111'], 'atletico-go': ['#d8232a', '#111111'], avai: ['#0057a8', '#ffffff'],
  ceara: ['#111111', '#ffffff'], cuiaba: ['#ffd400', '#007a3d'], fortaleza: ['#0b3f91', '#e30613'], goias: ['#00843d', '#ffffff'], juventude: ['#008a3e', '#ffffff'],
  sevilla: ['#ffffff', '#d7182a'], valencia: ['#ffffff', '#111111'], lazio: ['#87cefa', '#ffffff'], schalke: ['#004d9d', '#ffffff'],
  'olympique-de-marseille': ['#ffffff', '#2faee0'], monaco: ['#e30613', '#ffffff'], lille: ['#e01e13', '#1c2b5a'], 'athletic-mg': ['#111111', '#ffffff'],
  'botafogo-sp': ['#e30613', '#ffffff'], crb: ['#e30613', '#ffffff'], criciuma: ['#ffd400', '#111111'], londrina: ['#2aa3dd', '#ffffff'], nautico: ['#e30613', '#ffffff'],
  novorizontino: ['#ffd400', '#111111'], 'operario-pr': ['#111111', '#ffffff'], 'ponte-preta': ['#ffffff', '#111111'], 'sao-bernardo': ['#ffd400', '#111111'],
  sport: ['#e30613', '#111111'], 'vila-nova': ['#e30613', '#ffffff'], 'cerro-porteno': ['#c8102e', '#0033a0'], 'universidad-de-chile': ['#0033a0', '#e30613'],
  millonarios: ['#0033a0', '#ffffff'], 'ldu-quito': ['#ffffff', '#c8102e'], 'barcelona-sc': ['#ffd400', '#e30613'], 'independiente-del-valle': ['#111111', '#ffffff'],
  universitario: ['#f5f0dc', '#8a1538'], 'alianza-lima': ['#0b2a6f', '#ffffff'], bolivar: ['#5bc2e7', '#ffffff'],
};
// { p: cor principal, s: secundária } do escudo, ou null
export function crestColors(id, name) {
  const k = KITS[CREST_ALIAS[id]] || KITS[name];
  if (k) return { p: k.p, s: k.pat === 'solid' && k.o && k.o.col ? k.o.col : k.s };
  const c = CREST_COLORS[id]; return c ? { p: c[0], s: c[1] } : null;
}
