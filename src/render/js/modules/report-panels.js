(() => {
  const key = 'inimec_report_panels';
  let state = {};
  try {state = JSON.parse(sessionStorage.getItem(key) || '{}') || {};} catch {}
  for (const panel of document.querySelectorAll('details.report-panel')) {
    if (typeof state[panel.id] === 'boolean') panel.open = state[panel.id];
    panel.addEventListener('toggle',() => {
      state[panel.id] = panel.open;
      try {sessionStorage.setItem(key,JSON.stringify(state));} catch {}
    });
  }
  document.addEventListener('invalid',event => {
    if (!event.target.closest('.section.show')) return;
    for (let panel = event.target.closest('details.report-panel'); panel; panel = panel.parentElement.closest('details.report-panel')) panel.open = true;
  },true);
})();
