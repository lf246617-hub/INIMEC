let levelValues = {all:{technique:'',previous:''},levels:{}};
function resetLevelValues(values) {
  levelValues = {all:{...(values?.all || {})},levels:{...(values?.levels || {})}};
  $('#b313_global_level').value = '';
  paintLevelFields(true);
}
function initLevelValueFlags(tr, values) {
  for (const [key,flag] of Object.entries(ElementInputs.flags)) tr.dataset[flag] = ElementInputs.manual(values,key) ? '1' : '0';
}
function levelRowFlags(tr) {
  return Object.fromEntries(Object.values(ElementInputs.flags).map(flag => [flag,tr.dataset[flag] === '1']));
}
function paintLevelFields(force = false) {
  const select = $('#b313_global_level'), selected = select.value;
  const keys = new Set([...Object.keys(levelValues.levels),...$$('#b313Rows [data-key="nivel"]').map(input=>ElementInputs.levelKey(input.value)).filter(Boolean)]);
  if (selected) keys.add(selected);
  const signature = JSON.stringify([...keys].sort((a,b)=>a.localeCompare(b,'es',{numeric:true})));
  if (select.dataset.levels !== signature) {
    select.dataset.levels = signature;
    select.replaceChildren(new Option('Todos los niveles',''));
    JSON.parse(signature).forEach(level => select.add(new Option(`Nivel ${level}`,level)));
    select.value = selected;
  }
  for (const key of Object.keys(ElementInputs.flags)) {
    const input = $('#b313_global_'+key);
    if (force || document.activeElement !== input) input.value = ElementInputs.effective({nivel:selected},levelValues,key);
  }
}
function syncLevelRow(tr) {
  const row = {nivel:tr.querySelector('[data-key="nivel"]')?.value,...levelRowFlags(tr)};
  for (const [key,flag] of Object.entries(ElementInputs.flags)) {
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
}
function markLevelValueManual(tr,key) {
  if (ElementInputs.flags[key]) tr.dataset[ElementInputs.flags[key]] = '1';
  if (ElementInputs.flags[key] || key === 'nivel') syncLevelRow(tr);
  if (key === 'nivel') paintLevelFields();
}
$('#b313_global_level').addEventListener('change',paintLevelFields);
for (const key of Object.keys(ElementInputs.flags)) {
  $('#b313_global_'+key).addEventListener('input',event => {
    if (!canEditReport()) return;
    const level = $('#b313_global_level').value;
    if (level && !Object.hasOwn(levelValues.levels,level)) Object.defineProperty(levelValues.levels,level,{value:{},enumerable:true,configurable:true,writable:true});
    const target = level ? levelValues.levels[level] : levelValues.all;
    target[key] = event.target.value;
    for (const tr of $$('#b313Rows tr')) syncLevelRow(tr);
    refreshNominalRecommendations();calculateB313();scheduleB313Save();
  });
}
$('#b313Rows').addEventListener('click',event => {
  const button = event.target.closest('[data-reset-global]');
  if (!button || !canEditReport()) return;
  const tr = button.closest('tr');
  tr.dataset[ElementInputs.flags[button.dataset.resetGlobal]] = '0';
  syncLevelRow(tr);recommendNominalFromInspection(tr);calculateB313(tr);scheduleB313Save();
});
