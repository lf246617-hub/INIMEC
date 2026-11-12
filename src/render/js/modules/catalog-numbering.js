let catalogNumberChanges = new Map();
function rememberCatalogRename(before, after) {
  for (const [source,target] of catalogNumberChanges) {
    if (target === before) catalogNumberChanges.set(source,after);
    if (catalogNumberChanges.get(source) === source) catalogNumberChanges.delete(source);
  }
  if (before !== after) catalogNumberChanges.set(before,after);
}
function catalogPrefixEnabled() {return $('#catalogPrefixAll').checked;}
function catalogNumberCells() {return $$('#catalogTable [data-field="no_elemento"]');}
function showCatalogNumberError(input, text) {
  input.setCustomValidity(text);
  input.setAttribute('aria-invalid',String(Boolean(text)));
  input.closest('td').querySelector('.catalog-number-error').textContent = text;
}
function normalizeCatalogNumbers(applyAll = catalogPrefixEnabled(), skipBlank = false) {
  const inputs = catalogNumberCells().filter(input => !skipBlank || [...input.closest('tr').querySelectorAll('[data-field]')].some(field=>field.value.trim()));
  const result = ElementInputs.numbers(inputs.map(input => ({value:input.value,original:input.dataset.originalNo})),applyAll);
  for (const [index,input] of inputs.entries()) showCatalogNumberError(input,result.errors[index] || '');
  if (Object.keys(result.errors).length) return false;
  for (const [index,input] of inputs.entries()) {
    const before = input.dataset.lastNo;
    input.value = result.values[index];
    if (before && before !== input.value) rememberCatalogRename(before,input.value);
    input.dataset.lastNo = input.value;
  }
  sheetFilters.get('catalogo')?.refresh();
  return true;
}
function syncCatalogCalculationNumbers() {
  for (const input of $$('#b313Rows [data-key="no"]')) {
    if (!catalogNumberChanges.has(input.value)) continue;
    input.value = catalogNumberChanges.get(input.value);
    input.closest('tr').dataset.catalogLookupNo = input.value.toLowerCase();
  }
  sortElementsNumerically();updateB313Visibility();
}
try {$('#catalogPrefixAll').checked = JSON.parse(localStorage.getItem('inimec_settings') || '{}').catalogPrefixAll === true;} catch {}
$('#catalogPrefixAll').addEventListener('change', () => {
  if (!canEditReport()) return;
  if (catalogPrefixEnabled() && !normalizeCatalogNumbers(true,true)) {
    $('#catalogPrefixAll').checked = false;
    $('#catalogPrefixStatus').textContent = 'Revisa los números señalados antes de aplicar el prefijo a todos.';
    return;
  }
  localStorage.setItem('inimec_settings',JSON.stringify({...readSettings(),catalogPrefixAll:catalogPrefixEnabled()}));
  $('#catalogPrefixStatus').textContent = '';
  syncCatalogCalculationNumbers();scheduleCatalogSave();
});
$('#catalogTable').addEventListener('focusout',event => {
  const input = event.target.closest('[data-field="no_elemento"]');
  if (!input || !canEditReport()) return;
  if (![...input.closest('tr').querySelectorAll('[data-field]')].some(field=>field.value.trim())) return;
  try {
    if (catalogPrefixEnabled() || input.dataset.originalNo === undefined || input.value.trim() !== input.dataset.originalNo.trim() || /^e-/i.test(input.value.trim())) {
      input.value = ElementInputs.number(input.value);
    }
  } catch (error) {showCatalogNumberError(input,error.message);return;}
  normalizeCatalogNumbers(catalogPrefixEnabled(),true);
  syncCatalogCalculationNumbers();scheduleCatalogSave();
});
