// Efeitos sonoros: martelo, lance, apito e torcida sintetizados; grito de gol em sons/gol-torcida.
// Para trocar por um áudio próprio, coloque o arquivo em /sons e use playFile('sons/arquivo.mp3').
let ctx = null, muted = false, master = null;
const VOLUME = 0.55; // volume geral dos efeitos
try { muted = localStorage.getItem('acabou-mute') === '1'; } catch (e) {}
const ac = () => { if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); master = ctx.createGain(); master.gain.value = VOLUME; master.connect(ctx.destination); } if (ctx.state === 'suspended') ctx.resume(); return ctx; };
// o navegador só libera áudio depois de um clique
document.addEventListener('pointerdown', () => { if (!muted) ac(); }, { once: true });

export const isMuted = () => muted;
export function setMuted(m) { muted = !!m; try { localStorage.setItem('acabou-mute', muted ? '1' : '0'); } catch (e) {} }

function noise(c, dur) { const b = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; return s; }
function knock(c, t, vol) {
  const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.12);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16); o.connect(g).connect(master); o.start(t); o.stop(t + 0.18);
  const n = noise(c, 0.06), f = c.createBiquadFilter(), gn = c.createGain(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 3;
  gn.gain.setValueAtTime(vol * 0.9, t); gn.gain.exponentialRampToValueAtTime(0.001, t + 0.06); n.connect(f).connect(gn).connect(master); n.start(t);
}
const S = {
  // martelo: dou-lhe três!
  gavel(c) { const t = c.currentTime; knock(c, t, 0.9); knock(c, t + 0.16, 0.7); },
  bid(c) { const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(880, t); o.frequency.setValueAtTime(1320, t + 0.05);
    g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12); o.connect(g).connect(master); o.start(t); o.stop(t + 0.14); },
  whistle(c, long) { const t = c.currentTime, dur = long ? 0.9 : 0.35; [0, long ? 0 : 0.45].forEach(d => { const o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = 2900; l.frequency.value = 38; lg.gain.value = 140; l.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.16, t + d + 0.03); g.gain.setValueAtTime(0.16, t + d + dur - 0.05); g.gain.linearRampToValueAtTime(0, t + d + dur);
    o.connect(g).connect(master); o.start(t + d); l.start(t + d); o.stop(t + d + dur); l.stop(t + d + dur); }); },
  goal(c) { const t = c.currentTime, n = noise(c, 2.6), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(900, t + 0.8); f.Q.value = 0.6;
    g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.35); g.gain.setValueAtTime(0.5, t + 1.4); g.gain.exponentialRampToValueAtTime(0.001, t + 2.6);
    n.connect(f).connect(g).connect(master); n.start(t); },
  ooh(c) { const t = c.currentTime, n = noise(c, 1.2), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(300, t + 1.1);
    g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.2); g.gain.exponentialRampToValueAtTime(0.001, t + 1.2); n.connect(f).connect(g).connect(master); n.start(t); },
  // alarme do relógio pós-leilão (a cada 30 s): dois bipes curtos, volume moderado
  alarm(c) { const t = c.currentTime; [0, 0.22].forEach(d => { const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = 1046;
    g.gain.setValueAtTime(0.001, t + d); g.gain.exponentialRampToValueAtTime(0.07, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.16);
    o.connect(g).connect(master); o.start(t + d); o.stop(t + d + 0.18); }); },
  // tique-taque do relógio da janela de trocas: estalo curto de relógio, discreto (mais forte no último minuto)
  tick(c, o = {}) { const t = c.currentTime, v = o.hot ? 0.16 : 0.07, n = noise(c, 0.03), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'bandpass'; f.frequency.value = o.tac ? 2600 : 3400; f.Q.value = 8;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.03); n.connect(f).connect(g).connect(master); n.start(t); },
  pop(c) { const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(600, t); o.frequency.exponentialRampToValueAtTime(1200, t + 0.08);
    g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1); o.connect(g).connect(master); o.start(t); o.stop(t + 0.12); },
};
// gol: grito de torcida na arquibancada (arquivo gerado por tools/sons/torcida.py), em volume moderado
const GOL = ['sons/gol-torcida.m4a', 'sons/gol-torcida.mp3'], GOL_VOL = 0.32;
export function play(name, arg) { if (muted) return; if (name === 'goal') return playFile(GOL, GOL_VOL); const c = ac(); if (!c || !S[name]) return; try { S[name](c, arg); } catch (e) {} }
const cache = {};
// toca um arquivo de áudio; aceita uma lista de formatos e usa o primeiro que o navegador suporta
export function playFile(urls, vol = 0.5) {
  if (muted) return;
  try {
    const list = Array.isArray(urls) ? urls : [urls];
    const key = list.join('|');
    if (!cache[key]) { const probe = new Audio(); const url = list.find(u => probe.canPlayType(u.endsWith('.m4a') ? 'audio/mp4' : u.endsWith('.mp3') ? 'audio/mpeg' : 'audio/ogg')) || list[list.length - 1]; cache[key] = url; }
    const a = new Audio(cache[key]); a.volume = vol; a.play().catch(() => {});
  } catch (e) {}
}
// "Acabou o dinheiro!" — áudio do jogo
// deixa o grito de gol carregado para tocar na hora do gol
try { const p = new Audio(); const u = GOL.find(x => p.canPlayType(x.endsWith('.m4a') ? 'audio/mp4' : 'audio/mpeg')) || GOL[1]; p.preload = 'auto'; p.src = u; } catch (e) {}
export const playAcabou = () => playFile(['sons/acabou-o-dinheiro.m4a', 'sons/acabou-o-dinheiro.mp3']);

// Vibração do celular (segue o botão de som: mudo = sem vibrar). Ignorado onde não existe (iPhone, computador).
export function buzz(pattern) { if (muted) return; try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {} }

// Confete (canvas-confetti, em vendor/, carregado só na primeira vez que for usado).
// Respeita quem pediu "reduzir movimento" no sistema.
let confettiLib = null;
async function loadConfetti() {
  if (!confettiLib) confettiLib = import('./vendor/confetti.js').then(m => m.default).catch(() => null);
  return confettiLib;
}
export async function confetti(kind, colors) {
  try {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const fire = await loadConfetti(); if (!fire) return;
    const base = { colors: colors && colors.length ? colors : undefined, zIndex: 9999, disableForReducedMotion: true };
    if (kind === 'title') {
      // título: duas rajadas das laterais por ~2,5 s
      const end = Date.now() + 2500;
      (function frame() {
        fire({ ...base, particleCount: 6, angle: 60, spread: 60, origin: { x: 0, y: 0.75 } });
        fire({ ...base, particleCount: 6, angle: 120, spread: 60, origin: { x: 1, y: 0.75 } });
        if (Date.now() < end) requestAnimationFrame(frame);
      })();
    } else if (kind === 'small') {
      fire({ ...base, particleCount: 70, spread: 75, startVelocity: 38, origin: { y: 0.7 } });
    } else {
      fire({ ...base, particleCount: 140, spread: 100, origin: { y: 0.6 } });
    }
  } catch (e) {}
}
