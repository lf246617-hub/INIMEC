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
  const inputs = catalogNumberCells().filter(input => !skipBlank || [...input.closest('tr').querySelectorAll('[data-field]')].some(field=>field.value.trim() && !(field.dataset.field === 'no_elemento' && isEmptyElementNumber(field))));
  const result = ElementInputs.numbers(inputs.map(input => ({value:applyAll ? input.value : storedElementNumber(input),original:input.dataset.originalNo})),applyAll,currentElementPrefix());
  for (const [index,input] of inputs.entries()) showCatalogNumberError(input,result.errors[index] || '');
  if (Object.keys(result.errors).length) return false;
  for (const [index,input] of inputs.entries()) {
    const before = input.dataset.lastNo;
    const value = result.values[index];
    paintElementNumber(input,value,value !== input.dataset.storedNo,applyAll ? currentElementPrefix() : undefined);
    if (before && before !== value) rememberCatalogRename(before,value);
    input.dataset.lastNo = value;
  }
  sheetFilters.get('catalogo')?.refresh();
  return true;
}
function syncCatalogCalculationNumbers() {
  for (const input of $$('#b313Rows [data-key="no"]')) {
    const source = catalogNumberChanges.has(storedElementNumber(input)) ? storedElementNumber(input) : input.value;
    if (!catalogNumberChanges.has(source)) continue;
    paintElementNumber(input,catalogNumberChanges.get(source),true,ElementInputs.prefixOf(catalogNumberChanges.get(source)) || currentElementPrefix());
    input.closest('tr').dataset.catalogLookupNo = input.value.toLowerCase();
  }
  sortElementsNumerically();updateB313Visibility();
}
function normalizeCalculationNumberPrefix(apply = false) {
  const changes = [];
  for (const input of $$('#b313Rows [data-key="no"]')) {
    if (isEmptyElementNumber(input)) continue;
    try {changes.push([input,ElementInputs.number(storedElementNumber(input),currentElementPrefix())]);}
    catch (error) {
      input.setCustomValidity(error.message);input.setAttribute('aria-invalid','true');
      input.closest('td').querySelector('[data-number-error]').textContent = error.message;
      return false;
    }
  }
  if (apply) for (const [input,value] of changes) {
    paintElementNumber(input,value,value !== storedElementNumber(input),currentElementPrefix());
    input.closest('tr').dataset.catalogLookupNo = input.value.toLowerCase();
    validateElementNumber(input);
  }
  return true;
}
try {$('#catalogPrefixAll').checked = JSON.parse(localStorage.getItem('inimec_settings') || '{}').catalogPrefixAll === true;} catch {}
$('#catalogPrefixAll').addEventListener('change', () => {
  if (!canEditReport()) return;
  if (catalogPrefixEnabled() && (!normalizeCalculationNumberPrefix() || !normalizeCatalogNumbers(true,true))) {
    $('#catalogPrefixAll').checked = false;
    $('#catalogPrefixStatus').textContent = 'Revisa los números señalados antes de aplicar el prefijo a todos.';
    return;
  }
  localStorage.setItem('inimec_settings',JSON.stringify({...readSettings(),catalogPrefixAll:catalogPrefixEnabled()}));
  $('#catalogPrefixStatus').textContent = '';
  syncCatalogCalculationNumbers();
  if (catalogPrefixEnabled()) normalizeCalculationNumberPrefix(true);
  scheduleCatalogSave();
  if ($('#b313Rows').children.length) scheduleB313Save();
});
$('#catalogTable').addEventListener('focusout',event => {
  const input = event.target.closest('[data-field="no_elemento"]');
  if (!input || !canEditReport()) return;
  if (![...input.closest('tr').querySelectorAll('[data-field]')].some(field=>field.value.trim() && !(field.dataset.field === 'no_elemento' && isEmptyElementNumber(field)))) return;
  normalizeCatalogNumbers(catalogPrefixEnabled(),true);
  syncCatalogCalculationNumbers();scheduleCatalogSave();
});
