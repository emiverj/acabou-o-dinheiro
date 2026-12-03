// Registro de erros: quando algo quebra no navegador de alguém, grava um evento "erro"
// na mesma tabela "eventos" do Supabase (consulta pronta em tools/supabase_eventos.sql).
// Carregado antes do app.js para pegar até erro de carregamento do jogo.
import { track } from './net.js';

const MAX = 5;            // no máximo 5 erros por visita, para não lotar a tabela
const seen = new Set();
let sent = 0;

function report(kind, msg, src, line, col, stack) {
  try {
    msg = String(msg || '').slice(0, 300);
    // ruído que não é do jogo: extensões do navegador, scripts de outros sites, erro sem detalhe
    if (!msg || msg === 'Script error.' || /ResizeObserver loop/.test(msg)) return;
    if (src && !String(src).startsWith(location.origin) && !String(src).includes('cdn.jsdelivr.net')) return;
    if (stack && /(chrome|moz|safari(-web)?)-extension:/.test(stack)) return;
    const key = msg + '|' + (src || '') + ':' + (line || '');
    if (seen.has(key) || sent >= MAX) return;
    seen.add(key); sent++;
    const sala = new URLSearchParams(location.search).get('sala');
    track('erro', {
      sala, tipo_erro: kind, msg,
      arquivo: src ? String(src).replace(location.origin, '') : null, linha: line || null, coluna: col || null,
      pilha: stack ? String(stack).slice(0, 800) : null,
      tela: document.body && document.body.dataset.view || null,
      navegador: navigator.userAgent.slice(0, 200),
      app: matchMedia('(display-mode: standalone)').matches,
    });
  } catch (e) {}
}

window.addEventListener('error', e => {
  if (!e.error && e.target && e.target !== window) return; // falha ao carregar imagem/áudio: ignora
  report('erro', e.message, e.filename, e.lineno, e.colno, e.error && e.error.stack);
});
window.addEventListener('unhandledrejection', e => {
  const r = e.reason || {};
  report('promessa', r.message || String(r), null, null, null, r.stack);
});
