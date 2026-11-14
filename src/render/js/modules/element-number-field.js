function currentElementPrefix() {
  try {return ElementInputs.validatePrefix(JSON.parse(localStorage.getItem('inimec_settings') || '{}').elementPrefix ?? 'E-');}
  catch {return 'E-';}
}
function isEmptyElementNumber(input) {return !input.value.trim() || input.value.trim() === input.dataset.numberPrefix;}
function refreshElementPrefix() {
  for (const input of $$('[data-anchored-number]')) if (isEmptyElementNumber(input) && input.dataset.storedNo === undefined) paintElementNumber(input,'',false,currentElementPrefix());
  const label = $('#catalogPrefixLabel');
  if (label) label.textContent = `Aplicar prefijo ${currentElementPrefix()} a todos los elementos`;
}
let elementNumberErrorId = 0;
function storedElementNumber(input) {
  if (input.dataset.storedNo !== undefined && input.dataset.numberEdited !== '1') return input.dataset.storedNo;
  return input.value.trim();
}
function paintElementNumber(input, value, edited = false, prefix) {
  if (prefix) input.dataset.numberPrefix = prefix;
  const selected = input.dataset.numberPrefix || currentElementPrefix();
  input.value = ElementInputs.displayNumber(value,selected) || selected;
  if (edited) input.dataset.numberEdited = '1';
}
function validateElementNumber(input) {
  const legacy = input.dataset.storedNo !== undefined && input.dataset.numberEdited !== '1';
  let message = '';
  const blankCatalogRow = input.closest('#catalogTable') && [...input.closest('tr').querySelectorAll('[data-field]')].every(field => !field.value.trim() || (field === input && isEmptyElementNumber(field)));
  if (!legacy && !blankCatalogRow) {
    try {ElementInputs.number(input.value,input.dataset.numberPrefix);} catch (error) {message = error.message;}
  }
  input.setCustomValidity(message);
  input.setAttribute('aria-invalid',String(Boolean(message)));
  input.closest('td')?.querySelector('[data-number-error]')?.replaceChildren(document.createTextNode(message));
  return !message;
}
function anchorElementNumber(input, stored) {
  if (stored !== undefined && stored !== null) input.dataset.storedNo = String(stored);
  input.dataset.numberEdited = '0';
  input.dataset.numberPrefix = ElementInputs.prefixOf(stored) || (stored != null ? 'E-' : currentElementPrefix());
  paintElementNumber(input,input.value);
  if (stored !== undefined && typeof catalogPrefixEnabled === 'function' && catalogPrefixEnabled() && canEditReport()) {
    try {paintElementNumber(input,ElementInputs.number(stored,currentElementPrefix()),true,currentElementPrefix());} catch {}
  }
  input.dataset.anchoredNumber = '1';input.inputMode = 'numeric';
  let error = input.closest('td').querySelector('[data-number-error]');
  if (!error) {
    error = document.createElement('small');error.className = 'catalog-number-error';error.dataset.numberError = '1';
    error.id = 'element-number-error-' + (++elementNumberErrorId);error.setAttribute('aria-live','polite');
    input.closest('td').append(error);
    input.setAttribute('aria-describedby',error.id);
  }
  const prefixLength = () => input.dataset.numberPrefix.length;
  const clamp = () => {
    if (document.activeElement !== input || input.selectionStart === null) return;
    if (input.selectionStart < prefixLength()) input.setSelectionRange(prefixLength(),Math.max(prefixLength(),input.selectionEnd));
  };
  input.addEventListener('focus',()=>input.setSelectionRange(prefixLength(),input.value.length));
  input.addEventListener('click',clamp);
  input.addEventListener('keydown',event => {
    clamp();
    if (event.key === 'Backspace' && input.selectionStart === prefixLength() && input.selectionEnd === prefixLength()) event.preventDefault();
  });
  input.addEventListener('beforeinput',event => {
    if (event.inputType.startsWith('delete')) clamp();
    if (event.inputType === 'deleteContentBackward' && input.selectionStart === prefixLength() && input.selectionEnd === prefixLength()) event.preventDefault();
  });
  input.addEventListener('input',() => {
    const position = input.selectionStart, length = input.value.length;
    paintElementNumber(input,input.value,true);
    if (position !== null) input.setSelectionRange(Math.max(prefixLength(),position + input.value.length - length),Math.max(prefixLength(),position + input.value.length - length));
    validateElementNumber(input);
  },true);
  input.addEventListener('blur',()=>{paintElementNumber(input,input.value);validateElementNumber(input);});
  input.addEventListener('paste',event => {
    if (!canEditReport() || input.disabled || input.readOnly) return;
    const text = event.clipboardData?.getData('text') || '';
    const numbers = ElementInputs.bulkNumbers(text,input.dataset.numberPrefix);
    if (!numbers && /[\t\r\n]/.test(text)) return;
    event.preventDefault();event.stopImmediatePropagation();
    if (numbers) {
      const catalog = Boolean(input.closest('#catalogTable'));
      const inspection = Boolean(input.closest('#elementsTable'));
      const body = input.closest('tbody');
      const rows = [...body.rows];const start = rows.indexOf(input.closest('tr'));
      for (const [offset,number] of numbers.entries()) {
        let row = rows[start + offset];
        if (!row) {
          if (catalog) {row = catalogRow();body.append(row);}
          else if (inspection) {addElementRow();row = [...body.rows].at(-1);}
          else {addB313Row();row = [...body.rows].at(-1);}
          rows.push(row);
        }
        const field = row.querySelector(catalog ? '[data-field="no_elemento"]' : inspection ? '[name="numero_elemento"]' : '[data-key="no"]');
        paintElementNumber(field,number,true);field.dispatchEvent(new Event('input',{bubbles:true}));
      }
      if (catalog) {updateCatalogCount();normalizeCatalogNumbers(catalogPrefixEnabled(),true);scheduleCatalogSave();}
      else if (!inspection) {calculateB313();scheduleB313Save();}
    } else {
      clamp();
      const value = ElementInputs.prefixOf(text) || text.trim().toUpperCase() === input.dataset.numberPrefix ? text : input.value.slice(0,input.selectionStart) + text + input.value.slice(input.selectionEnd);
      paintElementNumber(input,value,true);input.dispatchEvent(new Event('input',{bubbles:true}));
    }
  });
}

function validCalculationNumbers() {
  return $$('#b313Rows [data-key="no"]').map(validateElementNumber).every(Boolean);
}
