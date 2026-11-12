let levelValues = {all:{...ElementInputs.defaults},levels:{}};
function resetLevelValues(values) {
  levelValues = {all:{...ElementInputs.defaults,...(values?.all || {})},levels:{}};
  paintLevelFields(true);
}
function migrateLevelRows(draft) {
  return (draft.rows || []).map(row => {
    const copy = {...row};
    const oldLevel = draft.levelValues?.levels?.[ElementInputs.levelKey(row.nivel)];
    for (const key of ['previous','technique']) {
      if (!ElementInputs.manual(row,key) && oldLevel && Object.hasOwn(oldLevel,key)) {
        copy[key] = oldLevel[key];copy[ElementInputs.flags[key]] = true;
      }
    }
    return copy;
  });
}
function initLevelValueFlags(tr, values) {
  for (const [key,flag] of Object.entries(ElementInputs.flags)) tr.dataset[flag] = ElementInputs.manual(values,key) ? '1' : '0';
}
function levelRowFlags(tr) {
  return Object.fromEntries(Object.values(ElementInputs.flags).map(flag => [flag,tr.dataset[flag] === '1']));
}
function paintLevelFields(force = false) {
  const technique = $('#b313_global_technique');
  const saved = String(levelValues.all.technique ?? 'ME');
  for (const option of [...technique.options]) if (option.dataset.legacy) option.remove();
  if (!['ME','HR'].includes(saved)) {
    const option = new Option(saved ? `${saved} (guardado)` : 'Sin técnica (guardado)',saved);
    option.dataset.legacy = '1';option.disabled = true;technique.add(option);
  }
  for (const key of Object.keys(ElementInputs.flags)) {
    const input = $('#b313_global_'+key);
    if (force || document.activeElement !== input) input.value = levelValues.all[key] ?? '';
  }
}
function syncLevelRow(tr) {
  const row = {nivel:tr.querySelector('[data-key="nivel"]')?.value,...levelRowFlags(tr)};
  for (const [key,flag] of Object.entries(ElementInputs.flags)) {
    const input = tr.querySelector(`[data-key="${key}"]`);
    if (!input) continue;
    const manual = tr.dataset[flag] === '1';
    if (!manual) input.value = ElementInputs.effective(row,levelValues,key);
    if (key === 'nivel') row.nivel = input.value;
    const cell = input.closest('td');
    let reset = cell.querySelector('[data-reset-global]');
    if (!reset) {
      reset = document.createElement('button');reset.type = 'button';reset.className = 'global-override';
      reset.dataset.resetGlobal = key;reset.textContent = 'Manual · Usar global';
      reset.setAttribute('aria-label',`Usar valor global: ${input.getAttribute('aria-label')}`);
      cell.append(reset);
    }
    reset.hidden = !manual;reset.disabled = !canEditReport();
    cell.classList.toggle('has-override',manual);
  }
}
function markLevelValueManual(tr,key) {
  if (ElementInputs.flags[key]) tr.dataset[ElementInputs.flags[key]] = '1';
  if (ElementInputs.flags[key] || key === 'nivel') syncLevelRow(tr);
  if (key === 'nivel') paintLevelFields();
}
for (const key of Object.keys(ElementInputs.flags)) {
  const update = event => {
    if (!canEditReport()) return;
    levelValues.all[key] = event.target.value;
    for (const tr of $$('#b313Rows tr')) syncLevelRow(tr);
    refreshNominalRecommendations();calculateB313();scheduleB313Save();
  };
  $('#b313_global_'+key).addEventListener('input',update);
  $('#b313_global_'+key).addEventListener('change',update);
}
$('#b313Rows').addEventListener('click',event => {
  const button = event.target.closest('[data-reset-global]');
  if (!button || !canEditReport()) return;
  const tr = button.closest('tr');
  tr.dataset[ElementInputs.flags[button.dataset.resetGlobal]] = '0';
  syncLevelRow(tr);recommendNominalFromInspection(tr);calculateB313(tr);scheduleB313Save();
});
