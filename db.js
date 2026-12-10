// Bases de jogadores (modos). O modo Europa e o modo Brasileirão têm réguas de overall independentes.
// Regra: todo modo novo precisa da logo da competição em icons/logo-<id>.png (mostrada num selo branco, classe .mlogo) e de um tema (data-mode no <body>).
// Os ícones genéricos antigos (icons/<id>.svg) ficam guardados como reserva.
// Cada base é baixada só quando o modo é usado (loadBase), para o site abrir rápido no celular.
const LOAD = {
  europa: () => import('./players.js').then(m => m.PLAYERS),
  brasileirao: () => import('./players_br.js').then(m => m.PLAYERS_BR),
  copa: () => import('./players_copa.js').then(m => m.PLAYERS_COPA),
  libertadores: () => import('./players_liberta.js').then(m => m.PLAYERS_LIBERTA),
};

export const MODES = {
  europa: { name: 'Europa', icon: 'icons/logo-europa.png', list: null, tiers: [84, 91], cores: [[90, 'elite'], [85, 'gold'], [0, 'silver']], special: 88, desc: 'Cinco grandes ligas, Champions e Liga Europa' },
  brasileirao: { name: 'Brasileirão', icon: 'icons/logo-brasileirao.png', list: null, tiers: [82, 87], cores: [[85, 'gold'], [78, 'verde'], [0, 'silver']], special: 85, desc: 'Os 20 clubes da Série A 2026' },
  copa: { name: 'Copa do Mundo', icon: 'icons/logo-copa.png', list: null, tiers: [91, 95], cores: [[94, 'prime'], [90, 'icone'], [86, 'ouro-esp'], [83, 'gold'], [0, 'silver']], special: 91, desc: 'Lendas de todas as Copas, de 1930 a 2026', versions: true, verLabel: 'Copa do Mundo' },
  libertadores: { name: 'Libertadores', icon: 'icons/logo-libertadores.png', list: null, tiers: [87, 90], cores: [[89, 'ouro-escuro'], [85, 'gold'], [0, 'bronze']], special: 90, desc: 'Campeões da América, de 1960 a 2025', versions: true, verLabel: 'Libertadores' },
};
// Fotos dos jogadores desligadas (dez/2026, decisão do Marcos): a carta mostra camisa e o campinho, as iniciais.
// O pipeline de fotos continua em tools/fotos/; para religar, troque para true.
export const FOTOS = false;
export const BASES = {};
export const BASE_NAMES = Object.fromEntries(Object.entries(MODES).map(([k, m]) => [k, m.name]));
export let PLAYERS = [];
export let BASE = 'europa';
const pending = {}, listeners = [];
const pick = b => MODES[b] ? b : 'europa';
export const baseReady = b => !!MODES[pick(b)].list;
// baixa a base do modo (uma vez); avisa quem pediu para saber quando ficar pronta
export function loadBase(b) {
  b = pick(b);
  if (MODES[b].list) return Promise.resolve(MODES[b].list);
  return pending[b] = pending[b] || LOAD[b]().then(list => {
    if (!FOTOS) list.forEach(p => { delete p.ft; });
    MODES[b].list = list; BASES[b] = list; if (BASE === b) PLAYERS = list;
    listeners.forEach(f => { try { f(b); } catch (e) {} });
    return list;
  });
}
export const onBaseLoaded = f => { listeners.push(f); };
// troca a base em uso (ligação viva: quem importa PLAYERS passa a ver a nova lista) e o tema de cores do site.
// Se a base ainda não chegou, começa a baixar; quem precisa dela de fato usa await loadBase(b) antes.
export function setBase(b) {
  BASE = pick(b); PLAYERS = MODES[BASE].list || [];
  if (!MODES[BASE].list) loadBase(BASE);
  if (typeof document !== 'undefined') document.body.dataset.mode = BASE;
}
// faixas de craque de cada modo: [lance mínimo de 5%, lance mínimo de 10%] (também usadas para cor da carta e pote)
export const tiersOf = b => (MODES[b] || MODES.europa).tiers;
// cor da carta por faixa de OVR (só visual; não mexe no pote nem nos lances): cada modo tem a sua escala em cores
export const corOf = (b, o) => (MODES[b] || MODES.europa).cores.find(([min]) => o >= min)[1];
// a partir de que nota os jogadores (não lendas) têm especial, em cada modo
export const specialOf = b => (MODES[b] || MODES.europa).special;
export const ovrRange = b => { const l = MODES[pick(b)].list || []; const o = l.map(p => p.o); return o.length ? [Math.min(...o), Math.max(...o)] : [0, 0]; };
