const globalLevelFields = ['previous','technique'];
let levelValues;
function resetLevelValues(values) {
  const all = Object.fromEntries(globalLevelFields.map(key=>[key,values?.all?.[key] ?? ElementInputs.defaults[key]]));
  const modes = {
    previous: values?.modes?.previous ?? all.previous === 'NE',
    technique: values?.modes?.technique ?? ['ME','HR'].includes(all.technique)
  };
  for (const key of globalLevelFields) {
    if (!modes[key] && !Number.isFinite(Number(all[key]))) all[key] = '';
  }
  if (modes.previous) all.previous = 'NE';
  if (modes.technique && !['ME','HR'].includes(all.technique)) all.technique = 'ME';
  levelValues = {all,modes,levels:{}};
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
    for (const key of ['previous','technique']) {
      const old = draft.levelValues?.all?.[key];
      const presets = key === 'previous' ? ['NE'] : ['ME','HR'];
      if (!ElementInputs.manual(copy,key) && old != null && !presets.includes(String(old)) && !Number.isFinite(Number(old))) {
        copy[key] = old;copy[ElementInputs.flags[key]] = true;
      }
    }
    if (!ElementInputs.manual(row,'nivel') && draft.levelValues?.all?.nivel != null) {
      copy.nivel = draft.levelValues.all.nivel;copy.manualNivel = true;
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
  for (const key of globalLevelFields) $('#b313_global_'+key+'_toggle').checked = levelValues.modes[key];
  const previous = $('#b313_global_previous');
  previous.type = levelValues.modes.previous ? 'text' : 'number';previous.step = 'any';
  previous.readOnly = levelValues.modes.previous;
  if (force || document.activeElement !== previous) previous.value = levelValues.all.previous;
  const select = $('#b313_global_technique'), number = $('#b313_global_technique_number');
  select.hidden = !levelValues.modes.technique;number.hidden = levelValues.modes.technique;
  if (levelValues.modes.technique) select.value = levelValues.all.technique;
  else if (force || document.activeElement !== number) number.value = levelValues.all.technique;
}
function syncLevelTechnique(tr, changed = false) {
  const nivel = tr.querySelector('[data-key="nivel"]');
  const technique = tr.querySelector('[data-key="technique"]')?.value;
  const before = tr.dataset.levelTechnique;
  if (tr.dataset.manualNivel !== '1') {
    if (technique === 'HR') nivel.value = 'HR';
    else if (before === 'HR' || (technique === 'ME' && (changed || (before !== undefined && before !== technique)))) nivel.value = '';
  }
  nivel.readOnly = false;
  tr.dataset.levelTechnique = technique;
}
function preserveLevelRows(key) {
  for (const tr of $$('#b313Rows tr')) {
    tr.dataset[ElementInputs.flags[key]] = '1';
    if (key === 'technique') tr.dataset.manualNivel = '1';
  }
}
function syncLevelRow(tr, techniqueChanged = false) {
  const row = {nivel:tr.querySelector('[data-key="nivel"]')?.value,...levelRowFlags(tr)};
  for (const key of globalLevelFields) {
    const flag = ElementInputs.flags[key];
    const input = tr.querySelector(`[data-key="${key}"]`);
    if (!input) continue;
    const manual = tr.dataset[flag] === '1';
    if (!manual) input.value = ElementInputs.effective(row,levelValues,key);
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
  syncLevelTechnique(tr,techniqueChanged);
}
function markLevelValueManual(tr,key) {
  if (ElementInputs.flags[key]) tr.dataset[ElementInputs.flags[key]] = '1';
  if (ElementInputs.flags[key]) syncLevelRow(tr,key === 'technique');
}
function updateLevelRows(techniqueChanged = false) {
  for (const tr of $$('#b313Rows tr')) syncLevelRow(tr,techniqueChanged && tr.dataset.manualTechnique !== '1');
  refreshNominalRecommendations();calculateB313();scheduleB313Save();
}
for (const key of globalLevelFields) {
  $('#b313_global_'+key+'_toggle').addEventListener('change',event=>{
    if (!canEditReport()) return;
    preserveLevelRows(key);
    levelValues.modes[key] = event.target.checked;
    levelValues.all[key] = event.target.checked ? (key === 'previous' ? 'NE' : 'ME') : '';
    paintLevelFields(true);updateLevelRows(key === 'technique');
  });
  const update = event => {
    if (!canEditReport()) return;
    if (key === 'previous' && levelValues.modes.previous) return;
    preserveLevelRows(key);
    levelValues.all[key] = event.target.value;
    updateLevelRows(key === 'technique');
  };
  if (key === 'previous') $('#b313_global_previous').addEventListener('input',update);
  else {
    $('#b313_global_technique').addEventListener('change',update);
    $('#b313_global_technique_number').addEventListener('input',update);
  }
}
resetLevelValues();
$('#b313Rows').addEventListener('click',event => {
  const button = event.target.closest('[data-reset-global]');
  if (!button || !canEditReport()) return;
  const tr = button.closest('tr');
  tr.dataset[ElementInputs.flags[button.dataset.resetGlobal]] = '0';
  syncLevelRow(tr,button.dataset.resetGlobal === 'technique');recommendNominalFromInspection(tr);calculateB313(tr);scheduleB313Save();
});
