let catalogNumberSequence = 0;
function catalogRow(item = {}) {
  const tr = document.createElement('tr');
  tr.dataset.id = item.id_catalogo || '';
  for (const [key, placeholder, type] of [
    ['no_elemento', 'Ej. 12', 'text'],
    ['elemento', 'Descripción del elemento', 'text'],
    ['diametro_nominal_pulg', 'D nominal', 'number'],
    ['especificacion_material', 'Espec. de material', 'text']
  ]) {
    const td = document.createElement('td'),
      input = document.createElement('input');
    input.dataset.field = key;
    input.type = type;
    input.placeholder = placeholder;
    if (type === 'number') input.step = '0.001';
    input.value = item[key] ?? '';
    td.appendChild(input);
    if (key === 'no_elemento') {
      input.inputMode = 'numeric';input.maxLength = 50;
      if (item.id_catalogo) input.dataset.originalNo = String(item.no_elemento ?? '');
      input.dataset.lastNo = String(item.no_elemento ?? '');
      const error = document.createElement('small');error.className = 'catalog-number-error';
      error.id = 'catalog-number-' + (++catalogNumberSequence);input.setAttribute('aria-describedby',error.id);
      error.setAttribute('aria-live','polite');error.dataset.numberError = '1';td.append(error);
      anchorElementNumber(input,item.id_catalogo ? item.no_elemento : undefined);
    }
    tr.appendChild(td);
  }
  const action = document.createElement('td'),
    del = document.createElement('button');
  del.className = 'row-delete';
  del.innerHTML = iconMarkup('trash');
  del.setAttribute('aria-label','Eliminar elemento');
  del.title = 'Eliminar del catálogo';
  del.addEventListener('click', () => {
    tr.remove();
    updateCatalogCount();
    scheduleCatalogSave();
  });
  action.appendChild(del);
  tr.appendChild(action);
  return tr;
}
function updateCatalogCount() {
  const n = $$('#catalogTable tbody tr').length;
  $('#catalogCount').textContent = `${n} elemento${n === 1 ? '' : 's'}`;
}
let catalogSaveTimer = null;
function scheduleCatalogSave() {
  if (!canEditReport()) return;
  clearTimeout(catalogSaveTimer);
  catalogSaveTimer = setTimeout(() => {
    const rows = $$('#catalogTable tbody tr');
    const hasIncomplete = rows.some(tr => {
      const vals = ['no_elemento', 'elemento'].map(
        k => tr.querySelector(`[data-field="${k}"]`)?.value.trim() || ''
      );
      if (isEmptyElementNumber(tr.querySelector('[data-field="no_elemento"]'))) vals[0] = '';
      return (vals[0] || vals[1]) && !(vals[0] && vals[1]);
    });
    if (!hasIncomplete) $('#catalogSave')?.click();
  }, 1200);
}
$('#catalogTable')?.addEventListener('input', e => {
  if (e.target.matches('[data-field]')) {
    const number = e.target.closest('tr').querySelector('[data-field="no_elemento"]');
    if (isEmptyElementNumber(number)) validateElementNumber(number);
    scheduleCatalogSave();
  }
});
$('#catalogTable')?.addEventListener('keydown', e => {
  const input = e.target.closest('input[data-field]');
  if (!input || e.key !== 'Enter') return;
  e.preventDefault();
  const tr = input.closest('tr');
  const rows = [...$('#catalogTable tbody').children].filter(row => !row.hidden);
  const idx = rows.indexOf(tr);
  if (idx === rows.length - 1) {
    const fresh = catalogRow();
    $('#catalogTable tbody').appendChild(fresh);
    updateCatalogCount();
    const same = fresh.querySelector(`[data-field="${input.dataset.field}"]`);
    (same || fresh.querySelector('input'))?.focus();
  } else {
    const next = rows[idx + 1]?.querySelector(
      `[data-field="${input.dataset.field}"]`
    );
    next?.focus();
  }
});
async function loadB313Catalog() {
  $('#catalogPrefixStatus').textContent = '';
  if (!currentReportId) {
    b313CatalogCache = [];
    $('#catalogTable tbody').replaceChildren();
    updateCatalogCount();
    return;
  }
  const requestedId = currentReportId,
    revision = editorRevision;
  try {
    const loaded = await window.inimec.listReportB313Catalog(requestedId);
    if (currentReportId !== requestedId || revision !== editorRevision) return;
    catalogNumberChanges = new Map();
    b313CatalogCache = loaded;
    const body = $('#catalogTable tbody');
    body.replaceChildren();
    b313CatalogCache.forEach(r => body.appendChild(catalogRow(r)));
    if (catalogPrefixEnabled() && canEditReport()) {
      if (normalizeCatalogNumbers(true,true)) {
        b313CatalogCache = loaded.map((row,index)=>({...row,no_elemento:storedElementNumber(catalogNumberCells()[index])}));
        syncCatalogCalculationNumbers();
        $('#catalogPrefixStatus').textContent = '';
      } else $('#catalogPrefixStatus').textContent = 'No se aplicó el prefijo. Revisa los números señalados.';
    }
    updateCatalogCount();
  } catch (e) {
    toast(
      'No se pudo cargar el catálogo. ' + e.message,
      true
    );
  }
}
$('#catalogAdd')?.addEventListener('click', () => {
  const tr = catalogRow();
  $('#catalogTable tbody').appendChild(tr);
  updateCatalogCount();
  const code = tr.querySelector('input[data-field="no_elemento"]');
  code.focus();
  code.setSelectionRange(code.value.length, code.value.length);
});
$('#catalogReload')?.addEventListener('click', loadB313Catalog);
async function saveB313CatalogAndContinue() {
  if (!canEditReport()) return false;
  const revision = editorRevision;
  if (!normalizeCatalogNumbers(catalogPrefixEnabled(),true)) return false;
  syncCatalogCalculationNumbers();
  const rows = $$('#catalogTable tbody tr')
    .map(tr => ({
      id_catalogo: tr.dataset.id || null,
      no_elemento: isEmptyElementNumber(tr.querySelector('[data-field="no_elemento"]')) ? '' : storedElementNumber(tr.querySelector('[data-field="no_elemento"]')),
      elemento: tr.querySelector('[data-field="elemento"]').value.trim(),
      diametro_nominal_pulg: tr.querySelector(
        '[data-field="diametro_nominal_pulg"]'
      ).value,
      especificacion_material: tr
        .querySelector('[data-field="especificacion_material"]')
        .value.trim()
    }))
    .filter(
      r =>
        r.no_elemento ||
        r.elemento ||
        r.diametro_nominal_pulg !== '' ||
        r.especificacion_material
    );
  if (!currentReportId) {
    toast('Guarda primero los datos generales.', true);
    return false;
  }
  if (!rows.length) {
    toast('Agrega al menos un elemento al catálogo.', true);
    return false;
  }
  if (rows.some(r => !r.no_elemento || !r.elemento)) {
    toast('Completa el número y la descripción de cada elemento.', true);
    return false;
  }
  const names = rows.map(r => r.no_elemento.toLowerCase());
  if (new Set(names).size !== names.length) {
    toast('No se permiten números de elemento repetidos.', true);
    return false;
  }
  try {
    const saved = await window.inimec.saveReportB313Catalog({
      reportId: currentReportId,
      rows
    });
    if (revision !== editorRevision) return false;
    b313CatalogCache = saved;
    if (catalogNumberChanges.size && $$('#b313Rows tr').length) await saveB313DraftToDatabase();
    if (revision !== editorRevision) return false;
    const byNo = new Map(
      saved.map(r => [ElementInputs.displayNumber(r.no_elemento).toLowerCase(), r])
    );
    $$('#catalogTable tbody tr').forEach(tr => {
      const no = tr
        .querySelector('[data-field="no_elemento"]')
        ?.value.trim()
        .toLowerCase();
      const found = byNo.get(no);
      if (found) {
        tr.dataset.id = found.id_catalogo;
        const input = tr.querySelector('[data-field="no_elemento"]');
        input.dataset.originalNo = found.no_elemento;input.dataset.storedNo = found.no_elemento;input.dataset.numberEdited = '0';
      }
    });
    return true;
  } catch (e) {
    toast(e.message || 'No se pudo guardar el catálogo.', true);
    return false;
  }
}
$('#catalogSave')?.addEventListener('click', async () => {
  if (await saveB313CatalogAndContinue()) toast('Catálogo guardado.');
});

function findCatalogElement(no) {
  return b313CatalogCache.find(
    x =>
      ElementInputs.numberKey(x.no_elemento) === ElementInputs.numberKey(no)
  );
}
async function suggestB313Diameter(input, nps, force = false) {
  if (!nps) return;
  const row = input.closest('tr'),
    od = row?.querySelector('input[data-key="od"]');
  if (!od || (!force && od.dataset.manual === '1')) return;
  try {
    const result = await window.inimec.getB313Diameter(nps);
    if (result && result.diametro_exterior_pulg != null) {
      od.value = result.diametro_exterior_pulg;
      od.dataset.autoValue = String(result.diametro_exterior_pulg);
      calculateB313();
    }
  } catch (e) {
    console.warn('No se pudo consultar diámetro exterior', e);
  }
}
const originalAddB313Row = addB313Row;
addB313Row = function (values = {}) {
  originalAddB313Row(values);
  const tr = $$('#b313Rows tr').at(-1),
    no = tr?.querySelector('input[data-key="no"]'),
    element = tr?.querySelector('input[data-key="elemento"]'),
    nps = tr?.querySelector('input[data-key="nps"]'),
    od = tr?.querySelector('input[data-key="od"]');
  if (no) {
    tr.dataset.catalogLookupNo = no.value.trim().toLowerCase();
    const completeFromCatalog = async () => {
      let typed = no.value.trim();
      if (typed) {
        paintElementNumber(no,typed);typed = no.value;
      }
      // Mover el foco por la hoja no debe volver a aplicar el catálogo y
      // sobrescribir el material o esfuerzo que se editaron en este elemento.
      if (typed.toLowerCase() === tr.dataset.catalogLookupNo) return;
      const found = findCatalogElement(typed);
      if (!found) {
        if (typed && !isEmptyElementNumber(no))
          toast(`No se encontró el No. ${typed} en el catálogo.`, true);
        return;
      }
      tr.dataset.catalogLookupNo = typed.toLowerCase();
      element.value = found.elemento || '';
      nps.value = found.diametro_nominal_pulg ?? '';
      updateNominalThickness(tr);
      const material = tr.querySelector('input[data-key="material"]');
      if (material) {
        material.value = found.especificacion_material || '';
        syncRowAllowableStress(tr, { force: true });
      }
      if (od.dataset.manual !== '1') {
        const npsKey = normalizeNps(nps.value),
          dim = nominalPipeCatalog.find(r => r.nps === npsKey);
        if (dim) {
          od.value = String(dim.od_in);
          od.dataset.autoValue = String(dim.od_in);
        }
        await suggestB313Diameter(no, nps.value, true);
      }
      recommendNominalFromInspection(tr);
      calculateB313();
    };
    no.addEventListener('change', completeFromCatalog);
    no.addEventListener('blur', completeFromCatalog);
  }
  if (od) {
    od.addEventListener('input', () => {
      od.dataset.manual = '1';
    });
  }
  if (nps) {
    nps.addEventListener('change', () => {
      updateNominalThickness(tr);
      suggestB313Diameter(nps, nps.value, false);
    });
  }
  const schedule = tr?.querySelector('select[data-key="schedule"]');
  schedule?.addEventListener('change', () => updateNominalThickness(tr));
};
const previousShowSection = showSection;
showSection = function (name, { retainCatalog = false } = {}) {
  previousShowSection(name);
  if (name === 'catalogo' && !retainCatalog) loadB313Catalog();
  if (
    name === 'b313' &&
    currentReportId &&
    $('#b313Rows').children.length === 0
  ) {
    const revision = editorRevision;
    loadB313Catalog().then(() => {
      if (
        revision !== editorRevision ||
        document.body.dataset.activeSection !== 'b313'
      )
        return;
      if (!$('#b313Rows').children.length)
        b313CatalogCache.forEach(x =>
          addB313Row({
            no: x.no_elemento,
            elemento: x.elemento,
            nps: x.diametro_nominal_pulg,
            material: x.especificacion_material || ''
          })
        );
      if ($('#b313Rows').children.length) calculateB313();
    });
  }
};

$('#b313Undo')?.addEventListener('click', undoB313Delete);
document.addEventListener('keydown', e => {
  if (
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === 'z' &&
    b313UndoStack.length
  ) {
    const active = document.activeElement;
    const isTextEdit =
      active && active.matches('input,textarea,[contenteditable="true"]');
    if (!isTextEdit || active.dataset.key === 'no') {
      e.preventDefault();
      undoB313Delete();
    }
  }
});

$('#continueB313')?.addEventListener('click', async () => {
  const revision = editorRevision;
  if (!currentReportId) {
    toast('Guarda primero el reporte.', true);
    showSection('generales');
    return;
  }
  if (!(await saveB313CatalogAndContinue())) return;
  await loadB313Catalog();
  if (revision !== editorRevision) return;
  const body = $('#b313Rows');
  if (!body.children.length) {
    b313CatalogCache.forEach(x =>
      addB313Row({
        no: x.no_elemento,
        elemento: x.elemento,
        nps: x.diametro_nominal_pulg,
        material: x.especificacion_material || ''
      })
    );
  }
  showSection('b313');
  if (body.children.length) calculateB313();
});
