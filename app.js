// Acabou o dinheiro? — interface e sincronização
import * as E from './engine.js';
import { PLAYERS, setBase, BASE_NAMES, MODES, ovrRange, tiersOf, corOf, loadBase, baseReady, onBaseLoaded } from './db.js';
import { openChannel, ONLINE, track } from './net.js';
import { play, isMuted, setMuted, playAcabou, buzz, confetti } from './sound.js';
import { resultImage } from './share.js';
import { rulesHTML } from './rules.js';
import { jerseySVG, crestColors } from './kits.js';
import { STADIUMS } from './estadios.js';
import { ico } from './icones.js';
import { createViewer } from './match.js';
import { CRESTS, CARD_CRESTS, CREST_GROUPS, crestSrc, validCrest, crestsFor, crestGroupsFor } from './escudos.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const fmt = n => 'R$ ' + n;
const app = $('#app');

/* ---------- identidade ---------- */
// escudo preferido do técnico em cada modo ({ europa: 'real-madrid', brasileirao: 'flamengo', … })
function cleanPrefs(o) { const r = {}; if (o && typeof o === 'object') for (const b of Object.keys(MODES)) { const v = validCrest(o[b], b); if (v) r[b] = v; } return r; }
function loadMe() {
  let id = null; try { id = sessionStorage.getItem('acabou-id'); } catch (e) {}
  if (!id) { id = Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem('acabou-id', id); } catch (e) {} }
  let saved = {}; try { saved = JSON.parse(localStorage.getItem('acabou-me') || '{}'); } catch (e) {}
  return { id, name: saved.name || '', team: saved.team || '', crests: cleanPrefs(saved.crests) };
}
const me = loadMe();
const saveMe = () => { try { localStorage.setItem('acabou-me', JSON.stringify({ name: me.name, team: me.team, crests: me.crests })); } catch (e) {} };

/* ---------- estado global ---------- */
let ch = null, state = null, isHost = false, offset = 0, lastSeen = 0, code = null;
let loopIv = null, hbIv = null, joinIv = null, lobbyCh = null, view = null, lastStampKey = '';
const rooms = new Map();
const ui = { asel: null, settings: { base: 'europa', order: 'livre', trades: '0', budget: '100', max: '8', format: 'liga', speed: 'normal', hide: '0', pub: '1', cards: '1', squad: '11' }, sel: null, draft: null };

const P = id => E.getP(state, id);
// nome com o ano da Copa quando a carta é uma versão (modo Copa do Mundo): Pelé '70
const dn = p => p.y ? p.n + " '" + String(p.y).slice(2) : p.n;
const myTeam = () => state && state.teams.find(t => t.id === me.id);
const teamById = id => state.teams.find(t => t.id === id);
const hostNow = () => Date.now() + offset;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 2200); }
function strip(s) { return JSON.parse(JSON.stringify(s, (k, v) => k === '_ai' ? undefined : v)); }
function genCode() { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c = ''; for (let i = 0; i < 5; i++) c += a[Math.floor(Math.random() * a.length)]; return c; }
// cores do clube do escudo ({p, s}) ou null
const kitOf = t => t && t.crest && CRESTS[t.crest] ? crestColors(t.crest, CRESTS[t.crest].n) : null;
const tn = id => { const t = teamById(id); return t ? `${t.crest ? mark(t) : `<span style="color:${t.color}">●</span>`} ${esc(t.name)}` : '<span style="color:var(--muted)">folga</span>'; };
// escudo do clube escolhido pelo técnico (ou a bolinha da cor do time, se não escolheu)
const mark = (t, px = 16) => t && t.crest && CRESTS[t.crest] ? `<img class="crest" src="${crestSrc(t.crest)}" width="${px}" height="${px}" alt="${esc(CRESTS[t.crest].n)}" title="${esc(CRESTS[t.crest].n)}" loading="lazy">` : `<i class="dot" style="background:${t ? t.color : 'var(--muted)'}${px > 16 ? `;width:${px - 8}px;height:${px - 8}px` : ''}"></i>`;
const posLabel = p => E.POS_PT[p.p] || p.p;
function statusTag(t) {
  if (t.bot) return '';
  if (t.auto) return ' · <span class="st-off">piloto automático</span>';
  if (t.offSince) { const left = Math.max(0, Math.ceil((t.offSince + 60000 - hostNow()) / 1000)); return ` · <span class="st-off">reconectando ${left}s</span>`; }
  return '';
}
function setHTML(el, html) { if (el && el._h !== html) { el.innerHTML = html; el._h = html; } }

function updateBadge() {
  const b = $('#netbadge');
  if (!ONLINE) { b.className = 'netbadge warn'; b.textContent = 'modo local'; return; }
  if (state && !isHost && Date.now() - lastSeen > 7000) { b.className = 'netbadge warn'; b.textContent = 'sem sinal do anfitrião'; return; }
  b.className = 'netbadge on'; b.textContent = code ? 'online · sala ' + code : 'online';
}

/* ---------- rede ---------- */
let quietUntil = 0, lastLoopAt = 0;
// técnicos humanos da sala, para a medição de uso (apelidos que eles mesmos digitaram)
const whoPlays = () => state.teams.filter(t => !t.bot).map(t => ({ tecnico: t.coach, time: t.name, via: t.id === state.creatorId ? 'criou' : (t.via || 'codigo') }));
function publish() {
  if (!isHost || !state) return;
  if (Date.now() < quietUntil) { render(); return; }
  if (state.phase === 'end' && state.cup && !state.cup.tracked) {
    state.cup.tracked = true; const ch0 = teamById(state.cup.final[0]);
    track('campeonato_finalizado', { sala: code, base: state.settings.base, formato: state.cup.format, tecnicos: state.teams.length, humanos: state.teams.filter(t => !t.bot).length, campeao_bot: !!(ch0 && ch0.bot), campeao: ch0 ? ch0.name : null, quem: whoPlays() });
  }
  state.v++; state.hostNow = Date.now();
  if (ch) ch.send('state', strip(state));
  try { localStorage.setItem('acabou-host-' + code, JSON.stringify(state)); } catch (e) {}
  render();
}
function heartbeat() {
  if (!isHost || !state || !ch || Date.now() < quietUntil) return;
  state.hostNow = Date.now(); ch.send('state', strip(state));
  if (state.settings.pub && lobbyCh && state.phase === 'lobby') {
    lobbyCh.send('room', { code, name: state.teams[0].name, host: state.teams[0].coach, count: state.teams.length, max: state.settings.max, base: state.settings.base || 'europa', ts: Date.now() });
  }
}
let othersSeenAt = 0, pendingResume = null;
// quanto a partida já andou (partidas da sala, fase, lotes, jogos do campeonato): só cresce, nunca volta
const PHASE_ORDER = ['lobby', 'auction', 'trades', 'lineup', 'cup', 'end'];
function progressOf(s) {
  if (!s) return -1;
  const eds = Object.values(s.record || {}).reduce((n, r) => Math.max(n, r.ed || 0), 0);
  const ph = Math.max(0, PHASE_ORDER.indexOf(s.phase));
  let cup = 0;
  if (s.cup && (s.phase === 'cup' || s.phase === 'end')) cup = E.allMatches(s).length * 1000 + (s.cup.live ? 1 + (s.cup.live.base || 0) : 0);
  return eds * 1e9 + ph * 1e8 + (s.phase === 'auction' ? (s.history || []).length : 0) + cup;
}
function onMsg(ev, p) {
  if (ev === 'react') { showReaction(p); return; }
  if (ev === 'action' && !isHost) { if (p && p.id !== me.id) othersSeenAt = Date.now(); return; }
  if (ev === 'state' && isHost) {
    // dois anfitriões ao mesmo tempo: fica o de "mandato" mais novo (empate: menor id)…
    if (!p || p.code !== code || p.hostId === me.id) return;
    const mine = state.epoch || 0, theirs = p.epoch || 0;
    // …mas nunca o que está ATRASADO no jogo: um celular que voltou do segundo plano com uma cópia velha
    // não pode fazer a sala voltar rodadas. Quem está mais adiantado reafirma o comando.
    const pp = progressOf(p), mp = progressOf(state);
    if (pp < mp) { if (theirs >= mine) { state.epoch = theirs + 1; publish(); } return; }
    if (pp > mp && theirs >= mine) { stepDown(p); return; }
    if (theirs > mine || (theirs === mine && String(p.hostId) < String(me.id))) stepDown(p);
    return;
  }
  if (ev === 'state' && !isHost) {
    if (!p || p.code !== code) return;
    // dois anfitriões (um voltou de um travamento): vale só o de mandato mais novo; empate: menor id
    if (state) {
      const me0 = state.epoch || 0, th = p.epoch || 0;
      if (th < me0) return;
      if (th === me0 && p.hostId !== state.hostId && String(p.hostId) > String(state.hostId)) return;
      if (th === me0 && p.hostId === state.hostId && p.hostNow < state.hostNow) return;
      // outro anfitrião com uma cópia mais atrasada do jogo: ignora (o anfitrião que está em dia reafirma o comando)
      if (p.hostId !== state.hostId && progressOf(p) < progressOf(state)) return;
    }
    // o anfitrião atual devolveu a sala para mim (criador da sala voltou)
    if (p.hostId === me.id && p.handoff && p.handoff.to === me.id) { becomeHost(p); return; }
    const prevPhase = state && state.phase;
    if (p.rebind && p.rebind.from === me.id) { me.id = p.rebind.to; try { sessionStorage.setItem('acabou-id', me.id); } catch (e) {} toast('Você voltou para o seu time!'); }
    state = p; setBase(p.settings && p.settings.base); offset = p.hostNow - Date.now(); lastSeen = Date.now();
    if (state.teams.some(t => t.id === me.id)) { try { localStorage.setItem('acabou-member-' + code, me.id); } catch (e) {} }
    if (joinIv && (state.teams.some(t => t.id === me.id) || state.phase !== 'lobby')) { clearInterval(joinIv); joinIv = null; }
    if (prevPhase !== state.phase) { ui.sel = null; ui.draft = null; }
    render();
  } else if (ev === 'action' && isHost) handleAction(p);
}
function stepDown(p) {
  isHost = false; stopHostLoops(); quietUntil = 0;
  state = p; setBase(p.settings && p.settings.base); offset = p.hostNow - Date.now(); lastSeen = Date.now();
  if (ch) ch.send('action', { type: 'join', id: me.id, name: me.name, team: me.team, crests: me.crests });
  toast('Outro técnico está conduzindo a sala'); render();
}
// O criador da sala voltou e está conectado há 8 s: o anfitrião substituto devolve a sala num momento seguro
let creatorBackAt = 0;
function maybeHandBack(now) {
  const cr = state.creatorId; if (!cr || cr === me.id || !teamById(cr)) { creatorBackAt = 0; return; }
  const seen = (state.seen || {})[cr] || 0;
  if (now - seen > 9000) { creatorBackAt = 0; return; }
  if (!creatorBackAt) { creatorBackAt = now; return; }
  if (now - creatorBackAt < 8000) return;
  if ((state.cup && state.cup.live) || (state.phase === 'auction' && state.lot && state.lot.status === 'open')) return;
  state.hostId = cr; state.epoch = (state.epoch || 0) + 1; state.handoff = { to: cr, from: me.id, at: now };
  const ct = teamById(cr); if (ct) { ct.offSince = null; if (ct.auto) E.setAuto(ct, false); }
  if (state.log) E.addLog(state, `${(ct || {}).coach || 'O criador'} voltou a conduzir a sala`);
  state.v++; state.hostNow = Date.now(); if (ch) ch.send('state', strip(state));
  isHost = false; stopHostLoops(); offset = 0; lastSeen = Date.now(); creatorBackAt = 0;
  toast('O criador da sala voltou: ele está conduzindo de novo'); render();
}
// recebe a sala de volta: ajusta os relógios para o meu e passa a conduzir
function becomeHost(p) {
  const off = p.hostNow - Date.now(), now = Date.now();
  state = p; setBase(p.settings && p.settings.base);
  const sh = v => (typeof v === 'number' && v > 1e12) ? v - off : v;
  if (state.lot) { state.lot.endsAt = Math.max(sh(state.lot.endsAt), now + 4000); state.lot.closedAt = sh(state.lot.closedAt); state.lot.openAt = sh(state.lot.openAt); }
  if (state.cup && state.cup.live) { state.cup.live.at = sh(state.cup.live.at); state.cup.live.endAt = sh(state.cup.live.endAt); }
  state.lineupEndsAt = sh(state.lineupEndsAt); state.prepEndsAt = sh(state.prepEndsAt);
  if (state.tr) state.tr.offers.forEach(o => { if (o.botAt) o.botAt = sh(o.botAt); });
  state.teams.forEach(t => { if (t.offSince) t.offSince = sh(t.offSince); });
  state.seen = {}; state.teams.forEach(t => state.seen[t.id] = now); state._ai = {}; delete state.handoff;
  isHost = true; offset = 0; quietUntil = 0; clearInterval(joinIv); joinIv = null;
  try { localStorage.setItem('acabou-member-' + code, me.id); } catch (e) {}
  startHostLoops(); publish(); toast('Você voltou a conduzir a sala');
}
// Anfitrião substituto: se o anfitrião some, o primeiro técnico conectado da lista assume a sala
function takeOver() {
  const old = state.hostId, off = offset, now = Date.now();
  const sh = v => (typeof v === 'number' && v > 1e12) ? v - off : v;
  if (state.lot) { state.lot.endsAt = Math.max(sh(state.lot.endsAt), now + 4000); state.lot.closedAt = sh(state.lot.closedAt); state.lot.openAt = sh(state.lot.openAt); }
  if (state.cup && state.cup.live) { state.cup.live.at = sh(state.cup.live.at); state.cup.live.endAt = sh(state.cup.live.endAt); }
  state.lineupEndsAt = sh(state.lineupEndsAt); state.prepEndsAt = sh(state.prepEndsAt);
  if (state.tr) state.tr.offers.forEach(o => { if (o.botAt) o.botAt = sh(o.botAt); });
  state.teams.forEach(t => { if (t.offSince) t.offSince = sh(t.offSince); });
  state.seen = {}; state.teams.forEach(t => state.seen[t.id] = now);
  const ot = teamById(old); if (ot && !ot.bot) { ot.offSince = now; state.seen[old] = now - 20000; }
  state.hostId = me.id; state.epoch = (state.epoch || 0) + 1; state._ai = {};
  if (!state.pool && state.phase === 'auction') { const used = new Set([...state.teams.flatMap(t => t.squad), ...(state.history || []).map(h => h.pid)]); state.pool = (state.poolIds || PLAYERS.map((_, i) => i)).filter(i => !used.has(i) && (!state.lot || state.lot.pid !== i)); }
  if (state.log) E.addLog(state, `${(myTeam() || {}).coach || me.name} assumiu a sala como anfitrião`);
  isHost = true; offset = 0; clearInterval(joinIv); joinIv = null;
  try { localStorage.setItem('acabou-member-' + code, me.id); } catch (e) {}
  startHostLoops(); publish(); toast('O anfitrião caiu: você está conduzindo a sala agora');
}
// celular que volta do segundo plano (ou de uma queda de rede) ainda não ouviu o anfitrião: espera de novo antes de pensar em assumir
let lastWatchAt = 0;
document.addEventListener('visibilitychange', () => { if (!document.hidden) lastSeen = Math.max(lastSeen, Date.now()); });
window.addEventListener('online', () => { lastSeen = Math.max(lastSeen, Date.now()); });
setInterval(() => {
  const nowW = Date.now(), gap = lastWatchAt ? nowW - lastWatchAt : 0; lastWatchAt = nowW;
  if (gap > 5000 || document.hidden) { lastSeen = Math.max(lastSeen, nowW); return; }
  if (isHost || !state || !ch || !code || pendingResume || !navigator.onLine) return;
  // leilão, trocas e tática têm relógio: 12 s sem sinal; campeonato, lobby e fim: 40 s (o anfitrião pode só ter trocado de app)
  const crit = ['auction', 'trades', 'lineup'].includes(state.phase), wait = crit ? 12000 : 40000;
  const silent = Date.now() - lastSeen; if (silent < wait) return;
  const humans = state.teams.filter(t => !t.bot && !t.auto && !t.offSince && t.id !== state.hostId);
  const rank = humans.findIndex(t => t.id === me.id); if (rank < 0) return;
  // só assume se tiver sinal de que a própria conexão está boa (ou se não houver mais ninguém)
  if (humans.length > 1 && Date.now() - othersSeenAt > 9000) return;
  if (silent > wait + rank * 6000) takeOver();
}, 1000);
// escudo: um clube por técnico na sala; devolve a mensagem de erro, se houver
function takeCrest(t, id) {
  id = validCrest(id, state.settings.base); if (!id) return 'Esse escudo não é deste modo';
  const dono = state.teams.find(x => x !== t && x.crest === id);
  if (dono) return `${CRESTS[id].n} já é de ${dono.coach}`;
  t.crest = id; t.prefs = { ...(t.prefs || {}), [state.settings.base]: id }; nameFromCrest(t); return null;
}
// o time se chama como o clube (ou a seleção) que ele representa
function nameFromCrest(t) { t.name = t.crest && CRESTS[t.crest] ? CRESTS[t.crest].n : 'Time de ' + t.coach; if (t.bot) t.pers = E.clubPersona(t.crest, CRESTS[t.crest], t.pers); }
// todo técnico humano tem escudo: o preferido dele neste modo, se estiver livre; senão, um livre sorteado
const prefOf = (t, base) => { const pr = t.prefs || {}; return validCrest(pr[base], base) || (base === 'libertadores' ? validCrest(pr.brasileirao, base) : null); };
function giveCrest(t) {
  const base = state.settings.base, pref = t.bot ? null : prefOf(t, base);
  const livre = id => !state.teams.some(x => x !== t && x.crest === id);
  if (t.crest && validCrest(t.crest, base) && livre(t.crest)) return nameFromCrest(t);
  if (pref && validCrest(pref, base) && livre(pref)) { t.crest = pref; return nameFromCrest(t); }
  const op = crestsFor(base).filter(livre);
  if (op.length) t.crest = op[Math.floor(Math.random() * op.length)]; else delete t.crest;
  nameFromCrest(t);
}
// troca de modo na sala: refaz os escudos (preferidos primeiro, sorteio para quem ficou sem)
function regiveCrests() {
  const base = state.settings.base, hum = state.teams.filter(t => !t.bot), antes = new Map(hum.map(t => [t, t.crest]));
  state.teams.forEach(t => delete t.crest);
  // 1) o favorito do modo; 2) o escudo atual, se também vale no modo novo; 3) sorteio
  hum.forEach(t => { const pref = prefOf(t, base); if (pref && !state.teams.some(x => x.crest === pref)) t.crest = pref; });
  hum.forEach(t => { const c = antes.get(t); if (!t.crest && validCrest(c, base) && !state.teams.some(x => x.crest === c)) t.crest = c; });
  hum.forEach(giveCrest);
  state.teams.filter(t => t.bot).forEach(giveCrest); // bots pegam os clubes que sobraram
}
// bot novo: técnico com nome de bot e um clube real livre deste modo
function addBot() {
  const usados = state.teams.map(t => t.coach), opt = E.BOT_NAMES.find(([, c]) => !usados.includes(c)); if (!opt) return null;
  const used = state.teams.map(x => x.color), idx = E.COLORS.findIndex(c => !used.includes(c));
  const t = E.mkTeam('bot-' + Math.random().toString(36).slice(2, 7), opt[1], '', true, Math.max(0, idx));
  state.teams.push(t); giveCrest(t); return t;
}
function note(id, msg) { state.notes = state.notes || {}; state.notes[id] = { m: msg, at: Date.now() }; }
let lastNoteAt = 0;
function checkNote() { const n = state && state.notes && state.notes[me.id]; if (n && n.at !== lastNoteAt) { lastNoteAt = n.at; toast(n.m); } }
function act(a) { a.id = me.id; if (isHost) handleAction(a); else if (ch) ch.send('action', a); }

const GRACE = 60000, OFFLINE_AFTER = 10000;
function handleAction(a) {
  if (!state || !a) return;
  const now = Date.now();
  state.seen = state.seen || {};
  // reconexão de outro aparelho/aba: assume o time antigo se ele estiver desconectado
  if (a.type === 'join' && a.claim && a.claim !== a.id) {
    const old = teamById(a.claim);
    if (old && !old.bot && old.id !== state.hostId && now - (state.seen[old.id] || 0) > 6000) {
      state.rebind = { from: a.id, to: old.id, at: now };
      state.seen[old.id] = now; old.offSince = null; E.setAuto(old, false);
      publish(); return;
    }
  }
  if (teamById(a.id)) {
    state.seen[a.id] = now;
    const tt = teamById(a.id);
    if (tt.offSince || tt.auto) { tt.offSince = null; if (tt.auto) { E.setAuto(tt, false); if (state.phase === 'lineup') tt.ready = false; } publish(); }
  }
  const t = teamById(a.id);
  switch (a.type) {
    case 'ping': break;
    case 'join': {
      if (!t) {
        if (state.phase !== 'lobby' || state.teams.length >= state.settings.max) { heartbeat(); return; }
        const used = state.teams.map(x => x.color); const idx = E.COLORS.findIndex(c => !used.includes(c));
        const nt = E.mkTeam(a.id, String(a.name || 'Técnico').slice(0, 18), '', false, Math.max(0, idx));
        nt.via = ['lista', 'codigo', 'link'].includes(a.via) ? a.via : 'codigo';
        nt.prefs = cleanPrefs(a.crests); state.teams.push(nt); state.seen[a.id] = now; giveCrest(nt);
      } else if (state.phase === 'lobby') { t.coach = String(a.name || t.coach).slice(0, 18); t.prefs = { ...cleanPrefs(a.crests), ...(t.prefs || {}) }; giveCrest(t); }
      publish(); break;
    }
    case 'crest': if (t && state.phase === 'lobby') {
      const err = takeCrest(t, a.crest); if (err) note(a.id, err); publish(); break;
    }
    case 'leave': if (t && state.phase === 'lobby' && a.id !== state.hostId) { state.teams = state.teams.filter(x => x !== t); publish(); } break;
    // estilo: entre as rodadas vale para o próximo jogo; durante o jogo, a partir do próximo lance (e fica para os próximos jogos)
    case 'tactic': if (t && E.TACTICS[a.tactic]) { t.tactic = a.tactic; if (state.cup && state.cup.live) E.liveTactic(state, a.id, a.tactic); publish(); } break;
    case 'postura': if (t && E.POST_LEVELS.includes(+a.k)) { t.post = +a.k; if (state.cup && state.cup.live) E.livePostura(state, a.id, +a.k); publish(); } break;
    case 'takers': if (t) { const err = E.setTakers(state, a.id, a.pk == null ? null : +a.pk, a.fk == null ? null : +a.fk); if (err) note(a.id, err); publish(); } break;
    case 'sub': if (t) { const err = E.liveSub(state, a.id, a.out, a.inn); if (err) note(a.id, err); publish(); } break;
    case 'livecard': if (t) { const err = E.useLiveCard(state, a.id, a.card); if (err) note(a.id, err); publish(); } break;
    case 'roundready': if (t && state.phase === 'cup') { E.setRoundReady(state, a.id, !!a.ready); publish(); } break;
    case 'formation': if (t && E.FORMATIONS[a.formation] && (state.phase === 'lobby' || state.phase === 'auction')) { t.formation = a.formation; if (state.phase === 'auction') t.lineup = E.arrange(state, t, a.formation); publish(); } break;
    case 'arrange': if (t && state.phase === 'auction') { E.setArrangement(state, a.id, a.formation, a.lineup); publish(); } break;
    case 'bid': if (t && state.phase === 'auction' && state.lot && state.lot.no === a.lotNo) { const err = E.placeBid(state, a.id, +a.amount, now); if (!err) publish(); } break;
    case 'pass': if (t && state.phase === 'auction' && state.lot && state.lot.no === a.lotNo) { E.passLot(state, a.id); publish(); } break;
    // escalação: na tela de tática e também entre as rodadas do campeonato (fora da rodada ao vivo)
    case 'lineup': if (t && (state.phase === 'lineup' || (state.phase === 'cup' && state.cup && !state.cup.live && !state.cup.done))) { E.setLineup(state, a.id, a.formation, a.lineup); publish(); } break;
    case 'ready': if (t && (state.phase === 'lineup' || state.phase === 'trades')) { t.ready = !!a.ready; publish(); } break;
    case 'offer': if (t && state.phase === 'trades') { const err = E.makeOffer(state, a.id, a.to, a.give, a.get, a.cash, now); if (err) note(a.id, err); publish(); } break;
    case 'offerResp': if (t && state.phase === 'trades') { const err = E.respondOffer(state, a.oid, a.id, !!a.ok, now); if (err) note(a.id, err); publish(); } break;
    case 'offerCancel': if (t && state.phase === 'trades') { E.cancelOffer(state, a.oid, a.id); publish(); } break;
    case 'scout': if (t) { const err = E.useScout(state, a.id, a.lotNo); if (err) note(a.id, err); publish(); } break;
    case 'lockin': if (t) { const err = E.useLock(state, a.id, +a.pid); if (err) note(a.id, err); publish(); } break;
    case 'lockcancel': if (t) { E.cancelLock(state, a.id); publish(); } break;
    case 'cupcard': if (t) { const err = E.useCupCard(state, a.id, a.card, a.target); if (err) note(a.id, err); publish(); } break;
    case 'cupcardcancel': if (t) { E.cancelCupCard(state, a.id); publish(); } break;
    case 'want': if (t && state.phase === 'trades') { E.setWant(state, a.id, a.want); publish(); } break;
    case 'sign': if (t && state.phase === 'trades') { const err = E.signFree(state, a.id, a.pid, a.release, now); if (err) note(a.id, err); publish(); } break;
  }
}
function presenceCheck(now) {
  let changed = false; state.seen = state.seen || {};
  for (const t of state.teams.slice()) {
    if (t.bot || t.id === state.hostId) continue;
    if (!state.seen[t.id]) state.seen[t.id] = now;
    const last = state.seen[t.id];
    if (now - last > OFFLINE_AFTER) {
      if (!t.offSince) { t.offSince = last; changed = true; }
      if (now - t.offSince > GRACE) {
        if (state.phase === 'lobby') { state.teams = state.teams.filter(x => x !== t); changed = true; }
        else if (!t.auto) { E.setAuto(t, true); if (state.phase === 'lineup') t.ready = true; if (state.phase === 'auction') E.addLog(state, `${t.name} entrou no piloto automático`); changed = true; }
      }
    }
  }
  return changed;
}
function hostLoop() {
  if (!state) return;
  const now = Date.now();
  // o navegador congelou esta aba (app em segundo plano): escuta 4 s antes de retomar, para ver se outro técnico assumiu
  if (lastLoopAt && now - lastLoopAt > 5000) { quietUntil = now + 4000; state.seen = state.seen || {}; state.teams.forEach(t => { state.seen[t.id] = now; }); }
  lastLoopAt = now;
  if (now < quietUntil) return;
  maybeHandBack(now);
  if (!isHost) return;
  let changed = presenceCheck(now);
  try { localStorage.setItem('acabou-alive-' + code, String(now)); } catch (e) {}
  if (state.phase === 'auction') changed = E.tickAuction(state, now) || changed;
  else if (state.phase === 'cup') { changed = E.tickLive(state, now) || changed; changed = E.tickRoundWait(state, now) || changed; }
  else if (state.phase === 'trades') changed = E.tickTrades(state, now) || changed;
  else if (state.phase === 'lineup') {
    const humans = state.teams.filter(t => !E.botLike(t));
    if (humans.every(t => t.ready) || now > state.lineupEndsAt) { E.startCup(state); changed = true; }
  }
  if (changed) publish();
}
let tickWorker = null;
function startHostLoops() {
  clearInterval(loopIv); clearInterval(hbIv); lastLoopAt = 0;
  if (!tickWorker) {
    try {
      const src = 'let a=null,b=null;onmessage=e=>{clearInterval(a);clearInterval(b);if(e.data==="go"){a=setInterval(()=>postMessage("loop"),200);b=setInterval(()=>postMessage("hb"),2000);}}';
      tickWorker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      tickWorker.onmessage = e => { if (!isHost) return; if (e.data === 'loop') hostLoop(); else heartbeat(); };
    } catch (e) { tickWorker = null; }
  }
  if (tickWorker) tickWorker.postMessage('go');
  else { loopIv = setInterval(hostLoop, 200); hbIv = setInterval(heartbeat, 2000); }
}
function stopHostLoops() { clearInterval(loopIv); clearInterval(hbIv); if (tickWorker) tickWorker.postMessage('stop'); }
async function ensureLobby() {
  if (lobbyCh) return;
  try {
    lobbyCh = await openChannel('lobby', (ev, p) => { if (ev === 'room' && p && p.code) { rooms.set(p.code, p); if (view === 'home') renderRooms(); } });
  } catch (e) { lobbyCh = null; }
}

/* ---------- criar / entrar ---------- */
function readNames() {
  const n = ($('#f-name') || {}).value, t = ($('#f-team') || {}).value;
  me.name = (n || '').trim().slice(0, 18); saveMe();
  if (!me.name) { toast('Digite seu nome'); $('#f-name') && $('#f-name').focus(); return false; }
  return true;
}
async function createRoom() {
  if (!readNames()) return;
  code = genCode();
  const s = ui.settings;
  const settings = { budget: +s.budget, max: +s.max, format: s.format, speed: s.speed, hideOvr: s.hide === '1', pub: s.pub === '1', base: s.base, order: s.order, trades: s.trades === '1', cards: s.cards === '1', squad: s.squad === '14' ? 14 : 11 };
  setBase(settings.base); await loadBase(settings.base);
  state = E.newRoomState(code, me, settings); state.creatorId = me.id; isHost = true; state.teams[0].prefs = { ...me.crests }; giveCrest(state.teams[0]);
  try { ch = await openChannel('room-' + code, onMsg); } catch (e) { toast('Não deu para conectar ao servidor das salas (' + e.message + '). Tente de novo; o Jogar agora funciona mesmo assim.'); state = null; isHost = false; return; }
  try { history.replaceState(null, '', '?sala=' + code); } catch (e) {}
  try { localStorage.setItem('acabou-member-' + code, me.id); } catch (e) {}
  startHostLoops(); publish();
  track('sala_criada', { sala: code, base: settings.base, formato: settings.format, orcamento: settings.budget, publica: settings.pub, anfitriao: me.name, time: (state.teams[0] || {}).name });
}
async function joinRoom(c, auto, via) {
  ui.via = via || (auto ? 'link' : 'codigo');
  c = String(c || '').trim().toUpperCase();
  if (c.length < 4) { toast('Código inválido'); return; }
  if (!auto && !readNames()) return;
  code = c;
  let saved = null; try { saved = JSON.parse(localStorage.getItem('acabou-host-' + code) || 'null'); } catch (e) { saved = null; }
  try { ch = await openChannel('room-' + code, onMsg); } catch (e) { toast('Não deu para conectar ao servidor das salas (' + e.message + '). Tente de novo em instantes.'); code = null; return; }
  try { history.replaceState(null, '', '?sala=' + code); } catch (e) {}
  let member = null, alive = 0;
  try { member = localStorage.getItem('acabou-member-' + code); alive = +(localStorage.getItem('acabou-alive-' + code) || 0); } catch (e) {}
  // anfitrião reabrindo a sala em outra aba (se nenhuma outra aba estiver rodando a sala)
  if (saved && member && saved.hostId === member && saved.hostId !== me.id && Date.now() - alive > 5000) { me.id = member; try { sessionStorage.setItem('acabou-id', me.id); } catch (e) {} }
  if (saved && saved.hostId === me.id) {
    pendingResume = saved; isHost = false; state = null; renderConnecting();
    setTimeout(() => {
      const sv = pendingResume; pendingResume = null;
      if (state) { ch.send('action', { type: 'join', id: me.id, name: me.name, team: me.team, crests: me.crests }); toast('A sala continuou com outro anfitrião'); return; }
      state = sv; setBase(sv.settings && sv.settings.base); isHost = true; const n = Date.now(); state.seen = {}; state.teams.forEach(t => state.seen[t.id] = n);
      try { localStorage.setItem('acabou-member-' + code, me.id); } catch (e) {}
      loadBase(sv.settings && sv.settings.base).then(() => { startHostLoops(); publish(); });
    }, 4500);
    return;
  }
  isHost = false; state = null; renderConnecting();
  if (!me.name) { me.name = 'Técnico ' + me.id.slice(0, 3); }
  const claim = member && member !== me.id ? member : null;
  const send = () => ch.send('action', { type: 'join', id: me.id, name: me.name, team: me.team, crests: me.crests, claim, via: ui.via });
  send(); clearInterval(joinIv); joinIv = setInterval(send, 1500);
  setTimeout(() => { if (!state && code === c) { clearInterval(joinIv); joinIv = null; renderNotFound(); } }, 12000);
}
function leaveRoom() {
  if (state && !isHost && state.phase === 'lobby') act({ type: 'leave' });
  setTimeout(() => { location.href = location.pathname; }, 150);
}

/* ---------- render principal ---------- */
// cor de destaque do tema atual (muda com o modo)
const themeGold = () => { try { return getComputedStyle(document.body).getPropertyValue('--gold').trim() || '#ffc833'; } catch (e) { return '#ffc833'; } };
// destaque discreto da tela do técnico nas cores do clube dele (faixa no topo); nunca usado para indicar estado
function clubAccent() {
  const k = state && me ? kitOf(state.teams.find(t => t.id === me.id)) : null;
  if (k) { document.body.style.setProperty('--club', k.p); document.body.style.setProperty('--club2', k.s); document.body.classList.add('has-club'); }
  else document.body.classList.remove('has-club');
}
function render() {
  clubAccent();
  updateBadge();
  document.body.dataset.view = state ? state.phase : 'home';
  if (state) checkNote();
  if ($('#cr-grid')) { if (state && state.phase === 'lobby') fillCrests(); else $('#modal').innerHTML = ''; }
  setBase(state ? state.settings && state.settings.base : ui.settings.base);
  if (!state) return renderHome();
  if (!baseReady(state.settings.base)) { if (view !== 'loading') { view = 'loading'; app.innerHTML = '<div class="panel" style="margin-top:30px;text-align:center"><h2>Carregando jogadores…</h2></div>'; } return; }
  // elenco fechado (vale também quando a última compra encerra o leilão)
  const mt0 = myTeam();
  if (mt0 && (state.phase === 'auction' || state.phase === 'lineup')) {
    const left = mt0.squad.length ? E.slots(mt0) : (mt0.cap || 11);
    if (ui.lastSlots != null && ui.lastSlots > 0 && left === 0) { playAcabou(); buzz([60, 40, 60]); confetti('small', [mt0.color, themeGold()]); setTimeout(() => toast('Elenco fechado! Acabou o dinheiro?'), 1300); }
    ui.lastSlots = left;
  } else ui.lastSlots = null;
  // mudou de fase (vale também para o anfitrião, inclusive na 2ª partida da mesma sala): rascunho de escalação novo
  if (ui.lastPhase !== state.phase) { ui.lastPhase = state.phase; ui.sel = null; ui.draft = null; }
  // editor de formação aberto quando a rodada começa ao vivo (ou o campeonato acaba): fecha
  if ($('#modal .lock-list') && !(state.phase === 'cup' && state.cup && !state.cup.live)) $('#modal').innerHTML = '';
  if ($('#modal .fe') && !(state.phase === 'cup' && state.cup && !state.cup.live && !state.cup.done)) { $('#modal').innerHTML = ''; ui.fe = null; }
  const fn = { lobby: renderLobby, auction: renderAuction, trades: renderTrades, lineup: renderLineup, cup: renderCup, end: renderEnd }[state.phase];
  fn && fn();
}
function seg(key, opts, cls) {
  // opts: [valor, rótulo, ícone (html), legenda]
  return `<div class="seg ${cls || ''}" data-k="${key}">${opts.map(([v, l, ic, sub]) => `<button data-v="${v}" class="${ui.settings[key] === v ? 'on' : ''}">${ic ? `<span class="ic">${ic}</span>` : ''}${ic || sub ? `<span class="tx"><b>${l}</b>${sub ? `<small>${sub}</small>` : ''}</span>` : l}</button>`).join('')}</div>`;
}
const SVG = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
const ICON = {
  xi: SVG('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M3 12h4M17 12h4"/><circle cx="12" cy="12" r="2.5"/>'),
  bench: SVG('<path d="M3 13h18M5 13v6M19 13v6M4 9h16"/><circle cx="7" cy="5" r="1.6"/><circle cx="12" cy="5" r="1.6"/><circle cx="17" cy="5" r="1.6"/>'),
  card: SVG('<rect x="5" y="3" width="11" height="16" rx="2"/><path d="M9 21h10a2 2 0 0 0 2-2V7"/><path d="M10.5 8.5l1 2 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2-1.5-1.4 2-.3z"/>'),
  liga: SVG('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 4v16"/>'),
  mata: SVG('<path d="M3 5h5v4H3zM3 15h5v4H3zM8 7h3v10H8M11 12h4M15 10h6v4h-6z"/>'),
  ligafinal: SVG('<rect x="2" y="4" width="9" height="16" rx="1.5"/><path d="M2 9h9M2 14h9M11 7h3v10h-3M14 12h3"/><path d="M17 9h5v6h-5z"/>'),
  grupos: SVG('<rect x="3" y="4" width="7" height="7" rx="1.5"/><rect x="3" y="13" width="7" height="7" rx="1.5"/><path d="M10 7.5h3v9h-3M13 12h3"/><path d="M16 9h5v6h-5z"/>'),
  normal: SVG('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>'),
  rapido: SVG('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
  pub: SVG('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>'),
  priv: SVG('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  shuffle: SVG('<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>'),
  sector: SVG('<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="1.6" fill="currentColor"/><circle cx="13" cy="12" r="1.6" fill="currentColor"/><circle cx="18" cy="18" r="1.6" fill="currentColor"/>'),
  swap: SVG('<path d="M4 8h13l-3-3M20 16H7l3 3"/>'),
  lock2: SVG('<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>'),
  book: SVG('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M8 7h7M8 11h5"/>'),
};
const miniCard = t => `<span class="mini-card">${t}</span>`;
/* ---------- jogo solo ---------- */
const SOLO_BOTS = 7;
function soloRec() { let r = null; try { r = JSON.parse(localStorage.getItem('acabou-solo') || 'null'); } catch (e) {} return r || { rooms: [], modes: {} }; }
function saveSolo(room, mode, pos) {
  const r = soloRec(); if (r.rooms.includes(room)) return;
  r.rooms = [room, ...r.rooms].slice(0, 30);
  const m = r.modes[mode] = r.modes[mode] || { j: 0, tit: 0, best: 99 };
  m.j++; if (pos === 1) m.tit++; m.best = Math.min(m.best, pos);
  try { localStorage.setItem('acabou-solo', JSON.stringify(r)); } catch (e) {}
}
function soloLine(mode) {
  const m = soloRec().modes[mode]; if (!m) return 'Primeira vez? O leilão é rápido: cada lote tem poucos segundos. Lance com coragem!';
  return `Seu recorde em ${MODES[mode].name}: ${m.tit} ${m.tit === 1 ? 'título' : 'títulos'} em ${m.j} ${m.j === 1 ? 'partida' : 'partidas'}${m.tit ? '' : ` · melhor posição: ${m.best}º`}`;
}
async function startSolo() {
  const nm = ($('#f-name') || {}).value;
  if (nm != null) { me.name = nm.trim().slice(0, 18); saveMe(); }
  const s = ui.settings;
  const settings = { budget: 100, max: SOLO_BOTS + 1, format: 'liga', speed: 'rapido', hideOvr: false, pub: false, base: s.base, order: 'livre', trades: false, cards: true, squad: 11 };
  code = genCode(); setBase(settings.base); await loadBase(settings.base);
  state = E.newRoomState(code, { id: me.id, name: me.name || 'Você', team: '' }, settings);
  state.creatorId = me.id; state.solo = true; isHost = true; state.teams[0].prefs = { ...me.crests }; giveCrest(state.teams[0]);
  for (let i = 0; i < SOLO_BOTS; i++) addBot();
  ch = await openChannel('room-' + code, onMsg, { offline: true }); // solo não depende do servidor
  try { history.replaceState(null, '', '?sala=' + code); } catch (e) {}
  try { localStorage.setItem('acabou-member-' + code, me.id); } catch (e) {}
  if (!guideSeen()) await new Promise(res => showGuide(res));
  E.startAuction(state); window.scrollTo(0, 0);
  startHostLoops(); publish();
  track('solo_iniciado', { sala: code, base: settings.base, anfitriao: me.name });
}
function renderHome() {
  view = 'home'; ui.homeTab = ui.homeTab || 'criar';
  const modeSeg = seg('base', Object.entries(MODES).map(([k, m]) => [k, m.name, `<img class="mlogo" src="${m.icon}" alt="" width="46" height="46">`, m.desc]), 'tiles modes');
  const tab = ui.homeTab;
  app.innerHTML = `
  <div class="hero">
    <div>
      <div class="kicker">Leilão de futebol</div>
      <h1>R$ 100.<br>Onze titulares.<br><em>Acabou o dinheiro?</em></h1>
      <p class="sub">Monte seu time num leilão com os amigos e dispute um campeonato com partidas ao vivo. De graça e sem cadastro.</p>
      <figure class="quote hide-m"><img src="marcio.jpg" alt="Ilustração em pixel art de um dirigente de cabelos brancos e óculos numa coletiva"><figcaption><b>“Acabou o dinheiro!”</b><span>Márcio Braga, 2009</span></figcaption></figure>
    </div>
    <div class="panel play">
      <h2>Escolha o modo</h2>
      <div class="lead">Vale para jogar sozinho e para criar sala com os amigos.</div>
      <div class="field">${modeSeg}</div>
      <button class="cta" id="solo">Jogar agora <small>contra 7 bots</small></button>
      <div class="solo-rec" id="solo-rec">${soloLine(ui.settings.base)}</div>
    </div>
  </div>
  <div class="setup">
    <div class="panel friends">
      <h2>Jogar com os amigos</h2>
      <div class="field"><label>Seu nome</label><input type="text" id="f-name" maxlength="18" placeholder="Ex.: Marcos" value="${esc(me.name)}"></div>
      <div class="htabs" role="tablist"><button data-ht="criar" class="${tab === 'criar' ? 'on' : ''}">Criar sala</button><button data-ht="entrar" class="${tab === 'entrar' ? 'on' : ''}">Entrar com código</button></div>
      <div class="htab" data-htp="criar" ${tab === 'criar' ? '' : 'hidden'}>
        <div class="lead">Você vira o anfitrião: mande o código e deixe esta aba aberta até o fim da partida. Modo: <b id="h-mode">${esc(MODES[ui.settings.base].name)}</b>.</div>
        ${!ONLINE ? `<div class="banner-info">Modo local: o servidor ainda não foi configurado, então a sala só funciona entre abas deste navegador. Dá para testar contra bots normalmente.</div>` : ''}
        <details class="more"><summary>Mais opções da sala</summary>
      <div class="grid2">
        <div class="field"><label>Orçamento</label>${seg('budget', [['100','R$ 100'],['150','R$ 150'],['200','R$ 200']])}</div>
        <div class="field"><label>Máx. de técnicos</label><select id="f-max">${[2,3,4,5,6,7,8,9,10].map(n => `<option value="${n}" ${+ui.settings.max === n ? 'selected' : ''}>${n} técnicos</option>`).join('')}</select></div>
      </div>
      <div class="field"><label>Campeonato</label>${seg('format', [['liga','Pontos corridos',ICON.liga],['ligafinal','Liga + finais',ICON.ligafinal],['mata','Mata-mata',ICON.mata],['grupos','Grupos + mata',ICON.grupos]], 'tiles fmt')}</div>
      <div class="field"><label>Ordem do leilão</label>${seg('order', [['livre','Sorteada',ICON.shuffle,'Qualquer posição a qualquer hora'],['setor','Por setor',ICON.sector,'Goleiros → defesa → meio → ataque']], 'tiles row')}</div>
      <div class="grid2">
        <div class="field"><label>Velocidade do leilão</label>${seg('speed', [['normal','Normal',ICON.normal],['rapido','Rápido',ICON.rapido]], 'tiles')}</div>
        <div class="field"><label>Overall no leilão</label>${seg('hide', [['0','Visível',miniCard('88')],['1','Escondido',miniCard('?')]], 'tiles')}</div>
      </div>
      <div class="field"><label>Janela de trocas</label>${seg('trades', [['0','Desligada',ICON.lock2,'Só o mercado de sobras depois do leilão'],['1','Ligada',ICON.swap,'Trocas entre técnicos e mercado de sobras']], 'tiles row')}</div>
      <div class="field"><label>Elenco</label>${seg('squad', [['11','11 jogadores',ICON.xi,'Só os titulares: 1 goleiro e 10 de linha'],['14','14 jogadores',ICON.bench,'11 titulares + 3 no banco, com até 3 substituições por jogo']], 'tiles row')}</div>
      <div class="field"><label>Cartas coringa</label>${seg('cards', [['1','Ligadas',ICON.card,'Olheiro no leilão (5×) e 4 cartas no campeonato (Lock In, Jogo da Temporada, Caldeirão e Marcação) e 2 ao vivo (Abafa e Ferrolho)'],['0','Desligadas',ICON.lock2,'Só o leilão e o campeonato']], 'tiles row')}</div>
      <div class="field"><label>Sala</label>${seg('pub', [['1','Pública',ICON.pub,'Aparece em "Salas abertas"'],['0','Privada',ICON.priv,'Só entra quem tem o código']], 'tiles row')}</div>
      </details>
        <button class="cta" id="create">Criar sala</button>
      </div>
      <div class="htab" data-htp="entrar" ${tab === 'entrar' ? '' : 'hidden'}>
        <div class="lead">Digite o código que o anfitrião mandou.</div>
        <div class="field"><input type="text" class="code" id="f-code" maxlength="6" placeholder="ABCDE"></div>
        <button class="cta" id="join" style="background:var(--chalk)">Entrar</button>
        <div class="lbl" style="margin:20px 0 6px">Salas abertas</div>
        <ul class="rooms" id="rooms"></ul>
      </div>
    </div>
    <div class="panel how">
      <h2>Como funciona</h2>
      <ol class="how-steps">
        <li><span class="st-n">1</span><div><b>💸 Leilão ao vivo</b><p>Cada técnico começa com R$ 100. Os jogadores vão a martelo, lote a lote, e quem dá mais leva. Gastou tudo num craque? Acabou o dinheiro.</p></div></li>
        <li><span class="st-n">2</span><div><b>🧩 Monte o time</b><p>Formação, posição de cada um, postura, estilo de jogo e cobradores. Com a janela de trocas, dá para negociar com os amigos.</p></div></li>
        <li><span class="st-n">3</span><div><b>⚽ Campeonato ao vivo</b><p>As partidas rolam no campinho em tempo real. Mude a tática, faça substituições e use cartas coringa no meio do jogo.</p></div></li>
      </ol>
    </div>
  </div>
  <div class="vitrine-wrap"><div class="vh"><h2>Algumas cartas do modo <span id="v-mode">${esc(MODES[ui.settings.base].name)}</span></h2><small>Craques com apelido e habilidade que muda o jogo</small></div><div class="vitrine" id="vitrine"><div class="empty">Carregando as cartas…</div></div></div>
  <button class="rules-link" id="home-rules">${ICON.book}<span><b>Livro de regras</b><small>Tudo o que você precisa saber antes do martelo bater</small></span><em>Abrir</em></button>
  ${sponsorHTML()}`;
  $('#home-rules').onclick = showRules;
  fillMail();
  app.querySelectorAll('.seg').forEach(sg => sg.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const k = sg.dataset.k; ui.settings[k] = b.dataset.v;
    app.querySelectorAll(`.seg[data-k="${k}"] button`).forEach(x => x.classList.toggle('on', x.dataset.v === b.dataset.v));
    if (k === 'base') { setBase(b.dataset.v); $('#solo-rec').textContent = soloLine(b.dataset.v); $('#h-mode').textContent = MODES[b.dataset.v].name; renderVitrine(); }
  }));
  app.querySelectorAll('[data-ht]').forEach(b => b.onclick = () => { ui.homeTab = b.dataset.ht; app.querySelectorAll('[data-ht]').forEach(x => x.classList.toggle('on', x === b)); app.querySelectorAll('[data-htp]').forEach(p => p.hidden = p.dataset.htp !== ui.homeTab); if (ui.homeTab === 'entrar') $('#f-code').focus(); });
  renderVitrine();
  $('#f-max').onchange = e => ui.settings.max = e.target.value;
  $('#solo').onclick = () => startSolo();
  $('#create').onclick = createRoom;
  $('#join').onclick = () => joinRoom($('#f-code').value, false, 'codigo');
  $('#f-code').addEventListener('keydown', e => { if (e.key === 'Enter') joinRoom($('#f-code').value, false, 'codigo'); });
  renderRooms(); ensureLobby();
}
// vitrine da home: os craques com apelido do modo escolhido (a base é baixada depois que a página abre)
function renderVitrine() {
  const base = ui.settings.base, el = $('#vitrine'); if (!el) return;
  if ($('#v-mode')) $('#v-mode').textContent = MODES[base].name;
  const draw = list => {
    if (view !== 'home' || ui.settings.base !== base || !$('#vitrine')) return;
    const seen = new Set(), picks = [];
    for (const p of list.filter(p => p.x && E.habOf(p)).sort((x, y) => y.o - x.o)) { const k = p.id ?? p.n; if (seen.has(k)) continue; seen.add(k); picks.push(p); if (picks.length >= 12) break; }
    $('#vitrine').innerHTML = picks.map(p => `<div class="v-card">${cardHTML(p)}</div>`).join('');
  };
  if (baseReady(base)) draw(MODES[base].list);
  else setTimeout(() => loadBase(base).then(draw).catch(() => { el.innerHTML = ''; }), document.readyState === 'complete' ? 0 : 800);
}
function renderRooms() {
  const el = $('#rooms'); if (!el) return;
  const now = Date.now(); const list = [...rooms.values()].filter(r => now - r.ts < 9000);
  el.innerHTML = list.length ? list.map(r => `<li><span><b>${esc(r.name)}</b><br><small>${esc(r.host)} · ${esc(BASE_NAMES[r.base] || 'Europa')} · ${r.count}/${r.max} técnicos</small></span><button class="ghost" data-code="${esc(r.code)}">Entrar</button></li>`).join('')
    : '<li class="empty" style="border:0;background:none">Nenhuma sala pública agora. Crie a sua!</li>';
  el.querySelectorAll('button[data-code]').forEach(b => b.onclick = () => joinRoom(b.dataset.code, false, 'lista'));
}
setInterval(() => { if (view === 'home') renderRooms(); updateBadge(); }, 3000);
// cliente avisa o anfitrião que continua conectado
setInterval(() => { if (ch && state && !isHost && code) ch.send('action', { type: 'ping', id: me.id }); }, 4000);
window.addEventListener('online', () => { if (ch && code && !isHost) ch.send('action', { type: 'ping', id: me.id }); });
function renderConnecting() { view = 'connecting'; app.innerHTML = `<div class="panel" style="margin-top:30px;text-align:center"><h2>Entrando na sala ${esc(code)}…</h2><div class="lead">Esperando o anfitrião responder.</div></div>`; }
function renderNotFound() { view = 'nf'; app.innerHTML = `<div class="panel" style="margin-top:30px;text-align:center"><h2>Sala não encontrada</h2><div class="lead">Confira o código, ou peça para o anfitrião deixar a aba da sala aberta.</div><button class="gold" id="back">Voltar</button></div>`; $('#back').onclick = () => location.href = location.pathname; }

/* ---------- LOBBY ---------- */
function formationSelect(id, value) {
  return `<select id="${id}">${E.FORMATION_NAMES.map(f => `<option ${f === value ? 'selected' : ''}>${f}</option>`).join('')}</select>`;
}
function renderLobby() {
  const mt = myTeam();
  if (view !== 'lobby') {
    view = 'lobby';
    app.innerHTML = `
    <div class="ah"><h2>Sala de espera</h2><button class="ghost" id="leave">Sair da sala</button></div>
    <div class="lgrid">
      <div class="panel">
        <div class="lbl" style="margin-bottom:8px">Código da sala</div>
        <div class="codebox"><div class="code-big" id="codebig" title="Clique para mostrar">${esc(code)}</div><button class="gold" id="copy">Copiar convite</button></div>
        <div class="streamer-note">Modo streamer: o código está escondido. Clique nele para mostrar só para você, ou use “Copiar convite”.</div>
        <div class="lead" style="margin-top:10px">Mande o código ou o link para os amigos. ${state.settings.pub ? 'A sala também aparece em "Salas abertas".' : 'Sala privada.'}</div>
        <h3 class="lbl" style="margin:16px 0 8px">Modo</h3>
        <div id="lobmode"></div>
        <h3 class="lbl" style="margin:16px 0 8px">Técnicos</h3>
        <div class="plist" id="plist"></div>
        <div class="ctrl" id="hostctrl"></div>
      </div>
      <div class="panel">
        <div id="mycrest"></div>
        <h2>Sua formação inicial</h2>
        <div class="lead">Serve de norte no leilão. Depois do leilão você pode trocar.</div>
        <div class="field" id="fsel"></div>
        <div id="fprev"></div>
        <div class="banner-info" id="rules"></div>
      </div>
    </div>
    <div id="lobby-record"></div>
    <button class="rules-link" id="rulebook">${ICON.book}<span><b>Livro de regras</b><small>Leia antes de começar: vale para todos nesta sala</small></span><em>Abrir</em></button>
    ${sponsorHTML()}`;
    $('#leave').onclick = leaveRoom;
    fillMail();
    $('#codebig').onclick = () => $('#codebig').classList.toggle('peek');
    $('#copy').onclick = async () => { const link = location.origin + location.pathname + '?sala=' + code; try { await navigator.clipboard.writeText(`Bora pro leilão no "Acabou o dinheiro?" 💸 Código: ${code} — ${link}`); toast('Convite copiado!'); } catch (e) { toast('Código: ' + code); } };
  }
  const s = state.settings;
  $('#rulebook').onclick = showRules;
  $('#lobby-record').innerHTML = recordHTML();
  const nT = state.teams.length, cap = E.capOf(state), poolEst = E.buildPool(nT, s.order === 'setor', cap).length;
  $('#rules').innerHTML = `<b>Pote desta partida:</b> ${poolEst} jogadores sorteados para ${nT * cap} vagas.<br><b>Regras da sala:</b> base ${BASE_NAMES[s.base] || 'Europa'} · orçamento ${fmt(s.budget)} · elenco de ${cap}${cap > 11 ? ' (3 no banco)' : ''} · ${{ liga:'pontos corridos', ligafinal:'pontos corridos + finais', mata:'mata-mata', grupos:'grupos + mata-mata' }[s.format]} · ${s.trades ? 'com janela de trocas · ' : ''}${s.cards ? 'com cartas coringa · ' : ''}leilão ${s.order === 'setor' ? 'por setor, ' : ''}${s.speed === 'rapido' ? 'rápido' : 'normal'} · overall ${s.hideOvr ? 'escondido' : 'visível'} · até ${s.max} técnicos`;
  $('#plist').innerHTML = state.teams.map(t => `<div class="prow2">
      ${mark(t, 22)}
      <div><div class="nm">${esc(t.name)}${t.id === me.id ? ' (você)' : ''}</div><small>${esc(t.coach)} · ${esc(t.formation)}${t.bot ? ' · ' + esc(t.pers.n) : ''}${statusTag(t)}</small></div>
      <span>${t.id === state.hostId ? '<span class="tag host">anfitrião</span>' : t.bot ? '<span class="tag bot">bot</span>' : '<span class="tag ok">pronto</span>'}</span>
      <span>${isHost && t.id !== state.hostId ? `<button class="x" data-kick="${esc(t.id)}" title="Remover">×</button>` : ''}</span>
    </div>`).join('');
  app.querySelectorAll('[data-kick]').forEach(b => b.onclick = () => { state.teams = state.teams.filter(t => t.id !== b.dataset.kick); publish(); });
  // modo da sala: o anfitrião pode trocar enquanto o leilão não começa (no Desafio do dia o modo é fixo)
  const canMode = isHost;
  $('#lobmode').innerHTML = `<div class="lobmode ${canMode ? '' : 'ro'}">${Object.entries(MODES).filter(([k]) => canMode || k === s.base).map(([k, m]) =>
    `<button data-mode="${k}" class="${k === s.base ? 'on' : ''}" ${canMode ? '' : 'disabled'}><img class="mlogo" src="${m.icon}" alt="" width="26" height="26"><b>${esc(m.name)}</b></button>`).join('')}</div>
    ${canMode ? '' : '<div class="lead" style="margin:6px 0 0">Só o anfitrião troca o modo.</div>'}`;
  if (canMode) app.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
    const v = b.dataset.mode; if (v === state.settings.base || !MODES[v] || state.phase !== 'lobby') return;
    state.settings.base = v; setBase(v); regiveCrests(); publish(); renderLobby();
    track('modo_trocado', { sala: code, base: v });
    toast(`Modo trocado para ${MODES[v].name}`);
  });
  const hc = $('#hostctrl');
  if (isHost) {
    const bots = state.teams.filter(t => t.bot).length;
    hc.innerHTML = `<button class="ghost" id="addbot" ${state.teams.length >= s.max || bots >= 8 ? 'disabled' : ''}>+ Adicionar bot</button>
      <button class="gold" id="startA" ${state.teams.length < 2 ? 'disabled' : ''}>Começar o leilão</button>
      ${state.teams.length < 2 ? '<span class="lead" style="margin:0;align-self:center">Precisa de pelo menos 2 técnicos (pode ser bot).</span>' : ''}`;
    $('#addbot').onclick = () => { if (addBot()) publish(); };
    $('#startA').onclick = async () => { if (state.teams.length < 2) return; await loadBase(state.settings.base); E.startAuction(state); publish(); track('leilao_iniciado', { sala: code, base: state.settings.base, tecnicos: state.teams.length, humanos: state.teams.filter(t => !t.bot).length, quem: whoPlays() }); };
  } else hc.innerHTML = `<span class="lead" style="margin:0">Aguardando o anfitrião começar o leilão…</span>`;
  if (mt) {
    const cr = mt.crest && CRESTS[mt.crest], sel = s.base === 'copa';
    setHTML($('#mycrest'), cr ? `<div class="crest-pick"><img src="${crestSrc(mt.crest)}" width="44" height="44" alt="">
      <div><b>${esc(cr.n)}</b><small>${sel ? 'A seleção' : 'O clube'} que representa você nesta sala</small></div>
      <button class="ghost small" id="crest-btn">Trocar</button></div>` : '');
    if ($('#crest-btn')) $('#crest-btn').onclick = showCrestPicker;
    if (!$('#fsel select')) { $('#fsel').innerHTML = formationSelect('form', mt.formation); $('#form').onchange = e => act({ type: 'formation', formation: e.target.value }); }
    if ($('#form').value !== mt.formation) $('#form').value = mt.formation;
    $('#fprev').innerHTML = pitchHTML(E.FORMATIONS[mt.formation].map(() => null), mt.formation, {});
  } else { setHTML($('#mycrest'), ''); $('#fsel').innerHTML = '<div class="lead">Você está assistindo esta sala.</div>'; $('#fprev').innerHTML = ''; }
}

/* ---------- campo ---------- */
function pitchHTML(lineup, formation, o) {
  const slots = E.FORMATIONS[formation];
  const benchRow = lineup.length > 11 ? `<div class="bench-row"><span class="lbl">Banco</span>${lineup.slice(11).map((id, k) => { const i = 11 + k, p = P(id); return `<div class="fslot bench ${o.click ? 'click' : ''} ${o.sel === i ? 'sel' : ''}" data-i="${i}"><div class="sp">${posLabel(p)}${o.ovr ? ' · ' + p.o : ''}</div><div class="sn">${esc(dn(p))}</div></div>`; }).join('')}</div>` : '';
  return `<div class="field-pitch">${slots.map((s, i) => {
    const id = lineup[i];
    if (id == null) return `<div class="fslot empty ${o.click ? 'click' : ''} ${o.sel === i ? 'sel' : ''}" data-i="${i}" style="left:${s.x}%;bottom:${s.y}%"><div class="sp">${E.POS_PT[s.pos]}</div><div class="sn">—</div></div>`;
    const p = P(id); const lv = E.fitLevel(p, s.pos);
    const sub = o.prices ? (o.prices[id] != null ? fmt(o.prices[id]) : '') : '';
    return `<div class="fslot ${lv} ${o.click ? 'click' : ''} ${o.sel === i ? 'sel' : ''}" data-i="${i}" style="left:${s.x}%;bottom:${s.y}%">
      <span class="sft${p.ft ? '' : ' noft'}" data-ft>${fotoImg(p, 120, '')}<i>${ini(p)}</i></span><div class="sp">${E.POS_PT[s.pos]}${p.p !== s.pos ? ' · ' + posLabel(p) : ''}${o.ovr ? ' · ' + p.o : ''}</div><div class="sn">${esc(dn(p))}</div>${sub ? `<div class="sv">${sub}</div>` : ''}${p.pen ? '<div class="sv pen">fora de ritmo</div>' : ''}</div>`;
  }).join('')}</div>${benchRow}`;
}
// escalação com o banco no fim: as 11 vagas e depois os reservas (do maior OVR para o menor)
function withBench(lineup, squad) { const l = lineup.slice(0, 11); return l.concat(squad.filter(id => !l.includes(id)).sort((a, b) => P(b).o - P(a).o)); }
function previewAssign(team) {
  const slots = E.FORMATIONS[team.formation]; const res = Array(11).fill(null);
  const ids = team.squad.slice().sort((a, b) => P(b).o - P(a).o);
  for (const id of ids) {
    let best = -1, bv = -1;
    slots.forEach((s, i) => { if (res[i] != null) return; const v = E.fit(P(id), s.pos); if (v > bv) { bv = v; best = i; } });
    if (best >= 0) res[best] = id;
  }
  return res;
}

/* ---------- LEILÃO ---------- */
function cardHTML(p, hide, scout) {
  const base = (state && state.settings.base) || ui.settings.base; // na home (vitrine) ainda não há sala
  const tier = hide ? 'neutral' : corOf(base, p.o);
  const hw = p.h ? `${(p.h / 100).toFixed(2).replace('.', ',')} m${p.w ? ` · ${p.w} kg` : ''}` : '—';
  // atributos só com o Olheiro; sem ele, a faixa do meio mostra seleção/país e altura (ou o ano da versão)
  const mid = scout
    ? (p.p === 'GK' ? `<div class="fc-mid scout"><b>🕵️ Goleiro: o overall é o que conta</b></div>`
      : `<div class="fc-mid scout fc-stats" title="Relatório do olheiro">${['RIT', 'FIN', 'PAS', 'DRI', 'DEF', 'FIS'].map((k, i) => `<span><i>${k}</i><b>${p.s[i]}</b></span>`).join('')}</div>`)
    : `<div class="fc-mid${p.h ? '' : ' one'}"><span><i>${base === 'copa' ? 'Seleção' : 'País'}</i><b>${esc(p.c)}</b></span>${p.h ? `<span><i>${p.w ? 'Altura · peso' : 'Altura'}</i><b>${hw}</b></span>` : ''}</div>`;
  const vl = MODES[base].verLabel, club = p.y && p.t === p.c ? `${esc(vl || '')} <b>${p.y}</b>` : esc(p.t) + (p.y ? ` · <b>${p.y}</b>` : '');
  const cr = crestOfClub(p.t), hab = E.habOf(p), cor = clubColors(p.t);
  return `<div class="fc ${tier}${p.ft ? '' : ' noft'}${hab ? '' : ' nosp'}" data-ft>
    ${cr ? `<img class="fc-wm" src="${cr}" alt="" aria-hidden="true" loading="lazy">` : ''}
    <div class="fc-art">${jerseySVG(p.t, p.n)}${fotoImg(p, 256, 'fc-ph')}</div>
    <div class="fc-left"><div class="fc-ovr${hide ? ' q' : ''}">${hide ? '?' : p.o}</div><div class="fc-pos">${posLabel(p)}</div>
      <div class="fc-badges">${cr && base === 'copa' ? '' : flagImg(p)}${cr ? `<img class="fc-crest" src="${cr}" alt="" title="${esc(p.t)}" loading="lazy">` : ''}</div>
      ${p.a.length ? `<div class="fc-alt">${p.a.map(a => E.POS_PT[a] || a).join('<br>')}</div>` : ''}${p.pk ? `<div class="fc-ic" title="Cobrador oficial de pênaltis">${ico('penalti')}</div>` : ''}</div>
    <div class="fc-id"><div class="fc-name">${esc(p.n)}</div>${hab ? `<div class="fc-club">${club}</div>` : ''}</div>
    ${mid}
    ${p.x ? apelido(p) : ''}
    ${hab ? spBlock(p) : `<div class="fc-foot"${cor ? ` style="--c1:${cor.p};--c2:${cor.s}"` : ''}><i></i><span class="fc-club">${club}</span><i></i></div>`}
  </div>`;
}
// escudo do clube da carta (nome do clube nas bases → arquivo do escudo): os da sala e os só de carta (CARD_CRESTS)
let CLUB_CREST = null;
function crestOfClub(t) {
  if (!CLUB_CREST) {
    CLUB_CREST = {};
    for (const [n, f] of Object.entries(CARD_CRESTS)) CLUB_CREST[n] = 'escudos/' + f;
    for (const [id, c] of Object.entries(CRESTS)) { if (c.p) continue; CLUB_CREST[c.n] = crestSrc(id); for (const a of E.CLUB_ALIAS[id] || []) CLUB_CREST[a] = crestSrc(id); }
  }
  return CLUB_CREST[t] || null;
}
// cores do clube (camisa) para o cachecol do rodapé das cartas sem habilidade
const clubColors = t => crestColors(null, t);
// faixa compacta do meu elenco no leilão: vagas por setor da formação e se o jogador do lote encaixa
const LINES = ['GOL', 'DEF', 'MEI', 'ATA'];
function needsHTML(mt, p) {
  const F = E.FORMATIONS[mt.formation], lineOfPos = pos => pos === 'GK' ? 0 : E.lineOf({ p: pos });
  const want = [0, 1, 2, 3].map(l => F.filter(s => lineOfPos(s.pos) === l).length);
  const have = [0, 1, 2, 3].map(l => mt.squad.filter(id => lineOfPos(P(id).p) === l).length);
  const chips = LINES.map((n, l) => { const ok = have[l] >= want[l]; return `<span class="nd ${ok ? 'ok' : ''}">${n} <b>${Math.min(have[l], want[l])}/${want[l]}</b></span>`; }).join('');
  let fit = '';
  if (p && E.slots(mt) > 0) {
    if (!E.needFor(state, mt, p)) fit = `<span class="fit bad">✗ ${E.isGK(p) ? 'você já tem goleiro' : 'você já tem 10 de linha'}</span>`;
    else {
      const free = F.map((s, i) => ({ s, i })).filter(x => mt.lineup && mt.lineup[x.i] == null);
      const exact = free.find(x => x.s.pos === p.p), alt = free.find(x => (p.a || []).includes(x.s.pos));
      fit = exact ? `<span class="fit ok">✓ vaga de ${E.POS_PT[p.p]} livre</span>` : alt ? `<span class="fit near">≈ entra como ${E.POS_PT[alt.s.pos]}</span>` : `<span class="fit near">≈ sem vaga ideal na ${esc(mt.formation)}</span>`;
    }
  }
  return `<div class="nd-row"><span class="nd-t">Seu time · ${E.slots(mt)} ${E.slots(mt) === 1 ? 'vaga' : 'vagas'}</span>${chips}</div>${fit}`;
}
// apelido: autógrafo entre aspas sobre a foto (fica separado da habilidade, que é a faixa de baixo da carta)
const apelido = p => `<div class="fc-apl" title="Apelido"><span>“${esc(p.x)}”</span><svg class="swash" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path d="M3 7.5C28 2.5 62 1.5 97 4.5"/></svg></div>`;
// habilidade: ícone próprio no patch bordado, nome e o efeito no jogo
const habIco = p => { const k = E.habOf(p); return k ? `<span class="hab-i" title="${esc(E.HAB[k].n)}: ${esc(E.HAB[k].d)}">${ico(k)}</span>` : ''; };
function spBlock(p) {
  const k = E.habOf(p), h = E.HAB[k];
  return `<div class="pc-sp hab" title="${esc(h.n)}: ${esc(h.d)}"><span class="sp-ic">${ico(k)}</span><span class="sp-tx"><b>${esc(h.n)}</b><small>${esc(h.c || '')}</small></span></div>`;
}
// nomes longos diminuem a fonte em vez de quebrar linha (a carta fica sempre da mesma altura)
function shrinkToFit(el, min) { if (!el) return; let fs = parseFloat(getComputedStyle(el).fontSize); while (el.scrollWidth > el.clientWidth + 1 && fs > min) { fs -= 1; el.style.fontSize = fs + 'px'; } }
function fitCard(root) {
  if (!root) return;
  shrinkToFit(root.querySelector('.fc-name'), 15); shrinkToFit(root.querySelector('.fc-apl span'), 13); shrinkToFit(root.querySelector('.fc-club'), 10);
  root.querySelectorAll('.fc-mid b').forEach(b => shrinkToFit(b, 9));
}
let lastCardNo = -1;
const flagImg = p => p.f ? `<img class="flag" src="flags/${p.f}.svg" alt="" width="28" height="21">` : '';
// foto do jogador: recorte sem fundo (img/fotos/<QID>.webp) de uma foto livre da Wikimedia Commons; créditos em creditos.html.\n// Se não carregar, some e fica a camisa/iniciais.
const fotoURL = p => `img/fotos/${p.ft}.webp`;
const fotoImg = (p, w, cls) => p.ft ? `<img class="${cls}${p.rt ? ' retro' : ''}" src="${fotoURL(p, w)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.closest('[data-ft]')?.classList.add('noft');this.remove()">` : '';
const ini = p => esc(dn(p).split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase());
function renderAuction() {
  if (view !== 'auction') {
    view = 'auction'; lastStampKey = ''; lastCardNo = -1; ui.asel = null;
    app.innerHTML = `
    <div class="ah"><h2>Leilão ao vivo</h2><div class="prog" id="a-prog"></div></div>
    <div class="sectors" id="a-sectors"></div>
    <div class="agrid">
      <div class="lot" id="lot">
        <div class="lot-top"><span class="lotno" id="l-no"></span><span class="lotno" id="l-floor"></span><button class="scout-btn" id="l-scout" style="display:none">🕵️ Olheiro</button></div>
        <div class="lot-body">
          <div id="l-card"></div>
          <div class="lot-right">
            <div class="board">
              <div><div class="lbl">Lance atual</div><div class="price" id="l-price">R$ 0</div></div>
              <div><div class="lbl">Na frente</div><div class="leader" id="l-leader"></div></div>
            </div>
            <div class="timer"><div class="bar" id="l-bar"></div></div>
            <div class="call" id="l-call"></div>
            <div class="my-needs" id="l-needs"></div>
            <div id="bidzone">
              <div class="bids three">
                <button class="bid" data-inc="1">+1<small></small></button>
                <button class="bid" data-inc="5">+5<small></small></button>
                <button class="bid" data-inc="10">+10<small></small></button>
              </div>
              <div class="custom"><input type="number" id="l-custom" min="1" placeholder="Valor em R$"><button class="ghost" id="l-send">Dar lance</button><button class="pass" id="l-pass">Passar</button></div>
              <div class="maxrow"><button class="bid max" id="l-max">Máx.<small></small></button><span>Lance máximo: pede confirmação</span></div>
            </div>
            <div class="hint" id="l-hint"></div>
            ${reactBar()}
          </div>
        </div>
        <div class="ffbar" id="ffbar"><span>Todos os times humanos estão completos. O resto roda sozinho.</span><button class="gold" id="ff">Pular para o fim</button></div>
        <div class="stamp" id="stamp"></div>
      </div>
      <div class="side">
        <div class="tlist"><h3>Técnicos</h3><div id="tlist"></div></div>
      </div>
    </div>
    ${sponsorHTML('strip')}
    <div class="lower">
      <div class="panel" style="padding:14px">
        <div class="pitch-h" style="margin-bottom:10px"><h3 id="my-title">Seu time</h3><div style="width:200px" id="a-fsel"></div></div>
        <div id="mypitch"></div>
        <div class="legend"><span><i class="lg-ok"></i>na posição</span><span><i class="lg-near"></i>adaptado</span><span><i class="lg-bad"></i>fora de posição</span></div>
        <div class="hint">Toque em dois lugares do campinho para trocar jogadores de posição.</div>
      </div>
      <div class="side">
        <div class="box"><h3>Top 10 lances do leilão</h3><ol class="tline" id="top10"></ol></div>
        <div class="box"><h3>Últimos 5 leiloados</h3><ol class="tline" id="last5"></ol></div>
      </div>
    </div>`;
    app.querySelectorAll('.bid[data-inc]').forEach(b => b.onclick = () => bidInc(+b.dataset.inc));
    $('#l-max').onclick = maxBid;
    $('#l-pass').onclick = () => state.lot && act({ type: 'pass', lotNo: state.lot.no });
    $('#l-scout').onclick = () => state.lot && act({ type: 'scout', lotNo: state.lot.no });
    $('#l-send').onclick = () => { const v = parseInt($('#l-custom').value, 10); if (v > 0 && confirmBig(v, 'send')) $('#l-custom').value = ''; };
    $('#l-custom').addEventListener('keydown', e => { if (e.key === 'Enter') $('#l-send').click(); });
    $('#ff').onclick = () => { if (isHost) { E.skipToEnd(state, Date.now()); publish(); } };
    const mt = myTeam();
    if (mt) { $('#a-fsel').innerHTML = formationSelect('aform', mt.formation); $('#aform').onchange = e => { ui.asel = null; act({ type: 'formation', formation: e.target.value }); }; }
    fillMail();
    if (!guideSeen() && myTeam() && !$('#modal').innerHTML) showGuide();
  }
  const lot = state.lot, mt = myTeam(), sold = state.teams.reduce((a, t) => a + t.squad.length, 0);
  if ($('#l-needs')) setHTML($('#l-needs'), mt && E.slots(mt) > 0 ? needsHTML(mt, lot ? PLAYERS[lot.pid] : null) : '');
  const secEl = $('#a-sectors');
  if (secEl) { const cur = state.sector; secEl.style.display = cur == null ? 'none' : ''; if (cur != null) secEl.innerHTML = E.SECTORS.map(([n, ic], i) => `<span class="${i === cur ? 'on' : i < cur ? 'done' : ''}">${ic} ${n}</span>`).join('<i>›</i>') + (cur >= 4 ? '<span class="on">🔀 Vagas restantes</span>' : ''); }
  $('#a-prog').textContent = `Lote ${state.lotNo} · ${sold}/${state.teams.length * E.capOf(state)} vagas preenchidas · ${Math.max(0, (state.poolSize || 0) - (state.history || []).length - (lot && lot.status === 'open' ? 1 : 0))} de ${state.poolSize || '?'} jogadores ainda no pote`;
  if (lot) {
    const p = PLAYERS[lot.pid];
    $('#l-no').textContent = 'LOTE ' + lot.no;
    const fl = E.floorFor(state, p);
    $('#l-floor').textContent = fl > 1 ? `lance mínimo R$ ${fl}` : '';
    const sc = E.cardsOn(state) && E.scouted(state, me.id, lot.no), ck = lot.no + (sc ? 's' : '');
    if (lastCardNo !== ck) { lastCardNo = ck; $('#l-card').innerHTML = cardHTML(p, state.settings.hideOvr && !sc, sc); fitCard($('#l-card')); }
    { const b = $('#l-scout'), mt2 = myTeam(), on = E.cardsOn(state) && !!mt2;
      b.style.display = on ? '' : 'none';
      if (on) { const left = E.scoutLeft(state, me.id); b.textContent = sc ? '🕵️ Relatório aberto' : `🕵️ Olheiro · ${left}`; b.disabled = sc || left <= 0 || lot.status !== 'open'; b.classList.toggle('used', sc); } }
    $('#l-price').textContent = fmt(lot.leader ? lot.price : 0);
    const L = lot.leader && teamById(lot.leader);
    $('#l-leader').innerHTML = L ? `${mark(L)}${esc(L.name)}${L.id === me.id ? ' (você)' : ''}` : '<span style="color:var(--muted)">Ninguém ainda</span>';
    const bk = lot.no + ':' + lot.price + ':' + lot.leader;
    if (lot.leader && lot.status === 'open' && bk !== ui.lastBidKey) play('bid');
    ui.lastBidKey = bk;
    const key = lot.no + lot.status, st = $('#stamp');
    if (lot.status !== 'open' && key !== lastStampKey) {
      lastStampKey = key;
      const w = lot.winner && teamById(lot.winner);
      st.innerHTML = w ? `Vendido<small>${esc(w.name)} · ${fmt(lot.price)}</small>` : 'Sem lances<small>jogador fora do leilão</small>';
      st.className = 'stamp show' + (w ? (w.id === me.id ? ' mine' : '') : ' none');
      if (w) play('gavel');
      if (w && w.id === me.id) { buzz(80); toast(`${p.n} é seu por ${fmt(lot.price)}!`); }
    } else if (lot.status === 'open') st.className = 'stamp';
    checkBroke(lot, p, mt);
    const can = mt && lot.status === 'open' && !lot.auto && E.needFor(state, mt, p) && lot.leader !== mt.id;
    const lim = mt ? E.maxAllowed(mt) : 0, base = lot.leader ? lot.price : 0, mn = (mt && lot.status === 'open') ? E.minBid(state, mt) : 1;
    app.querySelectorAll('.bid[data-inc]').forEach(b => { const amt = Math.max(mn, base + +b.dataset.inc); b.querySelector('small').textContent = fmt(amt); b.disabled = !can || amt > lim; });
    const armed = ui.arm && ui.arm.lot === lot.no && ui.arm.src === 'max' && Date.now() < ui.arm.until && ui.arm.amount === lim;
    $('#l-max').classList.toggle('armed', !!armed); $('#l-max').firstChild.textContent = armed ? 'Confirmar?' : 'Máx.';
    $('#l-max small').textContent = fmt(lim); $('#l-max').disabled = !can || lim < mn;
    const armS = ui.arm && ui.arm.lot === lot.no && ui.arm.src === 'send' && Date.now() < ui.arm.until;
    $('#l-send').classList.toggle('armed', !!armS); $('#l-send').textContent = armS ? 'Confirmar ' + fmt(ui.arm.amount) + '?' : 'Dar lance';
    $('#l-pass').disabled = !can || (lot.passed || []).includes(me.id);
    $('#l-send').disabled = !can; $('#l-custom').disabled = !can;
    $('#bidzone').style.display = mt ? '' : 'none';
    let h = '';
    if (!mt) h = 'Você está assistindo este leilão.';
    else if (E.slots(mt) === 0) h = 'Seu elenco está completo. Os outros seguem disputando.';
    else if (!E.needFor(state, mt, p)) h = E.isGK(p) ? 'Você já tem goleiro: este lote roda sem você.' : 'Você já tem 10 jogadores de linha: só falta o goleiro.';
    else h = `Saldo: <b>${fmt(mt.budget)}</b> · Vagas: <b>${E.slots(mt)}</b> (${E.hasGK(state, mt) ? 'goleiro ✓' : 'falta goleiro'}) · Teto neste lote: <b>${fmt(lim)}</b> · Seu lance mínimo: <b>${fmt(mn)}</b>`;
    $('#l-hint').innerHTML = h;
  }
  $('#ffbar').classList.toggle('on', isHost && state.teams.every(t => t.bot || E.slots(t) === 0));
  $('#tlist').innerHTML = state.teams.map(t => `<div class="trow peek ${lot && lot.status === 'open' && lot.leader === t.id ? 'lead' : ''} ${t.id === me.id ? 'me' : ''}" data-peek="${esc(t.id)}" role="button" tabindex="0" title="Ver o time">
      <div class="tn">${mark(t)}<span>${esc(t.name)}</span></div>
      <div class="tb">${fmt(t.budget)}</div>
      <div class="tsub">${t.bot ? esc(t.coach) + ' · bot' : esc(t.coach)} · ${esc(t.formation)}${statusTag(t)}</div>
      <div class="tcount">${t.squad.length}/${t.cap || 11} ${E.hasGK(state, t) ? '🧤' : ''}</div></div>`).join('') + '<div class="hint peek-hint">Toque num técnico para ver o time dele.</div>';
  if (!$('#tlist').dataset.bound) { $('#tlist').dataset.bound = '1'; $('#tlist').addEventListener('click', e => { const r = e.target.closest('[data-peek]'); if (r) showPeek(r.dataset.peek); }); }
  if (ui.peek && $('#peek-body')) $('#peek-body').innerHTML = peekHTML(ui.peek);
  if (mt) {
    $('#my-title').textContent = `${mt.name} · ${mt.squad.length}/${mt.cap || 11} · gasto ${fmt(state.settings.budget - mt.budget)}`;
    if ($('#aform') && $('#aform').value !== mt.formation && document.activeElement !== $('#aform')) $('#aform').value = mt.formation;
    const lu = withBench((mt.lineup && mt.lineup.length === 11) ? mt.lineup : previewAssign(mt), mt.squad);
    setHTML($('#mypitch'), pitchHTML(lu, mt.formation, { prices: mt.paid, ovr: true, click: true, sel: ui.asel }));
    $('#mypitch').onclick = e => {
      const el = e.target.closest('.fslot[data-i]'); if (!el) return;
      const i = +el.dataset.i, m = myTeam(); if (!m) return;
      const cur = withBench((m.lineup && m.lineup.length === 11) ? m.lineup : previewAssign(m), m.squad);
      if (ui.asel == null) { if (cur[i] == null) return; ui.asel = i; }
      else if (ui.asel === i) ui.asel = null;
      else { const l = cur.slice(); [l[ui.asel], l[i]] = [l[i], l[ui.asel]]; ui.asel = null; m.lineup = l.slice(0, 11); act({ type: 'arrange', formation: m.formation, lineup: l.slice(0, 11) }); }
      renderAuction();
    };
  } else $('#mypitch').innerHTML = '';
  const hist = state.history || [];
  const row = (h, i) => { const t = h.team && teamById(h.team); return `<li><span class="n">${i + 1}</span><span class="sft tl-ft${PLAYERS[h.pid].ft ? '' : ' noft'}" data-ft>${fotoImg(PLAYERS[h.pid], 64, '')}<i>${ini(PLAYERS[h.pid])}</i></span><span class="who"><b>${esc(PLAYERS[h.pid].n)}${t ? ` <em class="ovr-mini">${PLAYERS[h.pid].o}</em>` : ''}</b><small>${t ? `${mark(t)} ${esc(t.name)}` : 'sem lance'}</small></span><span class="v">${t ? fmt(h.price) : '—'}</span></li>`; };
  const top = hist.filter(h => h.team).sort((a, b) => b.price - a.price || a.no - b.no).slice(0, 10);
  $('#top10').innerHTML = top.length ? top.map(row).join('') : '<li class="empty">Nenhuma venda ainda</li>';
  const last = hist.slice(-5).reverse();
  $('#last5').innerHTML = last.length ? last.map(row).join('') : '<li class="empty">O primeiro lote está no martelo</li>';
}
// Toca o "Acabou o dinheiro!" (só para o próprio técnico):
// 1) aparece um jogador que ele precisa mas não tem saldo para o lance mínimo;
// 2) o lance passa do teto dele; 3) ele fecha o elenco
function checkBroke(lot, p, mt) {
  if (!mt) return;
  const left = E.slots(mt);
  if (!lot || lot.status !== 'open' || lot.auto || left === 0 || !E.needFor(state, mt, p) || ui.brokeLot === lot.no) return;
  const lim = E.maxAllowed(mt);
  if (lim < E.floorFor(state, p)) { ui.brokeLot = lot.no; playAcabou(); toast(`Acabou o dinheiro! ${p.n} sai por no mínimo ${fmt(E.floorFor(state, p))}`); }
  else if (lot.leader && lot.leader !== mt.id && lot.price + 1 > lim) { ui.brokeLot = lot.no; playAcabou(); toast(`Acabou o dinheiro! O lance passou do seu teto (${fmt(lim)})`); }
}
function bidInc(inc) {
  const lot = state && state.lot, mt = myTeam(); if (!lot || !mt) return;
  bidAmount(Math.max(E.minBid(state, mt), (lot.leader ? lot.price : 0) + inc));
}
// lance alto pede confirmação: o primeiro toque só arma, o segundo (em até 3 s, mesmo lote e mesmo valor) dá o lance
const ARM_MS = 3000;
function confirmBig(amount, src) {
  const lot = state && state.lot, mt = myTeam(); if (!lot || !mt || lot.status !== 'open') return false;
  const lim = E.maxAllowed(mt), big = src === 'max' || amount >= Math.max((lot.leader ? lot.price : 0) + 11, Math.ceil(lim * 0.5));
  if (!big) { bidAmount(amount); return true; }
  const a = ui.arm;
  if (a && a.lot === lot.no && a.src === src && a.amount === amount && Date.now() < a.until) { ui.arm = null; bidAmount(amount); return true; }
  if (amount > lim) { toast('Acima do seu teto: ' + fmt(lim)); return false; }
  ui.arm = { lot: lot.no, src, amount, until: Date.now() + ARM_MS };
  setTimeout(() => { if (ui.arm && Date.now() >= ui.arm.until) { ui.arm = null; if (view === 'auction') renderAuction(); } }, ARM_MS + 50);
  if (view === 'auction') renderAuction();
  return false;
}
function maxBid() { const mt = myTeam(); if (mt) confirmBig(E.maxAllowed(mt), 'max'); }
function bidAmount(amount) {
  const lot = state && state.lot, mt = myTeam(); if (!lot || !mt || lot.status !== 'open') return;
  if (amount > E.maxAllowed(mt)) { toast('Acima do seu teto: ' + fmt(E.maxAllowed(mt))); return; }
  const mn = E.minBid(state, mt);
  if (amount < mn) { toast('Lance mínimo: ' + fmt(mn)); return; }
  act({ type: 'bid', lotNo: lot.no, amount });
}
document.addEventListener('keydown', e => {
  if (!state || state.phase !== 'auction' || ['INPUT', 'SELECT'].includes(e.target.tagName)) return;
  const m = { '1': 1, '2': 5, '3': 10 }[e.key];
  if (m) { e.preventDefault(); bidInc(m); }
  else if (e.key === '4') maxBid();
  else if ((e.key === 'p' || e.key === 'P') && state.lot) act({ type: 'pass', lotNo: state.lot.no });
});
// timer suave
function frame() {
  if (state && state.phase === 'auction' && view === 'auction' && state.lot) {
    const lot = state.lot, sp = E.SPEEDS[state.settings.speed];
    const left = Math.max(0, (lot.endsAt - hostNow()) / 1000);
    const bar = $('#l-bar'), c = $('#l-call');
    if (bar && c) {
      if (lot.status !== 'open') { bar.style.width = '0%'; c.textContent = lot.status === 'sold' ? 'Dou-lhe três!' : ''; c.classList.remove('hot'); }
      else if (lot.auto) { bar.style.width = '100%'; bar.style.background = 'var(--muted)'; c.textContent = 'Lote só entre os bots…'; c.classList.remove('hot'); }
      else {
        bar.style.width = Math.min(100, left / sp.open * 100) + '%';
        bar.style.background = left <= 1.5 ? 'var(--bad)' : left <= 3 ? 'var(--warn)' : 'var(--ok)';
        if (!lot.leader) { const fl = E.floorFor(state, PLAYERS[lot.pid]); c.textContent = left <= 3 ? (lot.fast ? '⏩ ' : '') + 'Ninguém? Última chance…' : lot.fast ? '⏩ Relógio acelerado · lance inicial R$ ' + fl : 'Lance inicial: R$ ' + fl; c.classList.toggle('hot', left <= 3); }
        else if (left <= 1) { c.textContent = 'Dou-lhe três…'; c.classList.add('hot'); }
        else if (left <= 2) { c.textContent = 'Dou-lhe duas…'; c.classList.add('hot'); }
        else if (left <= 3) { c.textContent = 'Dou-lhe uma…'; c.classList.remove('hot'); }
        else { const L = teamById(lot.leader); c.textContent = `${L && L.id === me.id ? 'Você' : L ? L.name : ''} na frente · ${Math.ceil(left)}s`; c.classList.remove('hot'); }
      }
    }
  }
  if (state && state.phase === 'cup' && view === 'live') { try { liveTick(false); } catch (e) { console.error(e); } }
  if (state && state.phase === 'cup' && view === 'cup' && $('#c-wait')) $('#c-wait').textContent = waitText();
  // alarme a cada 30 s do relógio de 5 minutos (trocas + tática)
  if (state && (state.phase === 'trades' || state.phase === 'lineup') && state.prepEndsAt) {
    const left = Math.ceil((state.prepEndsAt - hostNow()) / 1000), mark = Math.floor(left / 30);
    if (left > 0 && left < 295 && ui.alarmMark != null && mark < ui.alarmMark) play('alarm');
    ui.alarmMark = left > 0 ? mark : null;
  } else ui.alarmMark = null;
  if (state && state.phase === 'trades' && $('#tr-cd')) { const s = Math.max(0, Math.ceil((state.prepEndsAt - hostNow()) / 1000)), cd = $('#tr-cd'); cd.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    // tique-taque do relógio da janela: a cada segundo, mais forte no último minuto; para quando o técnico dá pronto
    const mt = myTeam();
    if (s !== ui.tickSec) { ui.tickSec = s;
      if (s > 0 && mt && !mt.ready) { play('tick', { tac: s % 2 === 0, hot: s <= 60 }); cd.classList.remove('tic'); void cd.offsetWidth; cd.classList.add('tic'); }
      cd.classList.toggle('hot', s <= 60); }
  } else ui.tickSec = null;
  if (state && state.phase === 'lineup' && $('#lu-cd')) { const s = Math.max(0, Math.ceil((state.lineupEndsAt - hostNow()) / 1000)); $('#lu-cd').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ---------- ESCALAÇÃO ---------- */
/* ---------- janela de trocas ---------- */
function renderTrades() {
  const mt = myTeam(), tr = state.tr; ui.tr = ui.tr || { give: [], get: [], to: null, cash: 0, dir: 'pay', tab: 'trade' };
  const others = state.teams.filter(t => !mt || t.id !== mt.id), mkOnly = !!tr.marketOnly;
  if (mkOnly) ui.tr.tab = 'free';
  if (!ui.tr.to || !teamById(ui.tr.to)) ui.tr.to = others[0] && others[0].id;
  if (view !== 'trades') {
    view = 'trades';
    app.innerHTML = `
    <div class="ah"><h2>${mkOnly ? 'Mercado de sobras' : 'Janela de trocas'}</h2><div class="prog">A bola rola em <span class="countdown" id="tr-cd"></span></div></div>
    <div class="tr-top" id="tr-top"></div>
    <div class="tr-wants" id="tr-wants"></div>
    <div class="tr-tabs seg" ${mkOnly ? 'style="display:none"' : ''}><button data-tab="trade">🔁 Trocas</button><button data-tab="free">🛒 Mercado de sobras</button></div>
    <div class="tgrid" id="tr-trade">
      <div class="panel" id="tr-build">
        <div class="field"><label>Negociar com</label><select id="tr-to"></select></div>
        <div class="tr-cols"><div><div class="lbl">Você dá</div><div id="tr-mine"></div></div><div><div class="lbl">Você recebe</div><div id="tr-theirs"></div></div></div>
        <div class="tr-cash"><select id="tr-dir"><option value="pay">Você paga</option><option value="recv">Você recebe</option></select><span>R$</span><input type="text" inputmode="numeric" id="tr-amt" value="0"></div>
        <div id="tr-sum" class="hint"></div>
        <button class="cta" id="tr-send">Propor troca</button>
      </div>
      <div class="side"><div id="tr-props"></div><div class="box"><h3>Últimos negócios</h3><ul class="feed small" id="tr-deals"></ul></div></div>
    </div>
    <div class="panel" id="tr-freep" style="display:none"><div class="lead" style="margin-bottom:10px">Jogadores que sobraram do leilão (inclusive os que ficaram sem lance), a preço fixo. Escolha quem sai do seu elenco (goleiro por goleiro, linha por linha). Quando terminar, clique em <b>Pronto</b> para ir à tática.</div><div class="mk-bar" id="mk-bar"></div><div id="tr-free"></div></div>`;
    $('#tr-to').onchange = e => { ui.tr.to = e.target.value; ui.tr.get = []; renderTrades(); };
    const num = v => Math.max(0, Math.floor(+String(v).replace(/\D/g, '') || 0));
    $('#tr-dir').onchange = e => { ui.tr.dir = e.target.value; sumLine(); };
    $('#tr-amt').oninput = e => { ui.tr.cash = num(e.target.value); sumLine(); };
    $('#tr-send').onclick = () => {
      if (!ui.tr.give.length && !ui.tr.get.length) return toast('Marque pelo menos um jogador');
      act({ type: 'offer', to: ui.tr.to, give: ui.tr.give, get: ui.tr.get, cash: ui.tr.dir === 'pay' ? ui.tr.cash : -ui.tr.cash });
      ui.tr.give = []; ui.tr.get = []; ui.tr.cash = 0; $('#tr-amt').value = 0; toast('Proposta enviada'); renderTrades();
    };
    app.addEventListener('click', tradeClicks);
  }
  app.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tr.tab));
  $('#tr-trade').style.display = ui.tr.tab === 'trade' ? '' : 'none'; $('#tr-freep').style.display = ui.tr.tab === 'free' ? '' : 'none';
  const T = teamById(ui.tr.to);
  const left = mt ? E.tradesLeft(state, mt) : 0;
  const waiting = state.teams.filter(t => !E.botLike(t) && !t.ready).length;
  setHTML($('#tr-top'), mt ? `<span>💰 <b>${fmt(mt.budget)}</b></span>${mkOnly ? '' : `<span>🔁 <b>${E.TRADE_LIMIT - left}/${E.TRADE_LIMIT}</b> trocas</span>`}
    <button class="${mt.ready ? 'ghost' : 'gold'}" id="tr-ready">${mt.ready ? 'Pronto ✓' : 'Pronto'}</button><button class="ghost small" id="tr-attr">📋 Atributos</button>
    ${waiting ? `<span class="tr-wait">${waiting} ${waiting > 1 ? 'técnicos' : 'técnico'} decidindo</span>` : ''}` : '');
  setHTML($('#tr-wants'), mt ? `<div class="wants-me"><span class="lbl">Seu time procura</span>${E.GROUPS.map(g => `<button class="chip ${(mt.want || []).includes(g) ? 'on' : ''}" data-want="${g}">${g}</button>`).join('')}<small>até 2 setores · todo mundo vê</small></div>
    <div class="wants-all">${E.GROUPS.map(g => { const ts = others.filter(t => (t.want || []).includes(g)); return ts.length ? `<div class="want-g"><b class="wg">Procuram ${g}</b>${ts.map(t => `<span class="want-tag" data-wto="${t.id}">${mark(t)}${esc(t.name)}</span>`).join('')}</div>` : ''; }).join('') || '<span class="empty">Ninguém declarou interesse ainda</span>'}</div>` : '');
  setHTML($('#tr-to'), others.map(t => `<option value="${t.id}" ${t.id === ui.tr.to ? 'selected' : ''}>${esc(t.name)}${E.botLike(t) ? ' (bot)' : ''} · ${fmt(t.budget)}${(t.want || []).length ? ' · procura ' + t.want.join('/') : ''}</option>`).join(''));
  // quem procura o setor deste jogador (nos meus: outros times; nos do outro time: eu)
  const wantedBy = (id, side) => { const g = E.POS_GROUP[P(id).p]; return side === 'give' ? others.filter(t => (t.want || []).includes(g)) : (mt && (mt.want || []).includes(g) ? [mt] : []); };
  const row = (id, side) => { const p = P(id), on = ui.tr[side].includes(id), wb = wantedBy(id, side); return `<label class="tr-p ${on ? 'on' : ''} ${wb.length ? 'wanted' : ''}" data-tp="${side}:${id}"><span class="po">${p.o}</span><span class="pp">${E.POS_PT[p.p]}</span><span class="pn">${esc(dn(p))}${habIco(p)}${state.penal[id] ? ' <i class="st-off">−5</i>' : ''}${wb.length ? `<small class="wb">🔎 ${side === 'give' ? wb.map(t => esc(t.name)).join(', ') + ' procura' : 'você procura'}</small>` : ''}</span></label>`; };
  const byPos = list => list.slice().sort((a, b) => (P(a).p === 'GK' ? -1 : 0) - (P(b).p === 'GK' ? -1 : 0) || P(b).o - P(a).o);
  if (mt) setHTML($('#tr-mine'), byPos(mt.squad).map(id => row(id, 'give')).join(''));
  if (T) setHTML($('#tr-theirs'), byPos(T.squad).map(id => row(id, 'get')).join(''));
  sumLine();
  const offTxt = o => { const A = teamById(o.from), B = teamById(o.to); return `<b>${esc(A.name)}</b> dá ${o.give.map(pn).join(', ') || '—'}${o.cash > 0 ? ' + ' + fmt(o.cash) : ''} · <b>${esc(B.name)}</b> dá ${o.get.map(pn).join(', ') || '—'}${o.cash < 0 ? ' + ' + fmt(-o.cash) : ''}`; };
  const inc = tr.offers.filter(o => mt && o.to === mt.id), out = tr.offers.filter(o => mt && o.from === mt.id);
  setHTML($('#tr-props'), inc.length || out.length ? `<div class="box"><h3>Propostas</h3>${inc.map(o => `<div class="offer in">📩 ${offTxt(o)}<div class="ctrl"><button class="gold" data-ok="${o.id}">Aceitar</button><button class="ghost" data-no="${o.id}">Recusar</button></div></div>`).join('')}${out.map(o => `<div class="offer">📤 ${offTxt(o)} <button class="ghost small" data-cancel="${o.id}">Cancelar</button></div>`).join('')}</div>` : '');
  setHTML($('#tr-deals'), tr.deals.filter(d => d.t !== 'no').slice(0, 5).map(d => d.t === 'free' ? `<li>🛒 ${esc(teamById(d.from).name)} contratou ${pn(d.get[0])}</li>`
    : `<li class="ev-gol">🤝 ${esc(teamById(d.from).name)} ⇄ ${esc(teamById(d.to).name)}: ${[...d.give, ...d.get].map(pn).join(', ')}</li>`).join('') || '<li class="empty">Nenhum negócio ainda</li>');
  if (tr.deals.length && tr.deals[0].t === 'ok' && ui.lastDeal !== tr.deals[0].at) { if (ui.lastDeal) play('gavel'); ui.lastDeal = tr.deals[0].at; }
  // mercado de sobras: filtro por setor, ordenação e cartas
  ui.mk = ui.mk || { g: 'all', sort: 'ovr', n: 24 };
  const mine = mt ? (mt.want || []) : [];
  setHTML($('#mk-bar'), `<div class="seg mk-f">${[['all', 'Todos'], ...E.GROUPS.map(g => [g, g])].map(([v, l]) => `<button data-mkg="${v}" class="${ui.mk.g === v ? 'on' : ''}">${l}${mine.includes(v) ? ' 🔎' : ''}</button>`).join('')}</div>
    <div class="seg mk-s"><button data-mks="ovr" class="${ui.mk.sort === 'ovr' ? 'on' : ''}">Maior nota</button><button data-mks="price" class="${ui.mk.sort === 'price' ? 'on' : ''}">Mais barato</button></div>`);
  let free = state.pool.filter(id => ui.mk.g === 'all' || E.POS_GROUP[P(id).p] === ui.mk.g);
  free.sort((a, b) => ui.mk.sort === 'price' ? E.freePrice(state, a) - E.freePrice(state, b) || P(b).o - P(a).o : P(b).o - P(a).o);
  const total = free.length; free = free.slice(0, ui.mk.n);
  setHTML($('#tr-free'), total ? `<div class="mk-grid">${free.map(id => mkCard(id, mt)).join('')}</div>${total > free.length ? `<button class="ghost mk-more" data-mkmore="1">Ver mais (${total - free.length})</button>` : ''}` : '<div class="empty">Nenhum jogador sobrando nesse setor.</div>');
}
// carta compacta do mercado de sobras
function mkCard(id, mt) {
  const p = P(id), pr = E.freePrice(state, id), tier = corOf(state.settings.base, p.o);
  const h = E.HAB[E.habOf(p)], sp = h ? `${ico(E.habOf(p))} ${esc(h.n)}` : '';
  return `<div class="mcard ${tier}"><div class="mc-top"><span class="mc-ft${p.ft ? '' : ' noft'}" data-ft>${fotoImg(p, 120, '')}<i>${ini(p)}</i></span><b class="mc-ovr">${p.o}</b><span class="mc-pos">${posLabel(p)}</span>${flagImg(p)}</div>
    <div class="mc-name">${esc(dn(p))}</div><div class="mc-club">${esc(p.t)}</div>${sp ? `<div class="mc-sp">${sp}</div>` : '<div class="mc-sp none"></div>'}
    <div class="mc-foot"><span class="mc-price">${fmt(pr)}</span>${mt ? `<button class="gold" data-sign="${id}" ${mt.budget < pr ? 'disabled' : ''}>Contratar</button>` : ''}</div></div>`;
}
// escolher quem sai para contratar das sobras
function showSign(pid) {
  const mt = myTeam(); if (!mt) return; const p = P(pid), pr = E.freePrice(state, pid);
  const opts = mt.squad.filter(x => (P(x).p === 'GK') === (p.p === 'GK')).sort((a, b) => P(a).o - P(b).o);
  $('#modal').innerHTML = `<div class="modal" id="mbg"><div class="inner" style="max-width:520px"><div class="top"><h2>Contratar ${esc(dn(p))}</h2><button class="ghost" id="mclose">Fechar</button></div>
    <div class="lead">Custa <b>${fmt(pr)}</b> (você tem ${fmt(mt.budget)}). Quem sai do seu elenco volta para as sobras.</div>
    <div class="sign-list">${opts.map(x => { const q = P(x); return `<button class="sign-opt" data-rel="${x}"><span class="po">${q.o}</span><span class="pp">${posLabel(q)}</span><span class="pn">${esc(dn(q))}</span><span class="delta ${p.o - q.o >= 0 ? 'up' : 'down'}">${p.o - q.o >= 0 ? '+' : ''}${p.o - q.o}</span></button>`; }).join('')}</div></div></div>`;
  $('#mclose').onclick = () => $('#modal').innerHTML = '';
  $('#mbg').onclick = e => { if (e.target.id === 'mbg') $('#modal').innerHTML = ''; };
  $('#modal').querySelectorAll('[data-rel]').forEach(b => b.onclick = () => { act({ type: 'sign', pid, release: +b.dataset.rel }); $('#modal').innerHTML = ''; toast(`${p.n} contratado!`); });
}
function sumLine() {
  const mt = myTeam(); if (!mt || !$('#tr-sum')) return;
  const go = ui.tr.give.map(P), gi = ui.tr.get.map(P), sum = l => l.reduce((s, p) => s + p.o, 0);
  setHTML($('#tr-sum'), go.length || gi.length || ui.tr.cash ? `Sai ${go.length} (OVR ${sum(go)}) · chega ${gi.length} (OVR ${sum(gi)})${ui.tr.cash ? ` · ${ui.tr.dir === 'pay' ? 'você paga' : 'você recebe'} ${fmt(ui.tr.cash)}` : ''}` : 'Marque quem sai e quem chega.');
}
function tradeClicks(e) {
  if (view !== 'trades') return;
  const tb = e.target.closest('[data-tab]'); if (tb) { ui.tr.tab = tb.dataset.tab; renderTrades(); return; }
  const tp = e.target.closest('[data-tp]');
  if (tp) { e.preventDefault(); const [side, id] = tp.dataset.tp.split(':'); const n = +id, L = ui.tr[side]; const i = L.indexOf(n); if (i >= 0) L.splice(i, 1); else L.push(n); renderTrades(); return; }
  const wt = e.target.closest('[data-wto]'); if (wt && !state.tr.marketOnly) { ui.tr.to = wt.dataset.wto; ui.tr.get = []; ui.tr.tab = 'trade'; renderTrades(); return; }
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.ok) act({ type: 'offerResp', oid: +b.dataset.ok, ok: true });
  else if (b.dataset.no) act({ type: 'offerResp', oid: +b.dataset.no, ok: false });
  else if (b.dataset.cancel) act({ type: 'offerCancel', oid: +b.dataset.cancel });
  else if (b.dataset.sign) showSign(+b.dataset.sign);
  else if (b.dataset.mkg) { ui.mk.g = b.dataset.mkg; ui.mk.n = 24; renderTrades(); }
  else if (b.dataset.mks) { ui.mk.sort = b.dataset.mks; renderTrades(); }
  else if (b.dataset.mkmore) { ui.mk.n += 24; renderTrades(); }
  else if (b.dataset.want) { const m = myTeam(); if (!m) return; const w = (m.want || []).slice(); const i = w.indexOf(b.dataset.want); if (i >= 0) w.splice(i, 1); else { w.push(b.dataset.want); if (w.length > 2) w.shift(); } m.want = w; act({ type: 'want', want: w }); renderTrades(); }
  else if (b.id === 'tr-ready') { const m = myTeam(); act({ type: 'ready', ready: !(m && m.ready) }); }
  else if (b.id === 'tr-attr') showMySquad();
}
function renderLineup() {
  const mt = myTeam();
  if (mt && ui.draft && !sameSquad(ui.draft.lineup, mt.squad)) ui.draft = null;
  if (mt && !ui.draft) ui.draft = { formation: mt.formation, lineup: withBench(mt.lineup && mt.lineup.length === 11 && !mt.lineup.includes(null) ? mt.lineup : E.autoLineup(state, mt.squad, mt.formation), mt.squad) };
  if (view !== 'lineup') {
    view = 'lineup'; ui.sel = null;
    app.innerHTML = `
    <div class="ah"><h2>Escale seu time</h2><div class="prog">A bola rola em <span class="countdown" id="lu-cd"></span></div></div>
    <div class="lgrid">
      <div class="panel" style="padding:14px"><div id="lu-pitch"></div>
        <div class="legend"><span><i class="lg-ok"></i>na posição</span><span><i class="lg-near"></i>adaptado</span><span><i class="lg-bad"></i>fora de posição (rende bem menos)</span></div>
        <div class="hint">Toque em dois jogadores para trocá-los de lugar.</div></div>
      <div class="side">
        <div class="panel" id="lu-ctrl"></div>
        <div class="box"><h3>Técnicos</h3><div class="plist" id="lu-teams"></div><div class="ctrl" id="lu-host"></div></div>
      </div>
    </div>
    ${mt ? `<div class="panel" style="margin-top:18px"><h2>Atributos do seu elenco</h2><div class="lead">Leilão encerrado: agora você vê os seis atributos das suas cartas. RIT = ritmo, FIN = finalização, PAS = passe, DRI = drible, DEF = defesa, FIS = físico.</div><div id="lu-stats"></div></div>` : ''}`;
    if (mt) {
      $('#lu-ctrl').innerHTML = `<h2>Formação</h2><div class="lead">Troque à vontade: os jogadores são reposicionados automaticamente.</div>
        <div class="field">${formationSelect('lu-form', ui.draft.formation)}</div>
        <div class="ctrl"><button class="ghost" id="lu-auto">Reorganizar automático</button><button class="ghost" id="lu-best">Sugerir formação</button></div>
        <div class="field"><label>Postura</label>${postPicker(E.postOf(mt))}</div>
        <div class="field"><label>Estilo de jogo</label>${tacticPicker(mt.tactic, { formation: ui.draft.formation, lineup: ui.draft.lineup.slice(0, 11) })}</div>
        <div class="field"><label>Cobradores</label><div id="lu-tk">${takersHTML(mt, mt.squad)}</div></div>
        <div class="ctrl"><button class="gold" id="lu-ready">Estou pronto</button><button class="ghost" id="lu-squads">Ver elencos</button></div>`;
      $('#lu-form').onchange = e => { ui.draft.formation = e.target.value; ui.draft.lineup = withBench(E.autoLineup(state, mt.squad, ui.draft.formation), mt.squad); ui.sel = null; sendDraft(); };
      $('#lu-auto').onclick = () => { ui.draft.lineup = withBench(E.autoLineup(state, mt.squad, ui.draft.formation), mt.squad); ui.sel = null; sendDraft(); };
      $('#lu-best').onclick = () => { const b = E.bestFormation(state, mt.squad); ui.draft = { formation: b.name, lineup: withBench(b.lineup, mt.squad) }; $('#lu-form').value = b.name; ui.sel = null; sendDraft(); toast('Sugestão: ' + b.name); };
      bindTactics($('#lu-ctrl')); bindPost($('#lu-ctrl')); bindTakers($('#lu-ctrl'));
      $('#lu-ready').onclick = () => { const m = myTeam(); act({ type: 'ready', ready: !(m && m.ready) }); };
      $('#lu-squads').onclick = showSquads;
    } else $('#lu-ctrl').innerHTML = `<h2>Assistindo</h2><div class="lead">Os técnicos estão escalando os times.</div><button class="ghost" id="lu-squads">Ver elencos</button>`, $('#lu-squads').onclick = showSquads;
  }
  if (mt) {
    setHTML($('#lu-pitch'), pitchHTML(ui.draft.lineup, ui.draft.formation, { click: true, sel: ui.sel, ovr: true, prices: mt.paid }));
    if ($('#lu-stats')) setHTML($('#lu-stats'), squadStatsHTML(mt, ui.draft.formation, ui.draft.lineup));
    $('#lu-pitch').onclick = e => {
      const el = e.target.closest('.fslot[data-i]'); if (!el) return;
      const i = +el.dataset.i;
      if (ui.sel == null) ui.sel = i; else if (ui.sel === i) ui.sel = null;
      else { const l = ui.draft.lineup; [l[ui.sel], l[i]] = [l[i], l[ui.sel]]; ui.sel = null; sendDraft(); return; }
      renderLineup();
    };
    $('#lu-ready').textContent = mt.ready ? 'Pronto ✓ (desfazer)' : 'Estou pronto';
    refreshFit($('#lu-ctrl'), { formation: ui.draft.formation, lineup: ui.draft.lineup.slice(0, 11) });
  }
  $('#lu-teams').innerHTML = state.teams.map(t => `<div class="prow2" style="grid-template-columns:auto 1fr auto">${mark(t, 18)}<div><div class="nm">${esc(t.name)}</div><small>${esc(t.formation)}</small></div>${t.ready ? '<span class="tag ok">pronto</span>' : '<span class="tag">escalando</span>'}</div>`).join('');
  $('#lu-host').innerHTML = '<div class="hint">O campeonato começa quando todos estiverem prontos ou quando o tempo acabar.</div>';
}
// editor de formação e escalação entre as rodadas do campeonato (cada mudança vale na hora)
function showFormEditor(refresh) {
  const mt = myTeam(), cup = state.cup; if (!mt || !cup) return;
  if (cup.live || cup.done || state.phase !== 'cup') { $('#modal').innerHTML = ''; ui.fe = null; return; }
  if (!refresh || !ui.fe || !sameSquad(ui.fe.lineup, mt.squad)) ui.fe = { formation: mt.formation, lineup: withBench(mt.lineup && mt.lineup.length === 11 && !mt.lineup.includes(null) ? mt.lineup : E.autoLineup(state, mt.squad, mt.formation), mt.squad), sel: null };
  const fe = ui.fe, send = () => { act({ type: 'lineup', formation: fe.formation, lineup: fe.lineup.slice(0, 11) }); showFormEditor(true); };
  $('#modal').innerHTML = `<div class="modal" id="mbg"><div class="inner fe" style="max-width:760px"><div class="top"><h2>Formação e escalação</h2><button class="ghost" id="mclose">Fechar</button></div>
    <div class="lead">Vale a partir da próxima rodada. Toque em dois jogadores para trocá-los de lugar.</div>
    <div class="fe-ctrl"><div class="field">${formationSelect('fe-form', fe.formation)}</div><button class="ghost" id="fe-auto">Reorganizar automático</button><button class="ghost" id="fe-best">Sugerir formação</button></div>
    <div id="fe-pitch">${pitchHTML(fe.lineup, fe.formation, { click: true, sel: fe.sel, ovr: true, prices: mt.paid })}</div>
    <div class="legend"><span><i class="lg-ok"></i>na posição</span><span><i class="lg-near"></i>adaptado</span><span><i class="lg-bad"></i>fora de posição (rende bem menos)</span></div></div></div>`;
  $('#mclose').onclick = () => { $('#modal').innerHTML = ''; ui.fe = null; };
  $('#mbg').onclick = e => { if (e.target.id === 'mbg') { $('#modal').innerHTML = ''; ui.fe = null; } };
  $('#fe-form').onchange = e => { fe.formation = e.target.value; fe.lineup = withBench(E.autoLineup(state, mt.squad, fe.formation), mt.squad); fe.sel = null; send(); };
  $('#fe-auto').onclick = () => { fe.lineup = withBench(E.autoLineup(state, mt.squad, fe.formation), mt.squad); fe.sel = null; send(); };
  $('#fe-best').onclick = () => { const b = E.bestFormation(state, mt.squad); fe.formation = b.name; fe.lineup = withBench(b.lineup, mt.squad); fe.sel = null; send(); toast('Sugestão: ' + b.name); };
  $('#fe-pitch').onclick = e => {
    const el = e.target.closest('.fslot[data-i]'); if (!el) return; const i = +el.dataset.i;
    if (fe.sel == null) fe.sel = i; else if (fe.sel === i) fe.sel = null;
    else { const l = fe.lineup; [l[fe.sel], l[i]] = [l[i], l[fe.sel]]; fe.sel = null; send(); return; }
    showFormEditor(true);
  };
}
// Lock In: um titular joga a próxima rodada com +5 (1 vez por campeonato)
function lockBtn() {
  const cur = E.roundCard(state, me.id), left = Object.keys(E.CUP_CARDS).filter(k => k === 'lock' ? E.lockLeft(state, me.id) > 0 : !E.cardUsed(state, me.id, k)).length;
  if (cur) { const c = E.CUP_CARDS[cur]; return `<button class="ghost lock-on" id="c-lock">${c.i} ${esc(c.n)}${cur === 'lock' ? ': ' + esc(dn(P(E.lockedPlayer(state, me.id)))) : ''}</button>`; }
  return `<button class="ghost" id="c-lock" ${left ? '' : 'disabled'}>🃏 Cartas · ${left}</button>`;
}
// as 4 cartas do campeonato: 1 uso cada por campeonato, no máximo 1 por rodada
function showCards() {
  const mt = myTeam(); if (!mt || !state.cup || state.cup.live) return;
  const cur = E.roundCard(state, me.id), opp = teamById(E.opponentOf(state, me.id));
  const used = k => k === 'lock' ? E.lockLeft(state, me.id) <= 0 && cur !== 'lock' : E.cardUsed(state, me.id, k) && cur !== k;
  $('#modal').innerHTML = `<div class="modal" id="mbg"><div class="inner" style="max-width:560px"><div class="top"><h2>🃏 Cartas do campeonato</h2><button class="ghost" id="mclose">Fechar</button></div>
    <div class="lead">Cada carta vale <b>1 vez por campeonato</b> e você usa no máximo <b>1 por rodada</b>. Dá para trocar ou cancelar até a rodada começar.${opp ? ` Próximo adversário: <b>${esc(opp.name)}</b>.` : ''}</div>
    <div class="cup-cards">${Object.entries(E.CUP_CARDS).map(([k, c]) => `<div class="ccard ${cur === k ? 'on' : ''} ${used(k) ? 'used' : ''}"><div class="cc-ic">${c.i}</div><div class="cc-tx"><b>${esc(c.n)}</b><small>${esc(c.d)}</small></div>
      <div class="cc-act">${cur === k ? `<span class="cc-st">Nesta rodada</span><button class="ghost small" data-cc-cancel="${k}">Cancelar</button>` : used(k) ? '<span class="cc-st">Usada</span>' : `<button class="gold small" data-cc="${k}" ${cur ? 'disabled' : ''}>Usar</button>`}</div></div>`).join('')}</div>
    <div id="cc-pick"></div>
    <h3 class="lbl" style="margin:16px 0 8px">Cartas ao vivo · usadas durante o jogo</h3>
    <div class="cup-cards">${Object.entries(E.LIVE_CARDS).map(([k, c]) => `<div class="ccard ${E.cardUsed(state, me.id, k) ? 'used' : ''}"><div class="cc-ic">${c.i}</div><div class="cc-tx"><b>${esc(c.n)}</b><small>${esc(c.d)}</small></div>
      <div class="cc-act"><span class="cc-st">${E.cardUsed(state, me.id, k) ? 'Usada' : 'No painel do jogo'}</span></div></div>`).join('')}</div></div></div>`;
  const close = () => { $('#modal').innerHTML = ''; };
  $('#mclose').onclick = close; $('#mbg').onclick = e => { if (e.target.id === 'mbg') close(); };
  $('#modal').querySelectorAll('[data-cc-cancel]').forEach(b => b.onclick = () => { act({ type: b.dataset.ccCancel === 'lock' ? 'lockcancel' : 'cupcardcancel' }); close(); });
  $('#modal').querySelectorAll('[data-cc]').forEach(b => b.onclick = () => {
    const k = b.dataset.cc;
    if (k === 'lock') return showLockIn();
    if (k === 'marcacao') {
      if (!opp) return toast('Você não joga nesta rodada');
      const sl = E.FORMATIONS[opp.formation];
      const rows = opp.lineup.map((id, i) => ({ id, pos: sl[i].pos })).filter(x => x.id != null && x.pos !== 'GK').sort((a, b) => P(b.id).o - P(a.id).o);
      $('#cc-pick').innerHTML = `<h3 class="lbl" style="margin:14px 0 8px">Quem você vai marcar no ${esc(opp.name)}?</h3><div class="lock-list">${rows.map(x => { const p = P(x.id), h = E.HAB[E.habOf(p)]; return `<button class="lock-row" data-mark="${x.id}"><span class="po">${p.o}</span><span class="pp">${E.POS_PT[x.pos]}</span><span class="pn">${esc(dn(p))}${h ? ` <small>${ico(E.habOf(p))} ${esc(h.n)}</small>` : ''}</span></button>`; }).join('')}</div>`;
      $('#cc-pick').querySelectorAll('[data-mark]').forEach(m => m.onclick = () => { act({ type: 'cupcard', card: 'marcacao', target: +m.dataset.mark }); toast('🎯 Marcação em ' + dn(P(+m.dataset.mark))); close(); });
      return;
    }
    act({ type: 'cupcard', card: k }); toast(E.CUP_CARDS[k].i + ' ' + E.CUP_CARDS[k].n); close();
  });
}
function showLockIn() {
  const mt = myTeam(); if (!mt || !state.cup || state.cup.live) return;
  const cur = E.lockedPlayer(state, me.id), slots = E.FORMATIONS[mt.formation];
  const rows = mt.lineup.map((id, i) => ({ id, pos: slots[i].pos })).filter(x => x.id != null).sort((a, b) => P(b.id).o - P(a.id).o);
  $('#modal').innerHTML = `<div class="modal" id="mbg"><div class="inner" style="max-width:520px"><div class="top"><h2>🔒 Lock In</h2><button class="ghost" id="mclose">Fechar</button></div>
    <div class="lead">Escolha um titular para jogar a <b>próxima rodada</b> com <b>+${E.LOCK_BONUS}</b> de rendimento e mais chance de fazer gol. Vale uma vez por campeonato; até a rodada começar, dá para trocar ou cancelar.</div>
    <div class="lock-list">${rows.map(x => `<button class="lock-row ${x.id === cur ? 'on' : ''}" data-lock="${x.id}"><span class="po">${P(x.id).o}</span><span class="pp">${E.POS_PT[x.pos]}</span><span class="pn">${esc(dn(P(x.id)))}</span>${x.id === cur ? '<b>🔒</b>' : ''}</button>`).join('')}</div>
    ${cur != null ? '<div class="ctrl"><button class="ghost" id="lock-cancel">Cancelar Lock In</button></div>' : ''}</div></div>`;
  const close = () => { $('#modal').innerHTML = ''; };
  $('#mclose').onclick = close; $('#mbg').onclick = e => { if (e.target.id === 'mbg') close(); };
  $('#modal').querySelectorAll('[data-lock]').forEach(b => b.onclick = () => { act({ type: 'lockin', pid: +b.dataset.lock }); toast('Lock In: ' + dn(P(+b.dataset.lock))); close(); });
  if ($('#lock-cancel')) $('#lock-cancel').onclick = () => { act({ type: 'lockcancel' }); close(); };
}
function lockTags(m) {
  const L = m.played ? m.locks : (state.cup && state.cup.lock ? { h: state.cup.lock[m.h], a: state.cup.lock[m.a] } : null);
  const PL = m.played ? m.plays : (state.cup && state.cup.play ? { h: state.cup.play[m.h], a: state.cup.play[m.a] } : null);
  const tag = side => {
    const out = [];
    if (L && L[side] != null) out.push(`🔒 ${esc(dn(P(L[side])))}`);
    const p = PL && PL[side]; if (p) { const c = E.CUP_CARDS[p.card]; out.push(`${c.i} ${esc(c.n)}${p.target != null ? ': ' + esc(dn(P(p.target))) : ''}`); }
    return out.length ? `<span class="tac-tag">${out.join(' · ')}</span>` : '<span></span>';
  };
  const ht = tag('h'), at = tag('a');
  if (ht === '<span></span>' && at === '<span></span>') return '';
  return `<div class="tacs">${ht}<span>cartas</span>${at}</div>`;
}
function sameSquad(a, b) { return !!a && a.length === b.length && a.slice().sort((x, y) => x - y).join() === b.slice().sort((x, y) => x - y).join(); }
function sendDraft() { act({ type: 'lineup', formation: ui.draft.formation, lineup: ui.draft.lineup.slice(0, 11) }); renderLineup(); }

// espiar o time de outro técnico durante o leilão: campinho com preços, saldo, vagas por setor e quanto ele ainda pode dar
function peekHTML(id) {
  const t = teamById(id); if (!t) return '<div class="lead">Esse técnico saiu da sala.</div>';
  const lu = withBench((t.lineup && t.lineup.length === 11) ? t.lineup : previewAssign(t), t.squad);
  const cnt = g => t.squad.filter(x => E.POS_GROUP[P(x).p] === g).length;
  const hide = state.settings.hideOvr && t.id !== me.id;
  const avg = t.squad.length && !hide ? (t.squad.reduce((s, x) => s + P(x).o, 0) / t.squad.length).toFixed(1) : null;
  return `<div class="peek-stats"><span>💰 Saldo <b>${fmt(t.budget)}</b></span><span>Pode dar até <b>${fmt(Math.max(0, E.maxAllowed(t)))}</b></span><span>Vagas <b>${E.slots(t)}</b></span>${avg ? `<span>OVR médio <b>${avg}</b></span>` : ''}</div>
    <div class="peek-groups">${E.GROUPS.map(g => `<span class="chip">${g} ${cnt(g)}</span>`).join('')}</div>
    ${t.squad.length ? pitchHTML(lu, t.formation, { prices: t.paid, ovr: !hide }) : '<div class="lead" style="margin:14px 0">Ainda não comprou ninguém.</div>'}`;
}
function showPeek(id) {
  const t = teamById(id); if (!t) return; ui.peek = id;
  $('#modal').innerHTML = `<div class="modal" id="mbg"><div class="inner peek-modal"><div class="top"><h2>${mark(t)} ${esc(t.name)}</h2><button class="ghost" id="mclose">Fechar</button></div>
    <div class="lead" style="margin:-4px 0 10px">${esc(t.coach)}${t.bot ? ' · bot' : ''} · ${esc(t.formation)} · atualiza ao vivo</div><div id="peek-body">${peekHTML(id)}</div></div></div>`;
  const close = () => { ui.peek = null; $('#modal').innerHTML = ''; };
  $('#mclose').onclick = close; $('#mbg').onclick = e => { if (e.target.id === 'mbg') close(); };
}
function showSquads() {
  const ranked = state.teams.slice().sort((a, b) => E.teamOvr(state, b) - E.teamOvr(state, a));
  $('#modal').innerHTML = `<div class="modal" id="mbg"><div class="inner"><div class="top"><h2>Elencos</h2><button class="ghost" id="mclose">Fechar</button></div>
    <div class="teams">${ranked.map((t, i) => teamCard(t, i + 1)).join('')}</div></div></div>`;
  $('#mclose').onclick = () => $('#modal').innerHTML = '';
  $('#mbg').onclick = e => { if (e.target.id === 'mbg') $('#modal').innerHTML = ''; };
}
function teamCard(t, rank) {
  const lineup = t.lineup || previewAssign(t);
  const slots = E.FORMATIONS[t.formation];
  const rows = slots.map((s, i) => lineup[i] != null ? { s, p: P(lineup[i]), id: lineup[i] } : null).filter(Boolean)
    .concat(t.squad.filter(id => !lineup.includes(id)).map(id => ({ s: { pos: 'RES' }, p: P(id), id })));
  return `<div class="tcard ${t.id === me.id ? 'me' : ''}"><div class="rank">#${rank}</div>
    <div class="tcard-h"><div><div class="nm" style="color:${t.color}">${esc(t.name)}</div><div class="cc">${esc(t.coach)} · ${esc(t.formation)}</div></div>
    <div class="ovr">${E.teamOvr(state, t).toFixed(1)}<small>OVR MÉDIO</small></div></div>
    ${rows.map(r => `<div class="pl ${r.p.base ? 'base' : ''}"><span class="pp">${E.POS_PT[r.s.pos] || r.s.pos}</span><span>${esc(dn(r.p))}</span><span class="po">${r.p.o}</span><span class="pr">${r.p.base ? '—' : fmt((t.paid || {})[r.id] ?? 0)}</span></div>`).join('')}
    <div class="tfoot"><span>Gasto ${fmt(state.settings.budget - t.budget)}</span><span>Sobrou ${fmt(t.budget)}</span></div></div>`;
}

/* ---------- CAMPEONATO ---------- */
const KIND = { penalti: 'de pênalti', falta: 'de falta', cabeca: 'de cabeça', jogada: '' };
const minTxt = m => E.minLabel(m);
const pn = id => esc(dn(P(id)));
// nome curto para listas estreitas: "Senne Lammens" vira "S. Lammens"
const pns = id => { const n = dn(P(id)) || ''; const w = n.split(' '); return esc(n.length > 12 && w.length > 1 ? w[0][0] + '. ' + w.slice(1).join(' ') : n); };
const pnx = id => { const p = P(id); return pn(id) + (p ? habIco(p) : ''); };
// narração: o tipo do lance escolhe o texto; a variação sai do minuto (o mesmo lance tem sempre o mesmo texto em todas as telas)
const pickTx = (e, list) => list[Math.floor((e.m * 7919 + (e.p || 0)) % list.length)];
const ORIG = {
  ponta: d => [`jogada pela ponta${d}`, `cruzamento rasteiro${d}`, `linha de fundo${d}`],
  centro: d => [`tabela pelo meio${d}`, `enfiada entre os zagueiros${d}`, `troca de passes na entrada da área${d}`],
  aereo: d => [`bola alçada na área${d}`, `cruzamento na segunda trave${d}`, `escanteio${d}`],
  drible: d => [`arrancada no mano a mano${d}`, `drible desconcertante${d}`, `jogada individual${d}`],
  fora: d => [`chute de longe${d}`, `pancada de fora da área${d}`, `bomba da intermediária${d}`],
};
function evText(e, m) {
  const team = teamById(e.s === 'h' ? m.h : m.a), tName = team ? esc(team.name) : '', mt = minTxt(e.m);
  const deD = e.d == null ? '' : e.k === 'aereo' ? `, ganhando de ${pn(e.d)} no alto` : e.k === 'fora' ? '' : `, deixando ${pn(e.d)} para trás`;
  const orig = () => ORIG[e.k] ? pickTx(e, ORIG[e.k](e.t === 'gol' ? deD : '')) : '';
  switch (e.t) {
    case 'gol': { const how = e.kind === 'penalti' ? (e.d != null ? `pênalti cometido por ${pn(e.d)}` : '') : e.kind === 'falta' ? 'cobrança de falta direto no ângulo' : orig();
      return `⚽ <b>${mt} GOL ${KIND[e.kind] || ''}!</b> ${pnx(e.p)} <small>(${tName})</small>${how ? ` <small>· ${how}</small>` : ''}${e.as != null ? ` <small>· assistência de ${pn(e.as)}</small>` : ''}`; }
    case 'penperdido': return `🧤 ${mt} <b>${pnx(e.gk)}</b> pega o pênalti de ${pn(e.p)}`;
    case 'defesa': return `🧤 ${mt} ${pn(e.gk)} ${pickTx(e, ['faz grande defesa', 'espalma', 'segura firme', 'voa e salva'])} ${e.k === 'aereo' ? 'na cabeçada' : e.k === 'falta' ? 'na cobrança de falta' : e.k === 'fora' ? 'no chute de longe' : 'no chute'} de ${pn(e.p)}`;
    case 'chance': return e.cut && e.d != null ? `🛡️ ${mt} ${pn(e.d)} ${pickTx(e, ['trava', 'desarma', 'corta', 'chega no carrinho e salva'])} ${pn(e.p)} na hora do chute`
      : `${mt} ${pn(e.p)} ${pickTx(e, e.k === 'aereo' ? ['cabeceia por cima', 'testa para fora', 'sobe mais que todo mundo, mas erra o alvo'] : e.k === 'fora' ? ['arrisca de longe, para fora', 'solta a bomba, por cima do gol'] : ['quase marca', 'manda rente à trave', 'chuta para fora', 'perde chance clara'])}`;
    case 'amarelo': return `🟨 ${mt} Amarelo para ${pn(e.p)} <small>(${tName})</small>`;
    case 'vermelho': return `🟥 ${mt} ${pn(e.p)} ${e.two ? 'leva o segundo amarelo e' : ''} é expulso <small>(${tName})</small>`;
    case 'sub': return `🔁 ${mt} Sai ${pn(e.o)}, entra ${pnx(e.p)} <small>(${tName})</small>`;
    case 'postura': { const P_ = E.POSTURAS[e.k]; return P_ ? `${e.k > 0 ? '⬆️' : e.k < 0 ? '⬇️' : '⚖️'} ${mt} O ${tName} muda a postura: <b>${P_.n}</b>` : ''; }
    case 'tatica': { const T = E.TACTICS[e.tac]; return T ? `📋 ${mt} O ${tName} muda o estilo: ${T.i} ${T.n}` : ''; }
    case 'carta': { const C = E.LIVE_CARDS[e.card]; return C ? `${C.i} ${mt} O ${tName} usa a carta <b>${C.n}</b>` : ''; }
  }
  return '';
}
const scoreAt = (m, min) => [m.ev.filter(e => e.t === 'gol' && e.s === 'h' && e.m <= min).length, m.ev.filter(e => e.t === 'gol' && e.s === 'a' && e.m <= min).length];
/* estilo de jogo, comparação de setores e estatísticas da partida */
// atributos das cartas do meu elenco (liberados depois do leilão) + força por setor
function squadStatsHTML(t, formation, lineup) {
  const slotsF = E.FORMATIONS[formation], ids = lineup && lineup.length >= 11 ? withBench(lineup, t.squad) : t.squad;
  const st = E.strength(state, { formation, lineup: ids.slice(0, 11) }); const R = Math.round;
  const cls = v => v >= 85 ? 'hi' : v >= 75 ? '' : v < 60 ? 'lo' : 'mid';
  const rows = ids.map((id, i) => {
    if (id == null) return '';
    const p = P(id), pos = i < 11 && slotsF[i] ? slotsF[i].pos : p.p;
    const cells = p.p === 'GK' ? `<td colspan="6" class="gkc">Goleiro: conta o overall</td>` : p.s.map(v => `<td class="${cls(v)}">${v}</td>`).join('');
    return `<tr class="${i >= 11 ? 'res' : ''}"><td class="ps">${i >= 11 ? 'RES' : E.POS_PT[pos] || pos}</td><td class="nm">${esc(dn(p))}${p.x ? ` <i class="apl-in">“${esc(p.x)}”</i>` : ''}${habIco(p)}</td><td class="ov">${p.o}</td>${cells}</tr>`;
  }).join('');
  return `<div class="sq-force"><span>⚔️ Ataque <b>${R(st.a)}</b></span><span>⚙️ Meio <b>${R(st.m)}</b></span><span>🛡️ Defesa <b>${R(st.d)}</b></span></div>
    <div class="sq-wrap"><table class="sq-stats"><thead><tr><th>Pos</th><th class="nm">Jogador</th><th>OVR</th><th>RIT</th><th>FIN</th><th>PAS</th><th>DRI</th><th>DEF</th><th>FIS</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function showMySquad() {
  const mt = myTeam(); if (!mt) return;
  $('#modal').innerHTML = `<div class="modal" id="mbg"><div class="inner" style="max-width:760px"><div class="top"><h2>Atributos do ${esc(mt.name)}</h2><button class="ghost" id="mclose">Fechar</button></div>
    <div class="lead">RIT = ritmo, FIN = finalização, PAS = passe, DRI = drible, DEF = defesa, FIS = físico. Use para escolher o estilo de jogo.</div>${squadStatsHTML(mt, mt.formation, mt.lineup)}</div></div>`;
  $('#mclose').onclick = () => $('#modal').innerHTML = '';
  $('#mbg').onclick = e => { if (e.target.id === 'mbg') $('#modal').innerHTML = ''; };
}
// estilos de jogo com o encaixe no elenco: quanto mais combina, mais o estilo rende
function tacticPicker(cur, team) {
  return `<div class="tactics">${E.TACTIC_NAMES.map(k => { const T = E.TACTICS[k], F = E.STYLE_FIT[k];
    const d = T.d + (F ? ' Rende mais com ' + F.txt + '.' : '');
    return `<button data-tac="${k}" class="${(cur || 'equilibrado') === k ? 'on' : ''}" title="${esc(d)}"><span class="ti">${T.i}</span><b>${T.n}</b><small>${esc(d)}</small><em class="fit" data-fit="${k}">${fitLabel(k, team)}</em></button>`; }).join('')}</div>`;
}
function fitLabel(k, team) {
  if (k === 'equilibrado') return '<i class="fit-n">neutro</i>';
  if (!team) return '';
  const f = E.styleFit(state, team, k);
  return f >= 0.3 ? '<i class="fit-ok">✓ combina muito</i>' : f >= 0.05 ? '<i class="fit-ok">combina</i>' : f > -0.25 ? '<i class="fit-n">neutro</i>' : '<i class="fit-bad">✗ não combina</i>';
}
// atualiza os selos de encaixe (a escalação mudou)
function refreshFit(root, team) { if (root) root.querySelectorAll('[data-fit]').forEach(el => setHTML(el, fitLabel(el.dataset.fit, team))); }
function bindTactics(root) { root.querySelectorAll('[data-tac]').forEach(b => b.onclick = () => { act({ type: 'tactic', tactic: b.dataset.tac }); root.querySelectorAll('[data-tac]').forEach(x => x.classList.toggle('on', x === b)); toast('Estilo: ' + E.TACTICS[b.dataset.tac].n); }); }
// postura: de muito defensivo a tudo ao ataque (vale antes e durante o jogo)
function postPicker(cur, attr = 'data-post') {
  return `<div class="post-pick">${E.POST_LEVELS.map(k => { const P_ = E.POSTURAS[k]; return `<button ${attr}="${k}" class="${(cur || 0) === k ? 'on' : ''}" title="${esc(P_.c)}"><i class="pbar">${[-2, -1, 0, 1, 2].map(x => `<b class="${(k < 0 ? x >= k && x < 0 : k > 0 ? x <= k && x > 0 : x === 0) ? 'f' : ''}"></b>`).join('')}</i>${P_.n}</button>`; }).join('')}</div>
    <div class="hint post-hint">${esc(E.POSTURAS[cur || 0].c)}</div>`;
}
function bindPost(root, attr = 'data-post') {
  root.querySelectorAll(`[${attr}]`).forEach(b => b.onclick = () => { const k = +b.getAttribute(attr); act({ type: 'postura', k }); root.querySelectorAll(`[${attr}]`).forEach(x => x.classList.toggle('on', x === b)); const h = root.querySelector('.post-hint'); if (h) h.textContent = E.POSTURAS[k].c; toast('Postura: ' + E.POSTURAS[k].n); });
}
const postTag = k => k ? `<span class="tac-tag">${k > 0 ? '⬆️' : '⬇️'} ${E.POSTURAS[k].n}</span>` : '';
// cobradores de pênalti e de falta: o técnico escolhe; automático = o cobrador oficial ou quem chuta melhor
function takersHTML(t, ids) {
  const field = ids.filter(id => id != null && P(id).p !== 'GK').sort((a, b) => P(b).s[1] - P(a).s[1]);
  const sel = (k, cur) => `<label>${k === 'pk' ? '⚽ Pênaltis' : '🎯 Faltas'}<select data-tk="${k}"><option value="">Automático</option>${field.map(id => `<option value="${id}" ${cur === id ? 'selected' : ''}>${esc(dn(P(id)))} · FIN ${P(id).s[1]}${P(id).pk ? ' · cobrador' : ''}${E.habOf(P(id)) === 'batedor' ? ' · batedor' : ''}</option>`).join('')}</select></label>`;
  return `<div class="takers">${sel('pk', t.pk ?? null)}${sel('fk', t.fk ?? null)}</div><div class="hint">Se o escolhido não estiver em campo, bate o próximo da fila.</div>`;
}
function bindTakers(root) {
  root.querySelectorAll('[data-tk]').forEach(el => el.onchange = () => {
    const v = k => { const x = root.querySelector(`[data-tk="${k}"]`).value; return x === '' ? null : +x; };
    act({ type: 'takers', pk: v('pk'), fk: v('fk') }); toast('Cobradores atualizados');
  });
}
const tacTag = k => { const T = E.TACTICS[k || 'equilibrado']; return `<span class="tac-tag" title="${esc(T.d)}">${T.i} ${T.n}</span>`; };
function cmpHTML(c) {
  const row = (l, x, y, r) => { const d = x - y; return `<div class="cmp-row"><span class="cl">${l}</span><b class="${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${x}</b><span class="vs">×</span><b class="${d < 0 ? 'up' : d > 0 ? 'down' : ''}">${y}</b><span class="cr">${r}</span></div>`; };
  return `<div class="cmp">${row('Ataque', c.h.a, c.a.d, 'Defesa')}${row('Meio', c.h.m, c.a.m, 'Meio')}${row('Defesa', c.h.d, c.a.a, 'Ataque')}</div>`;
}
function previewCmp(m) { const H = teamById(m.h), A = teamById(m.a); if (!H || !A || !H.lineup || !A.lineup) return ''; const mu = E.matchup(state, H, A); const R = v => Math.round(v); return cmpHTML({ h: { a: R(mu.h.a), m: R(mu.h.m), d: R(mu.h.d) }, a: { a: R(mu.a.a), m: R(mu.a.m), d: R(mu.a.d) } }); }
const STAT_ROWS = [['pos', 'Posse de bola', v => v + '%'], ['shots', 'Finalizações'], ['onT', 'Chutes no gol'], ['passes', 'Passes trocados'], ['acc', 'Acerto de passe', v => v + '%'], ['saves', 'Defesas do goleiro'], ['corners', 'Escanteios'], ['off', 'Impedimentos'], ['fouls', 'Faltas'], ['ya', 'Cartões amarelos'], ['rc', 'Cartões vermelhos']];
function statBars(m, min) {
  // ao vivo: contadas até o minuto do relógio; no apito final, as estatísticas completas do jogo
  const live = min != null && !(m.played && m.st && E.matchClock(m, min) === 'fim');
  const S = live ? (m.cmp && m.pl ? E.liveStats(m, min) : null) : m.st;
  if (!S) return '';
  return `<div class="mstats">${STAT_ROWS.map(([k, l, fm]) => {
    const x = S.h[k], y = S.a[k]; if (k === 'rc' && !x && !y) return '';
    const tot = x + y || 1, F = fm || (v => v);
    return `<div class="ms-row"><div class="ms-top"><b>${F(x)}</b><span>${l}</span><b>${F(y)}</b></div><div class="ms-bar"><i style="width:${x / tot * 100}%;background:${teamById(m.h).color}"></i><i style="width:${y / tot * 100}%;background:${teamById(m.a).color}"></i></div></div>`;
  }).join('')}</div>`;
}
// faixa curta de números do jogo, sempre à vista embaixo do campinho
function keyStats(m, min) {
  const S = m.st && m.played && E.matchClock(m, min) === 'fim' ? m.st : (m.cmp && m.pl ? E.liveStats(m, min) : null); if (!S) return '';
  const it = (l, k, f = v => v) => `<div><b>${f(S.h[k])}</b><span>${l}</span><b>${f(S.a[k])}</b></div>`;
  return it('Posse', 'pos', v => v + '%') + it('Chutes', 'shots') + it('No gol', 'onT') + it('Escanteios', 'corners') + it('Amarelos', 'ya');
}
function matchCard(m) {
  const H = teamById(m.h), A = teamById(m.a);
  if (!H || !A) return '';
  const mine = m.h === me.id || m.a === me.id;
  const goals = side => { const by = new Map();
    (m.ev || []).filter(e => e.t === 'gol' && e.s === side).forEach(e => { if (!by.has(e.p)) by.set(e.p, []); by.get(e.p).push(`${minTxt(e.m)}${e.kind !== 'jogada' ? ' <i>(' + (e.kind === 'penalti' ? 'pên.' : e.kind === 'falta' ? 'falta' : 'cab.') + ')</i>' : ''}`); });
    return [...by].map(([p, ms]) => `${pn(p)} ${ms.join(', ')}`).join('<br>'); };
  return `<div class="match ${mine ? 'me' : ''}">${m.g ? `<div class="mtag">${esc(m.g)}</div>` : ''}<div class="mrow"><div class="h ${m.played && m.w === m.h ? 'win' : ''}">${tn(m.h)}</div>
    <div class="score ${m.played ? '' : 'pending'}">${m.played ? m.hg + ' × ' + m.ag : 'vs'}</div><div class="a ${m.played && m.w === m.a ? 'win' : ''}">${tn(m.a)}</div></div>
    ${m.played ? `<div class="scorers"><div>${goals('h')}</div><div>${goals('a')}</div></div>` : ''}${m.played && m.agg ? `<div class="pens">Agregado: ${m.agg[0]} × ${m.agg[1]} · ${esc(teamById(m.adv).name)} na final</div>` : !m.played && m.ida ? `<div class="pens">Ida: ${tn(m.a)} ${m.ida.hg} × ${m.ida.ag} ${tn(m.h)}</div>` : ''}${m.pens ? `<div class="pens">Pênaltis: ${m.pens[0]} × ${m.pens[1]}</div>` : ''}
    ${m.played && m.mvp != null ? `<div class="mvp">⭐ Craque do jogo: <b>${pn(m.mvp)}</b> · nota ${m.r[m.mvp].toFixed(1)}</div>` : ''}
    ${m.played && m.why ? `<div class="why">💬 ${esc(m.why)}</div>` : ''}
    ${m.played && m.st ? `<details class="mdet"><summary>📊 Estatísticas e duelo de setores</summary><div class="tacs"><span>${tacTag(m.cmp && m.cmp.h.t)}${postTag(m.cmp && m.cmp.h.k)}</span><span>estilos</span><span>${tacTag(m.cmp && m.cmp.a.t)}${postTag(m.cmp && m.cmp.a.k)}</span></div>${m.cmp ? cmpHTML(m.cmp) : ''}${statBars(m)}</details>` : ''}
    ${lockTags(m)}${!m.played ? `<div class="tacs"><span>${tacTag(H.tactic)}${postTag(E.postOf(H))}</span><span>estilos</span><span>${tacTag(A.tactic)}${postTag(E.postOf(A))}</span></div>${previewCmp(m)}` : ''}</div>`;
}
// tabela com o placar parcial da rodada ao vivo
function liveRows(baseRows, matches, min) {
  const rows = baseRows.map(r => ({ ...r }));
  matches.forEach(m => { if (!m.h || !m.a || !m.ev) return; const [hg, ag] = scoreAt(m, min); if (!rows.find(r => r.id === m.h)) return; E.applyTable(rows, { h: m.h, a: m.a, hg, ag }); });
  return rows;
}
function tableHTML(rows, prev) {
  const sorted = E.sortTable(state, rows), before = prev ? E.sortTable(state, prev).map(r => r.id) : null;
  return `<table class="std"><tr><th>#</th><th>Time</th><th>P</th><th>J</th><th>V</th><th>E</th><th>D</th><th>SG</th></tr>${sorted.map((r, i) => {
    const was = before ? before.indexOf(r.id) : i, mv = was > i ? '<span class="up">▲</span>' : was < i ? '<span class="down">▼</span>' : '';
    return `<tr class="${r.id === me.id ? 'me' : ''}"><td>${i + 1}${mv}</td><td>${tn(r.id)}</td><td class="pts">${r.pts}</td><td>${r.j}</td><td>${r.v}</td><td>${r.e}</td><td>${r.d}</td><td>${r.gp - r.gc}</td></tr>`; }).join('')}</table>`;
}
function standingsHTML(min) {
  const cup = state.cup, live = cup.live, ms = live ? E.currentRound(state) : [];
  if (cup.phase === 'liga') return `<h3>${live ? 'Classificação ao vivo' : 'Classificação'}</h3>${live ? tableHTML(liveRows(cup.table, ms, min), cup.table) : tableHTML(cup.table)}`;
  if (cup.phase === 'grupos') return cup.groups.map(g => `<div class="grp"><h4>${esc(g.name)}${live ? ' · ao vivo' : ''}</h4>${live ? tableHTML(liveRows(g.table, ms.filter(m => m.g === g.name), min), g.table) : tableHTML(g.table)}</div>`).join('') + '<div class="hint">Os 2 primeiros de cada grupo avançam ao mata-mata.</div>';
  return `<h3>Chaveamento</h3><div class="bracket">${cup.ko.map(rd => `<div class="bround"><h4>${E.roundName(rd)}</h4>${rd.map(m => {
    const isLive = live && rd === cup.ko[cup.ko.length - 1] && m.ev; const sc = isLive ? scoreAt(m, min) : [m.hg, m.ag];
    const fin = m.played && (!isLive || E.matchClock(m, min) === 'fim'), win = m.leg === 1 ? null : (m.adv || m.w);
    return `<div class="bm"><span class="${fin && win === m.h ? 'w' : ''}">${m.h ? esc(teamById(m.h).name) : 'folga'}</span><span>${(m.played || isLive) && !m.bye ? sc[0] + '×' + sc[1] + (fin && m.agg ? ` <small>(${m.agg[0]}×${m.agg[1]})</small>` : '') + (fin && m.pens ? ' (p)' : '') : '·'}</span><span class="${fin && win === m.a ? 'w' : ''}">${m.a ? esc(teamById(m.a).name) : 'folga'}</span></div>`; }).join('')}</div>`).join('')}</div>${cup.seed ? `<h3 style="margin-top:14px">Pontos corridos (final)</h3>${tableHTML(cup.table)}` : ''}`;
}
// estatísticas da competição, cada uma num card com ícone
const STAT_CARDS = [
  ['g', 'Artilharia', '⚽'], ['a', 'Assistências', '🎯'], ['nota', 'Melhores notas', '⭐'],
  ['gk', 'Goleiros', '🧤'], ['esp', 'Bola parada', '🚩'], ['cart', 'Cartões', '🟨'],
];
function statLists(all) {
  return {
    g: all.filter(r => r.g).sort((a, b) => b.g - a.g || b.a - a.a).map(r => [r, r.g]),
    a: all.filter(r => r.a).sort((a, b) => b.a - a.a || b.g - a.g).map(r => [r, r.a]),
    nota: all.filter(r => r.j).sort((a, b) => b.nt / b.j - a.nt / a.j).map(r => [r, (r.nt / r.j).toFixed(2) + (r.mvp ? ' ⭐' + r.mvp : '')]),
    gk: all.filter(r => P(r.id).p === 'GK' && (r.cs || r.sv)).sort((a, b) => b.cs - a.cs || b.sv - a.sv).map(r => [r, `${r.cs} SG · ${r.sv} def.${r.ps ? ' · ' + r.ps + ' pên.' : ''}`]),
    esp: all.filter(r => r.gf || r.gp || r.gh).sort((a, b) => (b.gf + b.gp + b.gh) - (a.gf + a.gp + a.gh)).map(r => [r, [r.gf ? r.gf + ' falta' : '', r.gp ? r.gp + ' pên.' : '', r.gh ? r.gh + ' cab.' : ''].filter(Boolean).join(' · ')]),
    cart: all.filter(r => r.ya || r.rc).sort((a, b) => (b.rc * 3 + b.ya) - (a.rc * 3 + a.ya)).map(r => [r, `${r.ya ? '🟨' + r.ya : ''} ${r.rc ? '🟥' + r.rc : ''}`]),
  };
}
function statsHTML(min, n = 3) {
  const L = statLists(E.playerStats(state, min));
  const row = ([r, v]) => `<li><span class="who" title="${pn(r.id)}">${pns(r.id)}<small>${esc((teamById(r.team) || {}).name || '')}</small></span><span class="v">${v}</span></li>`;
  return `<h3>Estatísticas</h3><div class="stat-cards">${STAT_CARDS.map(([k, l, ic]) => `<div class="stat-card"><div class="sc-h"><span class="sc-ic">${ic}</span><b>${l}</b></div>
    <ul>${L[k].slice(0, n).map(row).join('') || '<li class="none">Nada ainda</li>'}</ul></div>`).join('')}</div>`;
}

let viewer = null, liveKey = '', lastNotif = -1, feed = [];
// meu jogo sempre primeiro nas listas de jogos
const mineFirst = ms => { const mt = myTeam(); if (!mt) return ms; return ms.slice().sort((x, y) => ((y.h === mt.id || y.a === mt.id) ? 1 : 0) - ((x.h === mt.id || x.a === mt.id) ? 1 : 0)); };
function renderCup(force) {
  const cup = state.cup;
  if (cup.live) return renderLive(force);
  view = 'cup'; liveKey = '';
  const up = E.upcoming(state);
  app.innerHTML = `
  <div class="ah"><h2>${cup.last ? esc(cup.last.title) : 'Campeonato'}</h2><div class="prog">${{ liga:'Pontos corridos', ligafinal:'Pontos corridos + finais', mata:'Mata-mata', grupos:'Grupos + mata-mata' }[cup.format]} · próximo: ${esc(E.nextTitle(state))}</div></div>
  <div class="cgrid">
    <div>
      ${up.length ? (() => { const mt = myTeam(), mine = mt ? up.filter(m => m.h === mt.id || m.a === mt.id) : [], rest = up.filter(m => !mine.includes(m));
        return `<div class="panel" style="padding:16px;margin-bottom:14px">${isHost ? speedCtrl(cup.speed || E.LIVE_DEFAULT) : ''}<div class="lbl" style="margin:0 0 8px">${mine.length ? 'Seu jogo' : 'Próximos jogos'} · ${esc(E.nextTitle(state))}</div><div class="matches">${(mine.length ? mine : rest).map(matchCard).join('')}</div>
        ${mt ? `<div class="tac-panel"><div class="lbl" style="margin:14px 0 8px">Postura para esta rodada</div>${postPicker(E.postOf(mt))}<div class="lbl" style="margin:14px 0 8px">Estilo de jogo</div>${tacticPicker(mt.tactic, mt)}<details class="cmd-tk"><summary class="lbl">Cobradores de pênalti e falta</summary>${takersHTML(mt, mt.lineup || [])}</details></div>` : ''}
        ${readyHTML()}</div>${mine.length && rest.length ? `<div class="lbl" style="margin:0 0 8px">Outros jogos da rodada</div><div class="matches" style="margin-bottom:14px">${rest.map(matchCard).join('')}</div>` : ''}`; })() : ''}
      <div class="ctrl" style="margin:0 0 16px">${myTeam() && up.length ? '<button class="gold" id="c-form">🧩 Formação e escalação</button>' : ''}${myTeam() && up.length && E.cardsOn(state) ? lockBtn() : ''}${myTeam() ? '<button class="ghost" id="c-mine">📋 Atributos do meu time</button>' : ''}<button class="ghost" id="c-sq">Ver elencos</button></div>
      ${cup.last ? `<div class="lbl" style="margin:0 0 8px">Resultados · ${esc(cup.last.title)}</div><div class="matches">${mineFirst(cup.last.matches).map(matchCard).join('')}</div>` : ''}
    </div>
    <div class="side"><div class="box">${standingsHTML(90)}</div><div class="box" id="c-stats">${statsHTML(undefined, 3)}</div></div>
  </div>`;
  $('#c-sq').onclick = showSquads; bindTactics(app); bindPost(app); bindTakers(app); if ($('#c-mine')) $('#c-mine').onclick = showMySquad; if ($('#c-form')) $('#c-form').onclick = showFormEditor; if ($('#c-lock')) $('#c-lock').onclick = showCards;
  if ($('#c-ready')) $('#c-ready').onclick = () => { const on = !(cup.ready || {})[me.id]; act({ type: 'roundready', ready: on }); if (on) toast('Pronto! A rodada começa quando todos estiverem prontos.'); };
  if (isHost && up.length) {
    app.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { state.cup.speed = +b.dataset.sp; app.querySelectorAll('[data-sp]').forEach(x => x.classList.toggle('on', x === b)); publish(); });
    if ($('#c-all')) $('#c-all').onclick = () => { let g = 0; while (!state.cup.done && g++ < 300) { if (state.cup.live) E.commitRound(state); else E.advanceCup(state); } publish(); };
  }
}
// pronto para a rodada: cada técnico confirma quando terminar de mexer no time; a bola rola quando todos confirmam (ou o tempo acaba)
function readyHTML() {
  const cup = state.cup, mt = myTeam(), rd = cup.ready || {}, on = mt && rd[mt.id];
  const humans = state.teams.filter(t => !E.botLike(t));
  const list = state.solo ? '' : `<div class="ready-list">${humans.map(t => `<span class="rd ${rd[t.id] ? 'ok' : ''}">${rd[t.id] ? '✓' : '…'} ${esc(t.coach || t.name)}</span>`).join('')}</div>`;
  return `<div class="ready-box">${list}
    <div class="ctrl">${mt ? `<button class="${on ? 'ghost' : 'gold'}" id="c-ready">${on ? '✓ Pronto · desfazer' : '✅ Estou pronto'}</button>` : ''}${state.solo ? '<button class="ghost" id="c-all">Simular o resto do campeonato</button>' : ''}</div>
    <div class="hint" id="c-wait">${waitText()}</div></div>`;
}
function waitText() {
  const cup = state.cup; if (!cup || cup.live) return '';
  if (state.solo) return 'Ajuste estilo, escalação e cartas. A rodada começa quando você clicar em Estou pronto.';
  const n = state.teams.filter(t => !E.botLike(t) && !(cup.ready || {})[t.id]).length;
  const left = cup.nextAt ? Math.max(0, Math.ceil((cup.nextAt - hostNow()) / 1000)) : null;
  return `${n ? `Faltam ${n} ${n > 1 ? 'técnicos' : 'técnico'}.` : 'Todos prontos!'}${left != null ? ` A rodada começa em ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} mesmo sem todos.` : ''}`;
}
// controle de ritmo da rodada ao vivo (só o anfitrião)
function speedCtrl(cur) {
  return `<div class="speedbar"><span class="lbl">Ritmo</span><div class="seg speeds">${E.SPEEDS_LIVE.map(s => `<button data-sp="${s}" class="${cur === s ? 'on' : ''}">${E.LIVE_LABEL[s]}${s === E.LIVE_DEFAULT ? ' <small>padrão</small>' : ''}</button>`).join('')}</div></div>`;
}
function liveMatches() { return E.currentRound(state).filter(m => m.h && m.a && m.ev); }
const LV_TABS = [['est', 'Estatísticas'], ['tab', 'Tabela'], ['gols', 'Gols']];
function renderLive(force) {
  const cup = state.cup;
  const ms = liveMatches();
  if (view !== 'live' || liveKey !== cup.live.title) {
    view = 'live'; liveKey = cup.live.title; lastNotif = -1; feed = []; ui.cmdKey = ''; ui.chipKey = '';
    const mine = ms.find(m => m.h === me.id || m.a === me.id);
    ui.watch = (mine || ms[0] || {}).h + '|' + (mine || ms[0] || {}).a;
    if (!LV_TABS.some(([k]) => k === ui.lvTab)) ui.lvTab = 'est';
    app.innerHTML = `
    <div class="ah"><h2>${esc(cup.live.title)}</h2>${isHost ? speedCtrl(cup.live.speed) : '<div class="prog" id="lv-speed"></div>'}</div>
    <div class="lv-mini" id="lv-mini" hidden></div>
    <div class="live-grid">
      <div class="lv-main">
        <div class="panel live-panel">
          <div class="sboard" id="sboard"><div class="sb-team" id="sb-h"></div><div class="sb-mid"><div class="sb-score" id="sb-score">0 × 0</div><div class="sb-clock" id="sb-clock">0'</div></div><div class="sb-team" id="sb-a"></div></div>
          <div class="sb-venue" id="sb-venue"></div><div class="tv-wrap"><canvas id="pitch2d" class="pitch2d"></canvas><div class="plantao" id="lv-plantao" hidden></div></div>
          <div class="mom" id="lv-mom" title="Quem está pressionando nos últimos minutos"><i></i><i></i></div>
          <div class="kst" id="lv-kst"></div>
          <div class="pens-live" id="pens-live"></div>
          <div class="chips-m" id="lv-matches"></div>
          <div class="lv-foot">${reactBar()}${isHost && state.solo ? `<button class="ghost small" id="lv-skip">Pular para o fim da rodada</button>` : ''}</div>
        </div>
      </div>
      ${mine ? '<div class="lv-cmdw"><div class="box cmd" id="lv-cmd"></div></div>' : ''}
      <div class="lv-side"><div class="lv-side-in">
        <div class="box lv-feedbox"><h4 class="lv-h">Lance a lance</h4><div class="lv-scroll"><ul class="feed" id="lv-feed"></ul></div></div>
        <div class="lv-tabgrp">
          <div class="lv-tabs">${LV_TABS.map(([k, l]) => `<button data-lt="${k}" class="${ui.lvTab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
          <div class="box tabp" data-tab="est"><div class="why" id="lv-why" style="display:none"></div><div id="lv-mstats"></div></div>
          <div class="box tabp" data-tab="tab"><div id="lv-table"></div><div id="lv-stats"></div></div>
          <div class="box tabp" data-tab="gols"><ul class="feed small" id="lv-goals"></ul></div>
        </div>
      </div></div>
    </div>`;
    viewer = createViewer($('#pitch2d'));
    const setTab = k => { ui.lvTab = k; app.querySelectorAll('[data-lt]').forEach(b => b.classList.toggle('on', b.dataset.lt === k)); app.querySelectorAll('.tabp').forEach(p => p.classList.toggle('on', p.dataset.tab === k)); };
    app.querySelectorAll('[data-lt]').forEach(b => b.onclick = () => setTab(b.dataset.lt)); setTab(ui.lvTab);
    // placar fixo no topo (celular) quando o placar grande sai da tela
    if (window.IntersectionObserver) { const io = new IntersectionObserver(([en]) => { const mini = $('#lv-mini'); if (mini) mini.hidden = en.isIntersecting; }); io.observe($('#sboard')); }
    if (isHost) {
      app.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { E.setLiveSpeed(state, Date.now(), +b.dataset.sp); publish(); });
      if ($('#lv-skip')) $('#lv-skip').onclick = () => { E.skipLive(state, Date.now()); publish(); };
    }
  }
  app.querySelectorAll('[data-sp]').forEach(b => b.classList.toggle('on', +b.dataset.sp === cup.live.speed));
  if ($('#lv-speed')) $('#lv-speed').textContent = 'Ritmo: ' + (E.LIVE_LABEL[cup.live.speed] || cup.live.speed + 'x');
  setWatch();
  liveTick(true);
}
function watched() { const ms = liveMatches(); return ms.find(m => m.h + '|' + m.a === ui.watch) || ms[0]; }
function setWatch() {
  const wm = watched(); if (!wm) return;
  viewer.setMatch(wm, teamById(wm.h), teamById(wm.a), state, { h: kitOf(teamById(wm.h)), a: kitOf(teamById(wm.a)) });
  $('#sb-h').innerHTML = tn(wm.h); $('#sb-a').innerHTML = tn(wm.a);
  [['#sb-h', wm.h], ['#sb-a', wm.a]].forEach(([sel, id]) => { const k = kitOf(teamById(id)); $(sel).style.cssText = k ? `--tc:${k.p};--ts:${k.s}` : ''; });
  const est = STADIUMS[(teamById(wm.h) || {}).crest]; $('#sb-venue').textContent = est ? '🏟️ ' + est : '';
}
// placar de cada jogo da rodada (atualiza com o relógio)
function liveChips(ms, min) {
  const html = mineFirst(ms).map(m => { const [a, b] = scoreAt(m, min), k = m.h + '|' + m.a, c = E.matchClock(m, min);
    return `<button data-w="${esc(k)}" class="${ui.watch === k ? 'on' : ''}">${esc(teamById(m.h).name)} <b>${a}×${b}</b> ${esc(teamById(m.a).name)}${c === 'fim' ? ' <small>fim</small>' : c === 'intervalo' ? ' <small>int.</small>' : ''}</button>`; }).join('');
  if (html === ui.chipKey) return; ui.chipKey = html;
  const box = $('#lv-matches'); box.innerHTML = html;
  box.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { ui.watch = b.dataset.w; feed = []; lastNotif = -1; ui.chipKey = ''; setWatch(); liveTick(true); });
}
// relógio do jogo assistido: cada jogo tem os seus acréscimos
function clockText(m, min, ht) {
  const c = E.matchClock(m, min);
  if (c === 'fim') return 'Fim de jogo';
  if (ht || c === 'intervalo') return 'Intervalo';
  return (c === '1t' ? '1º T · ' : '2º T · ') + E.minLabel(min);
}
// pressão: chances dos últimos 10 minutos de cada lado
function momentum(m, min) {
  const w = { gol: 3, defesa: 2, penperdido: 2, chance: 1 }; let h = 1, a = 1;
  m.ev.forEach(e => { if (e.m > min || e.m < min - 10 || !w[e.t]) return; if (e.s === 'h') h += w[e.t]; else a += w[e.t]; });
  return h / (h + a);
}
// painel do técnico durante o jogo: estilo, cartas ao vivo e substituições (valem do próximo lance em diante)
function renderCmd(min) {
  const box = $('#lv-cmd'); if (!box) return;
  const L = E.liveMatchOf(state, me.id), mt = myTeam();
  if (!L || !mt) { if (ui.cmdKey !== 'off') { ui.cmdKey = 'off'; box.innerHTML = '<h3>Comandar o time</h3><div class="hint">Seu jogo terminou. Nas próximas rodadas você ajusta o time antes do apito.</div>'; } return; }
  const { m, side } = L, bn = E.benchOf(m, side), sub2 = m.subs[side], cards = E.cardsOn(state), h2 = m.sim >= E.H2;
  const key = JSON.stringify([m.tac[side], (m.post || {})[side], m.ck && m.ck[side], m.lu[side], bn, sub2, m.mc && m.mc[side], h2, cards && ['abafa', 'ferrolho'].map(k => E.cardUsed(state, me.id, k))]);
  if (key === ui.cmdKey) return; ui.cmdKey = key;
  const keepOut = $('#cmd-out') && $('#cmd-out').value, keepIn = $('#cmd-in') && $('#cmd-in').value, tkOpen = box.querySelector('.cmd-tk') && box.querySelector('.cmd-tk').open;
  const slots = E.FORMATIONS[m.fm[side]];
  // goleiros no fim das listas: o mais comum é trocar jogador de linha
  const gkLast = (x, y) => (P(x.id).p === 'GK') - (P(y.id).p === 'GK');
  const field = m.lu[side].map((id, i) => ({ id, pos: slots[i].pos })).filter(x => x.id != null).sort(gkLast);
  const bnS = bn.map(id => ({ id })).sort(gkLast).map(x => x.id);
  const opt = (id, pos) => { const p = P(id); return `<option value="${id}">${E.POS_PT[pos] || E.POS_PT[p.p] || p.p} · ${esc(dn(p))} (${p.o})${m.yc && m.yc[id] ? ' 🟨' : ''}</option>`; };
  const subsHTML = !bn.length && !sub2 ? `<div class="hint">Sem reservas: o elenco desta sala é de 11. Crie a sala com elenco de 14 para ter banco e substituições.</div>`
    : sub2 >= E.SUB_LIMIT ? `<div class="hint">As ${E.SUB_LIMIT} substituições já foram feitas.</div>`
    : !bn.length ? '<div class="hint">Não sobrou ninguém no banco.</div>'
    : `<div class="cmd-sub"><label>Sai<select id="cmd-out">${field.map(x => opt(x.id, x.pos)).join('')}</select></label><label>Entra<select id="cmd-in">${bnS.map(id => opt(id)).join('')}</select></label><button class="gold" id="cmd-subgo">🔁 Trocar</button></div>`;
  const lc = m.mc && m.mc[side];
  const cardsHTML = !cards ? '' : `<div class="lbl">Cartas ao vivo <small>· só no 2º tempo, 1 por jogo</small></div><div class="cmd-cards">${Object.entries(E.LIVE_CARDS).map(([k, C]) => {
    const used = E.cardUsed(state, me.id, k), on = lc && lc.card === k, dis = used || lc || !h2;
    return `<button class="${on ? 'on' : ''}" data-lc="${k}" ${dis ? 'disabled' : ''} title="${esc(C.d)}">${C.i} <b>${C.n}</b><small>${on ? 'em campo' : used ? 'usada' : !h2 ? 'libera no 2º tempo' : esc(C.d.split(': ')[1] || C.d)}</small></button>`; }).join('')}</div>`;
  box.innerHTML = `<div class="cmd-h"><h3>Comandar o time</h3><span class="cmd-n">Substituições ${sub2}/${E.SUB_LIMIT} · as mudanças valem nos próximos minutos</span></div>
    <div class="cmd-cols">
      <div class="cmd-col"><div class="lbl">Postura</div>${postPicker((m.post || {})[side] || 0, 'data-lpost')}
        <div class="lbl">Estilo de jogo</div><div class="cmd-tac">${E.TACTIC_NAMES.map(k => { const T = E.TACTICS[k]; return `<button data-ltac="${k}" class="${m.tac[side] === k ? 'on' : ''}" title="${esc(T.d)}">${T.i} ${T.n}</button>`; }).join('')}</div></div>
      <div class="cmd-col"><div class="lbl">Substituição</div>${subsHTML}${cardsHTML}</div>
      <div class="cmd-col"><details class="cmd-tk"><summary class="lbl">Cobradores</summary>${takersHTML({ pk: m.ck && m.ck[side] ? m.ck[side].pk : null, fk: m.ck && m.ck[side] ? m.ck[side].fk : null }, m.lu[side])}</details></div>
    </div>`;
  if (keepOut && $('#cmd-out') && [...$('#cmd-out').options].some(o => o.value === keepOut)) $('#cmd-out').value = keepOut;
  if (keepIn && $('#cmd-in') && [...$('#cmd-in').options].some(o => o.value === keepIn)) $('#cmd-in').value = keepIn;
  if (tkOpen) box.querySelector('.cmd-tk').open = true;
  bindPost(box, 'data-lpost'); bindTakers(box);
  box.querySelectorAll('[data-ltac]').forEach(b => b.onclick = () => { act({ type: 'tactic', tactic: b.dataset.ltac }); toast('Estilo: ' + E.TACTICS[b.dataset.ltac].n); });
  box.querySelectorAll('[data-lc]').forEach(b => b.onclick = () => { act({ type: 'livecard', card: b.dataset.lc }); toast(E.LIVE_CARDS[b.dataset.lc].i + ' ' + E.LIVE_CARDS[b.dataset.lc].n); });
  if ($('#cmd-subgo')) $('#cmd-subgo').onclick = () => { const out = +$('#cmd-out').value, inn = +$('#cmd-in').value; act({ type: 'sub', out, inn }); toast(`🔁 Entra ${dn(P(inn))}, sai ${dn(P(out))}`); };
}
// chamado a cada quadro durante a rodada ao vivo
// plantão de TV: gol em outro jogo aparece numa tarja por cima da transmissão
let plantaoT = 0;
function plantao(m, e, min) {
  const el = $('#lv-plantao'); if (!el) return;
  const [a, b] = scoreAt(m, min), t = teamById(e.s === 'h' ? m.h : m.a), k = kitOf(t);
  el.style.cssText = k ? `--tc:${k.p};--ts:${k.s}` : '';
  el.innerHTML = `<b class="pl-tag">🚨 Plantão</b><span class="pl-txt">${minTxt(e.m)} Gol do <b>${esc(t.name)}</b>: ${esc(P(e.p).n)} · ${tn(m.h)} <b>${a} × ${b}</b> ${tn(m.a)}</span>`;
  el.hidden = false; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
  clearTimeout(plantaoT); plantaoT = setTimeout(() => { el.hidden = true; }, 4500);
}
function liveTick(force) {
  if (view !== 'live' || !state.cup || !state.cup.live) return;
  const l = state.cup.live, now = hostNow(), min = E.liveMinute(l, now), ht = E.isHalftime(l, now);
  const ms = liveMatches(), wm = watched();
  if (!wm) return;
  const clk = E.matchClock(wm, min), over = clk === 'fim';
  viewer.draw(min, over ? 'FIM DE JOGO' : ht || clk === 'intervalo');
  const [a, b] = scoreAt(wm, min);
  $('#sb-score').textContent = `${a} × ${b}`;
  const ct = clockText(wm, min, ht) + (ht ? ' · volta em ' + Math.ceil(E.halftimeLeft(l, now) / 1000) + 's' : '');
  $('#sb-clock').textContent = ct;
  // embalo: quem marcou nos últimos EMBALO_MIN minutos aparece embalado no placar
  const lg = wm.ev.filter(e => e.t === 'gol' && e.m <= min).pop(), emb = lg && min - lg.m < E.EMBALO_MIN ? lg.s : null;
  $('#sb-h').classList.toggle('emb', emb === 'h'); $('#sb-a').classList.toggle('emb', emb === 'a');
  const mini = $('#lv-mini'); if (mini && !mini.hidden) mini.innerHTML = `${tn(wm.h)} <b>${a} × ${b}</b> ${tn(wm.a)} <small>${esc(ct)}</small>`;
  const mo = momentum(wm, min), bars = $('#lv-mom').children;
  bars[0].style.cssText = `width:${mo * 100}%;background:${teamById(wm.h).color}`; bars[1].style.cssText = `width:${(1 - mo) * 100}%;background:${teamById(wm.a).color}`;
  liveChips(ms, min);
  renderCmd(min);
  // pênaltis depois do apito final
  const pl = $('#pens-live');
  if (E.liveOver(l, now) && wm.shoot && l.endAt) {
    const n = Math.min(wm.shoot.length, Math.floor((now - l.endAt) / 450) + 1);
    const kicks = wm.shoot.slice(0, n); const ph = kicks.filter(k => k.s === 'h' && k.ok).length, pa = kicks.filter(k => k.s === 'a' && k.ok).length;
    pl.innerHTML = `<b>Pênaltis ${ph} × ${pa}</b> ${kicks.map(k => `<span class="${k.ok ? 'ok' : 'x'}" title="${pn(k.p)}">${k.ok ? '●' : '○'}</span>`).join('')}`;
  } else pl.innerHTML = '';
  if (ui.sndRound !== l.at) { ui.sndRound = l.at; ui.wasHT = false; ui.ftDone = false; if (min < 1) play('whistle'); }
  if (ht && !ui.wasHT) { ui.wasHT = true; play('whistle'); }
  if (over && !ui.ftDone) { ui.ftDone = true; play('whistle', true); }
  const step = Math.floor(min * 4);
  if (!force && step === lastNotif) return;
  // notificações: gols e lances importantes de todos os jogos; lance a lance do jogo assistido
  const prev = lastNotif < 0 ? -1 : lastNotif / 4; lastNotif = step;
  ms.forEach(m => m.ev.forEach(e => {
    if (e.m > min || e.m <= prev) return;
    if (prev >= 0 && e.t === 'gol' && m !== wm) plantao(m, e, min);
    if (prev >= 0 && e.t === 'gol' && m === wm) toast(`⚽ ${minTxt(e.m)} ${P(e.p).n} (${teamById(e.s === 'h' ? m.h : m.a).name})${e.kind !== 'jogada' ? ' ' + KIND[e.kind] : ''}`);
    if (prev >= 0 && e.t === 'penperdido' && m === wm) toast(`🧤 ${P(e.gk).n} pega pênalti!`);
    if (prev >= 0 && e.t === 'gol' && myTeam() && teamById(e.s === 'h' ? m.h : m.a) === myTeam()) buzz([100, 60, 100, 60, 200]);
    if (prev >= 0 && m === wm) { if (e.t === 'gol') play('goal'); else if (e.t === 'penperdido' || e.t === 'defesa') play('ooh'); }
  }));
  $('#lv-mstats').innerHTML = statBars(wm, min);
  $('#lv-kst').innerHTML = keyStats(wm, min);
  const why = $('#lv-why'); if (why) { const fin = over && wm.played; why.style.display = fin && wm.why ? '' : 'none'; if (fin && wm.why) why.textContent = '💬 ' + wm.why; }
  $('#lv-feed').innerHTML = wm.ev.filter(e => e.m <= min).reverse().map(e => `<li class="ev-${e.t}">${evText(e, wm)}</li>`).join('') || '<li class="empty">Bola rolando…</li>';
  $('#lv-goals').innerHTML = ms.flatMap(m => m.ev.filter(e => (e.t === 'gol' || e.t === 'vermelho') && e.m <= min).map(e => ({ e, m }))).sort((x, y) => y.e.m - x.e.m).map(({ e, m }) => `<li>${evText(e, m)}</li>`).join('') || '<li class="empty">Nenhum gol ainda</li>';
  $('#lv-table').innerHTML = standingsHTML(min);
  $('#lv-stats').innerHTML = statsHTML(min, 3);
}

/* ---------- ESCUDOS ---------- */
const semAcento = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function showCrestPicker() {
  const gs = crestGroupsFor(state.settings.base); if (!gs.includes(ui.crestTab)) ui.crestTab = gs[0]; ui.crestQ = '';
  $('#modal').innerHTML = `<div class="modal" id="crest-modal"><div class="inner" style="max-width:640px">
    <div class="top"><h2>Escolha seu escudo</h2><button class="ghost small" id="cr-close">Fechar</button></div>
    <div class="lead">Um escudo por técnico na sala. Quem chegar primeiro leva.</div>
    <div class="crest-tabs" id="cr-tabs"></div>
    <input type="search" id="cr-q" placeholder="${state.settings.base === 'copa' ? 'Buscar seleção…' : 'Buscar clube…'}" autocomplete="off">
    <div id="cr-grid"></div>
  </div></div>`;
  const close = () => { $('#modal').innerHTML = ''; };
  $('#cr-close').onclick = close;
  $('#crest-modal').onclick = e => { if (e.target.id === 'crest-modal') close(); };
  $('#cr-q').oninput = e => { ui.crestQ = e.target.value; fillCrests(); };
  fillCrests();
}
function fillCrests() {
  if (!$('#cr-grid') || !state) return;
  const q = semAcento(ui.crestQ || '').trim();
  const base = state.settings.base, gs = crestGroupsFor(base), ok = new Set(crestsFor(base));
  if (!gs.includes(ui.crestTab)) ui.crestTab = gs[0];
  $('#cr-tabs').innerHTML = gs.length > 1 ? gs.map(g => `<button data-g="${g}" class="${!q && g === ui.crestTab ? 'on' : ''}">${CREST_GROUPS[g]}</button>`).join('') : '';
  $('#cr-tabs').querySelectorAll('[data-g]').forEach(b => b.onclick = () => { ui.crestTab = b.dataset.g; ui.crestQ = ''; $('#cr-q').value = ''; fillCrests(); });
  const dono = id => state.teams.find(t => t.crest === id);
  const mt = myTeam();
  const list = Object.entries(CRESTS).filter(([id, c]) => ok.has(id) && (q ? semAcento(c.n).includes(q) : c.g === ui.crestTab));
  const cell = ([id, c]) => { const d = dono(id), mine = d && mt && d.id === mt.id, taken = d && !mine;
    return `<button class="crest-cell ${mine ? 'mine' : ''} ${taken ? 'taken' : ''}" data-cr="${id}" ${taken ? 'disabled' : ''}>
      <img src="${crestSrc(id)}" width="48" height="48" alt="" loading="lazy"><span>${esc(c.n)}</span>${taken ? `<small>de ${esc(d.coach)}</small>` : mine ? '<small>seu</small>' : ''}</button>`; };
  let html;
  if (!q && list.some(([, c]) => c.pais)) {
    const paises = [...new Set(list.map(([, c]) => c.pais))];
    html = paises.map(p => `<h3 class="lbl crest-pais">${p}</h3><div class="crest-grid">${list.filter(([, c]) => c.pais === p).map(cell).join('')}</div>`).join('');
  } else {
    list.sort((a, b) => a[1].n.localeCompare(b[1].n, 'pt'));
    html = list.length ? `<div class="crest-grid">${list.map(cell).join('')}</div>` : '<div class="lead" style="margin-top:12px">Nada encontrado.</div>';
  }
  $('#cr-grid').innerHTML = html;
  $('#cr-grid').querySelectorAll('[data-cr]').forEach(b => b.onclick = () => {
    const id = b.dataset.cr; me.crests = { ...me.crests, [base]: id }; saveMe(); act({ type: 'crest', crest: id });
    $('#modal').innerHTML = ''; toast(`Escudo escolhido: ${CRESTS[id].n}`);
  });
}

/* ---------- FIM ---------- */
function recordHTML() {
  const rec = state.record; if (!rec || !Object.keys(rec).length) return '';
  const rows = Object.entries(rec).map(([id, r]) => ({ id, ...r })).map(r => ({ ...r, pts: r.v * 3 + r.e })).sort((a, b) => b.tit - a.tit || b.vice - a.vice || b.pts - a.pts || (b.gp - b.gc) - (a.gp - a.gc));
  return `<div class="panel" style="margin-top:18px"><h2>Histórico da sala</h2><div class="lead">Somando todas as partidas jogadas nesta sala.</div>
    <table class="std"><tr><th>#</th><th>Time</th><th>🏆</th><th>Vice</th><th>Pts</th><th>J</th><th>V</th><th>E</th><th>D</th><th>SG</th></tr>${rows.map((r, i) => `<tr class="${r.id === me.id ? 'me' : ''}"><td>${i + 1}</td><td style="font-family:Archivo;font-weight:700">${(teamById(r.id) || {}).crest ? mark(teamById(r.id)) + ' ' : ''}${esc(r.name)} <small style="color:var(--muted);font-weight:500">${esc(r.coach)}</small></td><td class="pts">${r.tit}</td><td>${r.vice}</td><td class="pts">${r.pts}</td><td>${r.j}</td><td>${r.v}</td><td>${r.e}</td><td>${r.d}</td><td>${r.gp - r.gc}</td></tr>`).join('')}</table></div>`;
}
// ranking final: top 5 de artilheiro, garçom, melhor jogador e paredão
function rankingsHTML(ps, minJ) {
  const tnm = r => esc((teamById(r.team) || {}).name || '');
  const cols = [
    ['⚽', 'Artilheiros', ps.filter(r => r.g).sort((a, b) => b.g - a.g || b.a - a.a), r => r.g + (r.g === 1 ? ' gol' : ' gols')],
    ['🎯', 'Garçons', ps.filter(r => r.a).sort((a, b) => b.a - a.a || b.g - a.g), r => r.a + (r.a === 1 ? ' assist.' : ' assist.')],
    ['⭐', 'Melhores jogadores', ps.filter(r => r.j >= minJ).sort((a, b) => b.nt / b.j - a.nt / a.j), r => 'nota ' + (r.nt / r.j).toFixed(2)],
    ['🧤', 'Paredões', ps.filter(r => P(r.id).p === 'GK' && r.j).sort((a, b) => b.cs - a.cs || b.sv - a.sv), r => `${r.cs} SG · ${r.sv} def.`],
  ];
  return `<div class="panel rankings"><h2>Ranking do campeonato</h2><div class="lead">Os cinco melhores em cada quesito.</div><div class="rk-grid">${cols.map(([ic, t, list, v]) => `
    <div class="rk"><div class="sc-h"><span class="sc-ic">${ic}</span><b>${t}</b></div><ol>${list.slice(0, 5).map((r, i) => `<li class="${i === 0 ? 'first' : ''}"><span class="pos">${i + 1}</span><span class="who">${pn(r.id)}<small>${tnm(r)}</small></span><span class="v">${v(r)}</span></li>`).join('') || '<li class="none">—</li>'}</ol></div>`).join('')}</div></div>`;
}
function renderEnd() {
  const arrived = view !== 'end';
  view = 'end';
  const order = state.cup.final, champ = teamById(order[0]), mt = myTeam();
  if (arrived && champ) { const mine = mt && champ.id === mt.id; confetti(mine ? 'title' : 'burst', [champ.color, themeGold(), '#ffffff']); if (mine) buzz([120, 80, 120, 80, 300]); }
  const fmtName = state.cup.format;
  const myPos = mt ? order.indexOf(mt.id) + 1 : 0;
  const posTxt = n => fmtName === 'liga' ? n + 'º lugar' : n === 1 ? 'Campeão' : n === 2 ? 'Vice-campeão' : n <= 4 && !(fmtName === 'ligafinal' && state.teams.length < 4) ? 'Semifinalista' : fmtName === 'ligafinal' ? n + 'º lugar' : 'Eliminado antes da semi';
  const ps = E.playerStats(state);
  const top = ps.filter(r => r.g).sort((a, b) => b.g - a.g || b.a - a.a)[0];
  const ast = ps.filter(r => r.a).sort((a, b) => b.a - a.a || b.g - a.g)[0];
  const minJ = Math.max(1, Math.ceil(Math.max(...ps.map(r => r.j)) / 2));
  const best = ps.filter(r => r.j >= minJ).sort((a, b) => b.nt / b.j - a.nt / a.j)[0];
  const wall = ps.filter(r => P(r.id).p === 'GK').sort((a, b) => b.cs - a.cs || b.sv - a.sv)[0];
  const all = state.teams.flatMap(t => t.squad.filter(id => !P(id).base).map(id => ({ id, p: P(id), price: t.paid[id], team: t })));
  const steal = all.slice().sort((a, b) => (b.p.o - b.price * 0.5) - (a.p.o - a.price * 0.5))[0];
  const exp = all.slice().sort((a, b) => b.price - a.price)[0];
  const tnm = r => esc((teamById(r.team) || {}).name || '');
  const card = (l, b, s) => `<div class="award"><div class="lbl">${l}</div><div class="big">${b}</div><div class="small">${s}</div></div>`;
  app.innerHTML = `
  <div class="champ">
    <svg viewBox="0 0 64 64" fill="none"><path d="M18 8h28v12c0 9-6 16-14 16S18 29 18 20V8z" fill="#ffc833"/><path d="M18 12H9c0 8 4 13 10 14M46 12h9c0 8-4 13-10 14" stroke="#ffc833" stroke-width="3" fill="none"/><rect x="29" y="35" width="6" height="11" fill="#e0a91e"/><rect x="21" y="46" width="22" height="6" rx="1" fill="#ffc833"/><rect x="17" y="52" width="30" height="5" rx="1" fill="#f3ecd8"/></svg>
    <div class="kicker k">Campeão</div>
    ${champ.crest && CRESTS[champ.crest] ? `<img class="champ-crest" src="${crestSrc(champ.crest)}" width="72" height="72" alt="${esc(CRESTS[champ.crest].n)}">` : ''}
    <h1 style="color:${champ.color}">${esc(champ.name)}</h1>
    <p>${champ.id === me.id ? 'É CAMPEÃO! Seu leilão foi cirúrgico.' : `Técnico: ${esc(champ.coach)}${mt ? ` · Você: ${posTxt(myPos)}` : ''}`}</p>
  </div>
  <div class="endgrid">
    ${card('Artilheiro', top ? pn(top.id) : '—', top ? `${top.g} gols${top.gp ? ' (' + top.gp + ' de pênalti)' : ''} · ${tnm(top)}` : '')}
    ${card('Garçom', ast ? pn(ast.id) : '—', ast ? `${ast.a} assistências · ${tnm(ast)}` : '')}
    ${card('Craque do campeonato', best ? pn(best.id) : '—', best ? `nota média ${(best.nt / best.j).toFixed(2)} · ${tnm(best)}` : '')}
    ${card('Paredão', wall ? pn(wall.id) : '—', wall ? `${wall.cs} jogos sem sofrer gol · ${wall.sv} defesas · ${tnm(wall)}` : '')}
    ${card('Pechincha do leilão', steal ? esc(steal.p.n) : '—', steal ? `${esc(steal.team.name)} · ${fmt(steal.price)} · OVR ${steal.p.o}` : '')}
    ${card('Compra mais cara', exp ? esc(exp.p.n) : '—', exp ? `${esc(exp.team.name)} · ${fmt(exp.price)} · OVR ${exp.p.o}` : '')}
  </div>
  ${rankingsHTML(ps, minJ)}
  <div class="panel">
    <h2>Compartilhe</h2><div class="lead">Copie e mande no grupo.</div>
    <textarea class="share" id="e-share" readonly></textarea>
    ${sponsorHTML('mini')}
    <div class="ctrl"><button class="${state.solo ? 'ghost' : 'gold'}" id="e-img">📸 Imagem para story</button><button class="${state.solo ? 'gold' : 'ghost'}" id="e-copy">📋 Copiar resultado</button>${state.solo ? '<button class="ghost" id="e-solo">Jogar de novo</button>' : ''}<button class="ghost" id="e-sq">Ver elencos</button>
      ${isHost && !state.solo ? '<button class="ghost" id="e-again">Nova partida (mesma sala)</button>' : ''}<button class="ghost" id="e-leave">Sair</button></div>
  </div>
  ${supportHTML()}
  ${recordHTML()}`;
  // minha campanha jogo a jogo (🟩 vitória · 🟨 empate · 🟥 derrota) para o texto de compartilhar
  const mine = mt ? E.allMatches(state).filter(m => m.h === mt.id || m.a === mt.id) : [];
  const res = mine.map(m => { const gf = m.h === mt.id ? m.hg : m.ag, ga = m.h === mt.id ? m.ag : m.hg; return { gf, ga, r: m.w ? (m.w === mt.id ? 'v' : 'd') : gf > ga ? 'v' : gf < ga ? 'd' : 'e' }; });
  const W = res.filter(x => x.r === 'v').length, D = res.filter(x => x.r === 'e').length, L = res.filter(x => x.r === 'd').length;
  const grid = res.map(x => ({ v: '🟩', e: '🟨', d: '🟥' }[x.r])).join('');
  const link = location.origin + location.pathname;
  let txt;
  if (state.solo && mt) {
    saveSolo(code, state.settings.base, myPos);
    const bst = mt.squad.filter(id => !P(id).base).sort((a, b) => mt.paid[b] - mt.paid[a])[0];
    txt = `💸 Acabou o dinheiro? · ${BASE_NAMES[state.settings.base]} · ${mt.name}\n`
      + `${myPos === 1 ? '🏆 CAMPEÃO' : myPos <= 3 ? ['🥈', '🥉'][myPos - 2] + ' ' + posTxt(myPos) : '📉 ' + posTxt(myPos)} · ${W}V ${D}E ${L}D\n${grid}\n`
      + `OVR ${E.teamOvr(state, mt).toFixed(1)} · ${mt.formation}${bst != null ? ' · 💰 ' + dn(P(bst)) + ' por R$ ' + mt.paid[bst] : ''}\n`
      + `Consegue melhor? ${link}`;
    $('#e-share').value = txt;
  } else {
  txt = `💸 ACABOU O DINHEIRO? · Sala ${code}\n🏆 Campeão: ${champ.name} (${champ.coach})\n`;
  if (mt) {
    const bst = mt.squad.filter(id => !P(id).base).sort((a, b) => mt.paid[b] - mt.paid[a])[0];
    txt += `Meu time: ${mt.name} · ${mt.formation} · OVR ${E.teamOvr(state, mt).toFixed(1)}\nResultado: ${posTxt(myPos)} · ${W}V ${D}E ${L}D\n${grid ? grid + '\n' : ''}Maior compra: ${bst != null ? P(bst).n + ' por R$ ' + mt.paid[bst] : '—'}\nSobrou no caixa: R$ ${mt.budget}\n`;
  }
  if (top) txt += `⚽ Artilheiro: ${P(top.id).n} (${top.g})\n`;
  if (best) txt += `⭐ Craque: ${P(best.id).n}\n`;
  const rec = state.record && mt && state.record[mt.id];
  if (rec && rec.ed > 1) txt += `Histórico na sala: ${rec.tit} título(s) em ${rec.ed} partidas\n`;
  txt += `Joga também: ${location.origin}${location.pathname}\n`;
  $('#e-share').value = txt + 'Bora a próxima?';
  }
  $('#e-copy').onclick = async () => {
    const t = $('#e-share').value;
    try { if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share({ text: t }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(t); toast('Copiado! Cola no grupo 😉'); } catch (e) { $('#e-share').select(); toast('Selecionado: use Copiar'); }
  };
  if ($('#e-solo')) $('#e-solo').onclick = () => { location.href = location.pathname + '?jogar=' + state.settings.base; };
  $('#e-sq').onclick = showSquads;
  $('#e-leave').onclick = leaveRoom;
  $('#e-img').onclick = async () => {
    $('#e-img').disabled = true; toast('Gerando imagem…');
    const blob = await resultImage(state, { champ, team: mt && mt.lineup ? mt : null, posTxt: mt ? posTxt(myPos) : '', top, best, rec: state.record && mt ? state.record[mt.id] : null });
    $('#e-img').disabled = false; if (!blob) { toast('Não deu para gerar a imagem'); return; }
    const file = new File([blob], 'acabou-o-dinheiro.png', { type: 'image/png' });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Acabou o dinheiro?' }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'acabou-o-dinheiro.png'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast('Imagem baixada!');
  };
  fillMail();
  if ($('#e-again')) $('#e-again').onclick = () => {
    state.phase = 'lobby'; state.cup = null; state.lot = null; state.base = {}; state.log = []; state.history = []; state.penal = {};
    state.teams.forEach(t => { t.squad = []; t.lineup = null; t.ready = false; t.budget = state.settings.budget; t.paid = {}; });
    publish();
  };
}

/* ---------- reações ---------- */
const REACTS = ['😂', '💸', '🤡', '🔥', '😱', '👏'];
let lastReact = 0;
function reactBar() { return `<div class="reacts">${REACTS.map(e => `<button data-r="${e}" title="Reagir">${e}</button>`).join('')}</div>`; }
function showReaction(p) {
  if (!p || !REACTS.includes(p.e)) return;
  let layer = $('#react-layer'); if (!layer) { layer = document.createElement('div'); layer.id = 'react-layer'; document.body.appendChild(layer); }
  const el = document.createElement('div'); el.className = 'react-fly';
  el.style.left = (12 + Math.random() * 76) + '%';
  el.innerHTML = `<span>${p.e}</span><small style="color:${/^#[0-9a-f]{6}$/i.test(p.c || '') ? p.c : '#fff'}">${esc(String(p.n || '').slice(0, 22))}</small>`;
  layer.appendChild(el); setTimeout(() => el.remove(), 2600); play('pop');
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-r]'); if (!b) return;
  const now = Date.now(); if (now - lastReact < 700) return; lastReact = now;
  const t = myTeam(); const p = { e: b.dataset.r, n: t ? t.name : me.name, c: t ? t.color : '' };
  showReaction(p); if (ch) ch.send('react', p);
});

/* ---------- patrocínio e contato ---------- */
const MAIL = ['mvferreirasilva', 'gmail.com'];
// apoio ao jogo via Pix (chave aleatória do Marcos; o QR em img/pix.svg é gerado a partir deste código)
const PIX = '00020126580014br.gov.bcb.pix01367022bedf-c91c-4652-944a-d33f12486b7d5204000053039865802BR5924MARCOS VINICIUS FERREIRA6014RIO DE JANEIRO62070503***6304D96C';
function supportHTML() {
  return `<div class="support"><img src="img/pix.svg" alt="QR Code do Pix para apoiar o jogo" class="support-qr">
    <div><h3>Curtiu? Apoie o jogo 💚</h3><p>O <b>Acabou o dinheiro?</b> é feito por uma pessoa só, sem anúncios. Se quiser ajudar a manter o site no ar e ganhar modos novos, mande um Pix de qualquer valor.</p>
    <button class="gold" data-pix>Copiar Pix copia e cola</button><div class="hint">Recebedor: Marcos Vinicius Ferreira · Mercado Pago</div></div></div>`;
}
document.addEventListener('click', e => {
  if (!e.target.closest('[data-pix]')) return;
  const ok = () => toast('Pix copiado! Cole no app do seu banco'); 
  if (navigator.clipboard) navigator.clipboard.writeText(PIX).then(ok, () => prompt('Copie o código Pix:', PIX)); else prompt('Copie o código Pix:', PIX);
});
function showSupport() {
  $('#modal').innerHTML = `<div class="modal" id="mbg"><div class="inner" style="max-width:560px"><div class="top"><h2>Apoie o jogo</h2><button class="ghost" id="mclose">Fechar</button></div>${supportHTML()}</div></div>`;
  $('#mclose').onclick = () => $('#modal').innerHTML = '';
  $('#mbg').onclick = e => { if (e.target.id === 'mbg') $('#modal').innerHTML = ''; };
}
function sponsorHTML(variant) {
  return `<div class="sponsor ${variant || ''}"><span class="sp-tag">Patrocínio</span><div class="sp-body"><b>Sua marca aqui</b><span>Apareça para quem está no meio do leilão. Fale comigo: <a class="mail" href="#">e-mail</a> · <a href="https://x.com/emiverj" target="_blank" rel="noopener">@emiverj</a></span></div></div>`;
}
function fillMail() {
  const addr = MAIL.join('@');
  document.querySelectorAll('a.mail').forEach(a => { a.href = 'mailto:' + addr + '?subject=Acabou%20o%20dinheiro%3F'; a.textContent = addr; });
}
/* ---------- primeira vez: guia rápido do leilão (uma vez por navegador) ---------- */
const guideSeen = () => { try { return localStorage.getItem('acabou-guia') === '1'; } catch (e) { return true; } };
function showGuide(done) {
  $('#modal').innerHTML = `<div class="modal" id="mbg"><div class="inner guide" style="max-width:520px"><div class="top"><h2>Como funciona o leilão</h2></div>
    <ol>
      <li><div><b>Cada lote dura poucos segundos</b><span>O jogador começa em R$ 1. Cada lance reinicia o relógio; quando ninguém cobre, o martelo bate e ele é de quem deu o maior lance.</span></div></li>
      <li><div><b>R$ 100 para 11 titulares</b><span>Você precisa de 1 goleiro e 10 de linha. O jogo sempre guarda R$ 1 para cada vaga que falta: torrar tudo num craque cedo deixa o resto do time no R$ 1.</span></div></li>
      <li><div><b>De olho no seu time</b><span>Ao lado dos lances aparece quantas vagas faltam por setor e se o jogador do lote encaixa na sua formação. Não precisa dele? Toque em <b>Passar</b>.</span></div></li>
    </ol>
    <button class="cta" id="g-ok">Bora pro martelo!</button></div></div>`;
  const close = () => { try { localStorage.setItem('acabou-guia', '1'); } catch (e) {} $('#modal').innerHTML = ''; done && done(); };
  $('#g-ok').onclick = close;
}
function showRules() {
  $('#modal').innerHTML = `<div class="modal" id="mbg"><div class="inner" style="max-width:820px"><div class="top"><h2>Livro de regras</h2><button class="ghost" id="mclose">Fechar</button></div>${rulesHTML(state ? state.settings : { base: ui.settings.base, order: ui.settings.order, trades: ui.settings.trades === '1', cards: ui.settings.cards === '1', squad: ui.settings.squad === '14' ? 14 : 11, budget: +ui.settings.budget, speed: ui.settings.speed, format: ui.settings.format })}</div></div>`;
  $('#mclose').onclick = () => $('#modal').innerHTML = '';
  $('#mbg').onclick = e => { if (e.target.id === 'mbg') $('#modal').innerHTML = ''; };
}
$('#rules-btn').onclick = showRules;

/* ---------- instalar como app (tela inicial do celular / computador) ---------- */
(() => {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const wrap = $('#install-wrap'), link = $('#install-link');
  if (!wrap || standalone) return;
  let deferred = null;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // Android e Chrome/Edge no computador: o navegador avisa quando dá para instalar
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; wrap.hidden = false; });
  window.addEventListener('appinstalled', () => { wrap.hidden = true; deferred = null; toast('Jogo instalado! Procure o ícone na tela inicial'); track('app_instalado', {}); });
  // iPhone/iPad: não tem botão automático, então mostramos o passo a passo
  if (ios) wrap.hidden = false;
  link.onclick = async e => {
    e.preventDefault();
    if (deferred) { deferred.prompt(); try { await deferred.userChoice; } catch (err) {} deferred = null; wrap.hidden = true; return; }
    if (ios) toast('No Safari: toque em Compartilhar (□↑) e depois em “Adicionar à Tela de Início”');
  };
})();
$('#support-link').onclick = e => { e.preventDefault(); showSupport(); };
/* ---------- tema e modo streamer (preferência de cada jogador, guardada no navegador) ---------- */
function applyPrefs() {
  let th = 'dark', sm = false; try { th = localStorage.getItem('acabou-theme') || 'dark'; sm = localStorage.getItem('acabou-streamer') === '1'; } catch (e) {}
  document.body.classList.toggle('light', th === 'light'); document.body.classList.toggle('streamer', sm);
  $('#theme-btn').textContent = th === 'light' ? '🌙' : '☀'; $('#theme-btn').title = th === 'light' ? 'Tema escuro' : 'Tema claro';
  $('#streamer-btn').classList.toggle('on', sm); $('#streamer-btn').textContent = sm ? 'Streamer: ligado' : 'Modo streamer';
}
$('#theme-btn').onclick = () => { try { localStorage.setItem('acabou-theme', document.body.classList.contains('light') ? 'dark' : 'light'); } catch (e) {} applyPrefs(); };
$('#streamer-btn').onclick = () => { try { localStorage.setItem('acabou-streamer', document.body.classList.contains('streamer') ? '0' : '1'); } catch (e) {} applyPrefs(); toast(document.body.classList.contains('streamer') ? 'Modo streamer ligado: código da sala escondido' : 'Modo streamer desligado'); };
applyPrefs();
const syncMute = () => { $('#mute-btn').textContent = isMuted() ? '🔇' : '🔊'; $('#mute-btn').title = isMuted() ? 'Ligar sons' : 'Desligar sons'; };
$('#mute-btn').onclick = () => { setMuted(!isMuted()); syncMute(); if (!isMuted()) play('bid'); };
syncMute();
function askName(cb) {
  $('#modal').innerHTML = `<div class="modal"><div class="inner" style="max-width:480px">
    <h2 style="margin-bottom:6px">Bem-vindo à sala</h2><div class="lead">Diga seu nome de técnico. Na sala, você escolhe o clube que vai representar.</div>
    <div class="field"><label>Seu nome</label><input type="text" id="m-name" maxlength="18" placeholder="Ex.: Marcos" value="${esc(me.name)}"></div>
    <button class="cta" id="m-go">Entrar na sala</button></div></div>`;
  const go = () => { const n = $('#m-name').value.trim(); if (!n) { toast('Digite seu nome'); return; } me.name = n.slice(0, 18); saveMe(); $('#modal').innerHTML = ''; cb(); };
  $('#m-go').onclick = go; $('#m-name').focus();
  $('#modal').querySelectorAll('input').forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }));
}
fillMail();
onBaseLoaded(() => { if (state) render(); });

/* ---------- início ---------- */
const q = new URLSearchParams(location.search).get('sala');
let resumeHost = false; try { const sv = JSON.parse(localStorage.getItem('acabou-host-' + String(q || '').toUpperCase()) || 'null'); resumeHost = !!(sv && sv.hostId === me.id); } catch (e) {}
const qPlay = new URLSearchParams(location.search).get('jogar');
if (!q && qPlay != null) { if (MODES[qPlay]) ui.settings.base = qPlay; try { history.replaceState(null, '', location.pathname); } catch (e) {} render(); startSolo(); }
else if (q && resumeHost) joinRoom(q, true);
else if (q) { render(); askName(() => joinRoom(q, true)); }
else render();
window.__dbg = { get state() { return state; }, get isHost() { return isHost; }, E, freeze: ms => { const t = Date.now() + ms; while (Date.now() < t) {} } };
