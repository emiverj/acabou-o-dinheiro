// Acabou o dinheiro? — regras, simulação e motor do leilão (roda no navegador do anfitrião)
// Ao mudar qualquer regra aqui, atualize também o livro de regras em rules.js
import { PLAYERS, tiersOf, BASE } from './db.js';
const BASE_NOW = () => BASE;

export const POS_PT = { GK:'GOL', CB:'ZAG', LB:'LE', RB:'LD', LWB:'ALE', RWB:'ALD', CDM:'VOL', CM:'MC', CAM:'MEI', LM:'ME', RM:'MD', LW:'PE', RW:'PD', ST:'ATA', CF:'SA' };
export const COLORS = ['#ffc833','#ff6b5a','#5ab0ff','#b98cff','#3ddc84','#ff9a3d','#ff7ac6','#7ae0e0','#d4e157','#a1887f'];
export const BOT_NAMES = [['Ressaca EC','Prof. Zeca'],['Bola Murcha FC','Seu Juvenal'],['Canela Seca AC','Dona Cida'],['Real Várzea','Mister Tonhão'],['Atlético Resenha','Pardal'],['Unidos do Churrasco','Tia Neide'],['EC Fominha','Careca do Bar'],['Sport Club Galera','Prof. Xandão']];
export const SPEEDS = { normal:{ open:10, reset:6, after:2200, ai:[500,1700] }, rapido:{ open:7, reset:4, after:1500, ai:[300,1100] } };

/* ---------------- Formações ---------------- */
const BACK4 = [['LB',14,27],['CB',38,22],['CB',62,22],['RB',86,27]];
const BACK3 = [['CB',26,22],['CB',50,19],['CB',74,22]];
const BACK5 = [['LB',9,34],['CB',30,22],['CB',50,19],['CB',70,22],['RB',91,34]];
const GKS = [['GK',50,6]];
const f = (...parts) => parts.flat().map(([pos,x,y]) => ({ pos, x, y }));
export const FORMATIONS = {
  '4-3-3':          f(GKS, BACK4, [['CM',28,50],['CDM',50,42],['CM',72,50],['LW',17,77],['ST',50,85],['RW',83,77]]),
  '4-3-3 Ofensivo': f(GKS, BACK4, [['CM',28,48],['CAM',50,61],['CM',72,48],['LW',17,78],['ST',50,86],['RW',83,78]]),
  '4-4-2':          f(GKS, BACK4, [['LM',13,56],['CM',38,48],['CM',62,48],['RM',87,56],['ST',38,83],['ST',62,83]]),
  '4-2-3-1':        f(GKS, BACK4, [['CDM',37,42],['CDM',63,42],['LM',15,64],['CAM',50,64],['RM',85,64],['ST',50,86]]),
  '4-1-2-1-2 Losango': f(GKS, BACK4, [['CDM',50,38],['CM',28,52],['CM',72,52],['CAM',50,65],['ST',37,85],['ST',63,85]]),
  '3-5-2':          f(GKS, BACK3, [['CDM',37,42],['CDM',63,42],['LM',11,57],['CAM',50,63],['RM',89,57],['ST',37,85],['ST',63,85]]),
  '3-4-3':          f(GKS, BACK3, [['LM',11,54],['CM',37,49],['CM',63,49],['RM',89,54],['LW',19,79],['ST',50,86],['RW',81,79]]),
  '5-3-2':          f(GKS, BACK5, [['CM',28,52],['CDM',50,45],['CM',72,52],['ST',37,84],['ST',63,84]]),
  '4-1-4-1':        f(GKS, BACK4, [['CDM',50,40],['LM',13,60],['CM',37,56],['CM',63,56],['RM',87,60],['ST',50,85]]),
  '4-4-1-1':        f(GKS, BACK4, [['LM',13,52],['CM',38,46],['CM',62,46],['RM',87,52],['CF',50,69],['ST',50,86]]),
  '4-2-2-2 Quadrado mágico': f(GKS, BACK4, [['CDM',36,42],['CDM',64,42],['CAM',27,64],['CAM',73,64],['ST',37,85],['ST',63,85]]),
  '3-4-2-1':        f(GKS, BACK3, [['LM',11,50],['CM',37,45],['CM',63,45],['RM',89,50],['CAM',33,68],['CAM',67,68],['ST',50,86]]),
  '5-4-1':          f(GKS, BACK5, [['LM',13,57],['CM',38,50],['CM',62,50],['RM',87,57],['ST',50,85]]),
};
export const FORMATION_NAMES = Object.keys(FORMATIONS);
/* ---------------- Jogadores ---------------- */
export function getP(state, id) {
  if (id >= 1000) return state.base[id];
  const p = PLAYERS[id];
  if (state.penal && state.penal[id]) return { ...p, o: p.o - 5, s: p.s.map(x => x - 5), pen: true };
  return p;
}
export const isGK = p => p.p === 'GK';

// funções equivalentes: trocar entre elas não custa rendimento
const EQUIV = { ST:['CF'], CF:['ST'], CM:['CDM'], CDM:['CM'], LB:['LWB'], LWB:['LB'], RB:['RWB'], RWB:['RB'], LM:['LW'], LW:['LM'], RM:['RW'], RW:['RM'] };
const LINE = { GK:0, CB:1, LB:1, RB:1, LWB:1, RWB:1, CDM:2, CM:2, CAM:2, LM:2, RM:2, LW:3, RW:3, ST:3, CF:3 };
const NEAR = { LB:['LWB','LM'], RB:['RWB','RM'], LWB:['LB','LM'], RWB:['RB','RM'], CB:['CDM'], CDM:['CM','CB'], CM:['CDM','CAM'],
  CAM:['CM','CF','ST'], LM:['LW','LWB','CM'], RM:['RW','RWB','CM'], LW:['LM','ST'], RW:['RM','ST'], ST:['CF','CAM'], CF:['ST','CAM'] };
export function fit(p, slot) {
  if ((p.p === 'GK') !== (slot === 'GK')) return 0.35;
  if (p.p === slot) return 1;
  // posição alternativa ou função equivalente rendem 100% (como diz o livro de regras)
  if (p.a.includes(slot)) return 1;
  const eq = EQUIV[slot] || [];
  if (eq.includes(p.p) || p.a.some(a => eq.includes(a))) return 1;
  const near = NEAR[slot] || [];
  if (near.includes(p.p) || p.a.some(a => near.includes(a))) return 0.9;
  const d = Math.abs(LINE[p.p] - LINE[slot]);
  return d === 0 ? 0.82 : d === 1 ? 0.72 : 0.6;
}
export function fitLevel(p, slot) { const v = fit(p, slot); return v >= 0.97 ? 'ok' : v >= 0.88 ? 'near' : 'bad'; }

// pesos [RIT, FIN, PAS, DRI, DEF, FIS] por função (escondidos dos jogadores)
const W = { ST:[.2,.45,.05,.15,0,.15], CF:[.15,.35,.15,.3,0,.05], LW:[.3,.2,.15,.35,0,0], RW:[.3,.2,.15,.35,0,0],
  LM:[.25,.15,.25,.3,.05,0], RM:[.25,.15,.25,.3,.05,0], CAM:[.1,.25,.35,.3,0,0], CM:[.05,.1,.4,.25,.1,.1],
  CDM:[.05,0,.25,.1,.4,.2], LB:[.3,0,.15,.1,.3,.15], RB:[.3,0,.15,.1,.3,.15], LWB:[.3,0,.2,.15,.25,.1], RWB:[.3,0,.2,.15,.25,.1], CB:[.1,0,.05,0,.6,.25] };
export function slotScore(p, slot) {
  if (slot === 'GK') return p.p === 'GK' ? p.o : p.o * 0.35;
  if (p.p === 'GK') return 30;
  const w = W[slot]; let d = 0; for (let i = 0; i < 6; i++) d += w[i] * p.s[i];
  return (0.55 * d + 0.45 * p.o) * fit(p, slot);
}

/* Atribuição ótima (Húngaro) dos jogadores nas 11 vagas (com banco, os que sobram ficam de fora) */
function hungarian(cost) {
  const n = cost.length, u = Array(n+1).fill(0), v = Array(n+1).fill(0), p = Array(n+1).fill(0), way = Array(n+1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i; let j0 = 0; const minv = Array(n+1).fill(Infinity), used = Array(n+1).fill(false);
    do {
      used[j0] = true; const i0 = p[j0]; let delta = Infinity, j1 = 0;
      for (let j = 1; j <= n; j++) if (!used[j]) {
        const cur = cost[i0-1][j-1] - u[i0] - v[j];
        if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
        if (minv[j] < delta) { delta = minv[j]; j1 = j; }
      }
      for (let j = 0; j <= n; j++) { if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta; }
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const res = Array(n); for (let j = 1; j <= n; j++) res[p[j]-1] = j-1; return res; // res[row]=col
}
export function autoLineup(state, squad, formation) {
  const slots = FORMATIONS[formation];
  const ps = squad.map(id => getP(state, id));
  // leve preferência pela posição principal quando a nota empata
  const cost = slots.map(s => ps.map(p => -slotScore(p, s.pos) - (p.p === s.pos ? 0.05 : 0)));
  // elenco com banco: vagas fantasmas (custo zero) completam a matriz quadrada; quem cai nelas fica no banco
  while (cost.length < ps.length) cost.push(ps.map(() => 0));
  const a = hungarian(cost);
  const lineup = slots.map((s, i) => squad[a[i]]);
  return lineup;
}
/* Força por setor */
const SECT = { ST:{a:1}, CF:{a:.9,m:.3}, LW:{a:.85,m:.2}, RW:{a:.85,m:.2}, LM:{a:.4,m:.7,d:.1}, RM:{a:.4,m:.7,d:.1},
  CAM:{a:.55,m:.7}, CM:{a:.15,m:1,d:.2}, CDM:{m:.7,d:.6}, LB:{d:.9,m:.15,a:.1}, RB:{d:.9,m:.15,a:.1},
  LWB:{d:.75,m:.25,a:.15}, RWB:{d:.75,m:.25,a:.15}, CB:{d:1}, GK:{d:.9} };
const BASEVOL = { a:3.1, m:3.6, d:5.3 };
/* ---------------- Cartas coringa (opção da sala) ----------------
   Olheiro: revela OVR e atributos do jogador do lote atual só para quem usou (5 por leilão).
   Lock In: antes de uma rodada, um titular joga com +5 e aparece mais nos gols (1 por campeonato). */
export const SCOUT_USES = 5, LOCK_USES = 1, LOCK_BONUS = 5;
export const cardsOn = state => !!(state && state.settings && state.settings.cards);
const cardsOf = (state, id) => { state.cards = state.cards || {}; return state.cards[id] = state.cards[id] || { scout: 0, scoutLots: [], lock: 0 }; };
export const scoutLeft = (state, id) => SCOUT_USES - ((state.cards && state.cards[id] && state.cards[id].scout) || 0);
export const lockLeft = (state, id) => LOCK_USES - ((state.cards && state.cards[id] && state.cards[id].lock) || 0);
export const scouted = (state, id, lotNo) => !!(state.cards && state.cards[id] && state.cards[id].scoutLots.includes(lotNo));
export function useScout(state, teamId, lotNo) {
  if (!cardsOn(state) || state.phase !== 'auction' || !state.lot || state.lot.no !== lotNo || state.lot.status !== 'open') return 'Agora não dá para usar o Olheiro';
  const c = cardsOf(state, teamId); if (c.scoutLots.includes(lotNo)) return null;
  if (c.scout >= SCOUT_USES) return 'Seus olheiros acabaram';
  c.scout++; c.scoutLots.push(lotNo); return null;
}
function lockOf(state, team) { const L = state.cup && state.cup.lock; return L && L[team.id] != null ? L[team.id] : null; }
export const lockedPlayer = (state, teamId) => (state.cup && state.cup.lock && state.cup.lock[teamId] != null) ? state.cup.lock[teamId] : null;
export function useLock(state, teamId, pid) {
  const cup = state.cup, t = state.teams.find(x => x.id === teamId);
  if (!cardsOn(state) || state.phase !== 'cup' || !cup || cup.live || cup.done || !t) return 'O Lock In é escolhido entre as rodadas';
  if (!(t.lineup || []).includes(pid)) return 'Escolha um titular';
  if (playOf(state, teamId)) return 'Só dá para usar uma carta por rodada';
  const c = cardsOf(state, teamId), cur = lockedPlayer(state, teamId);
  if (cur == null && c.lock >= LOCK_USES) return 'Você já usou o Lock In neste campeonato';
  if (cur == null) c.lock++;
  cup.lock = cup.lock || {}; cup.lock[teamId] = pid; return null;
}
/* Cartas de campeonato (além do Lock In): cada uma vale 1 vez por campeonato e cada time usa no máximo 1 carta por rodada. */
export const TEMPORADA_BONUS = 1.5, CANSACO = 1, MARCACAO = 8;
export const CUP_CARDS = {
  lock: { n: 'Lock In', i: '🔒', d: `Um titular joga a rodada com +${LOCK_BONUS} de rendimento e mais chance de fazer gol.` },
  temporada: { n: 'Jogo da Temporada', i: '🔥', d: `O time dá tudo: +${String(TEMPORADA_BONUS).replace('.', ',')} no ataque, no meio e na defesa nesta rodada. Na rodada seguinte, o cansaço cobra: −${CANSACO} nos três setores.` },
  caldeirao: { n: 'Caldeirão', i: '🏟️', d: 'A torcida empurra: +12% de chance de gol para o seu time e −6% para o adversário nesta partida (vale até em final de campo neutro).' },
  marcacao: { n: 'Marcação individual', i: '🎯', d: `Escolha um titular do adversário: nesta partida ele disputa os lances com −${MARCACAO}, aparece metade das vezes na hora do gol e a habilidade especial dele não vale.` },
};
const playOf = (state, teamId) => (state.cup && state.cup.play && state.cup.play[teamId]) || null;
export const cardUsed = (state, id, k) => !!(state.cards && state.cards[id] && state.cards[id].used && state.cards[id].used[k]);
// qual carta o time já escolheu para a próxima rodada (Lock In conta)
export function roundCard(state, teamId) { if (lockedPlayer(state, teamId) != null) return 'lock'; const p = playOf(state, teamId); return p ? p.card : null; }
export function opponentOf(state, teamId) { const m = currentRound(state).find(x => x.h === teamId || x.a === teamId); return m ? (m.h === teamId ? m.a : m.h) : null; }
export function useCupCard(state, teamId, card, target) {
  const cup = state.cup, t = state.teams.find(x => x.id === teamId);
  if (!cardsOn(state) || state.phase !== 'cup' || !cup || cup.live || cup.done || !t) return 'As cartas são usadas entre as rodadas';
  if (!CUP_CARDS[card] || card === 'lock') return 'Carta inválida';
  const cur = roundCard(state, teamId);
  if (cur && cur !== card) return 'Só dá para usar uma carta por rodada';
  const c = cardsOf(state, teamId); c.used = c.used || {};
  if (c.used[card] && cur !== card) return 'Você já usou essa carta neste campeonato';
  const opp = opponentOf(state, teamId); if (!opp) return 'Você não joga nesta rodada';
  if (card === 'marcacao') { const O = state.teams.find(x => x.id === opp); if (!(O.lineup || []).includes(+target)) return 'Escolha um titular do adversário'; }
  c.used[card] = true; cup.play = cup.play || {}; cup.play[teamId] = { card, target: card === 'marcacao' ? +target : null }; return null;
}
export function cancelCupCard(state, teamId) { const p = playOf(state, teamId); if (!p || state.cup.live) return; delete state.cup.play[teamId]; cardsOf(state, teamId).used[p.card] = false; }
// jogador sob marcação individual de algum adversário nesta rodada
function marked(state, pid) { const P_ = state.cup && state.cup.play; if (!P_ || pid == null) return false; for (const k in P_) if (P_[k].card === 'marcacao' && P_[k].target === pid) return true; return false; }
// bots: Caldeirão no mata-mata; Marcação no melhor jogador (de preferência especial) de um adversário mais forte; Jogo da Temporada na reta final
function botCards(state) {
  const cup = state.cup; if (!cardsOn(state) || !cup) return;
  const late = cup.phase === 'ko' || (cup.rounds && cup.ri >= cup.rounds.length - 2);
  currentRound(state).forEach(m => [m.h, m.a].forEach(id => {
    const t = state.teams.find(x => x.id === id); if (!t || !t.bot || roundCard(state, id)) return;
    const oid = m.h === id ? m.a : m.h, O = state.teams.find(x => x.id === oid); if (!O) return;
    const s_ = strength(state, t), o = strength(state, O), gap = (o.a + o.m + o.d) - (s_.a + s_.m + s_.d);
    if (cup.phase === 'ko' && !cardUsed(state, id, 'caldeirao')) { useCupCard(state, id, 'caldeirao'); return; }
    if (gap > 4 && !cardUsed(state, id, 'marcacao')) {
      const alvo = onField(state, O).filter(x => x.pos !== 'GK').sort((a, b) => (habOf(b.p) ? 6 : 0) + b.p.o - ((habOf(a.p) ? 6 : 0) + a.p.o))[0];
      if (alvo) { useCupCard(state, id, 'marcacao', alvo.id); return; }
    }
    if ((gap > 2 || late) && !cardUsed(state, id, 'temporada') && Math.random() < 0.5) useCupCard(state, id, 'temporada');
  }));
}
export function cancelLock(state, teamId) { const cup = state.cup; if (!cup || cup.live || !cup.lock || cup.lock[teamId] == null) return; delete cup.lock[teamId]; cardsOf(state, teamId).lock--; }
// bots guardam o Lock In para a reta final (última rodada da liga ou mata-mata) e escolhem o melhor do ataque
function botLocks(state) {
  const cup = state.cup; if (!cardsOn(state) || !cup) return;
  const late = cup.phase === 'ko' || (cup.rounds && cup.ri >= cup.rounds.length - 1);
  if (!late) return;
  currentRound(state).forEach(m => [m.h, m.a].forEach(id => {
    const t = state.teams.find(x => x.id === id); if (!t || !botLike(t) || lockLeft(state, id) <= 0 || lockedPlayer(state, id) != null || playOf(state, id)) return;
    const best = onField(state, t).filter(x => x.pos !== 'GK').sort((a, b) => b.p.o * (SECT[b.pos].a || .3) - a.p.o * (SECT[a.pos].a || .3))[0];
    if (best) useLock(state, id, best.id);
  }));
}
/* Habilidades especiais: cada carta especial tem uma (campo hb). Só valem com o jogador entre os titulares.
   Bônus de setor entram na força do time (aparecem na comparação de setores); os de gol mexem na chance de gol da partida, com teto. */
export const HAB = {
  artilheiro: { n: 'Faro de gol', i: '🎯', d: 'Aparece muito mais na hora do gol. Time: +4% de chance de gol.', c: 'Marca mais · +4% de gol' },
  decisivo: { n: 'Jogo grande', i: '🏆', d: 'No mata-mata e na última rodada: time +10% de chance de gol e ele aparece mais nos gols.', c: 'Cresce no mata-mata' },
  garcom: { n: 'Visão de jogo', i: '🎼', d: '+1 no meio-campo e muito mais assistências.', c: '+1 no meio · mais assistências' },
  batedor: { n: 'Bola parada', i: '💥', d: 'Cobra faltas e pênaltis: mais gols de falta. Time: +3% de chance de gol.', c: 'Cobra faltas e pênaltis' },
  driblador: { n: 'Drible', i: '🌀', d: 'Cava mais pênaltis. Time: +5% de chance de gol.', c: 'Cava pênaltis · +5% de gol' },
  velocista: { n: 'Arrancada', i: '🚀', d: 'Time: +5% de chance de gol, ou +10% jogando no contra-ataque.', c: '+5% de gol · +10% no contra' },
  cabeceador: { n: 'Dono da área', i: '🗿', d: 'Marca muito mais de cabeça. Com jogo aéreo ou pelas pontas: time +5% de chance de gol.', c: 'Gols de cabeça · jogo aéreo' },
  motor: { n: 'Pulmão', i: '⚙️', d: '+0,5 no meio e +0,5 na defesa (+1 no meio com pressão alta).', c: '+0,5 no meio e na defesa' },
  xerife: { n: 'Xerife', i: '🛡️', d: '+1 na defesa e o adversário marca menos de cabeça.', c: '+1 na defesa · corta cabeçadas' },
  paredao: { n: 'Paredão', i: '🧤', d: 'No gol: adversário −7% de chance de gol e mais pênaltis defendidos.', c: 'Adversário −7% de gol' },
  lider: { n: 'Liderança', i: '©️', d: '+0,4 no ataque, no meio e na defesa.', c: '+0,4 em todos os setores' },
};
export const habOf = p => p && p.hb && HAB[p.hb] ? p.hb : null;
// bônus de setor das habilidades: somam, mas cada setor ganha no máximo +1,5
function habSectors(state, team, r) {
  const b = { a: 0, m: 0, d: 0 };
  (team.lineup || []).forEach(id => {
    if (id == null || marked(state, id)) return; const h = habOf(getP(state, id)); if (!h) return;
    if (h === 'garcom') b.m += 1;
    if (h === 'motor') { b.m += team.tactic === 'pressao' ? 1 : 0.5; b.d += 0.5; }
    if (h === 'xerife') b.d += 1;
    if (h === 'lider') { b.a += 0.4; b.m += 0.4; b.d += 0.4; }
  });
  for (const k in b) r[k] += Math.min(1.5, b[k]);
}
// jogo grande: mata-mata ou última rodada da liga
const bigGame = state => { const c = state.cup; return !!c && (c.phase === 'ko' || (c.rounds && c.ri >= c.rounds.length - 1)); };
let BIG = false;
export function strength(state, team, ctx) {
  const slots = FORMATIONS[team.formation];
  const acc = { a:[0,0], m:[0,0], d:[0,0] }, vol = { a:0, m:0, d:0 };
  const lk = lockOf(state, team); let miss = 0;
  slots.forEach((s, i) => {
    for (const k in SECT[s.pos]) vol[k] += SECT[s.pos][k];
    const id = team.lineup[i]; if (id == null) { miss++; return; }
    const p = getP(state, id);
    let sc = slotScore(p, s.pos) + (lk != null && id === lk ? LOCK_BONUS : 0) - (marked(state, id) ? MARCACAO : 0);
    if (ctx && ctx.t != null) sc *= 1 - fatigue(p, ctx.t - ((ctx.on && ctx.on[id]) || 0)) * (1 + 0.2 * Math.max(0, postOf(team)));
    for (const k in SECT[s.pos]) { acc[k][0] += SECT[s.pos][k] * sc; acc[k][1] += SECT[s.pos][k]; }
  });
  const r = {};
  for (const k of ['a','m','d']) { const q = acc[k][1] ? acc[k][0]/acc[k][1] : 60; r[k] = q + 5 * (vol[k]/BASEVOL[k] - 1) - MISSING * miss; }
  habSectors(state, team, r);
  const pl = team.id != null && playOf(state, team.id), tired = state.cup && state.cup.tired && state.cup.tired[team.id];
  if (pl && pl.card === 'temporada') { r.a += TEMPORADA_BONUS; r.m += TEMPORADA_BONUS; r.d += TEMPORADA_BONUS; }
  if (tired) { r.a -= CANSACO; r.m -= CANSACO; r.d -= CANSACO; }
  return r;
}
export function bestFormation(state, squad) {
  let best = null;
  for (const name of FORMATION_NAMES) {
    const lineup = autoLineup(state, squad, name);
    const st = strength(state, { formation:name, lineup });
    const tot = st.a + st.m + st.d;
    if (!best || tot > best.tot) best = { name, lineup, tot };
  }
  return best;
}
export function teamOvr(state, team) {
  const ids = team.lineup && team.lineup.length === 11 && !team.lineup.includes(null) ? team.lineup : team.squad;
  const ps = ids.map(id => getP(state, id)); return ps.reduce((s,p) => s + p.o, 0) / Math.max(1, ps.length);
}

/* ---------------- Utilidades ---------------- */
// sorteio com semente (desafio do dia): o pote, a ordem dos lotes e os rivais saem iguais para todo mundo
let RNG = Math.random;
function seeded(state) { let a = (state.rs + 0x6D2B79F5) | 0; state.rs = a; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export function withSeed(state, fn) { if (!state || state.rs == null) return fn(); const prev = RNG; RNG = () => seeded(state); try { return fn(); } finally { RNG = prev; } }
export const seedOf = str => { let h = 2166136261; for (const c of String(str)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h | 0; };
export const rnd = (a, b) => a + RNG() * (b - a);
export const pick = a => a[Math.floor(RNG() * a.length)];
export const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(RNG() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// tamanho do elenco: 11 (só titulares) ou 14 (3 no banco), opção da sala
export const SQUAD_SIZES = [11, 14];
export const capOf = state => (state && state.settings && state.settings.squad === 14 ? 14 : 11);
export const slots = t => (t.cap || 11) - t.squad.length;
// bots e técnicos humanos que caíram há mais de 1 minuto (piloto automático)
export const botLike = t => !!(t.bot || t.auto);
export function setAuto(t, on) { t.auto = !!on; if (on && !t.pers) t.pers = { n: 'Piloto automático', k: 1 }; }
export const hasGK = (state, t) => t.squad.some(id => isGK(getP(state, id)));
export const fieldCount = (state, t) => t.squad.filter(id => !isGK(getP(state, id))).length;
export const gkCount = (state, t) => t.squad.filter(id => isGK(getP(state, id))).length;
// o time pode comprar este jogador? Sempre 1 goleiro e ao menos 10 de linha; com elenco de 14, pode ter um 2º goleiro no banco
export function needFor(state, t, p) {
  const cap = t.cap || 11, g = gkCount(state, t), f = fieldCount(state, t);
  if (slots(t) <= 0) return false;
  if (isGK(p)) return g === 0 || (cap >= 14 && g < 2 && slots(t) - 1 >= Math.max(0, 10 - f));
  return f < cap - Math.max(1, g);
}
export const maxAllowed = t => slots(t) > 0 ? t.budget - (slots(t) - 1) : 0;
// piso para craques: 85+ = 5% do orçamento, 89+ = 10% (ex.: R$ 5 e R$ 10 com R$ 100)
// lance mínimo de um jogador: R$ 1 para todos (o piso dos craques foi tirado a pedido da galera)
export function floorFor(state, p) { return 1; }
// menor lance válido deste time no lote atual
export function minBid(state, t) {
  const lot = state.lot, p = PLAYERS[lot.pid];
  const base = lot.leader ? lot.price + 1 : 1;
  return Math.max(base, Math.min(floorFor(state, p), maxAllowed(t)));
}

/* ---------------- Simulação de partidas ---------------- */
function poisson(l) { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }
function wpick(arr) { if (!arr.length) return null; let r = Math.random() * arr.reduce((s, x) => s + x.w, 0); for (const x of arr) { r -= x.w; if (r <= 0) return x.id; } return arr[arr.length - 1].id; }
// titulares em campo (expulsos ficam de fora): { id, pos, p, i, x }
function onField(state, team) { return FORMATIONS[team.formation].map((s, i) => ({ id: team.lineup[i], pos: s.pos, x: s.x, i })).filter(x => x.id != null).map(x => ({ ...x, p: getP(state, x.id) })); }
function pickScorer(state, team, header, ctx) {
  return wpick(onField(state, team).filter(x => x.pos !== 'GK').map(x => {
    let w = ((SECT[x.pos].a || 0) + 0.05) * Math.pow((x.p.p === 'GK' ? 30 : x.p.s[1]) / 80, 4);
    if (x.p.o >= 95) w *= 1 + (x.p.o - 94) * 0.35;
    if (header) w = (SECT[x.pos].a || 0.25) * Math.pow((x.p.h || 182) / 182, 6) * Math.pow(x.p.s[5] / 80, 2) + (x.pos === 'CB' ? 0.25 : 0);
    const hb = marked(state, x.id) ? null : habOf(x.p);
    if (marked(state, x.id)) w *= 0.5; // marcação individual: aparece metade das vezes na hora do gol
    if (hb === 'artilheiro' && !header) w *= 1.6;
    if (hb === 'decisivo') w *= BIG ? 1.5 : 1.1;
    if (hb === 'cabeceador' && header) w *= 2.2;
    if (lockOf(state, team) === x.id) w *= 2; // Lock In: o escolhido aparece mais
    if (ctx && ctx.not === x.id) w = 0;
    return { id: x.id, w };
  }).filter(x => x.w > 0));
}
const ASSIST_ROLE = { CAM:1.4, LW:1.3, RW:1.3, LM:1.3, RM:1.3, CM:1, ST:0.8, CF:1, LB:0.7, RB:0.7, LWB:0.8, RWB:0.8, CDM:0.6, CB:0.15, GK:0.02 };
function pickAssist(state, team, scorer) {
  return wpick(onField(state, team).filter(x => x.id !== scorer).map(x => ({ id: x.id, w: (ASSIST_ROLE[x.pos] || 0.5) * Math.pow(x.p.s[2] / 80, 3) * (!marked(state, x.id) && habOf(x.p) === 'garcom' ? 1.8 : 1) })));
}
// cobradores: o escolhido pelo técnico (se estiver em campo) bate primeiro; senão, o cobrador oficial e quem chuta melhor
function takers(state, team, kind) {
  const list = onField(state, team).filter(x => x.pos !== 'GK').map(x => ({ id: x.id, v: x.p.s[1] + (x.p.pk ? 15 : 0) + (!marked(state, x.id) && habOf(x.p) === 'batedor' ? 20 : 0) })).sort((a, b) => b.v - a.v);
  const pick = kind === 'fk' ? team.fk : team.pk, i = list.findIndex(z => z.id === pick);
  if (i > 0) list.unshift(list.splice(i, 1)[0]);
  return list;
}
// quem o técnico escolheu para bater pênalti (pk) e falta (fk); null = automático
export function setTakers(state, teamId, pk, fk) {
  const t = T(state, teamId); if (!t) return 'Time inválido';
  const ok = id => id == null || (t.squad.includes(id) && !isGK(getP(state, id)));
  if (!ok(pk) || !ok(fk)) return 'Escolha jogadores de linha do seu elenco';
  t.pk = pk ?? null; t.fk = fk ?? null;
  const L = liveMatchOf(state, teamId); if (L) { L.m.ck = L.m.ck || {}; L.m.ck[L.side] = { pk: t.pk, fk: t.fk }; }
  return null;
}
const CARD_ROLE = { CB:1.2, CDM:1.5, LB:1, RB:1, LWB:1, RWB:1, CM:0.9, CAM:0.5, LM:0.6, RM:0.6, LW:0.4, RW:0.4, ST:0.5, CF:0.5, GK:0.1 };
function pickCard(state, team, noGK) { return wpick(onField(state, team).filter(x => !noGK || x.pos !== 'GK').map(x => ({ id: x.id, w: (CARD_ROLE[x.pos] || 0.5) * (x.p.s[5] / 80) * (habOf(x.p) === 'xerife' ? 1.5 : 1) }))); }
const gkId = team => team.lineup[FORMATIONS[team.formation].findIndex(s => s.pos === 'GK')];

/* Estilos de jogo (táticas): mexem nos setores, na posse e no ritmo da partida */
export const TACTICS = {
  equilibrado: { n: 'Equilibrado', i: '⚖️', d: 'Sem mudanças: o time joga como foi montado.', a: 0, m: 0, df: 0, pos: 0, sh: 0, fo: 0, off: 0 },
  posse: { n: 'Toque de bola', i: '🔁', d: 'Até +3 no meio e muito mais posse. Sofre contra o contra-ataque.', a: 0, m: 2, df: 0, pos: 9, sh: -1, fo: -2, off: -0.2 },
  contra: { n: 'Contra-ataque', i: '⚡', d: 'Abre mão da bola. Ataque forte contra quem se lança ao ataque, toca a bola ou vai pelas pontas.', a: 0, m: -1, df: 1, pos: -8, sh: 0, fo: 0, off: 0.6 },
  pressao: { n: 'Pressão alta', i: '🏃', d: 'Meio e ataque mais fortes, defesa −1. Mais faltas e cartões; anula o toque de bola.', a: 1, m: 2, df: -1, pos: 3, sh: 1, fo: 4, off: 0.2 },
  pontas: { n: 'Pelas pontas', i: '↔️', d: 'Jogo aberto pelos lados: ataque mais forte, defesa −1, mais cruzamentos e escanteios. Abre defesas fechadas.', a: 2, m: 0, df: -1, pos: 1, sh: 2, fo: 0, off: 0.3 },
  aereo: { n: 'Bola na área', i: '✈️', d: 'Bola longa na área: ataque mais forte, meio −2 e muito mais gols de cabeça. Passa por cima de defesa fechada.', a: 2, m: -2, df: 0, pos: -4, sh: 1, fo: 1, off: 0.3 },
};
export const TACTIC_NAMES = Object.keys(TACTICS);
/* Postura (o quanto o time se arrisca), separada do estilo (como ele joga). Vale antes e durante o jogo.
   Cada nível tira da defesa e põe no ataque; o time que se lança também cansa mais e deixa espaço para o contra-ataque,
   e quem se fecha atrás é difícil de furar (menos para quem joga pelas pontas ou na bola aérea). */
export const POSTURAS = {
  '-2': { n: 'Muito defensivo', c: 'Defesa +5, ataque −5. Quase não sai, mas segura o placar e puxa contra-ataques de quem se lança.' },
  '-1': { n: 'Defensivo', c: 'Defesa +2,5, ataque −2,5. Time compacto, difícil de furar.' },
  '0': { n: 'Equilibrado', c: 'O time joga como foi montado.' },
  '1': { n: 'Ofensivo', c: 'Ataque +2,5, defesa −2,5. Mais chutes e mais posse, cansa um pouco mais.' },
  '2': { n: 'Tudo ao ataque', c: 'Ataque +5, defesa −5. Pressão total: muitos chutes, mas deixa a defesa exposta e cansa mais.' },
};
export const POST_STEP = 2.5, POST_LEVELS = [-2, -1, 0, 1, 2];
export const postOf = t => { const k = Math.round(+((t && t.post) || 0)); return Math.max(-2, Math.min(2, k)); };
const tac = t => TACTICS[t.tactic] || TACTICS.equilibrado;
/* Encaixe do estilo no elenco: cada estilo depende de atributos de quem está em campo.
   Mede o quanto esses atributos estão acima (ou abaixo) do normal para a posição e o OVR de cada jogador, na base do modo.
   Resultado de −1 (não combina) a +1 (combina muito). Os ganhos do estilo crescem com o encaixe; os custos ficam inteiros. */
const ATK = new Set(['ST', 'CF', 'LW', 'RW', 'CAM']), MID = new Set(['CM', 'CAM', 'CDM', 'LM', 'RM']), DEFS = new Set(['CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM']);
const WIDE = new Set(['LW', 'RW', 'LM', 'RM']), FBK = new Set(['LB', 'RB', 'LWB', 'RWB']);
export const STYLE_FIT = {
  posse: { who: x => MID.has(x.pos), at: [2, 3], txt: 'passe e drible do meio-campo' },
  contra: { who: x => ATK.has(x.pos) || WIDE.has(x.pos), at: [0], txt: 'velocidade do ataque' },
  pressao: { who: x => x.pos !== 'GK', at: [5, 0], txt: 'físico e fôlego do time todo' },
  pontas: { who: x => WIDE.has(x.pos) || FBK.has(x.pos), at: [0, 3, 2], txt: 'velocidade e drible de pontas e laterais' },
  aereo: { who: x => x.pos === 'ST' || x.pos === 'CF' || x.pos === 'CB', at: [5, 1], hab: ['cabeceador'], txt: 'físico e cabeceio de atacantes e zagueiros (e de quem é Dono da área)' },
};
let _bl = null, _blFor = null;
function attrBaseline() {
  if (_blFor === PLAYERS) return _bl;
  const acc = {};
  PLAYERS.forEach(p => { if (p.p === 'GK' || !p.s) return; const a = acc[p.p] = acc[p.p] || { n: 0, s: [0, 0, 0, 0, 0, 0] }; a.n++; p.s.forEach((v, i) => { a.s[i] += v - p.o; }); });
  _bl = {}; for (const k in acc) _bl[k] = acc[k].s.map(v => v / acc[k].n);
  // desvio padrão de cada atributo na base (para o encaixe valer igual nos três modos)
  const sd = [0, 0, 0, 0, 0, 0], n = [0, 0, 0, 0, 0, 0];
  PLAYERS.forEach(p => { if (p.p === 'GK' || !p.s || !_bl[p.p]) return; p.s.forEach((v, i) => { const d = v - p.o - _bl[p.p][i]; sd[i] += d * d; n[i]++; }); });
  _bl._sd = sd.map((v, i) => Math.max(1.5, Math.sqrt(v / Math.max(1, n[i]))));
  _blFor = PLAYERS; return _bl;
}
// quanto o atributo i do jogador está acima do normal para a posição e o OVR dele (em desvios padrão)
const attrDev = (p, i) => { const B = attrBaseline(), b = B[p.p]; return b && p.s ? ((p.s[i] - p.o) - b[i]) / B._sd[i] : 0; };
export function styleFit(state, team, k) {
  const F = STYLE_FIT[k]; if (!F || !team.lineup || team.lineup.length !== 11 || team.lineup.every(x => x == null) || (!team.live && team.lineup.some(x => x == null))) return 0;
  const xs = onField(state, team).filter(x => x.p && x.pos !== 'GK' && F.who(x)); if (!xs.length) return -1;
  let sum = 0, n = 0;
  xs.forEach(x => { F.at.forEach(i => { sum += attrDev(x.p, i); n++; }); if ((F.hab || []).includes(habOf(x.p))) sum += 1.5; });
  let f = Math.max(-1, Math.min(1, sum / n / 0.7));
  if (k === 'pontas' && !xs.some(x => WIDE.has(x.pos))) f = Math.min(f, -0.6); // sem pontas na formação, o estilo não funciona
  return f;
}
// bots (e quem está no piloto automático) escolhem o estilo olhando o adversário
function botTactics(state, h, a) {
  for (const [t, o] of [[h, a], [a, h]]) {
    if (!botLike(t)) continue;
    const s = strength(state, t), x = strength(state, o), gap = (s.a + s.m + s.d) - (x.a + x.m + x.d);
    const opts = gap > 6 ? ['posse', 'pontas', 'pressao', 'aereo'] : gap < -6 ? ['contra', 'aereo', 'equilibrado'] : ['equilibrado', 'pressao', 'posse', 'pontas', 'contra', 'aereo'];
    const score = k => (k === 'equilibrado' ? 0.15 : styleFit(state, t, k)) + rnd(0, 0.35) + (k === 'contra' && (postOf(o) > 0 || o.tactic === 'posse') ? 0.4 : 0) + ((k === 'pontas' || k === 'aereo') && postOf(o) < 0 ? 0.25 : 0);
    t.tactic = opts.reduce((b, k) => score(k) > score(b) ? k : b, opts[0]);
    // postura: o mais forte vai para cima, o mais fraco se fecha (com um pouco de jeito de cada bot)
    t.post = gap > 9 ? 1 : gap < -9 ? -1 : 0;
    if (t.pers && t.pers.wild) t.post = Math.max(-2, Math.min(2, t.post + pick([-1, 0, 1])));
  }
}
// força de cada setor já com o estilo de jogo e o duelo de estilos aplicados
export function matchup(state, h, a, ch, ca) {
  const sh = { ...strength(state, h, ch) }, sa = { ...strength(state, a, ca) };
  const apply = (s, t, o) => {
    const T = tac(t), O = tac(o);
    const mult = 1 + 0.65 * styleFit(state, t, t.tactic), up = v => v > 0 ? v * mult : v; // ganho conforme o encaixe, custo inteiro
    s.a += up(T.a); s.m += up(T.m); s.d += up(T.df);
    if (t.tactic === 'contra') s.a += Math.max(postOf(o) > 0 ? 1.2 * postOf(o) : 0, o.tactic === 'posse' || o.tactic === 'pontas' ? 3 : 0) * mult;
    if (t.tactic === 'pressao' && o.tactic === 'posse') s.m += 2 * mult;
    // postura: ataque × defesa, e o duelo de posturas
    const k = postOf(t), ko = postOf(o);
    s.a += POST_STEP * k; s.d -= POST_STEP * k;
    if (k < 0 && ko > 0) s.a += 0.8 * Math.min(-k, ko); // espaço para o contra-ataque
    if (k > 0 && ko < 0) s.a -= (t.tactic === 'pontas' || t.tactic === 'aereo' ? 0.3 : 1) * Math.min(k, -ko); // ônibus estacionado
  };
  apply(sh, h, a); apply(sa, a, h);
  return { h: sh, a: sa };
}
const r1 = v => Math.round(v);
// efeito das habilidades de um time na chance de gol: up = os gols dele, down = os gols do adversário (com teto)
function habMult(state, team) {
  let up = 1, down = 1; const o = { drib: false, bat: false, wall: false, xer: 0 };
  onField(state, team).forEach(x => {
    const h = marked(state, x.id) ? null : habOf(x.p); if (!h) return;
    if (h === 'artilheiro') up *= 1.04;
    if (h === 'batedor') { up *= 1.03; o.bat = true; }
    if (h === 'driblador') { up *= 1.05; o.drib = true; }
    if (h === 'velocista') up *= team.tactic === 'contra' ? 1.10 : 1.05;
    if (h === 'cabeceador' && (team.tactic === 'aereo' || team.tactic === 'pontas')) up *= 1.05;
    if (h === 'decisivo' && BIG) up *= 1.10;
    if (h === 'paredao' && x.pos === 'GK') { down *= 0.93; o.wall = true; }
    if (h === 'xerife') o.xer++;
  });
  return { up: Math.min(up, 1.12), down: Math.max(down, 0.93), ...o };
}

/* A partida é jogada em blocos de 3 minutos, sorteados pouco antes de o relógio chegar neles. Tudo o que muda durante o jogo
   (estilo, substituição, carta ao vivo, expulsão, placar, cansaço) vale a partir do bloco seguinte.
   Tempo interno: 1º tempo de 0 a 45 + acréscimos; 2º tempo de 60 a 105 + acréscimos (mostrado como 46' a 90'+). */
export const H2 = 60, BLOCK = 3, LOOK = 2;
export const dispMin = t => t >= H2 ? t - 15 : t;
// minuto como aparece no placar: 1' a 45', 45+2', 46' a 90', 90+4'
export function minLabel(t) {
  if (t >= H2) { const u = t - 15; return u < 90 ? (Math.max(46, Math.floor(u) + 1)) + "'" : "90+" + (Math.floor(u - 90) + 1) + "'"; }
  return t < 45 ? Math.max(1, Math.floor(t) + 1) + "'" : "45+" + (Math.floor(t - 45) + 1) + "'";
}
const OTH = { h: 'a', a: 'h' };
// cada jogador a menos (expulso) tira 2,5 dos três setores
export const MISSING = 2.5;
// cansaço: depois de 55 minutos em campo o jogador rende um pouco menos (quem tem físico alto cansa menos), até −6% aos 90'
export function fatigue(p, played) { if (!p || !p.s || played <= 55) return 0; return Math.min(0.06, (played - 55) / 35 * Math.max(0.025, 0.05 - (p.s[5] - 75) / 1000)); }
// visão de um time dentro da partida: a escalação, a formação e o estilo daquele jogo
const view = (m, side) => ({ id: side === 'h' ? m.h : m.a, formation: m.fm[side], lineup: m.lu[side], tactic: m.tac[side], post: (m.post && m.post[side]) || 0, pk: m.ck && m.ck[side] ? m.ck[side].pk : null, fk: m.ck && m.ck[side] ? m.ck[side].fk : null, live: true });

/* Duelos por atributo: cada chance de gol coloca frente a frente quem ataca e quem defende.
   ponta: velocidade e drible do ponta/lateral × velocidade e marcação do lateral do outro lado
   centro: passe de quem enfia a bola + velocidade e drible de quem recebe × marcação e velocidade do zagueiro/volante
   aereo: altura, físico e cabeceio × altura e físico do zagueiro (Dono da área e Xerife pesam)
   drible: drible × marcação (pode virar pênalti) · fora: chute de fora × pressão do volante · falta: cobrança × goleiro
   Depois, a finalização de quem chuta encara o goleiro. */
const CH = {
  ponta:  { w: 1.0, p0: 0.27 }, centro: { w: 1.2, p0: 0.30 }, aereo: { w: 0.7, p0: 0.22 },
  drible: { w: 0.6, p0: 0.28 }, fora:   { w: 0.6, p0: 0.09 }, falta: { w: 0.32, p0: 0.10 },
};
const TAC_CH = {
  pontas: { ponta: 1.9, aereo: 1.3 }, aereo: { aereo: 2.3, centro: 0.7 }, posse: { centro: 1.4, fora: 0.8 },
  contra: { centro: 1.3, ponta: 1.2, aereo: 0.8 }, pressao: { drible: 1.2, centro: 1.1 },
};
const aerialOf = (p, hb) => ((p.h || 182) - 182) * 1.3 + p.s[5] * 0.6 + (p.s[1] || 0) * 0.15 + (hb === 'cabeceador' ? 9 : 0) + (hb === 'xerife' ? 7 : 0);
// força de cada lado no duelo (com cansaço, Lock In e marcação individual). O duelo mede o perfil: o atributo do lance
// descontado do que o OVR do jogador já garante (o OVR já pesa na força dos setores), para o rápido ganhar do lento de mesmo nível.
export const REL = 0.8;
function duelVal(state, team, x, f, t, w) {
  const p = x.p, fat = fatigue(p, t);
  let v = f(p, marked(state, x.id) ? null : habOf(p)) * (1 - fat) - REL * (w ?? 1) * p.o;
  if (lockOf(state, team) === x.id) v += LOCK_BONUS; if (marked(state, x.id)) v -= MARCACAO;
  return v;
}
const AER_W = 0.75; // peso dos atributos na nota aérea (o resto é altura)
// médias do modo (para o duelo valer igual nas quatro bases): ataque típico × defesa típica de cada tipo de lance
let _db = null, _dbFor = null;
function duelBase() {
  if (_dbFor === PLAYERS) return _db;
  const avg = (poss, f, w) => { const l = PLAYERS.filter(p => poss.includes(p.p) && p.s); return l.reduce((s, p) => s + f(p) - REL * (w ?? 1) * p.o, 0) / Math.max(1, l.length); };
  const W_ = ['LW', 'RW', 'LM', 'RM', 'LB', 'RB', 'LWB', 'RWB'], FB = ['LB', 'RB', 'LWB', 'RWB'], C = ['ST', 'CF'], CB = ['CB'], MD = ['CM', 'CAM', 'CDM'];
  const gks = PLAYERS.filter(p => p.p === 'GK');
  _db = {
    ponta: avg(W_, p => (p.s[0] + p.s[3]) / 2) - avg(FB, p => (p.s[0] + p.s[4]) / 2),
    centro: avg(MD, p => p.s[2]) * 0.4 + avg(C, p => (p.s[0] + p.s[3]) / 2) * 0.6 - avg([...CB, 'CDM'], p => p.s[4] * 0.6 + p.s[0] * 0.4),
    aereo: avg(C, p => aerialOf(p), AER_W) - avg(CB, p => aerialOf(p), AER_W),
    drible: avg([...C, ...W_, 'CAM'], p => p.s[3]) - avg([...CB, ...FB, 'CDM'], p => p.s[4]),
    fora: avg(MD, p => p.s[1]) - avg(['CDM', 'CM'], p => (p.s[4] + p.s[5]) / 2),
    fin: avg(C, p => p.s[1]), gk: gks.reduce((s, p) => s + p.o, 0) / Math.max(1, gks.length),
  };
  _dbFor = PLAYERS; return _db;
}
const logit = p => Math.log(p / (1 - p)), sigm = x => 1 / (1 + Math.exp(-x));
export const DUEL_K = 0.08, FIN_K = 0.06, GK_K = 0.03;
// joga uma chance de gol: devolve o evento (gol, defesa, chance perdida, pênalti perdido)
function playChance(state, m, side, t, type, shotK) {
  const A = view(m, side), D = view(m, OTH[side]), dm = dispMin(t);
  const fA = onField(state, A).filter(x => x.pos !== 'GK'), fD = onField(state, D).filter(x => x.pos !== 'GK');
  const gk = onField(state, D).find(x => x.pos === 'GK');
  if (!fA.length) return null;
  const played = x => dm - ((m.on && m.on[x.id]) || 0);
  const dv = (team, x, f, w) => duelVal(state, team, x, f, played(x), w);
  const B = duelBase(), VEL = p => habOf(p) === 'velocista' ? (A.tactic === 'contra' ? 8 : 5) : 0;
  const byW = (list, f) => { const id = wpick(list.map(x => ({ id: x.id, w: Math.max(0.01, f(x)) }))); return list.find(x => x.id === id); };
  let cre = null, sh = null, def = null, duel = 0, kind = 'jogada', pen = false;
  if (type === 'ponta') {
    const wide = fA.filter(x => WIDE.has(x.pos) || FBK.has(x.pos));
    cre = byW(wide.length ? wide : fA, x => Math.pow((x.p.s[0] + x.p.s[3]) / 160, 4) * (WIDE.has(x.pos) ? 1.6 : 1));
    const mx = 100 - cre.x, backs = fD.filter(x => FBK.has(x.pos) || x.pos === 'CB' || WIDE.has(x.pos));
    def = (backs.length ? backs : fD).slice().sort((a, b) => Math.abs(a.x - mx) - Math.abs(b.x - mx))[0];
    duel = dv(A, cre, p => (p.s[0] + p.s[3]) / 2 + VEL(p)) - (def ? dv(D, def, p => (p.s[0] + p.s[4]) / 2) : 0) - B.ponta;
    if (Math.random() < 0.35) sh = cre; else { const hd = Math.random() < 0.45; sh = fA.find(x => x.id === pickScorer(state, A, hd, { not: cre.id })) || cre; if (hd && sh !== cre) kind = 'cabeca'; }
  } else if (type === 'centro') {
    sh = fA.find(x => x.id === pickScorer(state, A, false)) || fA[0];
    const mids = fA.filter(x => x.id !== sh.id && (MID.has(x.pos) || x.pos === 'CF')); cre = mids.length ? byW(mids, x => Math.pow(x.p.s[2] / 80, 4) * (habOf(x.p) === 'garcom' ? 1.8 : 1)) : null;
    const cbs = fD.filter(x => x.pos === 'CB' || x.pos === 'CDM'); def = cbs.length ? cbs[Math.floor(Math.random() * cbs.length)] : fD[0];
    duel = (cre ? dv(A, cre, p => p.s[2]) * 0.4 : 0) + dv(A, sh, p => (p.s[0] + p.s[3]) / 2 + VEL(p)) * 0.6 - (def ? dv(D, def, p => p.s[4] * 0.6 + p.s[0] * 0.4) : 0) - B.centro;
  } else if (type === 'aereo') {
    sh = fA.find(x => x.id === pickScorer(state, A, true)) || fA[0]; kind = 'cabeca';
    const cbs = fD.filter(x => x.pos === 'CB'); def = (cbs.length ? cbs : fD).slice().sort((a, b) => aerialOf(b.p, habOf(b.p)) - aerialOf(a.p, habOf(a.p)))[0];
    duel = dv(A, sh, (p, h) => aerialOf(p, h), AER_W) - (def ? dv(D, def, (p, h) => aerialOf(p, h), AER_W) : 0) - B.aereo;
  } else if (type === 'drible') {
    sh = byW(fA, x => Math.pow(x.p.s[3] / 80, 5) * ((SECT[x.pos].a || 0) + 0.15) * (habOf(x.p) === 'driblador' ? 1.8 : 1));
    const ds = fD.filter(x => DEFS.has(x.pos)); def = (ds.length ? ds : fD)[Math.floor(Math.random() * (ds.length || fD.length))];
    duel = dv(A, sh, (p, h) => p.s[3] + (h === 'driblador' ? 6 : 0)) - (def ? dv(D, def, p => p.s[4]) : 0) - B.drible;
    if (sigm(duel * 0.08) * (habMult(state, A).drib ? 0.3 : 0.18) > Math.random()) pen = true;
  } else if (type === 'fora') {
    sh = byW(fA, x => Math.pow(x.p.s[1] / 80, 4) * (MID.has(x.pos) ? 1.5 : 1));
    const ms = fD.filter(x => x.pos === 'CDM' || x.pos === 'CM'); def = ms.length ? ms[Math.floor(Math.random() * ms.length)] : null;
    duel = dv(A, sh, p => p.s[1]) - (def ? dv(D, def, p => (p.s[4] + p.s[5]) / 2) : 0) - B.fora;
  } else { // falta direta
    const tk = takers(state, A, 'fk'); sh = fA.find(x => x.id === ((A.fk != null && tk[0].id === A.fk ? tk[0] : null) || tk.find(z => getP(state, z.id).pk || habOf(getP(state, z.id)) === 'batedor') || tk[0]).id) || fA[0]; kind = 'falta';
    duel = habOf(sh.p) === 'batedor' && !marked(state, sh.id) ? 10 : 0;
  }
  const gkO = gk ? gk.p.o + (habOf(gk.p) === 'paredao' ? 3 : 0) : B.gk - 25;
  if (pen) { // pênalti cavado no drible: bate o cobrador do time
    const tk = takers(state, A)[0], tp = getP(state, tk.id);
    const p = Math.min(0.9, Math.max(0.55, 0.77 + (tp.s[1] - 80) * 0.004 - (gkO - B.gk) * 0.004 - (gk && habOf(gk.p) === 'paredao' ? 0.06 : 0)));
    const fouler = def ? def.id : null;
    if (Math.random() < p) return { m: t, t: 'gol', s: side, kind: 'penalti', p: tk.id, as: null, d: fouler, k: 'pen' };
    return { m: t, t: 'penperdido', s: side, p: tk.id, gk: gk && gk.id, d: fouler, k: 'pen' };
  }
  const finA = kind === 'cabeca' ? (sh.p.s[5] + sh.p.s[1]) / 2 : sh.p.s[1];
  const fin = finA * (1 - fatigue(sh.p, played(sh))) - REL * sh.p.o + (lockOf(state, A) === sh.id ? LOCK_BONUS : 0) - (marked(state, sh.id) ? MARCACAO : 0) - B.fin;
  const p = Math.min(0.8, Math.max(0.02, sigm(logit(CH[type].p0) + DUEL_K * duel + FIN_K * fin - GK_K * (gkO - B.gk)) / shotK));
  let as = null;
  if (type === 'ponta' && sh !== cre) as = cre.id; else if (type === 'centro' && cre) as = cre.id;
  else if (type !== 'falta' && Math.random() < 0.7) as = pickAssist(state, A, sh.id);
  const e = { m: t, s: side, p: sh.id, k: type, d: def ? def.id : null };
  if (Math.random() < p) return { ...e, t: 'gol', kind, as };
  const r = Math.random();
  if (r < 0.2 && def && type !== 'falta') return { ...e, t: 'chance', cut: 1 }; // o defensor travou
  if (r < 0.68) return { ...e, t: 'defesa', gk: gk && gk.id };
  return { ...e, t: 'chance' };
}

// tipo da chance, conforme o estilo e a formação
function chanceType(state, team) {
  const tw = TAC_CH[team.tactic] || {}, hasWide = onField(state, team).some(x => WIDE.has(x.pos) || FBK.has(x.pos));
  const ws = Object.entries(CH).map(([k, c]) => ({ id: k, w: c.w * (tw[k] || 1) * (k === 'ponta' && !hasWide ? 0.3 : 1) }));
  return wpick(ws);
}
const avgP0 = (state, team) => { const tw = TAC_CH[team.tactic] || {}; let s = 0, w = 0; for (const [k, c] of Object.entries(CH)) { const x = c.w * (tw[k] || 1); s += x * c.p0; w += x; } return s / w; };

/* Cartas ao vivo: usadas durante a partida (só no 2º tempo), 1 vez por campeonato cada; não contam no limite de 1 carta por rodada. */
export const LIVE_CARDS = {
  abafa: { n: 'Abafa', i: '📣', d: 'Durante a partida, no 2º tempo: por 15 minutos o time vai todo para cima, +4 no ataque e +1 no meio, −2 na defesa.', a: 4, m: 1, df: -2, dur: 15 },
  ferrolho: { n: 'Ferrolho', i: '🔐', d: 'Durante a partida, no 2º tempo: até o fim do jogo, +4 na defesa e +1 no meio, −2 no ataque.', a: -2, m: 1, df: 4, dur: 999 },
};
// força dos dois lados num bloco: escalação do momento, estilos, postura, cansaço e cartas ao vivo
function blockStrength(state, m, t) {
  const V = { h: view(m, 'h'), a: view(m, 'a') }, dm = dispMin(t);
  const mu = matchup(state, V.h, V.a, { t: dm, on: m.on }, { t: dm, on: m.on });
  // reagir ao placar é com o técnico (postura); bots e piloto automático mudam a postura sozinhos (botLive)
  for (const side of ['h', 'a']) {
    const s = mu[side];
    const lc = m.mc && m.mc[side]; if (lc && t >= lc.from && t < lc.to) { const C = LIVE_CARDS[lc.card]; s.a += C.a; s.m += C.m; s.d += C.df; }
  }
  return { V, mu };
}
// calibragem da média de gols de cada modo (as réguas de atributos de cada base são diferentes)
export const EMBALO_MIN = 10, EMBALO_UP = 1.15, EMBALO_DOWN = 0.9;
const GOAL_ADJ = { europa: 0.99, brasileirao: 1.05, copa: 1.05, libertadores: 1.11 };
// sorteia um bloco da partida (de t0 a t1, tempo interno)
function simBlock(state, m, t0, t1) {
  BIG = !!m.big;
  for (const side of ['h', 'a']) botLive(state, m, side, t0);
  const { V, mu } = blockStrength(state, m, t0);
  const pow = s => 0.65 * s.a + 0.35 * s.m, wall = s => 0.7 * s.d + 0.3 * s.m;
  const base = m.neutral ? { h: 1.22, a: 1.22 } : { h: 1.31, a: 1.11 };
  const star = t => onField(state, t).reduce((x, y) => x * (y.p.o >= 95 && y.pos !== 'GK' ? 1 + (y.p.o - 94) * 0.05 : 1), 1);
  const wall95 = t => onField(state, t).some(x => x.pos === 'GK' && x.p.o >= 95) ? 0.9 : 1;
  const hm = { h: habMult(state, V.h), a: habMult(state, V.a) };
  const cald = id => { const p = playOf(state, id); return !!p && p.card === 'caldeirao'; };
  if (cald(m.h)) { hm.h.up *= 1.12; hm.h.down *= 0.94; }
  if (cald(m.a)) { hm.a.up *= 1.12; hm.a.down *= 0.94; }
  const dur = t1 - t0, ph = (t0 >= 45 && t0 < H2) || t0 >= H2 + 45 ? 1.15 : t0 >= H2 ? 1.08 : 0.92;
  const moments = [];
  for (const side of ['h', 'a']) {
    const o = OTH[side], team = V[side];
    // embalo: por EMBALO_MIN minutos depois de um gol, quem marcou cresce e quem levou sente o golpe
    const emb = m.lastGoal != null && t0 - m.lastGoal < EMBALO_MIN ? (m.lastSide === side ? EMBALO_UP : EMBALO_DOWN) : 1;
    const L = Math.min(4.6, (GOAL_ADJ[BASE_NOW()] || 1) * base[side] * Math.exp(0.1 * (pow(mu[side]) - wall(mu[o]))) * star(team) * wall95(V[o]) * hm[side].up * hm[o].down * emb);
    const TS = tac(team), shotK = Math.max(0.5, 1 + (TS.sh + 1.5 * postOf(team) + (postOf(V[o]) < 0 ? postOf(V[o]) : 0)) * 0.08);
    const n = poisson(L * dur / 90 * ph / avgP0(state, team) * shotK);
    for (let i = 0; i < n; i++) moments.push({ t: t0 + Math.random() * dur, side, kind: 'ch', shotK });
    const y = poisson((1.5 + TS.fo * 0.15) * dur / 90);
    for (let i = 0; i < y; i++) moments.push({ t: t0 + Math.random() * dur, side, kind: 'y' });
    if (Math.random() < 0.03 * dur / 90) moments.push({ t: t0 + Math.random() * dur, side, kind: 'r' });
  }
  moments.sort((x, y) => x.t - y.t);
  for (const mo of moments) {
    const team = view(m, mo.side);
    if (mo.kind === 'ch') {
      const e = playChance(state, m, mo.side, mo.t, chanceType(state, team), mo.shotK); if (!e) continue;
      // gols não saem colados: menos de 2,5 minutos depois de outro gol do jogo, a bola para no goleiro
      if (e.t === 'gol' && m.lastGoal != null && mo.t - m.lastGoal < 2.5) { e.t = 'defesa'; e.gk = gkId(view(m, OTH[mo.side])); delete e.kind; delete e.as; }
      if (e.t === 'gol') { m.lastGoal = mo.t; m.lastSide = mo.side; if (mo.side === 'h') m.hg++; else m.ag++; }
      m.ev.push(e);
    } else {
      const id = pickCard(state, team, mo.kind === 'r'); if (id == null) continue;
      if (mo.kind === 'y' && !m.yc[id]) { m.yc[id] = 1; m.ev.push({ m: mo.t, t: 'amarelo', s: mo.side, p: id }); continue; }
      if (mo.kind === 'y' && Math.random() < 0.7) continue; // pendurado joga com mais cuidado: o segundo amarelo é raro
      const two = mo.kind === 'y';
      if (two && isGK(getP(state, id))) continue; // goleiro não sai no segundo amarelo (não há como repor)
      m.ev.push({ m: mo.t, t: 'vermelho', s: mo.side, p: id, two: two ? 1 : 0 });
      const i = m.lu[mo.side].indexOf(id); if (i >= 0) m.lu[mo.side][i] = null; m.off.push(id);
    }
  }
  m.sim = t1;
  // acréscimos: mais gols, cartões e substituições, mais tempo
  const n = (a, b, ts) => m.ev.filter(e => e.m >= a && e.m < b && ts.includes(e.t)).length;
  if (t1 === 45 && m.s1 == null) m.s1 = Math.min(4, Math.max(1, Math.round(1 + 0.35 * n(0, 45, ['gol']) + 0.3 * n(0, 45, ['amarelo', 'vermelho']) + Math.random() * 1.2)));
  if (t1 === H2 + 45 && m.s2 == null) { m.s2 = Math.min(7, Math.max(2, Math.round(2 + 0.3 * n(H2, 200, ['gol']) + 0.25 * n(H2, 200, ['amarelo', 'vermelho', 'sub']) + Math.random() * 1.5))); m.end = H2 + 45 + m.s2; }
}
// próximo bloco a sortear, ou null se a partida acabou
function nextBlock(m) {
  const t = m.sim;
  if (t < 45) return [t, Math.min(45, t + BLOCK)];
  if (t < 45 + m.s1) return [t, 45 + m.s1];
  if (t < H2) return [H2, H2 + BLOCK];
  if (t < H2 + 45) return [t, Math.min(H2 + 45, t + BLOCK)];
  if (t < H2 + 45 + m.s2) return [t, H2 + 45 + m.s2];
  return null;
}
const sideOf = (m, teamId) => m.h === teamId ? 'h' : m.a === teamId ? 'a' : null;
// mudanças durante o jogo aparecem no lance a lance no minuto em que passam a valer
function liveEvent(m, e) { m.ev.push({ m: Math.max(m.sim, 0.01), ...e }); }
export function benchOf(m, side) { return (m.bn && m.bn[side]) || []; }
export const SUB_LIMIT = 3;
// bots (e quem está no piloto automático) também mexem no time durante o jogo
function botLive(state, m, side, t0) {
  const team = T(state, side === 'h' ? m.h : m.a); if (!team || !botLike(team)) return;
  const dm = dispMin(t0), d = (side === 'h' ? m.hg - m.ag : m.ag - m.hg), V = view(m, side);
  if (t0 >= H2) {
    // postura conforme o placar: atrás, vai para cima (tudo ao ataque no fim); na frente, se fecha
    const k = postOf(V);
    if (d < 0) { const want = dm >= 75 && d >= -2 ? 2 : dm >= 55 ? 1 : k; if (want > k) setLivePost(m, side, want); }
    else if (d > 0) { const want = dm >= 82 && d === 1 ? -2 : dm >= 68 ? -1 : k; if (want < k) setLivePost(m, side, want); }
    else if (dm >= 80 && m.ko && k < 1 && Math.random() < 0.3) setLivePost(m, side, 1);
    if (d < 0 && dm >= 65 && !['pressao', 'pontas', 'aereo'].includes(V.tactic)) { const st = ['pressao', 'pontas', 'aereo'].reduce((b, x) => styleFit(state, V, x) > styleFit(state, V, b) ? x : b, 'pressao'); setLiveTactic(m, side, st); }
    else if (d > 0 && dm >= 76 && V.tactic !== 'contra' && styleFit(state, V, 'contra') > 0) setLiveTactic(m, side, 'contra');
    if (cardsOn(state) && !(m.mc && m.mc[side])) {
      if (d < 0 && dm >= 72 && !cardUsed(state, team.id, 'abafa')) useLiveCard(state, team.id, 'abafa');
      else if (d > 0 && dm >= 78 && !cardUsed(state, team.id, 'ferrolho')) useLiveCard(state, team.id, 'ferrolho');
    }
    // substituições: troca quem está mais cansado (ou pendurado) pelo melhor reserva para a posição
    const bn = benchOf(m, side);
    if (bn.length && m.subs[side] < SUB_LIMIT && dm >= 58 && Math.random() < 0.4) {
      let best = null;
      onField(state, V).filter(x => x.pos !== 'GK').forEach(x => bn.forEach(id => {
        const q = getP(state, id); if (isGK(q)) return;
        const gain = slotScore(q, x.pos) - slotScore(x.p, x.pos) * (1 - fatigue(x.p, dm - ((m.on && m.on[x.id]) || 0))) + (m.yc[x.id] ? 2 : 0);
        if (!best || gain > best.gain) best = { gain, out: x.id, inn: id };
      }));
      if (best && best.gain > -1.5) doSub(m, side, best.out, best.inn);
    }
  }
}
function setLiveTactic(m, side, k) { if (m.tac[side] === k) return; m.tac[side] = k; liveEvent(m, { t: 'tatica', s: side, tac: k }); }
function setLivePost(m, side, k) { m.post = m.post || { h: 0, a: 0 }; if (m.post[side] === k) return; m.post[side] = k; liveEvent(m, { t: 'postura', s: side, k }); }
export function livePostura(state, teamId, k) { const L = liveMatchOf(state, teamId); k = Math.round(+k); if (!L || !POST_LEVELS.includes(k)) return; setLivePost(L.m, L.side, k); }
function doSub(m, side, out, inn) {
  const i = m.lu[side].indexOf(out); if (i < 0) return false;
  m.lu[side][i] = inn; m.bn[side] = m.bn[side].filter(x => x !== inn); m.subs[side]++; m.ps[inn] = FORMATIONS[m.fm[side]][i].pos;
  m.on[inn] = dispMin(m.sim); m.pl[side].push(inn); m.outAt[out] = dispMin(m.sim);
  liveEvent(m, { t: 'sub', s: side, p: inn, o: out }); return true;
}
// partida ao vivo do time (se ele joga nesta rodada e o jogo ainda não acabou)
export function liveMatchOf(state, teamId) {
  const cup = state.cup; if (!cup || !cup.live) return null;
  const m = currentRound(state).find(x => (x.h === teamId || x.a === teamId) && x.lu && !x.played); return m ? { m, side: sideOf(m, teamId) } : null;
}
// ações do técnico durante o jogo (valem a partir do próximo bloco)
export function liveTactic(state, teamId, k) { const L = liveMatchOf(state, teamId); if (!L || !TACTICS[k]) return; setLiveTactic(L.m, L.side, k); }
export function liveSub(state, teamId, out, inn) {
  const L = liveMatchOf(state, teamId); if (!L) return 'O jogo já acabou';
  const { m, side } = L;
  if (m.subs[side] >= SUB_LIMIT) return `Já foram as ${SUB_LIMIT} substituições`;
  if (!benchOf(m, side).includes(inn)) return 'Esse jogador não está no banco';
  if (!m.lu[side].includes(out)) return 'Esse jogador não está em campo';
  if (isGK(getP(state, out)) !== isGK(getP(state, inn))) return 'Goleiro só sai para entrar outro goleiro';
  doSub(m, side, out, inn); return null;
}
export function useLiveCard(state, teamId, card) {
  const L = liveMatchOf(state, teamId), C = LIVE_CARDS[card];
  if (!cardsOn(state) || !L || !C) return 'Agora não dá para usar essa carta';
  const { m, side } = L;
  if (m.sim < H2) return 'As cartas ao vivo valem só no 2º tempo';
  if (m.mc && m.mc[side]) return 'Seu time já usou uma carta ao vivo neste jogo';
  const c = cardsOf(state, teamId); c.used = c.used || {};
  if (c.used[card]) return 'Você já usou essa carta neste campeonato';
  c.used[card] = true; m.mc = m.mc || {}; m.mc[side] = { card, from: m.sim, to: m.sim + C.dur };
  liveEvent(m, { t: 'carta', s: side, card }); return null;
}
// escalação de um lado no minuto t (tempo interno): a inicial com as substituições e expulsões que já aconteceram
export function lineupAt(m, side, t) {
  const lu = m.pl[side].slice(0, 11);
  m.ev.forEach(e => { if (e.s !== side || e.m > t) return;
    if (e.t === 'sub') { const i = lu.indexOf(e.o); if (i >= 0) lu[i] = e.p; }
    else if (e.t === 'vermelho') { const i = lu.indexOf(e.p); if (i >= 0) lu[i] = null; } });
  return lu;
}
// estado do jogo no minuto t, para a tela: estilo, substituições feitas e carta ao vivo em vigor
export function liveSideAt(m, side, t) {
  let tac = null, subs = 0, card = null, post = null;
  m.ev.forEach(e => { if (e.s !== side || e.m > t) return; if (e.t === 'tatica') tac = e.tac; else if (e.t === 'sub') subs++; else if (e.t === 'carta') card = e.card; else if (e.t === 'postura') post = e.k; });
  return { tac: tac || (m.cmp && m.cmp[side].t) || m.tac[side], subs, card, post: post ?? (m.cmp && m.cmp[side].k) ?? 0 };
}
// estatísticas parciais durante o jogo (sem sorteio, para não pular na tela): contadas até o minuto t
export function liveStats(m, t) {
  const C = m.cmp, f = Math.min(1, Math.max(0, dispMin(t) / 90));
  const evs = m.ev.filter(e => e.m <= t);
  const red = s => evs.filter(e => e.t === 'vermelho' && e.s === s).length;
  const tacAt = side => liveSideAt(m, side, t).tac;
  const postAt = side => liveSideAt(m, side, t).post;
  const pos = Math.round(Math.min(72, Math.max(28, 50 + (C.h.m - C.a.m) * 1.7 + (tac({ tactic: tacAt('h') }).pos - tac({ tactic: tacAt('a') }).pos) * 0.9 + (postAt('h') - postAt('a')) * 2.5 + (red('a') - red('h')) * 4)));
  const out = {};
  for (const side of ['h', 'a']) {
    const o = OTH[side], my = side === 'h' ? pos : 100 - pos, TS = tac({ tactic: tacAt(side) });
    const n = ty => evs.filter(e => e.s === side && e.t === ty).length;
    const onT = n('gol') + n('defesa') + n('penperdido');
    out[side] = { pos: my, shots: onT + n('chance'), onT, passes: Math.round(my * (9.2 + TS.pos * 0.12) * f),
      acc: Math.round(Math.min(93, Math.max(68, 76 + (C[side].m - 80) * 0.5 + TS.pos * 0.5))),
      saves: evs.filter(e => e.s === o && (e.t === 'defesa' || e.t === 'penperdido')).length,
      off: Math.round(Math.max(0.3, 1.5 + TS.off) * f), corners: Math.round((2 + n('chance') * 0.35 + TS.sh * 0.3) * f + evs.filter(e => e.s === side && e.k === 'ponta').length * 0.3),
      fouls: Math.round((11 + TS.fo) * f), ya: n('amarelo'), rc: n('vermelho') };
  }
  return out;
}
// apito inicial: guarda escalação, banco, formação e estilo daquele jogo
function kickoff(state, m, H, A, knockout, neutral) {
  for (const t of [H, A]) if (!TACTICS[t.tactic]) t.tactic = 'equilibrado'; // estilos antigos (Ofensivo e Retranca viraram postura)
  botTactics(state, H, A);
  const bench = t => t.squad.filter(id => !t.lineup.includes(id));
  Object.assign(m, { ev: [], hg: 0, ag: 0, sim: 0, s1: null, s2: null, end: null, lastGoal: null, lastSide: null, played: false,
    fm: { h: H.formation, a: A.formation }, lu: { h: H.lineup.slice(), a: A.lineup.slice() }, tac: { h: H.tactic || 'equilibrado', a: A.tactic || 'equilibrado' },
    bn: { h: bench(H), a: bench(A) }, subs: { h: 0, a: 0 }, on: {}, outAt: {}, yc: {}, off: [], mc: {}, pl: { h: H.lineup.slice(), a: A.lineup.slice() },
    gk: { h: gkId(H), a: gkId(A) }, post: { h: postOf(H), a: postOf(A) }, ck: { h: { pk: H.pk ?? null, fk: H.fk ?? null }, a: { pk: A.pk ?? null, fk: A.fk ?? null } }, ko: knockout || null, neutral: !!neutral, big: bigGame(state) || !!knockout });
  m.ps = {}; for (const [side, t] of [['h', H], ['a', A]]) FORMATIONS[t.formation].forEach((s, i) => { m.ps[t.lineup[i]] = s.pos; });
  const mu = matchup(state, H, A);
  m.cmp = { h: { a: r1(mu.h.a), m: r1(mu.h.m), d: r1(mu.h.d), t: m.tac.h, k: m.post.h }, a: { a: r1(mu.a.a), m: r1(mu.a.m), d: r1(mu.a.d), t: m.tac.a, k: m.post.a } };
}
// avança a partida até o tempo interno `upto` (sem passar do intervalo se `stopHT`)
function simUntil(state, m, upto, stopHT) {
  let b, n = 0;
  while ((b = nextBlock(m)) && b[0] < upto && !(stopHT && b[0] >= H2)) { simBlock(state, m, b[0], b[1]); n++; }
  return n;
}
// apito final: pênaltis (mata-mata), vencedor, notas, craque do jogo, estatísticas e a frase do resultado
function finishMatch(state, m) {
  if (m.played) return;
  const knockout = m.ko, hg = m.hg, ag = m.ag, H = view(m, 'h'), A = view(m, 'a');
  const agg = knockout && knockout.agg ? [hg + knockout.agg[0], ag + knockout.agg[1]] : null;
  if (agg) m.agg = agg;
  if (knockout && (agg ? agg[0] === agg[1] : hg === ag)) {
    const sH = strength(state, H), sA = strength(state, A);
    const kp = (s, o, opp) => 0.75 + (s.a - o.d) * 0.004 - (habMult(state, opp).wall ? 0.04 : 0);
    const th = takers(state, H, 'pk'), ta = takers(state, A, 'pk'); const shoot = []; let ph = 0, pa = 0, i = 0;
    while (true) {
      const kh = Math.random() < kp(sH, sA, A), ka = Math.random() < kp(sA, sH, H);
      shoot.push({ s: 'h', p: th[i % th.length].id, ok: kh }); if (kh) ph++;
      shoot.push({ s: 'a', p: ta[i % ta.length].id, ok: ka }); if (ka) pa++;
      i++; if (i >= 5 && ph !== pa) break; if (i > 30) { if (ph === pa) { ph++; shoot[shoot.length - 2].ok = true; } break; }
    }
    m.pens = [ph, pa]; m.shoot = shoot;
  }
  m.w = hg > ag ? m.h : ag > hg ? m.a : m.pens ? (m.pens[0] > m.pens[1] ? m.h : m.a) : null;
  if (knockout) m.adv = agg && agg[0] !== agg[1] ? (agg[0] > agg[1] ? m.h : m.a) : m.w;
  // notas: quem jogou (titulares e quem entrou)
  m.r = {};
  for (const side of ['h', 'a']) {
    const conceded = side === 'h' ? ag : hg, tid = side === 'h' ? m.h : m.a, res = m.w === tid ? 0.35 : m.w ? -0.2 : 0.1;
    m.pl[side].forEach(id => {
      const p = getP(state, id), ps = m.ps[id] || p.p;
      let n = 6.4 + rnd(-0.3, 0.3) + res + (p.o - (state.lo + state.hi) / 2 + 2) * 0.05;
      m.ev.forEach(e => {
        if (e.p === id && e.t === 'gol') n += 1;
        if (e.as === id) n += 0.6;
        if (e.p === id && e.t === 'amarelo') n -= 0.3;
        if (e.p === id && e.t === 'vermelho') n -= 1.2;
        if (e.gk === id && e.t === 'defesa') n += 0.25;
        if (e.gk === id && e.t === 'penperdido') n += 1;
        if (e.d === id && e.t !== 'gol') n += 0.1;
        if (e.d === id && e.t === 'gol') n -= 0.2;
      });
      if (ps === 'GK') n += conceded === 0 ? 0.8 : -0.3 * conceded;
      else if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(ps)) n += conceded === 0 ? 0.5 : -0.15 * conceded;
      m.r[id] = Math.round(Math.min(10, Math.max(3, n)) * 10) / 10;
    });
  }
  m.mvp = +Object.entries(m.r).sort((x, y) => y[1] - x[1])[0][0];
  m.st = matchStats(state, m);
  m.why = whyText(state, m);
  m.played = true;
  // o que só servia durante o jogo
  ['sim', 'lastGoal', 'lastSide', 'lu', 'bn', 'on', 'outAt', 'yc', 'off', 'ko', 'neutral', 'big'].forEach(k => delete m[k]);
}
// partida inteira de uma vez (fora da rodada ao vivo)
export function playMatch(state, h, a, knockout, neutral) {
  const m = { h: h.id, a: a.id };
  kickoff(state, m, h, a, knockout, neutral);
  simUntil(state, m, 1e9, false); finishMatch(state, m);
  return m;
}

// estatísticas da partida, coerentes com os lances sorteados
function matchStats(state, m) {
  const out = {}, C = m.cmp;
  let pos = 50 + (C.h.m - C.a.m) * 1.7 + (tac({ tactic: m.tac.h }).pos - tac({ tactic: m.tac.a }).pos) * 0.9 + ((m.post ? m.post.h : 0) - (m.post ? m.post.a : 0)) * 2.5 + rnd(-3, 3);
  const red = s => m.ev.filter(e => e.t === 'vermelho' && e.s === s).length;
  pos += (red('a') - red('h')) * 4;
  pos = Math.round(Math.min(72, Math.max(28, pos)));
  for (const side of ['h', 'a']) {
    const o = OTH[side], st = C[side], my = side === 'h' ? pos : 100 - pos, TS = tac({ tactic: m.tac[side] });
    const n = t => m.ev.filter(e => e.s === side && e.t === t).length;
    const gol = n('gol'), sav = n('defesa'), pp = n('penperdido'), miss = n('chance');
    const onT = gol + sav + pp;
    const shots = onT + miss + poisson(1 + Math.max(0, TS.sh) * 0.3);
    const passes = Math.round(my * (9.2 + TS.pos * 0.12) + rnd(-25, 25));
    const acc = Math.round(Math.min(93, Math.max(68, 76 + (st.m - 80) * 0.5 + TS.pos * 0.5 + rnd(-2, 2))));
    out[side] = {
      pos: my, shots, onT, passes, acc,
      saves: m.ev.filter(e => e.s === o && (e.t === 'defesa' || e.t === 'penperdido')).length,
      off: poisson(Math.max(0.3, 1.5 + TS.off)), corners: poisson(Math.max(1, 2 + n('chance') * 0.35 + m.ev.filter(e => e.s === side && e.k === 'ponta').length * 0.3 + TS.sh * 0.3)),
      fouls: poisson(11 + TS.fo), ya: n('amarelo'), rc: n('vermelho'),
    };
  }
  return out;
}
// uma frase que explica o resultado
function whyText(state, m) {
  const T_ = { h: T(state, m.h), a: T(state, m.a) }, S = m.cmp, st = m.st;
  const nm = side => T_[side] ? T_[side].name : '', o = side => OTH[side];
  const winS = m.hg > m.ag ? 'h' : m.ag > m.hg ? 'a' : null;
  const goals = m.ev.filter(e => e.t === 'gol');
  const opts = [];
  if (winS) {
    const l = o(winS), W = S[winS], Lo = S[l];
    const atkGap = W.a - Lo.d, midGap = W.m - Lo.m, defGap = W.d - Lo.a;
    // virada: o vencedor esteve atrás no placar
    let hh = 0, aa = 0, behind = false; goals.forEach(e => { if (e.s === 'h') hh++; else aa++; if ((winS === 'h' ? hh - aa : aa - hh) < 0) behind = true; });
    if (behind) opts.push([6, `Virada! O ${nm(winS)} esteve atrás no placar e buscou o resultado.`]);
    const last = goals[goals.length - 1];
    if (last && last.s === winS && dispMin(last.m) >= 88 && Math.abs(m.hg - m.ag) === 1) opts.push([5.5, `Decidido no fim: gol do ${nm(winS)} aos ${minLabel(last.m)}.`]);
    if (st[l].shots >= st[winS].shots + 4) opts.push([5, `${nm(l)} chutou mais (${st[l].shots} × ${st[winS].shots}), mas parou no goleiro: ${st[winS].saves} defesas.`]);
    if (midGap >= 3) opts.push([midGap, `O meio-campo do ${nm(winS)} ganhou a briga (${W.m} × ${Lo.m}) e ficou com ${st[winS].pos}% de posse.`]);
    if (atkGap >= 3) opts.push([atkGap, `O ataque do ${nm(winS)} foi demais para a defesa do ${nm(l)} (${W.a} × ${Lo.d}).`]);
    if (defGap >= 4) opts.push([defGap - 1, `A defesa do ${nm(winS)} segurou o ataque do ${nm(l)} (${W.d} × ${Lo.a}).`]);
    const sp = goals.filter(e => e.s === winS && (e.kind === 'penalti' || e.kind === 'falta' || e.kind === 'cabeca')).length;
    if (sp && sp >= Math.abs(m.hg - m.ag)) opts.push([3.5, `A bola parada decidiu: ${sp} ${sp > 1 ? 'gols' : 'gol'} do ${nm(winS)} em falta, pênalti ou cabeçada.`]);
    const red = m.ev.find(e => e.t === 'vermelho' && e.s === l);
    if (red && goals.some(e => e.s === winS && e.m > red.m)) opts.push([4.6, `A expulsão pesou: com um a menos desde os ${minLabel(red.m)}, o ${nm(l)} não segurou.`]);
    const wing = goals.filter(e => e.s === winS && e.k === 'ponta').length, air = goals.filter(e => e.s === winS && e.k === 'aereo').length;
    if (wing >= 2) opts.push([4.3, `O ${nm(winS)} ganhou pelas pontas: ${wing} gols nascidos de jogadas pelos lados.`]);
    if (air >= 2) opts.push([4.3, `Pelo alto: ${air} gols de cabeça do ${nm(winS)}.`]);
    if (m.tac[winS] === 'contra' && st[winS].pos < 45) opts.push([4.5, `O contra-ataque funcionou: o ${nm(winS)} venceu com só ${st[winS].pos}% de posse.`]);
    const wt = m.tac[winS], lt = m.tac[l];
    const wk = m.post ? m.post[winS] : 0;
    if (wk !== (S[winS].k || 0) && goals.some(e => e.s === winS && m.ev.some(x => x.t === 'postura' && x.s === winS && x.m < e.m))) opts.push([4.5, `A mudança de postura decidiu: o ${nm(winS)} passou a jogar ${POSTURAS[wk].n.toLowerCase()} e o gol veio depois disso.`]);
    if ((S[winS].k || 0) < 0 && (S[l].k || 0) > 0) opts.push([4.3, `O ${nm(l)} se lançou ao ataque e o ${nm(winS)}, fechado atrás, aproveitou os espaços.`]);
    if (wt !== 'equilibrado' && S[winS].t !== wt) opts.push([4.4, `A mudança do técnico deu certo: o ${nm(winS)} passou para ${TACTICS[wt].n} durante o jogo.`]);
    if (S[winS].t !== 'equilibrado' && S[winS].t === wt && T_[winS] && styleFit(state, { ...T_[winS], tactic: wt }, wt) >= 0.3) opts.push([4.2, `O estilo encaixou: o ${nm(winS)} foi de ${TACTICS[wt].n} e tem ${STYLE_FIT[wt].txt} para isso.`]);
    if (lt !== 'equilibrado' && T_[l] && styleFit(state, { ...T_[l], tactic: lt }, lt) <= -0.3) opts.push([4.1, `O ${nm(l)} apostou em ${TACTICS[lt].n}, mas o elenco não combina com esse estilo (falta ${STYLE_FIT[lt].txt}).`]);
    if (W.a + W.m + W.d < Lo.a + Lo.m + Lo.d - 4) opts.push([4.2, `Zebra! No papel o ${nm(l)} era mais forte, mas o ${nm(winS)} foi mais eficiente.`]);
    if (!opts.length) opts.push([1, `Jogo parelho, decidido nos detalhes a favor do ${nm(winS)}.`]);
  } else {
    const last = goals[goals.length - 1];
    if (last && dispMin(last.m) >= 85) opts.push([4, `Empate arrancado no fim: o ${nm(last.s)} igualou aos ${minLabel(last.m)}.`]);
    const fech = ['h', 'a'].find(x => m.post && m.post[x] < 0); if (fech) opts.push([3, `O ${nm(fech)} se fechou atrás e segurou o empate.`]);
    if (Math.abs(st.h.shots - st.a.shots) >= 5) { const s = st.h.shots > st.a.shots ? 'h' : 'a'; opts.push([2, `O ${nm(s)} chutou mais (${st[s].shots} × ${st[o(s)].shots}), mas não conseguiu a vitória.`]); }
    opts.push([1, m.hg === 0 ? 'Defesas por cima: ninguém conseguiu furar o bloqueio.' : 'Times equilibrados, empate justo.']);
  }
  return opts.sort((x, y) => y[0] - x[0])[0][1];
}

/* ---------------- Campeonato ---------------- */
function roundRobin(ids, doubleLeg) {
  const arr = shuffle(ids.slice()); if (arr.length % 2) arr.push(null);
  const n = arr.length, rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const ms = [];
    for (let i = 0; i < n / 2; i++) { const x = arr[i], y = arr[n-1-i]; if (x && y) ms.push(r % 2 ? { h:y, a:x } : { h:x, a:y }); }
    rounds.push(ms); arr.splice(1, 0, arr.pop());
  }
  return doubleLeg ? rounds.concat(rounds.map(ms => ms.map(m => ({ h:m.a, a:m.h })))) : rounds;
}
const emptyRow = id => ({ id, j:0, v:0, e:0, d:0, gp:0, gc:0, pts:0 });
export function koName(n) { return ({2:'Final',4:'Semifinal',8:'Quartas de final',16:'Oitavas de final'})[n] || 'Mata-mata'; }
function buildKO(seeded) {
  let size = 1; while (size < seeded.length) size *= 2;
  const arr = seeded.slice(); while (arr.length < size) arr.push(null);
  const ms = []; for (let i = 0; i < size / 2; i++) ms.push({ h: arr[i], a: arr[size-1-i] });
  return ms;
}
export function sortTable(state, rows) {
  return rows.slice().sort((x, y) => y.pts - x.pts || (y.gp - y.gc) - (x.gp - x.gc) || y.gp - x.gp || y.v - x.v
    || teamOvr(state, state.teams.find(t => t.id === y.id)) - teamOvr(state, state.teams.find(t => t.id === x.id)));
}
export function createCup(state) {
  const ids = state.teams.map(t => t.id);
  let format = state.settings.format;
  if (format === 'grupos' && ids.length < 6) format = 'liga';
  const cup = { format, phase: null, ri: 0, ko: [], done: false, live: null, speed: LIVE_DEFAULT };
  if (format === 'liga' || format === 'ligafinal') { cup.phase = 'liga'; cup.rounds = roundRobin(ids, ids.length <= 4); cup.table = ids.map(emptyRow); }
  else if (format === 'mata') { cup.phase = 'ko'; cup.ko = [buildKO(shuffle(ids.slice()))]; }
  else {
    cup.phase = 'grupos';
    const g = Math.ceil(ids.length / 4), sh = shuffle(ids.slice());
    cup.groups = Array.from({ length: g }, (_, i) => ({ name: 'Grupo ' + 'ABCDEFGH'[i], teams: [] }));
    sh.forEach((id, i) => cup.groups[i % g].teams.push(id));
    cup.groups.forEach(gr => { gr.rounds = roundRobin(gr.teams, false); gr.table = gr.teams.map(emptyRow); });
    cup.groupRounds = Math.max(...cup.groups.map(gr => gr.rounds.length));
  }
  return cup;
}
export function applyTable(table, m) {
  const A = table.find(r => r.id === m.h), B = table.find(r => r.id === m.a);
  A.j++; B.j++; A.gp += m.hg; A.gc += m.ag; B.gp += m.ag; B.gc += m.hg;
  if (m.hg > m.ag) { A.v++; B.d++; A.pts += 3; } else if (m.hg < m.ag) { B.v++; A.d++; B.pts += 3; } else { A.e++; B.e++; A.pts++; B.pts++; }
}
const T = (state, id) => state.teams.find(t => t.id === id);
// partidas da rodada atual (com o grupo anotado)
export function currentRound(state) {
  const cup = state.cup; if (!cup || cup.done) return [];
  if (cup.phase === 'liga') return cup.rounds[cup.ri] || [];
  if (cup.phase === 'grupos') return cup.groups.flatMap(gr => (gr.rounds[cup.ri] || []).map(m => { m.g = gr.name; return m; }));
  return cup.ko[cup.ko.length - 1];
}
export function nextTitle(state) {
  const cup = state.cup; if (!cup || cup.done) return '';
  if (cup.phase === 'liga') return `Rodada ${cup.ri + 1} de ${cup.rounds.length}`;
  if (cup.phase === 'grupos') return `Fase de grupos · rodada ${cup.ri + 1} de ${cup.groupRounds}`;
  return roundName(cup.ko[cup.ko.length - 1]);
}
export function roundName(rd) { const n = koName(rd.length * 2); return rd[0] && rd[0].leg ? `${n} · ${rd[0].leg === 1 ? 'ida' : 'volta'}` : n; }
export function upcoming(state) { return currentRound(state).filter(m => m.h && m.a && !m.played); }

/* Relógio da rodada ao vivo (tempo interno): 1º tempo de 0 até 45 + acréscimos, intervalo, 2º tempo de 60 até 105 + acréscimos.
   1x = 12 minutos reais para 90 minutos. Os acréscimos da rodada são os do jogo que tiver mais. */
const RATE_1X = 90 / 720000; export const HT_MS = 10000, HT_MS_SOLO = 4000;
// ritmos: 6x = 2 min por jogo, 12x = 1 min (padrão), 24x = 30 s
export const SPEEDS_LIVE = [6, 12, 24]; export const LIVE_DEFAULT = 12;
export const LIVE_LABEL = { 6: '2 min/jogo', 12: '1 min/jogo', 24: '30 s/jogo' };
const E1 = l => l.e1 != null ? l.e1 : 45, E2 = l => l.e2 != null ? l.e2 : H2 + 45;
function liveParts(l, now) {
  const rate = RATE_1X * l.speed, el = Math.max(0, now - l.at), ht = l.ht || HT_MS;
  if (l.base < H2) {
    const t1 = (E1(l) - l.base) / rate;
    if (el < t1) return { m: l.base + el * rate, ht: false };
    if (el < t1 + ht) return { m: E1(l), ht: true, htLeft: t1 + ht - el };
    return { m: Math.min(E2(l), H2 + (el - t1 - ht) * rate), ht: false };
  }
  return { m: Math.min(E2(l), l.base + el * rate), ht: false };
}
export const liveMinute = (l, now) => liveParts(l, now).m;
export const isHalftime = (l, now) => liveParts(l, now).ht;
export const halftimeLeft = (l, now) => liveParts(l, now).htLeft || 0;
// a rodada acabou no relógio (todos os jogos com apito final)
export const liveOver = (l, now) => l.e2 != null && liveMinute(l, now) >= l.e2;
// situação de um jogo no relógio da rodada: 1º tempo, intervalo dele, 2º tempo ou encerrado
export function matchClock(m, t) {
  if (m.end != null && t >= m.end) return 'fim';
  if (t < H2 && m.s1 != null && t >= 45 + m.s1) return 'intervalo';
  if (t >= 45 && t < H2 && m.s1 == null) return 'intervalo';
  return t < H2 ? '1t' : '2t';
}
// apito inicial de um jogo do campeonato com as regras da fase: ida (empate vale), volta (agregado) ou jogo único (neutro, pênaltis)
function kickoffCup(state, m) {
  const cup = state.cup, H = T(state, m.h), A = T(state, m.a);
  let ko = cup.phase === 'ko', neutral = ko;
  if (m.leg === 1) { ko = false; neutral = false; }
  else if (m.leg === 2) { const ida = m.ida; ko = { agg: [ida.ag, ida.hg] }; neutral = false; }
  kickoff(state, m, H, A, ko, neutral);
}
export function startRound(state, now, speed) {
  const cup = state.cup; if (!cup || cup.done || cup.live) return;
  botLocks(state); botCards(state);
  currentRound(state).forEach(m => {
    if (m.played) return;
    if (!m.h || !m.a) { m.played = true; m.bye = true; m.w = m.h || m.a; return; }
    kickoffCup(state, m);
  });
  cup.ready = {};
  cup.live = { at: now, base: 0, speed: speed || cup.speed || LIVE_DEFAULT, title: nextTitle(state), endAt: 0, e1: null, e2: null, ht: state.solo ? HT_MS_SOLO : HT_MS };
  liveStep(state, now);
}
// anfitrião: sorteia os próximos blocos de cada jogo pouco antes de o relógio chegar neles
function liveStep(state, now) {
  const cup = state.cup, l = cup && cup.live; if (!l) return false;
  const c = liveParts(l, now); let changed = false;
  const ms = currentRound(state).filter(m => m.lu && !m.played);
  ms.forEach(m => { if (simUntil(state, m, c.m + LOOK, c.m < H2)) changed = true; });
  const all = currentRound(state).filter(m => !m.bye);
  if (l.e1 == null && all.every(m => m.played || m.s1 != null)) { l.e1 = 45 + Math.max(1, ...all.map(m => m.s1 || 0)); changed = true; }
  if (l.e2 == null && all.every(m => m.played || m.s2 != null)) { l.e2 = H2 + 45 + Math.max(2, ...all.map(m => m.s2 || 0)); changed = true; }
  ms.forEach(m => { if (m.end != null && c.m >= m.end && !nextBlock(m)) { finishMatch(state, m); changed = true; } });
  return changed;
}
export function setLiveSpeed(state, now, speed) {
  const l = state.cup && state.cup.live; if (!l) return;
  const pp = liveParts(l, now);
  if (pp.ht) { l.base = E1(l); l.at = now - ((l.ht || HT_MS) - pp.htLeft); }
  else { l.base = pp.m; l.at = now; }
  l.speed = speed; state.cup.speed = speed;
}
// pula para o fim: joga tudo o que falta
export function skipLive(state, now) {
  const l = state.cup && state.cup.live; if (!l) return;
  currentRound(state).filter(m => m.lu && !m.played).forEach(m => simUntil(state, m, 1e9, false));
  liveStep(state, now);
  l.e1 = l.e1 ?? 46; l.e2 = l.e2 ?? H2 + 47; l.base = l.e2; l.at = now;
  currentRound(state).filter(m => m.lu && !m.played).forEach(m => finishMatch(state, m));
}
// chamado pelo anfitrião a cada ~200 ms
export function tickLive(state, now) {
  const l = state.cup && state.cup.live; if (!l) return false;
  let changed = liveStep(state, now);
  if (!liveOver(l, now)) return changed;
  if (!l.endAt) { l.endAt = now; return true; }
  const pens = currentRound(state).some(m => m.pens);
  if (now - l.endAt > (pens ? 6500 : 2500)) { commitRound(state); return true; }
  return changed;
}
// times prontos para a próxima rodada: quando todos os técnicos humanos derem pronto (ou o tempo acabar), a bola rola
export const ROUND_WAIT_MS = 90000;
export function setRoundReady(state, teamId, on) { const cup = state.cup; if (!cup || cup.live || cup.done) return; cup.ready = cup.ready || {}; if (on) cup.ready[teamId] = true; else delete cup.ready[teamId]; }
export function roundReadyAll(state) { const cup = state.cup; return !!cup && state.teams.filter(t => !botLike(t)).every(t => cup.ready && cup.ready[t.id]); }
export function tickRoundWait(state, now) {
  const cup = state.cup; if (!cup || cup.live || cup.done || state.phase !== 'cup' || !upcoming(state).length) return false;
  if (cup.nextAt == null) { cup.nextAt = state.solo ? Infinity : now + ROUND_WAIT_MS; return true; }
  if (roundReadyAll(state) || now >= cup.nextAt) { startRound(state, now, cup.speed); return true; }
  return false;
}
export function commitRound(state) {
  const cup = state.cup; if (!cup || cup.done) return;
  const ms = currentRound(state);
  ms.forEach(m => {
    if (m.played) return;
    if (!m.h || !m.a) { m.played = true; m.bye = true; m.w = m.h || m.a; return; }
    if (!m.lu) kickoffCup(state, m);
    simUntil(state, m, 1e9, false); finishMatch(state, m);
  });
  cup.last = { title: nextTitle(state), matches: ms.filter(m => !m.bye) };
  cup.live = null; cup.ready = {}; cup.nextAt = null;
  // o Lock In vale só para a rodada em que foi usado
  if (cup.lock) { ms.forEach(m => { if (!m.bye) m.locks = { h: cup.lock[m.h] ?? null, a: cup.lock[m.a] ?? null }; }); cup.lock = {}; }
  // cartas da rodada: ficam registradas no jogo; quem jogou o Jogo da Temporada fica cansado na próxima rodada
  const pl = cup.play || {}; ms.forEach(m => { if (!m.bye && (pl[m.h] || pl[m.a])) m.plays = { h: pl[m.h] || null, a: pl[m.a] || null }; });
  cup.tired = {}; for (const id in pl) if (pl[id].card === 'temporada') cup.tired[id] = true;
  cup.play = {};
  if (cup.phase === 'liga') {
    ms.forEach(m => applyTable(cup.table, m)); cup.ri++;
    if (cup.ri >= cup.rounds.length) {
      const order = sortTable(state, cup.table).map(r => r.id);
      if (cup.format === 'ligafinal' && order.length >= 3) {
        cup.seed = order; cup.phase = 'ko'; cup.ri = 0;
        // 4 ou mais times: semifinal 1º×4º e 2º×3º em ida e volta (o mais bem colocado decide em casa); 3 times: final entre os 2 primeiros
        cup.ko = order.length >= 4 ? [[{ h: order[3], a: order[0], leg: 1 }, { h: order[2], a: order[1], leg: 1 }]] : [[{ h: order[0], a: order[1] }]];
      } else finishCup(state, order);
    }
    return;
  }
  if (cup.phase === 'grupos') {
    cup.groups.forEach(gr => (gr.rounds[cup.ri] || []).forEach(m => applyTable(gr.table, m)));
    cup.ri++;
    if (cup.ri >= cup.groupRounds) {
      const firsts = [], seconds = [];
      cup.groups.forEach(gr => { const st = sortTable(state, gr.table); firsts.push(st[0]); seconds.push(st[1]); });
      const rank = rows => sortTable(state, rows).map(r => r.id);
      const f1 = rank(firsts), s2 = rank(seconds);
      if (cup.groups.length === 2) cup.ko = [[{ h: f1[0], a: s2.find(id => !sameGroup(cup, id, f1[0])) || s2[1] }, { h: f1[1], a: s2.find(id => !sameGroup(cup, id, f1[1])) || s2[0] }]];
      else cup.ko = [buildKO(f1.concat(s2))];
      cup.phase = 'ko'; cup.ri = 0;
    }
    return;
  }
  if (ms[0] && ms[0].leg === 1) { cup.ko.push(ms.map(m => ({ h: m.a, a: m.h, leg: 2, ida: { hg: m.hg, ag: m.ag } }))); return; }
  if (ms[0] && ms[0].leg === 2) { cup.ko.push([{ h: ms[0].adv, a: ms[1].adv }]); return; }
  if (ms.length === 1 && cup.seed) {
    // pontos corridos + finais: campeão, vice, semifinalistas e o resto pela ordem da liga
    const f = ms[0], champ = f.adv || f.w, vice = champ === f.h ? f.a : f.h;
    finishCup(state, [champ, vice, ...cup.seed.filter(id => id !== champ && id !== vice)]);
    return;
  }
  if (ms.length === 1) {
    const f = ms[0]; const champ = f.w, vice = f.w === f.h ? f.a : f.h;
    const semis = cup.ko.length > 1 ? cup.ko[cup.ko.length - 2].filter(m => !m.bye).map(m => m.w === m.h ? m.a : m.h) : [];
    const rest = state.teams.map(t => t.id).filter(id => id !== champ && id !== vice && !semis.includes(id));
    finishCup(state, [champ, vice, ...semis, ...rest]);
  } else {
    const w = ms.map(m => m.w), nr = []; for (let i = 0; i < w.length; i += 2) nr.push({ h: w[i], a: w[i+1] });
    cup.ko.push(nr);
  }
}
// simula uma rodada inteira na hora (sem assistir)
export function advanceCup(state) { const now = Date.now(); startRound(state, now, 6); commitRound(state); }
function sameGroup(cup, a, b) { return cup.groups.some(g => g.teams.includes(a) && g.teams.includes(b)); }
function finishCup(state, order) {
  state.cup.done = true; state.cup.final = order; state.phase = 'end';
  // histórico da sala (vale para as próximas partidas na mesma sala)
  const rec = state.record = state.record || {};
  state.teams.forEach(t => { const r = rec[t.id] = rec[t.id] || { name: t.name, coach: t.coach, ed: 0, tit: 0, vice: 0, j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0 }; r.name = t.name; r.coach = t.coach; r.ed++; });
  rec[order[0]].tit++; if (order[1] && rec[order[1]]) rec[order[1]].vice++;
  allMatches(state).forEach(m => {
    const A = rec[m.h], B = rec[m.a]; if (!A || !B) return;
    A.j++; B.j++; A.gp += m.hg; A.gc += m.ag; B.gp += m.ag; B.gc += m.hg;
    if (m.w === m.h) { A.v++; B.d++; } else if (m.w === m.a) { B.v++; A.d++; } else { A.e++; B.e++; }
  });
}
export function allMatches(state) {
  const cup = state.cup; if (!cup) return [];
  const out = [];
  if (cup.rounds) cup.rounds.flat().forEach(m => m.played && out.push(m));
  if (cup.groups) cup.groups.forEach(g => g.rounds.flat().forEach(m => m.played && out.push(m)));
  cup.ko.flat().forEach(m => m.played && !m.bye && out.push(m));
  return out;
}
// estatísticas por jogador (partidas encerradas e, na rodada ao vivo, só até o minuto informado)
export function playerStats(state, upto) {
  const cup = state.cup, st = new Map();
  const liveSet = new Set(cup && cup.live ? currentRound(state).filter(m => m.ev && !m.bye) : []);
  const get = (id, team) => { const k = id + '|' + team; if (!st.has(k)) st.set(k, { id, team, j: 0, g: 0, a: 0, gf: 0, gp: 0, gh: 0, ya: 0, rc: 0, sv: 0, ps: 0, cs: 0, nt: 0, mvp: 0 }); return st.get(k); };
  const list = allMatches(state); liveSet.forEach(m => { if (!list.includes(m)) list.push(m); });
  list.forEach(m => {
    const live = liveSet.has(m), lim = live ? (upto ?? 0) : 1e9;
    const tid = s => s === 'h' ? m.h : m.a, oth = s => s === 'h' ? m.a : m.h;
    m.ev.forEach(e => {
      if (e.m > lim) return;
      if (e.t === 'gol') { const r = get(e.p, tid(e.s)); r.g++; if (e.kind === 'falta') r.gf++; if (e.kind === 'penalti') r.gp++; if (e.kind === 'cabeca') r.gh++; if (e.as != null) get(e.as, tid(e.s)).a++; }
      if (e.t === 'amarelo') get(e.p, tid(e.s)).ya++;
      if (e.t === 'vermelho') get(e.p, tid(e.s)).rc++;
      if (e.t === 'defesa' && e.gk != null) get(e.gk, oth(e.s)).sv++;
      if (e.t === 'penperdido' && e.gk != null) { const r = get(e.gk, oth(e.s)); r.sv++; r.ps++; }
    });
    if (m.played && (!live || (m.end != null && lim >= m.end))) {
      for (const side of ['h', 'a']) {
        const team = T(state, tid(side)); if (!team) continue;
        const who = (m.pl && m.pl[side]) || team.lineup;
        who.forEach(id => { const r = get(id, team.id); r.j++; if (m.r && m.r[id] != null) r.nt += m.r[id]; });
        const conceded = side === 'h' ? m.ag : m.hg, gk = m.gk ? m.gk[side] : gkId(team); if (conceded === 0 && gk != null) get(gk, team.id).cs++;
      }
      if (m.mvp != null) { const side = (m.pl ? m.pl.h : T(state, m.h).lineup).includes(m.mvp) ? m.h : m.a; get(m.mvp, side).mvp++; }
    }
  });
  return [...st.values()];
}
export function topScorers(state, n) { return playerStats(state).filter(r => r.g > 0).sort((a, b) => b.g - a.g || b.a - a.a).slice(0, n); }

/* ---------------- Motor do leilão (anfitrião) ---------------- */
export function newRoomState(code, host, settings) {
  return { v: 0, code, hostId: host.id, phase: 'lobby', settings, teams: [mkTeam(host.id, host.name, host.team, false, 0)],
    lot: null, lotNo: 0, pool: null, log: [], history: [], penal: {}, base: {}, cup: null, lineupEndsAt: 0 };
}
export function mkTeam(id, coach, name, bot, idx) {
  return { id, coach, name: name || ('FC ' + coach), bot, color: COLORS[idx % COLORS.length], budget: 100, squad: [], formation: '4-3-3', tactic: 'equilibrado', lineup: null, ready: false, paid: {}, pers: bot ? botPersona() : null };
}
// bot com escudo: personalidade do clube. Os gigantes vão atrás de craques (Galáctico); os outros mantêm o jeito sorteado
// e todos pagam mais pela prata da casa: quem joga (ou jogou) no clube do escudo, ou é do país do clube/seleção.
export const BIG_CLUBS = ['real-madrid', 'psg', 'manchester-city', 'flamengo', 'palmeiras', 'river-plate', 'boca-juniors', 'sel-brasil', 'sel-argentina', 'sel-franca'];
export const CLUB_ALIAS = { barcelona: ['FC Barcelona'], 'athletic-bilbao': ['Athletic Club'], napoli: ['SSC Napoli'], roma: ['AS Roma'], lazio: ['SS Lazio'], monaco: ['AS Monaco'],
  'rb-bragantino': ['Bragantino'], 'ldu-quito': ['LDU Quito'], 'olympique-de-marseille': ['Marseille'], sevilla: ['Sevilla FC'], valencia: ['Valencia CF'], schalke: ['FC Schalke 04'], lille: ['LOSC Lille'] };
export function clubPersona(id, crest, old) {
  const orig = (old && (old.orig || (!old.club && old))) || botPersona(); // o jeito sorteado do bot fica guardado para outro escudo
  const base = BIG_CLUBS.includes(id) ? { n: 'Galáctico', k: 1.1, star: true } : orig;
  if (!crest) return { ...base, orig };
  const club = [crest.n, ...(CLUB_ALIAS[id] || [])], pais = crest.g === 'sel' ? crest.n : crest.pais || null;
  return { n: base.n, k: base.k, star: base.star, wild: base.wild, orig, club, pais };
}
export const casaOf = (t, p) => !!(t.pers && t.pers.club && (t.pers.club.includes(p.t) || (t.pers.pais && p.c === t.pers.pais)));
function botPersona() { return pick([{ n:'Gastador', k:1.3 }, { n:'Pão-duro', k:0.78 }, { n:'Equilibrado', k:1 }, { n:'Caçador de craques', k:0, star:true }, { n:'Apostador', k:0, wild:true }]); }

// Pote da partida: ~25% a mais de jogadores de linha do que as vagas e goleiros de sobra,
// sorteados mantendo a proporção de craques (89+), bons (85–88) e o resto (81–84)
export const SECTORS = [['Goleiros','🧤'], ['Defensores','🛡️'], ['Meio-campistas','⚙️'], ['Atacantes','⚽']];
export const lineOf = p => LINE[p.p] ?? 2;
export function buildPool(nTeams, bySector, cap) {
  const K = ((cap || 11) - 1) / 10, KG = (cap || 11) >= 14 ? 2.2 : 1.5;
  const ids = PLAYERS.map((_, i) => i);
  const gks = ids.filter(i => isGK(PLAYERS[i])), fields = ids.filter(i => !isGK(PLAYERS[i]));
  const strat = (list, k) => {
    if (k >= list.length) return list.slice();
    const [t1, t2] = tiersOf(BASE_NOW()); const tiers = [list.filter(i => PLAYERS[i].o >= t2), list.filter(i => PLAYERS[i].o >= t1 && PLAYERS[i].o < t2), list.filter(i => PLAYERS[i].o < tiersOf(BASE_NOW())[0])];
    const out = []; tiers.forEach(t => { shuffle(t); out.push(...t.slice(0, Math.round(k * t.length / list.length))); });
    const rest = shuffle(list.filter(i => !out.includes(i))); while (out.length < k && rest.length) out.push(rest.pop());
    return out.slice(0, k);
  };
  if (bySector) { // leilão por setor: sobra garantida em cada linha
    const q = { 1: 4.1, 2: 3.7, 3: 2.7 };
    return strat(gks, Math.ceil(nTeams * KG) + 1).concat(...[1, 2, 3].map(l => strat(fields.filter(i => lineOf(PLAYERS[i]) === l), Math.ceil(nTeams * q[l] * K * 1.3))));
  }
  // leilão sorteado: o pote também vem equilibrado entre defesa, meio e ataque (na proporção das formações)
  const q = { 1: 4.4, 2: 4.2, 3: 3.8 };
  return strat(gks, Math.ceil(nTeams * KG) + 1).concat(...[1, 2, 3].map(l => strat(fields.filter(i => lineOf(PLAYERS[i]) === l), Math.ceil(nTeams * q[l] * K * 1.25))));
}
// quantos jogadores daquela linha o time ainda quer, pela formação
function lineNeed(state, t, line) {
  if (slots(t) === 0) return 0;
  if (line === 0) return hasGK(state, t) ? 0 : 1;
  // com banco: um reserva a mais por setor
  const want = FORMATIONS[t.formation].filter(s => LINE[s.pos] === line).length + ((t.cap || 11) >= 14 ? 1 : 0);
  const have = t.squad.map(id => getP(state, id)).filter(q => !isGK(q) && lineOf(q) === line).length;
  return Math.max(0, want - have);
}
export function startAuction(state) { withSeed(state, () => startAuctionNow(state)); }
function startAuctionNow(state) {
  const pool = buildPool(state.teams.length, state.settings.order === 'setor', capOf(state));
  state.sector = state.settings.order === 'setor' ? 0 : null;
  state.poolSize = pool.length; state.poolIds = pool.slice();
  state.pool = pool; state.unsold = []; state.bag = []; state.lastLines = []; state.cards = {}; state.phase = 'auction'; state.lotNo = 0; state.log = []; state.history = []; state.penal = {}; state.base = {};
  state.teams.forEach(t => { t.budget = state.settings.budget; t.cap = capOf(state); t.squad = []; t.lineup = Array(11).fill(null); t.ready = false; t.paid = {}; });
  if (state.teams.some(t => t.bot)) state.teams.forEach(t => { if (t.bot) t.formation = pick(FORMATION_NAMES); });
  const ovr = PLAYERS.map(p => p.o); state.lo = Math.min(...ovr); state.hi = Math.max(...ovr);
}
export function addLog(state, msg) { state.log.unshift(msg); if (state.log.length > 14) state.log.length = 14; }

function botMax(state, t, p) {
  if (!needFor(state, t, p)) return 0;
  const s = slots(t), per = t.budget / s;
  const r = Math.max(0, (p.o - state.lo) / Math.max(1, state.hi - state.lo));
  const avg = state.settings.budget / (t.cap || 11);
  let v = 1 + Math.pow(r, 2.4) * avg * 3.0;
  if (isGK(p) && hasGK(state, t)) v *= 0.35; // goleiro reserva vale pouco
  v *= Math.min(1.35, Math.max(.35, per / avg));
  // dinheiro sobrando no fim do leilão: bot fica mais agressivo para não terminar com caixa parado
  if (per > avg) v += (per - avg) * (0.2 + r * 0.6) * (s <= 3 ? 1.1 : 0.5);
  let k = Math.min(1.15, t.pers.k || 1); if (t.pers.star) k = r >= .6 ? 1.25 : .75; if (t.pers.wild) k = rnd(.7, 1.2);
  v *= k * rnd(.82, 1.2);
  if (casaOf(t, p)) v *= 1.2; // prata da casa
  // encaixe na formação do bot
  const slotsF = FORMATIONS[t.formation].map(s => s.pos);
  const bestFit = Math.max(...slotsF.map(sp => fit(p, sp)));
  const sameLine = slotsF.filter(sp => LINE[sp] === LINE[p.p]).length;
  const have = t.squad.map(id => getP(state, id)).filter(q => LINE[q.p] === LINE[p.p]).length;
  if (!isGK(p)) { v *= bestFit >= .97 ? 1.05 : .85; if (have >= sameLine) v *= .55; }
  v = Math.max(v, floorFor(state, p));
  return Math.max(1, Math.min(Math.round(v), maxAllowed(t)));
}
export function chooseLot(state, now) { return withSeed(state, () => chooseLotNow(state, now)); }
function chooseLotNow(state, now) {
  if (state.teams.every(t => slots(t) === 0)) return false;
  const needGK = state.teams.filter(t => slots(t) > 0 && !hasGK(state, t)).length;
  const needField = state.teams.reduce((s, t) => s + Math.max(0, slots(t) - (hasGK(state, t) ? 0 : 1)), 0);
  const gks = state.pool.filter(id => isGK(PLAYERS[id])), fields = state.pool.filter(id => !isGK(PLAYERS[id]));
  let wantGK = needGK > 0 && (needField === 0 || RNG() < needGK / (needGK + needField) * 1.15);
  let cands = wantGK ? gks : fields; if (!cands.length) cands = wantGK ? fields : gks;
  cands = cands.filter(id => state.teams.some(t => slots(t) > 0 && needFor(state, t, PLAYERS[id])));
  // leilão por setor: goleiros → defensores → meias → atacantes; depois, o que faltar sai livre
  if (state.sector != null) {
    while (state.sector < 4) {
      const L = state.sector;
      const sc = state.pool.filter(id => lineOf(PLAYERS[id]) === L && state.teams.some(t => needFor(state, t, PLAYERS[id]) && lineNeed(state, t, L) > 0));
      if (sc.length) { cands = sc; break; }
      state.sector++;
      if (state.sector < 4) addLog(state, `Agora é a vez dos ${SECTORS[state.sector][0].toLowerCase()}`);
    }
  }
  // leilão sorteado: rodízio de setores. A cada 3 lotes de linha sai 1 defensor, 1 meia e 1 atacante, em ordem aleatória
  // (nunca mais de 2 seguidos do mesmo setor). Setor que nenhum time precisa mais pela formação é pulado.
  if (state.sector == null && cands.length && !isGK(PLAYERS[cands[0]])) {
    const byL = L => cands.filter(id => lineOf(PLAYERS[id]) === L);
    const need = L => state.teams.reduce((n, t) => n + lineNeed(state, t, L), 0);
    if (!state.bag || !state.bag.length) state.bag = shuffle([1, 2, 3]);
    let L = state.bag.find(l => byL(l).length && need(l) > 0) ?? state.bag.find(l => byL(l).length);
    if (L == null) { state.bag = shuffle([1, 2, 3]); L = state.bag.find(l => byL(l).length && need(l) > 0) ?? state.bag.find(l => byL(l).length); }
    // trava: nunca 3 lotes seguidos do mesmo setor (se houver outro setor com jogador no pote)
    const r = state.lastLines || [];
    if (L != null && r[0] === L && r[1] === L) { const alt = shuffle([1, 2, 3].filter(l => l !== L && byL(l).length)); if (alt.length) L = alt.find(l => need(l) > 0) ?? alt[0]; }
    if (L != null) { if (state.bag.includes(L)) state.bag.splice(state.bag.indexOf(L), 1); cands = byL(L); state.lastLines = [L, ...r].slice(0, 2); }
  }
  if (!cands.length) return false;
  const pid = pick(cands); state.pool.splice(state.pool.indexOf(pid), 1); state.lotNo++;
  const sp = SPEEDS[state.settings.speed];
  state.lot = { no: state.lotNo, pid, price: 0, leader: null, endsAt: now + sp.open * 1000, status: 'open', passed: [], openAt: now };
  state._ai = {}; state.teams.forEach(t => { if (botLike(t)) state._ai[t.id] = { max: botMax(state, t, PLAYERS[pid]), next: now + rnd(900, 2600) }; });
  const humansIn = state.teams.filter(t => !botLike(t) && needFor(state, t, PLAYERS[pid]) && maxAllowed(t) >= 1);
  state.lot.auto = humansIn.length === 0;
  if (state.lot.auto) state.lot.endsAt = now + (state.teams.some(t => !botLike(t) && slots(t) > 0) ? 1400 : 700);
  return true;
}
export function placeBid(state, teamId, amount, now) {
  const lot = state.lot; if (!lot || lot.status !== 'open') return 'Lote encerrado';
  const t = state.teams.find(x => x.id === teamId); if (!t) return 'Time inválido';
  const p = PLAYERS[lot.pid];
  if (lot.leader === teamId) return 'Você já está na frente';
  if (!needFor(state, t, p)) return isGK(p) ? 'Você já tem goleiro' : 'Seu elenco de linha está completo';
  const min = minBid(state, t);
  if (amount < min) return 'Lance mínimo: R$ ' + min;
  if (amount > maxAllowed(t)) return 'Acima do seu limite';
  lot.price = amount; lot.leader = teamId; lot.passed = lot.passed.filter(id => id !== teamId);
  const sp = SPEEDS[state.settings.speed];
  lot.endsAt = Math.max(lot.endsAt, now + sp.reset * 1000);
  if (state._ai) for (const id in state._ai) if (id !== teamId && state._ai[id] && state._ai[id].next !== Infinity) state._ai[id].next = Math.max(state._ai[id].next, now + rnd(...sp.ai));
  return null;
}
function aiFor(state, t) {
  state._ai = state._ai || {};
  if (!state._ai[t.id] || state._ai[t.id].max == null) state._ai[t.id] = { max: botMax(state, t, PLAYERS[state.lot.pid]), next: Date.now() + rnd(600, 1500) };
  return state._ai[t.id];
}
function sealed(state) {
  const lot = state.lot, p = PLAYERS[lot.pid]; const bids = [];
  state.teams.forEach(t => {
    if (!botLike(t)) { if (lot.leader === t.id) bids.push({ id: t.id, max: lot.price }); return; }
    if (!needFor(state, t, p)) return;
    const ai = aiFor(state, t);
    const m = Math.min(ai.max, maxAllowed(t));
    const floor = lot.leader === t.id ? lot.price : lot.price + 1;
    if (lot.leader === t.id) bids.push({ id: t.id, max: Math.max(m, lot.price) }); else if (m >= floor) bids.push({ id: t.id, max: m });
  });
  if (!bids.length) return { id: null, price: 0 };
  shuffle(bids).sort((a, b) => b.max - a.max);
  const w = bids[0], floor = lot.leader === w.id ? lot.price : lot.price + 1;
  let price = bids.length === 1 ? Math.max(1, floor) : Math.min(w.max, Math.max(floor, bids[1].max + 1));
  const wt = state.teams.find(t => t.id === w.id);
  price = Math.max(price, Math.min(floorFor(state, p), maxAllowed(wt)));
  return { id: w.id, price: Math.max(1, price) };
}
export function passLot(state, teamId) {
  const lot = state.lot; if (!lot || lot.status !== 'open' || lot.leader === teamId) return;
  if (!lot.passed.includes(teamId)) lot.passed.push(teamId);
}
function closeLot(state, winnerId, price, now) {
  const lot = state.lot, p = PLAYERS[lot.pid];
  lot.status = winnerId ? 'sold' : 'nosale'; lot.winner = winnerId; lot.price = price; lot.closedAt = now;
  state.history.push({ no: lot.no, pid: lot.pid, team: winnerId || null, price: winnerId ? price : 0 });
  if (winnerId) {
    const t = state.teams.find(x => x.id === winnerId); t.budget -= price; t.squad.push(lot.pid); t.paid[lot.pid] = price;
    lockVersions(state, p);
    placeNew(state, t, lot.pid);
    addLog(state, `${p.n} → ${t.name} por R$ ${price}`);
  } else { addLog(state, `${p.n} ficou sem lance`); (state.unsold = state.unsold || []).push(lot.pid); }
}
// chamado a cada ~200ms no anfitrião; devolve true se o estado mudou
export function tickAuction(state, now) {
  if (state.phase !== 'auction') return false;
  const lot = state.lot, sp = SPEEDS[state.settings.speed];
  if (!lot || lot.status !== 'open') {
    const fast = state.teams.every(t => botLike(t) || slots(t) === 0);
    if (!lot || now - lot.closedAt > (lot && lot.auto ? (fast ? 500 : 1100) : sp.after)) {
      if (!chooseLot(state, now)) { endAuction(state); }
      return true;
    }
    return false;
  }
  // todos os humanos que podem disputar passaram → resolve na hora
  const humansIn = state.teams.filter(t => !botLike(t) && needFor(state, t, PLAYERS[lot.pid]) && maxAllowed(t) >= 1);
  const allPassed = humansIn.length > 0 && humansIn.every(t => lot.passed.includes(t.id)) && !humansIn.some(t => t.id === lot.leader);
  if (lot.auto || allPassed) {
    if (lot.auto && now < lot.endsAt) return false;
    const r = sealed(state); closeLot(state, r.id, r.price, now); return true;
  }
  // ninguém deu lance nos primeiros 3 s: o relógio passa a correr no dobro da velocidade
  if (!lot.leader && !lot.fast && lot.openAt && now - lot.openAt >= 3000) { lot.fast = true; lot.endsAt = now + Math.max(0, lot.endsAt - now) / 2; return true; }
  // ninguém (além de quem está na frente) tem dinheiro para cobrir → fecha na hora: vende ao líder ou descarta
  const canCover = state.teams.some(t => t.id !== lot.leader && needFor(state, t, PLAYERS[lot.pid]) && maxAllowed(t) >= minBid(state, t));
  if (!canCover) { closeLot(state, lot.leader, lot.price, now); lot.quick = true; return true; }
  let changed = false;
  for (const t of state.teams) {
    if (!botLike(t) || lot.leader === t.id) continue;
    const a = aiFor(state, t); if (now < a.next) continue;
    const min = minBid(state, t), cap = Math.min(a.max, maxAllowed(t));
    if (cap >= min && needFor(state, t, PLAYERS[lot.pid])) {
      // bots dão lances pequenos e nem sempre respondem na hora
      if (Math.random() < 0.35) { a.next = now + rnd(...sp.ai) * 1.6; continue; }
      let inc = 1; const gap = cap - min;
      if (gap > 12 && Math.random() < .25) inc = pick([2, 3]);
      placeBid(state, t.id, Math.min(cap, min + inc - 1), now);
      a.next = now + rnd(...sp.ai) * 2.2; changed = true; break;
    } else a.next = Infinity;
  }
  if (now >= lot.endsAt) { closeLot(state, lot.leader, lot.price, now); return true; }
  return changed;
}
export function skipToEnd(state, now) {
  if (state.lot && state.lot.status === 'open') { const r = sealed(state); closeLot(state, r.id, r.price, now); }
  while (chooseLot(state, now)) { const r = sealed(state); closeLot(state, r.id, r.price, now); }
  endAuction(state);
}
// Vagas em branco: recebem o pior jogador que sobrou na posição (com −5 de rendimento); sem sobra, entra um Cria da Base
export function endAuction(state) {
  let bid = 1000; state.penal = state.penal || {};
  // quem ficou sem lance volta para as sobras (no modo Copa, só se nenhuma outra versão da pessoa foi vendida)
  const sold = new Set(state.teams.flatMap(t => t.squad).filter(id => PLAYERS[id]).map(id => PLAYERS[id].id).filter(x => x != null));
  (state.unsold || []).forEach(id => { if (!state.pool.includes(id) && !(PLAYERS[id].id != null && sold.has(PLAYERS[id].id))) state.pool.push(id); });
  state.unsold = [];
  const takeWorst = filter => {
    const c = state.pool.filter(id => filter(PLAYERS[id])).sort((a, b) => PLAYERS[a].o - PLAYERS[b].o);
    if (!c.length) return null; state.pool.splice(state.pool.indexOf(c[0]), 1); lockVersions(state, PLAYERS[c[0]]); return c[0];
  };
  state.teams.forEach(t => {
    if (!t.lineup || t.lineup.length !== 11) t.lineup = arrange(state, t, t.formation);
    const slotsF = FORMATIONS[t.formation];
    while (slots(t) > 0) {
      let id;
      if (!hasGK(state, t)) id = takeWorst(isGK);
      else {
        const free = slotsF.map((s, i) => t.lineup[i] == null && s.pos !== 'GK' ? s.pos : null).filter(Boolean);
        const want = free[0];
        id = want ? (takeWorst(p => !isGK(p) && fit(p, want) >= 0.97) ?? takeWorst(p => !isGK(p))) : takeWorst(p => !isGK(p));
      }
      if (id != null) { state.penal[id] = true; }
      else {
        const gk = !hasGK(state, t);
        state.base[bid] = { n: 'Cria da Base', o: Math.round(rnd(62, 68)), p: gk ? 'GK' : pick(['CB','CM','ST','LB','RB','CDM']), a: [], s: Array(6).fill(62), c: 'Brasil', t: 'Base', base: true };
        id = bid++;
      }
      t.squad.push(id); t.paid[id] = 0; placeNew(state, t, id);
      addLog(state, `${getP(state, id).n} completou o ${t.name} (vaga em branco)`);
    }
    if (t.bot) { const b = bestFormation(state, t.squad); t.formation = b.name; t.lineup = b.lineup; t.ready = true; }
    else { if (t.lineup.some(x => x == null)) t.lineup = autoLineup(state, t.squad, t.formation); t.ready = !!t.auto; }
  });
  state.lot = null;
  // do fim do leilão até a bola rolar: 5 minutos no total (janela de trocas + tática)
  state.prepEndsAt = Date.now() + PREP_MS; state.lineupEndsAt = state.prepEndsAt;
  // sempre abre o mercado de sobras; as trocas entre técnicos só com a janela de trocas ligada
  state.phase = 'trades'; state.tr = { offers: [], deals: [], count: {}, seq: 0, marketOnly: !state.settings.trades };
  state.teams.forEach(t => { t.ready = botLike(t); t.want = t.bot ? botWant(state, t) : []; });
}
export const PREP_MS = 300000, TRADE_LIMIT = 3, LINEUP_MIN_MS = 45000;

// modo Copa: arrematou uma versão de um jogador, as outras versões dele saem do pote
function lockVersions(state, p) { if (p && p.id != null) state.pool = state.pool.filter(i => PLAYERS[i].id !== p.id); }
/* ---------------- Janela de trocas e mercado de sobras ---------------- */
const lineKind = p => isGK(p) ? 'GK' : 'F';
// depois da troca cada time precisa continuar com 1 goleiro e 10 de linha
function squadOk(state, squad, cap) { const g = squad.filter(id => isGK(getP(state, id))).length; return squad.length === (cap || 11) && g >= 1 && g <= ((cap || 11) >= 14 ? 2 : 1) && squad.length - g >= 10; }
export function freePrice(state, id) {
  const p = getP(state, id), r = Math.max(0, (p.o - state.lo) / Math.max(1, state.hi - state.lo));
  return Math.max(1, Math.round(1 + r * r * state.settings.budget * 0.2));
}
// grupos de posição usados no filtro do mercado e no "procura" de cada time
export const POS_GROUP = { GK: 'GOL', CB: 'DEF', LB: 'DEF', RB: 'DEF', LWB: 'DEF', RWB: 'DEF', CDM: 'MEI', CM: 'MEI', CAM: 'MEI', LM: 'MEI', RM: 'MEI', LW: 'ATA', RW: 'ATA', ST: 'ATA', CF: 'ATA' };
export const GROUPS = ['GOL', 'DEF', 'MEI', 'ATA'];
export function setWant(state, teamId, want) {
  const t = state.teams.find(x => x.id === teamId); if (!t || state.phase !== 'trades') return 'A janela está fechada';
  t.want = (Array.isArray(want) ? want : []).filter(g => GROUPS.includes(g)).slice(0, 2); return null;
}
// bot procura o setor onde está o titular mais fraco (pela nota na posição)
function botWant(state, t) {
  const sl = FORMATIONS[t.formation]; let worst = null, wv = 1e9;
  (t.lineup || []).forEach((id, i) => { if (id == null) return; const v = slotScore(getP(state, id), sl[i].pos); if (v < wv) { wv = v; worst = sl[i].pos; } });
  return worst ? [POS_GROUP[worst]] : [];
}
export const tradesLeft = (state, t) => TRADE_LIMIT - ((state.tr && state.tr.count[t.id]) || 0);
function swapOut(state, t, outIds, inIds) {
  t.squad = t.squad.filter(id => !outIds.includes(id)).concat(inIds);
  if (t.lineup) t.lineup = t.lineup.map(id => outIds.includes(id) ? null : id);
  inIds.forEach(id => placeNew(state, t, id));
  if (t.lineup.some(x => x == null)) t.lineup = arrange(state, t, t.formation);
}
function validOffer(state, o) {
  const A = state.teams.find(t => t.id === o.from), B = state.teams.find(t => t.id === o.to);
  if (!A || !B || A === B) return 'Time inválido';
  if (!o.give.length && !o.get.length && !o.cash) return 'Troca vazia';
  if (!o.give.every(id => A.squad.includes(id)) || !o.get.every(id => B.squad.includes(id))) return 'Algum jogador já mudou de time';
  if (o.cash > 0 && A.budget < o.cash) return 'Saldo insuficiente';
  if (o.cash < 0 && B.budget < -o.cash) return 'O outro time não tem esse saldo';
  if (!squadOk(state, A.squad.filter(id => !o.give.includes(id)).concat(o.get), A.cap)) return 'Seu elenco precisa continuar com goleiro e ao menos 10 de linha';
  if (!squadOk(state, B.squad.filter(id => !o.get.includes(id)).concat(o.give), B.cap)) return 'O elenco deles precisa continuar com goleiro e ao menos 10 de linha';
  if (tradesLeft(state, A) <= 0) return A.name + ' já fez ' + TRADE_LIMIT + ' trocas';
  if (tradesLeft(state, B) <= 0) return B.name + ' já fez ' + TRADE_LIMIT + ' trocas';
  return null;
}
export function makeOffer(state, from, to, give, get, cash, now) {
  if (state.phase !== 'trades') return 'A janela está fechada';
  if (state.tr.marketOnly) return 'As trocas estão desligadas nesta sala';
  const o = { id: ++state.tr.seq, from, to, give: (give || []).map(Number), get: (get || []).map(Number), cash: Math.round(+cash || 0), at: now };
  const err = validOffer(state, o); if (err) return err;
  state.tr.offers = state.tr.offers.filter(x => !(x.from === from && x.to === to));
  state.tr.offers.push(o);
  const B = state.teams.find(t => t.id === to);
  if (B.bot) o.botAt = now + rnd(1200, 2600); // só bots de verdade respondem sozinhos; humano no piloto automático decide quando voltar
  return null;
}
export function respondOffer(state, oid, teamId, ok, now) {
  const i = state.tr.offers.findIndex(o => o.id === oid && o.to === teamId); if (i < 0) return 'Proposta não encontrada';
  const o = state.tr.offers[i]; state.tr.offers.splice(i, 1);
  const A = state.teams.find(t => t.id === o.from), B = state.teams.find(t => t.id === o.to);
  if (!ok) { state.tr.deals.unshift({ t: 'no', from: o.from, to: o.to, at: now }); return null; }
  const err = validOffer(state, o); if (err) return err;
  swapOut(state, A, o.give, o.get); swapOut(state, B, o.get, o.give);
  o.give.forEach(id => { B.paid[id] = A.paid[id] || 0; delete A.paid[id]; });
  o.get.forEach(id => { A.paid[id] = B.paid[id] || 0; delete B.paid[id]; });
  A.budget -= o.cash; B.budget += o.cash;
  state.tr.count[A.id] = (state.tr.count[A.id] || 0) + 1; state.tr.count[B.id] = (state.tr.count[B.id] || 0) + 1;
  state.tr.deals.unshift({ t: 'ok', from: o.from, to: o.to, give: o.give, get: o.get, cash: o.cash, at: now });
  addLog(state, `Troca: ${A.name} ⇄ ${B.name}`);
  // propostas que dependiam desses jogadores caem
  state.tr.offers = state.tr.offers.filter(x => !validOffer(state, x));
  return null;
}
export function cancelOffer(state, oid, teamId) { state.tr.offers = state.tr.offers.filter(o => !(o.id === oid && o.from === teamId)); }
// contratar um jogador que sobrou no pote, liberando um do mesmo tipo (goleiro por goleiro, linha por linha)
export function signFree(state, teamId, pid, release, now) {
  if (state.phase !== 'trades') return 'A janela está fechada';
  const t = state.teams.find(x => x.id === teamId); if (!t) return 'Time inválido';
  pid = +pid; release = +release;
  if (!state.pool.includes(pid)) return 'Esse jogador já foi contratado';
  if (!t.squad.includes(release)) return 'Escolha quem sai do seu elenco';
  if (lineKind(getP(state, pid)) !== lineKind(getP(state, release))) return 'Troque goleiro por goleiro e jogador de linha por jogador de linha';
  const price = freePrice(state, pid); if (t.budget < price) return 'Saldo insuficiente (R$ ' + price + ')';
  state.pool.splice(state.pool.indexOf(pid), 1); lockVersions(state, getP(state, pid));
  if (!getP(state, release).base) state.pool.push(release);
  swapOut(state, t, [release], [pid]); delete t.paid[release]; t.paid[pid] = price; t.budget -= price;
  delete state.penal[pid];
  state.tr.deals.unshift({ t: 'free', from: t.id, give: [release], get: [pid], cash: price, at: now });
  addLog(state, `${t.name} contratou ${getP(state, pid).n} (sobras)`);
  return null;
}
// bots respondem propostas: aceitam se ganham em nota e não perdem posição
function botValue(state, t, ids) { return ids.reduce((s, id) => s + getP(state, id).o + (state.penal[id] ? -5 : 0), 0); }
export function tickTrades(state, now) {
  if (state.phase !== 'trades') return false;
  let changed = false;
  for (const o of state.tr.offers.slice()) {
    if (!o.botAt || now < o.botAt) continue;
    const B = state.teams.find(t => t.id === o.to);
    const gain = botValue(state, B, o.give) - botValue(state, B, o.get) + o.cash * 0.35;
    const before = strength(state, B), after = strength(state, { formation: B.formation, lineup: arrange(state, { ...B, squad: B.squad.filter(id => !o.get.includes(id)).concat(o.give), lineup: null }, B.formation) });
    const ok = gain >= 1 && (after.a + after.m + after.d) >= (before.a + before.m + before.d) - 0.5;
    respondOffer(state, o.id, o.to, ok, now); changed = true;
  }
  // bots com dinheiro sobrando reforçam o time no mercado de sobras (uma vez). Humano no piloto automático nunca tem o elenco mexido.
  for (const t of state.teams) {
    if (!t.bot || t._mk) continue; t._mk = true;
    const weakest = t.squad.slice().sort((a, b) => getP(state, a).o - getP(state, b).o);
    for (const rel of weakest.slice(0, 2)) {
      const cand = state.pool.filter(id => lineKind(getP(state, id)) === lineKind(getP(state, rel)) && getP(state, id).o >= getP(state, rel).o + 2 && freePrice(state, id) <= t.budget).sort((a, b) => getP(state, b).o - getP(state, a).o)[0];
      if (cand != null) { signFree(state, t.id, cand, rel, now); changed = true; }
    }
  }
  const humans = state.teams.filter(t => !botLike(t));
  // fim da janela (todos prontos ou tempo esgotado): sempre passa pela tela de tática, com pelo menos 45 s para escalar
  if (now > state.prepEndsAt || humans.every(t => t.ready)) {
    state.phase = 'lineup'; state.tr.offers = [];
    state.teams.forEach(t => {
      t.ready = botLike(t);
      if (t.bot) { const b = bestFormation(state, t.squad); t.formation = b.name; t.lineup = b.lineup; }
      else if (!t.lineup || t.lineup.some(x => x == null)) t.lineup = arrange(state, t, t.formation); // humano: mantém formação e escalação, só completa vaga vazia
    });
    state.lineupEndsAt = Math.max(state.prepEndsAt, now + LINEUP_MIN_MS); return true;
  }
  return changed;
}
// coloca um jogador novo na melhor vaga livre do campinho
export function placeNew(state, t, id) {
  if (!t.lineup || t.lineup.length !== 11) t.lineup = Array(11).fill(null);
  if (t.lineup.includes(id)) return;
  const slotsF = FORMATIONS[t.formation] || FORMATIONS['4-3-3']; const p = getP(state, id);
  let best = -1, bv = -1;
  slotsF.forEach((s, i) => { if (t.lineup[i] != null || isGK(p) !== (s.pos === 'GK')) return; const v = fit(p, s.pos); if (v > bv) { bv = v; best = i; } });
  if (best >= 0) t.lineup[best] = id;
}
// reorganiza todo o elenco atual numa formação (mantém vagas vazias para o que falta)
export function arrange(state, t, formation) {
  const res = Array(11).fill(null), slotsF = FORMATIONS[formation];
  const ids = t.squad.slice().sort((a, b) => getP(state, b).o - getP(state, a).o);
  for (const id of ids) { const p = getP(state, id); let best = -1, bv = -1; slotsF.forEach((s, i) => { if (res[i] != null || isGK(p) !== (s.pos === 'GK')) return; const v = fit(p, s.pos); if (v > bv) { bv = v; best = i; } }); if (best >= 0) res[best] = id; }
  return res;
}
// troca feita pelo técnico durante o leilão (lineup com vagas null)
export function setArrangement(state, teamId, formation, lineup) {
  const t = state.teams.find(x => x.id === teamId); if (!t || !FORMATIONS[formation] || !Array.isArray(lineup) || lineup.length !== 11) return;
  const ids = lineup.filter(x => x != null);
  if (new Set(ids).size !== ids.length || !ids.every(id => t.squad.includes(id))) return;
  t.formation = formation; t.lineup = lineup.map(x => x == null ? null : x);
}
export function setLineup(state, teamId, formation, lineup) {
  const t = state.teams.find(x => x.id === teamId); if (!t || !FORMATIONS[formation]) return;
  if (!Array.isArray(lineup) || lineup.length !== 11) return;
  // os 11 titulares saem do elenco (com banco, os outros ficam de reserva)
  if (lineup.some(x => x == null) || new Set(lineup).size !== 11 || !lineup.every(id => t.squad.includes(id))) return;
  t.formation = formation; t.lineup = lineup;
}
export function startCup(state) {
  state.teams.forEach(t => { if (!t.lineup || t.lineup.some(x => x == null)) t.lineup = autoLineup(state, t.squad, t.formation); });
  state.cup = createCup(state); state.phase = 'cup';
}
