/* Iconos INIMEC originales; licencia MIT en ICONS_LICENSE.md. Cuadrícula 24 × 24. */
const AppIcons = Object.freeze({
  folder:'<path d="M3 6h7l2 3h9v12H3Z M3 6V4h7l2 3h9v2"/>',
  document:'<path d="M5 3h10l4 4v14H5Z M15 3v5h4 M8 12h8 M8 16h8"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  chevron:'<path d="m6 9 6 6 6-6"/>',
  sort:'<path d="M8 3v18 m-4-4 4 4 4-4 M16 21V3 m-4 4 4-4 4 4"/>',
  star:'<path d="m12 3 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3L2.9 9.6l6.3-.9Z"/>',
  home:'<path d="m3 10 9-7 9 7v10H3Z M9 20v-7h6v7"/>',
  pen:'<path d="m5 16 11-11 3 3L8 19l-5 2Z M13 21h8"/>',
  users:'<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3 M16 4a4 4 0 0 1 0 8 M18 15a5 5 0 0 1 3 5"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4 M12 17h.01"/>',
  sliders:'<path d="M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="18" r="2"/>',
  eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="eye-slash" d="m3 3 18 18"/>',
  menu:'<path d="M4 6h16 M4 12h16 M4 18h16"/>',
  x:'<path d="m6 6 12 12 M18 6 6 18"/>',
  plus:'<path d="M12 4v16 M4 12h16"/>',
  back:'<path d="m10 5-7 7 7 7 M3 12h18"/>',
  next:'<path d="m14 5 7 7-7 7 M3 12h18"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  download:'<path d="M12 3v12 m-5-5 5 5 5-5 M4 17v4h16v-4"/>',
  trash:'<path d="M4 7h16 M9 7V4h6v3 M6 7l1 14h10l1-14 M10 11v6 M14 11v6"/>'
});
function iconMarkup(name) {
  return `<svg class="app-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${AppIcons[name] || AppIcons.help}</svg>`;
}
for (const placeholder of document.querySelectorAll('[data-icon]')) placeholder.outerHTML = iconMarkup(placeholder.dataset.icon);
