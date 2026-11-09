let formulaEditorLoaded = false;
let formulaSaving = false;
function formulaEditorValues() {
  return Object.fromEntries([...document.querySelectorAll('[data-formula]')].map(input => [input.dataset.formula,input.value.trim()]));
}
function validateFormulaEditor() {
  const values = formulaEditorValues();
  const errors = FormulaEngine.validate(values);
  for (const input of document.querySelectorAll('[data-formula]')) {
    const message = errors[input.dataset.formula] || '';
    document.getElementById(input.getAttribute('aria-describedby')).textContent = message ? userMessage(message) : '';
    input.setAttribute('aria-invalid', String(Boolean(message)));
  }
  const dirty = FormulaEngine.definitions.some(def => values[def.id] !== FormulaEngine.current.values[def.id]);
  document.getElementById('saveFormulas').disabled = formulaSaving || !dirty || Object.keys(errors).length > 0 || window.inimecUser?.role !== 'ADMIN';
  return {values,errors};
}
function showFormulaEditor() {
  if (formulaEditorLoaded) return;
  const container = document.getElementById('formulaEditors');
  const fragment = document.createDocumentFragment();
  for (const def of FormulaEngine.definitions) {
    const row = document.createElement('div');
    row.className = 'formula-editor';
    const label = document.createElement('label');
    label.htmlFor = `formula-${def.id}`;
    label.textContent = `${def.label} · ${def.unit}`;
    const input = document.createElement('input');
    input.id = label.htmlFor;
    input.dataset.formula = def.id;
    input.value = FormulaEngine.current.values[def.id];
    input.spellcheck = false;
    input.maxLength = 512;
    input.disabled = window.inimecUser?.role !== 'ADMIN';
    input.setAttribute('aria-describedby', `${input.id}-error`);
    const variables = document.createElement('small');
    variables.textContent = `${def.id} = expresión · Variables: ${def.variables.join(', ') || 'ninguna'}`;
    const preview = document.createElement('output');
    preview.className = 'formula-math';
    const paint = () => { preview.textContent = `${def.id} = ${input.value.replace(/\*/g,' × ').replace(/\//g,' ÷ ')}`; };
    paint();
    input.addEventListener('input', paint);
    const error = document.createElement('small');
    error.id = `${input.id}-error`;
    error.className = 'field-error';
    error.setAttribute('aria-live','polite');
    row.append(label,input,preview,variables,error);
    fragment.append(row);
  }
  container.append(fragment);
  formulaEditorLoaded = true;
  document.getElementById('restoreFormulas').disabled = window.inimecUser?.role !== 'ADMIN';
  validateFormulaEditor();
}
function resetFormulaEditor() {
  formulaEditorLoaded = false;
  document.getElementById('formulaEditors').replaceChildren();
  document.getElementById('formulaStatus').textContent = '';
  document.getElementById('formulasSection').open = false;
  document.getElementById('formulaRuntimeStatus').textContent = '';
  document.getElementById('formulaRuntimeStatus').hidden = true;
}
async function initializeFormulas() {
  FormulaEngine.set(await window.inimec.getFormulas());
  resetFormulaEditor();
}
document.getElementById('formulasSection').addEventListener('toggle', event => {
  if (event.currentTarget.open) showFormulaEditor();
});
document.getElementById('formulaEditors').addEventListener('input', validateFormulaEditor);
document.getElementById('saveFormulas').addEventListener('click', async () => {
  const {values,errors} = validateFormulaEditor();
  if (Object.keys(errors).length || formulaSaving) return;
  const generation = sessionGeneration;
  formulaSaving = true;
  validateFormulaEditor();
  try {
    const saved = await window.inimec.saveFormulas(values);
    if (generation !== sessionGeneration) return;
    FormulaEngine.set(saved);
    const header = readTemplateHeader();
    updateTemplateHeader('pressureKg', header.pressureKg);
    updateTemplateHeader('temperatureC', header.temperatureC);
    refreshNominalRecommendations();
    calculateB313();
    showFormulaErrors();
    document.getElementById('formulaStatus').textContent = 'Fórmulas guardadas en este equipo. Los cálculos usan las expresiones guardadas.';
  } catch (error) { document.getElementById('formulaStatus').textContent = userMessage(error); }
  finally {formulaSaving = false; if (generation === sessionGeneration) validateFormulaEditor();}
});
document.getElementById('restoreFormulas').addEventListener('click', () => {
  if (!confirm('¿Restaurar las fórmulas originales en el editor? Pulsa Guardar cambios de fórmulas para aplicarlas.')) return;
  for (const input of document.querySelectorAll('[data-formula]')) {
    input.value = FormulaEngine.defaults[input.dataset.formula];
    input.dispatchEvent(new Event('input', {bubbles:true}));
  }
  document.getElementById('formulaStatus').textContent = 'Valores originales restaurados en el editor. Falta guardar.';
});

function showFormulaErrors() {
  const status = document.getElementById('formulaRuntimeStatus');
  const text = [...new Set(FormulaEngine.current.errors
    .filter(message => !message.includes('Falta un valor numérico válido'))
    .map(userMessage))].join(' · ');
  if (status.textContent !== text) status.textContent = text;
  status.hidden = !text;
}
