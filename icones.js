// Ícones próprios do jogo (24×24, traço): habilidades (mesmas chaves do HAB no engine.js), lenda e cobrador.
// Substituem os emojis na carta, nas listas e no livro de regras.
export const ICO = {
  artilheiro: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" class="f"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/>',
  decisivo: '<path d="M7 3.5h10v5a5 5 0 0 1-10 0z"/><path d="M7 5.5H4.2a3 3 0 0 0 3.3 4.4M17 5.5h2.8a3 3 0 0 1-3.3 4.4"/><path d="M12 13.5v3.5M8 20.5h8M9.5 17h5"/>',
  garcom: '<path d="M1.8 12S5.6 5.2 12 5.2 22.2 12 22.2 12 18.4 18.8 12 18.8 1.8 12 1.8 12z"/><circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="1" class="f"/>',
  batedor: '<circle cx="5.5" cy="18" r="3"/><path d="M8.2 15.6C11 7 16.5 4.2 21 7.5" stroke-dasharray="2.2 2.4"/><path d="M17.6 5.6l3.6 1.9-1.6 3.6"/>',
  driblador: '<path d="M4 21c5 0 1.5-6.5 7-8.5S15 5 20 3.5"/><path d="M16.4 3l3.8.4-.9 3.7"/><path d="M5.5 9.5l2 2M14 16.5l2 2" opacity=".55"/>',
  velocista: '<path d="M13.5 2L5 13.5h6.2L10 22l9-12.2h-6.3z"/>',
  cabeceador: '<circle cx="7" cy="5.5" r="3"/><circle cx="14.5" cy="12.5" r="3.6"/><path d="M7.5 22c1.2-3 3.8-4.6 7-4.6s5.6 1.6 7 4.6"/><path d="M9.3 7.6l2 2" opacity=".55"/>',
  motor: '<path d="M1.5 12.5h4.2l2.2-5.6 4.2 11 3.2-8 1.9 2.6h5.3"/>',
  xerife: '<path d="M12 2.5l8 3v6.2c0 5-3.4 8.4-8 9.8-4.6-1.4-8-4.8-8-9.8V5.5z"/><path d="M12 8.2l1.2 2.5 2.7.3-2 1.8.6 2.7L12 14.1l-2.5 1.4.6-2.7-2-1.8 2.7-.3z" class="f"/>',
  paredao: '<rect x="2.5" y="4.5" width="19" height="15" rx="1"/><path d="M2.5 9.5h19M2.5 14.5h19M9 4.5v5M15 4.5v5M6 9.5v5M12 9.5v5M18 9.5v5M9 14.5v5M15 14.5v5"/>',
  lider: '<path d="M2.5 7.5c6.3-2 12.7-2 19 0v9c-6.3-2-12.7-2-19 0z"/><path d="M14.6 10a2.9 2.9 0 1 0 0 4"/>',
  lenda: '<path d="M3 8.5l4.3 3.8L12 5l4.7 7.3L21 8.5l-1.8 10H4.8z"/><path d="M5 21h14"/>',
  penalti: '<circle cx="12" cy="15" r="5.5"/><path d="M12 11.4l2.4 1.8-.9 2.9h-3l-.9-2.9z" class="f"/><path d="M4 3.5h16v4" opacity=".55"/>',
};
export const ico = (k, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICO[k] || ''}</svg>`;
