function num(id) {
  const v = Number(document.getElementById(id)?.value);
  return Number.isFinite(v) ? v : 0;
}
function readPressureField(id) {
  const text = document.getElementById(id)?.value.trim() || '';
  return text === '' ? NaN : Number(text);
}
function readPressurePsi() {
  const field = document.getElementById('b313_pressure_psi');
  if (!field?.value) return NaN;
  // El redondeo es visual: cálculo y borrador conservan el valor preciso.
  return field.dataset.pressureDisplay === field.value
    ? Number(field.dataset.pressureValue)
    : Number(field.value);
}
function displayPressurePsi(value) {
  const field = document.getElementById('b313_pressure_psi');
  const precise = value === '' || value == null ? NaN : Number(value);
  field.value = Number.isFinite(precise) ? precise.toFixed(2) : '';
  field.dataset.pressureValue = Number.isFinite(precise) ? String(precise) : '';
  field.dataset.pressureDisplay = field.value;
}
function syncRowAllowableStress(tr, { force = false } = {}) {
  const input = tr?.querySelector('[data-key="smys"]');
  const material = tr?.querySelector('[data-key="material"]');
  if (!input || !material) return;
  const auto = allowableStressByMaterial(material.value);
  if (force) {
    delete tr.dataset.manualS;
  }
  if (tr.dataset.manualS === '1') return;
  input.value = auto === null ? '' : String(auto);
  input.placeholder = auto === null ? 'Ingresar S (psi)' : 'S automático';
  input.title =
    auto === null
      ? 'Material sin valor predefinido: ingresar el esfuerzo permisible correspondiente.'
      : 'S sugerido automáticamente según la especificación del elemento (editable).';
}
// Los datos generales son valores iniciales; una edición de fila tiene prioridad.
const b313RowParameters = {
  e: { general: 'b313_e_default', manual: 'manualE' },
  previousYear: { general: 'b313_prev_date', manual: 'manualPreviousYear' },
  buildYear: { general: 'b313_build_date', manual: 'manualBuildYear' }
};
function markRowParameterManual(tr, key) {
  const parameter = b313RowParameters[key];
  if (parameter) tr.dataset[parameter.manual] = '1';
}
function rowParameterFlags(tr) {
  return Object.fromEntries(
    Object.values(b313RowParameters).map(({ manual }) => [
      manual,
      tr.dataset[manual] === '1'
    ])
  );
}
const b313UndoStack = [];
function snapshotB313Row(tr) {
  return {
    ...Object.fromEntries(
      [...tr.querySelectorAll('[data-key]')].map(i => [i.dataset.key, i.value])
    ),
    manualVerdict: tr.dataset.manualVerdict === '1',
    manualS: tr.dataset.manualS === '1',
    manualStruct: tr.dataset.manualStruct === '1',
    ...rowParameterFlags(tr)
  };
}
function deleteB313Row(tr) {
  if (!tr) return;
  b313UndoStack.push({
    index: [...$('#b313Rows').children].indexOf(tr),
    values: snapshotB313Row(tr)
  });
  tr.remove();
  updateB313Count();
  calculateB313();
}
function undoB313Delete() {
  const item = b313UndoStack.pop();
  if (!item) return false;
  const before = $('#b313Rows').children[item.index];
  const temp = document.createElement('tbody');
  addB313Row(item.values);
  const restored = $('#b313Rows').lastElementChild;
  if (before && before !== restored)
    $('#b313Rows').insertBefore(restored, before);
  calculateB313();
  toast('Se restauró el último elemento eliminado.');
  return true;
}
let nominalMenuSequence = 0;
function closeNominalMenus(returnFocus = false) {
  document
    .querySelectorAll('[data-nominal-preset]:popover-open')
    .forEach(panel => {
      panel.hidePopover();
      const toggle = panel.parentElement.querySelector('.b313-nominal-toggle');
      toggle?.setAttribute('aria-expanded', 'false');
      if (returnFocus) toggle?.focus({ preventScroll: true });
    });
}
function positionNominalMenu(panel, anchor) {
  const rect = anchor.getBoundingClientRect();
  const width = Math.min(Math.max(320, rect.width), window.innerWidth - 16);
  const maxHeight = Math.min(360, window.innerHeight - 16);
  panel.style.width = `${width}px`;
  panel.style.maxHeight = `${maxHeight}px`;
  panel.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`;
  const height = Math.min(panel.scrollHeight, maxHeight);
  panel.style.top = `${rect.bottom + height + 4 < window.innerHeight - 8 ? rect.bottom + 4 : Math.max(8, rect.top - height - 4)}px`;
}
function syncStructuralControl(tr, structural) {
  const input = tr.querySelector('input[data-key="struct"]');
  const toggle = tr.querySelector('.b313-struct-toggle');
  if (!input || !toggle) return;
  const manual = tr.dataset.manualStruct === '1';
  const readOnly = !manual;
  if (input.readOnly !== readOnly) input.readOnly = readOnly;
  input.dataset.structSource = manual ? 'manual' : 'table';
  toggle.textContent = manual ? 'Manual' : 'Auto';
  toggle.setAttribute('aria-pressed', String(manual));
  toggle.setAttribute(
    'aria-label',
    manual
      ? 'Volver al espesor estructural de la tabla'
      : 'Personalizar espesor estructural manualmente'
  );
  toggle.title = manual
    ? 'Volver al valor automático de la tabla D.2a'
    : 'Usar un espesor estructural manual para este elemento';
  input.placeholder = manual ? 'Manual (in)' : 'Automático';
  const invalid =
    manual &&
    (!Number.isFinite(Number(input.value)) ||
      Number(input.value) <= 0 ||
      input.value === '');
  if (invalid) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
  input.title = manual
    ? invalid
      ? 'Introduce un espesor manual mayor que cero, en pulgadas.'
      : 'Espesor estructural manual de este elemento, en pulgadas.'
    : structural?.reason ||
      `Table D.2a · acero al carbono a 400 °F (205 °C).${structural?.pressureClass ? ' Clase seleccionada: ' + structural.pressureClass + ' kg/cm².' : ''}`;
}
function setStructuralMode(tr, manual) {
  tr.dataset.manualStruct = manual ? '1' : '0';
  calculateB313();
  const input = tr.querySelector('input[data-key="struct"]');
  input?.focus({ preventScroll: true });
  if (manual) input?.select();
}
function addB313Row(values = {}) {
  const tr = document.createElement('tr');
  if (values.manualStruct === true || values.manualStruct === '1')
    tr.dataset.manualStruct = '1';
  for (const [key, { manual }] of Object.entries(b313RowParameters)) {
    const explicit = Object.hasOwn(values, manual)
      ? values[manual] === true || values[manual] === '1'
      : Object.hasOwn(values, key);
    if (explicit) tr.dataset[manual] = '1';
  }
  if (
    values.manualS === true ||
    values.manualS === '1' ||
    (values.smys !== undefined &&
      values.smys !== null &&
      values.smys !== '' &&
      Number(values.smys) !== allowableStressByMaterial(values.material))
  )
    tr.dataset.manualS = '1';
  b313Fields.forEach(([key, label, type]) => {
    const td = document.createElement('td');
    td.dataset.column = key;
    if (key === 'verdictInput') {
      td.dataset.result = 'verdict';
      td.className = 'verdict-cell';
      const select = document.createElement('select');
      select.dataset.key = 'verdict';
      select.setAttribute('aria-label', 'DICTAMEN');
      select.className = 'verdict-select';
      [
        ['PENDIENTE', 'PENDIENTE'],
        ['CUMPLE', 'CUMPLE'],
        ['NO CUMPLE', 'NO CUMPLE']
      ].forEach(([value, label]) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = label;
        select.appendChild(option);
      });
      select.value = ['NO CUMPLE', 'CUMPLE', 'PENDIENTE'].includes(
        values.verdict
      )
        ? values.verdict
        : 'PENDIENTE';
      if (values.manualVerdict === true || values.manualVerdict === '1')
        tr.dataset.manualVerdict = '1';
      select.addEventListener('change', () => {
        tr.dataset.manualVerdict = '1';
        updateVerdictStyle(select);
        calculateB313();
        scheduleB313Save();
      });
      td.appendChild(select);
    } else if (type === 'readonly') {
      td.dataset.result = key.replace('Input', '');
      const output = document.createElement('span');
      output.className = 'b313-cell-value';
      output.textContent = '—';
      td.appendChild(output);
      td.title = 'Resultado calculado automáticamente';
    } else {
      const input = document.createElement('input');
      input.dataset.key = key;
      input.setAttribute('aria-label', label);
      input.type = type === 'select' ? 'text' : type;
      if (type === 'number') input.step = 'any';
      if (key === 'previous') input.placeholder = '';
      if (key === 'struct') {
        input.readOnly = tr.dataset.manualStruct !== '1';
        input.min = '0';
        input.placeholder = input.readOnly ? 'Automático' : 'Manual (in)';
        const wrap = document.createElement('div');
        wrap.className = 'b313-struct-controls';
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'b313-struct-toggle';
        toggle.addEventListener('click', () =>
          setStructuralMode(tr, tr.dataset.manualStruct !== '1')
        );
        wrap.append(input, toggle);
        td.appendChild(wrap);
      }
      if (key === 'initial') {
        input.type = 'text';
        input.inputMode = 'decimal';
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.placeholder = 'Espesor (in)';
        input.title =
          'Escribe un espesor nominal o abre la flecha para consultar todo el catálogo ASME B36.10M-2004.';
        input.value = values[key] ?? '';
        const wrap = document.createElement('div');
        wrap.className = 'b313-nominal-controls';
        const arrow = document.createElement('button');
        arrow.type = 'button';
        arrow.className = 'b313-nominal-toggle';
        arrow.textContent = '▾';
        arrow.title = 'Consultar espesores nominales';
        arrow.setAttribute(
          'aria-label',
          'Mostrar catálogo completo de espesores nominales'
        );
        arrow.setAttribute('aria-expanded', 'false');
        arrow.setAttribute('aria-haspopup', 'dialog');
        const panel = document.createElement('div');
        panel.id = `nominal-menu-${++nominalMenuSequence}`;
        panel.className = 'b313-nominal-menu';
        panel.dataset.nominalPreset = '1';
        panel.setAttribute('popover', 'manual');
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-label', 'Catálogo de espesores nominales');
        arrow.setAttribute('aria-controls', panel.id);
        panel.addEventListener('toggle', event => {
          arrow.setAttribute(
            'aria-expanded',
            String(event.newState === 'open')
          );
        });
        arrow.addEventListener('click', () => {
          const opening = !panel.matches(':popover-open');
          closeNominalMenus();
          if (!opening) return;
          updateNominalThickness(tr, input.value);
          panel.showPopover();
          positionNominalMenu(panel, wrap);
          panel.querySelector('input')?.focus({ preventScroll: true });
        });
        panel.addEventListener('click', event => {
          const option = event.target.closest('[data-nominal-value]');
          if (!option) return;
          input.value = option.dataset.nominalValue;
          input.dataset.nominalSource = 'catalog';
          tr.dataset.manualNominal = '1';
          const od = tr.querySelector('[data-key="od"]');
          if (od) od.value = option.dataset.nominalOd || od.value;
          panel.hidePopover();
          input.focus({ preventScroll: true });
          calculateB313();
        });
        panel.addEventListener('keydown', event => {
          if (event.key === 'Tab') {
            const controls = [...panel.querySelectorAll('input, button')];
            if (!controls.length) return;
            event.preventDefault();
            const current = controls.indexOf(document.activeElement);
            const next =
              (current + (event.shiftKey ? -1 : 1) + controls.length) %
              controls.length;
            controls[next].focus();
            return;
          }
          if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
          const options = [...panel.querySelectorAll('[data-nominal-value]')];
          if (!options.length) return;
          event.preventDefault();
          const index = options.indexOf(document.activeElement);
          const next =
            index < 0
              ? 0
              : (index +
                  (event.key === 'ArrowDown' ? 1 : -1) +
                  options.length) %
                options.length;
          options[next].focus();
        });
        wrap.append(input, arrow, panel);
        td.appendChild(wrap);
        input.addEventListener('input', () => {
          input.value = input.value.replace(/,/g, '.').replace(/[^0-9.]/g, '');
          tr.dataset.manualNominal = '1';
          input.dataset.nominalSource = 'manual';
          calculateB313();
        });
        input.addEventListener('change', () => {
          tr.dataset.manualNominal = '1';
          calculateB313();
        });
      } else {
        const parameter = b313RowParameters[key];
        input.value = Object.hasOwn(values, key)
          ? (values[key] ?? '')
          : parameter
            ? document.getElementById(parameter.general)?.value || ''
            : key === 'no'
              ? 'E-'
              : '';
        if (key === 'previousYear' || key === 'buildYear') {
          input.min = '1900';
          input.max = '2100';
          input.step = '1';
          input.placeholder = 'AAAA';
        }
        if (key === 'no') input.placeholder = 'E-001';
        input.addEventListener('input', () => {
          if (key === 'smys') tr.dataset.manualS = '1';
          if (key === 'material') syncRowAllowableStress(tr, { force: true });
          markRowParameterManual(tr, key);
          if (key === 'nps') {
            tr.dataset.manualNominal = '';
            updateNominalThickness(tr);
            recommendNominalFromInspection(tr);
          } else if (key === 'average') {
            tr.dataset.manualNominal = '';
            recommendNominalFromInspection(tr);
          }
          if (key === 'no') sortElementsNumerically();
          calculateB313(['previousYear', 'buildYear'].includes(key) ? tr : null);
          scheduleB313Save();
        });
        input.addEventListener('change', () => {
          if (key === 'smys') tr.dataset.manualS = '1';
          if (key === 'material') syncRowAllowableStress(tr, { force: true });
          markRowParameterManual(tr, key);
          if (key === 'nps') {
            tr.dataset.manualNominal = '';
            updateNominalThickness(tr);
            recommendNominalFromInspection(tr);
          } else if (key === 'average') {
            tr.dataset.manualNominal = '';
            recommendNominalFromInspection(tr);
          }
          if (key === 'no') sortElementsNumerically();
          calculateB313(['previousYear', 'buildYear'].includes(key) ? tr : null);
          scheduleB313Save();
        });
      }
      if (key !== 'initial' && key !== 'struct') td.appendChild(input);
    }
    tr.appendChild(td);
  });
  const action = document.createElement('td'),
    del = document.createElement('button');
  del.className = 'row-delete';
  del.textContent = '×';
  del.title = 'Eliminar elemento';
  del.addEventListener('click', () => deleteB313Row(tr));
  const grip = document.createElement('span');
  grip.className = 'b313-drag-handle';
  grip.draggable = false;
  grip.tabIndex = 0;
  grip.textContent = '↕';
  grip.title = 'Orden automático por número de elemento';
  grip.setAttribute('aria-label', 'Orden automático por número');
  action.appendChild(grip);
  action.appendChild(del);
  tr.insertBefore(action, tr.firstChild);
  $('#b313Rows').appendChild(tr);
  sortElementsNumerically();
  syncStructuralControl(tr);
  if (typeof b313RefreshMaterials === 'function') b313RefreshMaterials();
  if (values.smys === undefined || values.smys === null || values.smys === '') {
    syncRowAllowableStress(tr);
  }
  updateNominalThickness(tr, values.initial);
  if (values.average) {
    tr.dataset.manualNominal = '';
    recommendNominalFromInspection(tr);
  }
  updateB313Count();
}
function updateB313Count() {
  $('#b313Count').textContent = `${$('#b313Rows').children.length} elementos`;
  if (typeof updateB313Visibility === 'function') updateB313Visibility();
}
function updateVerdictStyle(select) {
  if (!select) return;
  select.classList.toggle('is-pass', select.value === 'CUMPLE');
  select.classList.toggle('is-fail', select.value === 'NO CUMPLE');
}
function daysBetween(a, b) {
  if (!a || !b) return 0;
  const x = new Date(a + 'T00:00:00'),
    y = new Date(b + 'T00:00:00');
  return (y - x) / 86400000;
}
function fmt(v, n = 4) {
  return Number.isFinite(v) ? v.toFixed(n) : '—';
}
function updateNominalThickness(tr, preferred) {
  if (!tr) return;
  const nps = normalizeNps(tr.querySelector('[data-key="nps"]')?.value);
  const input = tr.querySelector('[data-key="initial"]'),
    panel = tr.querySelector('[data-nominal-preset]');
  if (!input || !panel) return;
  const rows = catalogRowsForNps(nps)
    .slice()
    .sort((a, b) => a.wall_in - b.wall_in);
  const prior = preferred ?? input.value;
  panel.replaceChildren();
  const search = document.createElement('input');
  search.type = 'search';
  search.placeholder = 'Buscar NPS o espesor…';
  search.className = 'b313-nominal-search';
  search.setAttribute('aria-label', 'Buscar espesor nominal');
  panel.appendChild(search);
  const list = document.createElement('div');
  panel.appendChild(list);
  const render = filter => {
    list.replaceChildren();
    const q = String(filter || '')
      .trim()
      .toLowerCase();
    rows
      .filter(r => {
        const label = `NPS ${npsLabel(r.nps)} · ${r.wall_in.toFixed(3)} in · ${r.schedule ? 'Sch ' + r.schedule : ''} ${r.designation || ''}`;
        return (
          !q ||
          label.toLowerCase().includes(q) ||
          r.wall_in.toFixed(3).includes(q)
        );
      })
      .forEach(r => {
        const op = document.createElement('button');
        op.type = 'button';
        op.dataset.nominalValue = String(r.wall_in);
        op.dataset.nominalOd = String(r.od_in);
        op.textContent = `NPS ${npsLabel(r.nps)}  —  ${r.wall_in.toFixed(3)} in${r.schedule ? ' · Sch ' + r.schedule : ''}${r.designation ? ' · ' + r.designation : ''}`;
        op.className = 'b313-nominal-option';
        const selected = String(r.wall_in) === String(prior);
        op.classList.toggle('is-selected', selected);
        op.setAttribute('aria-pressed', String(selected));
        list.appendChild(op);
      });
    if (!list.children.length) {
      const empty = document.createElement('div');
      empty.textContent = 'No se encontraron espesores en el catálogo.';
      empty.className = 'b313-nominal-empty';
      list.appendChild(empty);
    }
  };
  search.addEventListener('input', () => render(search.value));
  render('');
  const selected = rows.find(
    r =>
      String(r.nps) === String(nps) &&
      Math.abs(r.wall_in - Number(prior)) < 0.0005
  );
  const fallback =
    rows.find(
      r =>
        String(r.nps) === String(nps) &&
        (r.schedule === '40' || r.designation === 'STD')
    ) || rows.find(r => String(r.nps) === String(nps));
  if (!input.value && fallback) input.value = String(fallback.wall_in);
  const info = selected || fallback;
  input.title = info
    ? `Espesores compatibles únicamente con D (NPS) ${npsLabel(nps)}, OD ${info.od_in.toFixed(3)} in, según el catálogo cargado ASME B36.10M-2004.`
    : 'Selecciona primero un valor válido en D (NPS, pulg.) para ver los espesores compatibles.';
  const od = tr.querySelector('[data-key="od"]');
  if (
    info &&
    od &&
    (!od.value || Math.abs(Number(od.value) - info.od_in) > 0.0005)
  )
    od.value = String(info.od_in);
}
document.addEventListener('click', event => {
  if (!event.target.closest('.b313-nominal-controls')) closeNominalMenus();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeNominalMenus(true);
});
document.addEventListener(
  'scroll',
  event => {
    if (!event.target.closest?.('.b313-nominal-menu')) closeNominalMenus();
  },
  true
);
window.addEventListener('resize', () => closeNominalMenus());
function recommendNominalFromInspection(tr) {
  if (!tr || tr.dataset.manualNominal === '1') return null;
  const nps = normalizeNps(tr.querySelector('[data-key="nps"]')?.value);
  const current = Number(tr.querySelector('[data-key="average"]')?.value);
  const previousRaw = (tr.querySelector('[data-key="previous"]')?.value || '')
    .trim()
    .toUpperCase();
  const previous = previousRaw === 'NE' ? 'NE' : Number(previousRaw);
  const lastRaw = $('#b313_last_date')?.value || '',
    lastYear = lastRaw ? Number(lastRaw.slice(0, 4)) : NaN,
    buildYearRaw = tr.querySelector('[data-key="buildYear"]')?.value,
    buildYear =
      buildYearRaw === '' || buildYearRaw == null ? NaN : Number(buildYearRaw),
    previousYearRaw = tr.querySelector('[data-key="previousYear"]')?.value,
    previousYear =
      previousYearRaw === '' || previousYearRaw == null
        ? NaN
        : Number(previousYearRaw);
  if (!nps || !Number.isFinite(current) || current <= 0) return null;
  const yearsSinceBuild =
    Number.isFinite(lastYear) &&
    Number.isFinite(buildYear) &&
    lastYear > buildYear
      ? lastYear - buildYear
      : 0;
  const yearsShort = lastYear - previousYear;
  let rate = NaN;
  if (previousRaw === 'NE') rate = 0.00625;
  else if (Number.isFinite(previous) && previous > current && yearsShort > 0)
    rate = (previous - current) / yearsShort;
  const estimatedOriginal = nominalTargetFromCurrent(current);
  const match = chooseNominalCandidate(nps, estimatedOriginal);
  if (!match) return { estimatedOriginal, rate, yearsSinceBuild, match: null };
  const out = tr.querySelector('[data-key="initial"]');
  if (out) {
    out.value = String(match.wall_in);
    out.dataset.nominalSource = 'auto';
    out.title = `Criterio interno: promedio actual ${current.toFixed(4)} + 0.020 in = ${estimatedOriginal.toFixed(4)} in. Siguiente espesor disponible en catálogo ASME B36.10M-2004: ${match.wall_in.toFixed(3)} in. Editable; confirmar contra documentos de diseño.`;
  }
  const od = tr.querySelector('[data-key="od"]');
  if (od) od.value = String(match.od_in);
  tr.dataset.nominalEstimatedOriginal = String(estimatedOriginal);
  tr.dataset.nominalRate = Number.isFinite(rate) ? String(rate) : '';
  tr.dataset.nominalYears = String(yearsSinceBuild);
  return { estimatedOriginal, rate, yearsSinceBuild, match };
}
function refreshNominalRecommendations() {
  $$('#b313Rows tr').forEach(tr => recommendNominalFromInspection(tr));
}

function setResult(tr, key, value, cls = '') {
  const td = tr.querySelector(`[data-result="${key}"]`);
  if (!td) return;
  const focusClasses = ['is-grid-active', 'is-cell-editing'].filter(name =>
    td.classList.contains(name)
  );
  // El dictamen contiene un control editable: textContent eliminaría el selector.
  const verdict =
    key === 'verdict' ? td.querySelector('select[data-key="verdict"]') : null;
  if (verdict) {
    verdict.value = value;
    updateVerdictStyle(verdict);
    td.className = `verdict-cell ${cls}`.trim();
  } else {
    const output =
      td.querySelector('.b313-cell-value') || document.createElement('span');
    output.className = 'b313-cell-value';
    output.textContent = value;
    if (!output.parentNode) td.replaceChildren(output);
    td.className = cls;
  }
  td.classList.add(...focusClasses);
}
// ASME B31.3, ecuación de espesor por presión interna: ver motor de dominio.
const b313ResultCache = new WeakMap();
function calculateB313(targetRow = null) {
  if (!targetRow) sortElementsNumerically();
  const pressure = readPressurePsi(),
    pressureKg = readPressureField('b313_pressure_kg'),
    lastDate = $('#b313_last_date').value,
    buildDate = readPressureField('b313_build_date');
  let rows = [],
    issues = [];
  $$('#b313Rows tr').forEach((tr, idx) => {
    if (targetRow && tr !== targetRow) {
      const cached = b313ResultCache.get(tr);
      if (cached) { rows.push(cached.result); issues.push(...cached.issues); }
      return;
    }
    const issueStart = issues.length;
    const v = {};
    tr.querySelectorAll('input[data-key],select[data-key]').forEach(i => {
      if (i.dataset.key === 'previous') {
        const raw = i.value.trim();
        v.previous =
          raw.toUpperCase() === 'NE' ? 'NE' : raw === '' ? NaN : Number(raw);
      } else
        v[i.dataset.key] =
          i.type === 'number' || ['initial', 'average'].includes(i.dataset.key)
            ? i.value === ''
              ? NaN
              : Number(i.value)
            : i.value;
    });
    for (const key of ['previousYear', 'buildYear']) {
      if (tr.querySelector(`[data-key="${key}"]`).value.trim() === '') delete v[key];
    }
    v.manualStruct = tr.dataset.manualStruct === '1';
    const result = calculateB313Element(v, {
      pressure,
      pressureKg,
      lastDate,
      buildDate,
      previousYear: readPressureField('b313_prev_date'),
      eDefault: num('b313_e_default'),
      w: num('b313_w_default'),
      y: num('b313_y_default')
    });
    const {
      valid,
      e,
      w,
      y,
      struct,
      tb,
      tRequired,
      tAlert,
      vcS,
      vcL,
      vcUsed,
      life,
      pmpo,
      denTb,
      pdenPmpo,
      shortYears,
      longYears,
      lastYear,
      nextDate,
      retireDate,
      computedVerdict
    } = result;
    v.struct = struct;
    const structInput = tr.querySelector('input[data-key="struct"]');
    if (structInput && !v.manualStruct)
      structInput.value = Number.isFinite(struct) ? struct.toFixed(3) : '';
    syncStructuralControl(tr, result.structural);
    if (!Number.isFinite(struct)) {
      issues.push(
        v.manualStruct
          ? `Fila ${idx + 1}: introduce un espesor estructural manual mayor que cero (in).`
          : `Fila ${idx + 1}: no hay espesor estructural en la tabla para el NPS y la presión indicados. Puedes revisar los datos o seleccionar Manual.`
      );
    }
    if (!valid) {
      issues.push(
        `Fila ${idx + 1}: faltan valores válidos de Dext., S, E, espesor actual o presión; los resultados que dependen de ellos quedan pendientes.`
      );
    }
    const verdictSelect = tr.querySelector('select[data-key="verdict"]');
    if (verdictSelect) {
      if (tr.dataset.manualVerdict !== '1')
        verdictSelect.value = computedVerdict;
      updateVerdictStyle(verdictSelect);
    }
    const verdict = verdictSelect?.value || computedVerdict;
    setResult(tr, 'tb', fmt(tb, 3));
    setResult(tr, 'tAlert', fmt(tAlert, 3));
    setResult(tr, 'vcShort', fmt(vcS, 5));
    setResult(tr, 'vcLong', fmt(vcL, 5));
    setResult(tr, 'life', fmt(life, 2));
    setResult(tr, 'nextDate', nextDate);
    setResult(tr, 'retireDate', retireDate);
    setResult(tr, 'pmpoPsi', fmt(pmpo, 2));
    setResult(tr, 'pmpoKg', fmt(pmpo / 14.2233, 2));
    setResult(
      tr,
      'verdict',
      verdict,
      verdict.startsWith('NO')
        ? 'calc-bad'
        : verdict.startsWith('ALERTA')
          ? 'calc-warn'
          : verdict.startsWith('CUMPLE')
            ? 'calc-good'
            : ''
    );
    v.elemento = tr.querySelector('input[data-key="elemento"]')?.value || '';
    rows.push({
      v,
      tb,
      tRequired,
      tAlert,
      vcS,
      vcL,
      vcUsed,
      life,
      pmpo,
      denTb,
      pdenPmpo,
      shortYears,
      longYears,
      lastYear,
      pressure,
      e,
      w,
      y,
      struct,
      nextDate,
      retireDate,
      verdict
    });
    b313ResultCache.set(tr, { result: rows.at(-1), issues: issues.slice(issueStart) });
  });
  const complete = rows.filter(r => Number.isFinite(r.tb));
  $('#b313Summary').innerHTML =
    `<div><small>Elementos calculados</small><strong>${complete.length} / ${rows.length}</strong></div><div><small>No cumplen</small><strong>${rows.filter(r => r.verdict === 'NO CUMPLE').length}</strong></div><div><small>Cumplen</small><strong>${rows.filter(r => r.verdict === 'CUMPLE').length}</strong></div><div><small>Presión de operación</small><strong>${fmt(pressure, 2)} psi</strong></div>` +
    (issues.length ? `<p class="calc-issues">${issues.join('<br>')}</p>` : '');
  return rows;
}
$('#b313Table').addEventListener('paste', e => {
  const text = (e.clipboardData || window.clipboardData).getData('text');
  if (!text || (!text.includes('\t') && !text.includes('\n'))) return;
  const target = e.target.closest('input[data-key]');
  if (!target) return;
  e.preventDefault();
  const matrix = text
    .replace(/\r/g, '')
    .replace(/\n$/, '')
    .split('\n')
    .map(line => line.split('\t'));
  const startKey = target.dataset.key,
    startCol = Math.max(
      0,
      b313Fields.findIndex(f => f[0] === startKey)
    );
  let rowIndex = [...$('#b313Rows').querySelectorAll('tr')].indexOf(
    target.closest('tr')
  );
  matrix.forEach((cells, ri) => {
    let tr = $$('#b313Rows tr')[rowIndex + ri];
    if (!tr) {
      addB313Row();
      tr = $$('#b313Rows tr')[rowIndex + ri];
    }
    const inputs = [...tr.querySelectorAll('[data-key]')];
    cells.forEach((val, ci) => {
      const field = b313Fields[startCol + ci];
      if (!field || field[2] === 'readonly') return;
      const inp = inputs.find(x => x.dataset.key === field[0]);
      if (inp && !inp.readOnly) {
        inp.value = val.trim();
        if (field[0] === 'smys') tr.dataset.manualS = '1';
        if (field[0] === 'material')
          syncRowAllowableStress(tr, { force: true });
        markRowParameterManual(tr, field[0]);
      }
    });
    updateNominalThickness(tr, tr.querySelector('[data-key="initial"]')?.value);
    recommendNominalFromInspection(tr);
  });
  calculateB313();
});
document.addEventListener('click', e => {
  const btn = e.target.closest('#b313AddRow');
  if (!btn) return;
  e.preventDefault();
  try {
    addB313Row();
    calculateB313();
    const last = $$('#b313Rows tr').at(-1);
    last?.querySelector('input[data-key="no"]')?.focus();
  } catch (err) {
    console.error('No se pudo agregar elemento B31.3:', err);
    toast('No se pudo agregar el elemento: ' + (err.message || err), true);
  }
});
$('#b313Calculate')?.addEventListener('click', () => {
  calculateB313();
  toast('Cálculos preliminares actualizados.');
});
let b313SaveTimer = null;
function collectB313Draft() {
  return {
    fields: [
      'b313_pressure_kg',
      'b313_pressure_psi',
      'b313_prev_date',
      'b313_last_date',
      'b313_build_date',
      'b313_struct_default',
      'b313_e_default',
      'b313_w_default',
      'b313_y_default'
    ].reduce((fields, id) => {
      const value =
        id === 'b313_pressure_psi' ? readPressurePsi() : $('#' + id)?.value;
      fields[id] =
        id === 'b313_pressure_psi'
          ? Number.isFinite(value)
            ? String(value)
            : ''
          : value || '';
      return fields;
    }, {}),
    rows: $$('#b313Rows tr').map(snapshotB313Row),
    template:
      typeof collectTemplateExportFields === 'function'
        ? collectTemplateExportFields()
        : {}
  };
}
const b313DefaultParameters = Object.fromEntries(
  [
    'b313_pressure_kg',
    'b313_pressure_psi',
    'b313_prev_date',
    'b313_last_date',
    'b313_build_date',
    'b313_struct_default',
    'b313_e_default',
    'b313_w_default',
    'b313_y_default'
  ].map(id => [id, $('#' + id)?.value ?? ''])
);
function resetB313Parameters() {
  if (typeof resetColumnFilters === 'function') resetColumnFilters();
  if (typeof resetTemplateExportFields === 'function')
    resetTemplateExportFields();
  closeNominalMenus();
  b313UndoStack.length = 0; // Nunca restaurar una eliminación de otro reporte.
  clearTimeout(b313SaveTimer);
  Object.entries(b313DefaultParameters).forEach(([id, value]) => {
    if ($('#' + id)) $('#' + id).value = value;
  });
  displayPressurePsi('');
  if ($('#b313SaveStatus')) $('#b313SaveStatus').textContent = 'Sin cambios';
}
function applyB313Draft(d) {
  resetB313Parameters();
  if (document.getElementById('b313FilterMaterial'))
    document.getElementById('b313FilterMaterial').value = '';
  if (document.getElementById('b313FilterVerdict'))
    document.getElementById('b313FilterVerdict').value = '';
  if (typeof b313ManualSort === 'function') b313ManualSort();
  if (!d) {
    if (typeof syncHeaderCalculation === 'function') syncHeaderCalculation();
    $('#b313Rows').replaceChildren();
    b313RefreshMaterials();
    updateB313Count();
    return;
  }
  Object.entries(d.fields || {}).forEach(([id, v]) => {
    if ($('#' + id)) $('#' + id).value = v;
  });
  displayPressurePsi(d.fields?.b313_pressure_psi ?? '');
  if (typeof applyTemplateExportFields === 'function')
    applyTemplateExportFields(d.template || {}, d.fields || {});
  $('#b313Rows').replaceChildren();
  (d.rows || []).forEach(v => addB313Row(v));
  b313RefreshMaterials();
  updateB313Count();
  if (d.rows?.length) baseCalculateB313(); // sin provocar guardado durante la recuperación
}
async function loadB313DraftForReport(id) {
  const draft = await window.inimec.getReportB313Draft(id);
  if (Number(currentReportId) !== Number(id)) return;
  // Compatibilidad con borradores anteriores que solo existían en localStorage.
  let effective = draft;
  if (!effective) {
    try {
      effective = JSON.parse(
        localStorage.getItem('inimec_b313_draft_' + id) || 'null'
      );
    } catch {}
  }
  applyB313Draft(effective);
}
async function saveB313DraftToDatabase() {
  if (!currentReportId) return { skipped: true };
  const id = Number(currentReportId),
    draft = collectB313Draft();
  await window.inimec.saveReportB313Draft({ reportId: id, draft });
  if (Number(currentReportId) === id && $('#b313SaveStatus'))
    $('#b313SaveStatus').textContent =
      'Guardado · ' + new Date().toLocaleTimeString();
  return { saved: true };
}
function saveB313Draft(showToast = false) {
  if (!currentReportId) return;
  const id = Number(currentReportId),
    draft = collectB313Draft();
  try {
    localStorage.setItem('inimec_b313_draft_' + id, JSON.stringify(draft));
  } catch (e) {
    console.warn(e);
  }
  if ($('#b313SaveStatus')) $('#b313SaveStatus').textContent = 'Guardando…';
  window.inimec
    .saveReportB313Draft({ reportId: id, draft })
    .then(() => {
      if (Number(currentReportId) !== id) return;
      if ($('#b313SaveStatus'))
        $('#b313SaveStatus').textContent =
          'Guardado · ' + new Date().toLocaleTimeString();
      if (showToast) toast('Cálculos guardados.');
    })
    .catch(e => {
      console.error('Error al guardar el borrador en MySQL', e);
      if (Number(currentReportId) !== id) return;
      if ($('#b313SaveStatus'))
        $('#b313SaveStatus').textContent = 'No se pudo guardar en MySQL';
      if (showToast)
        toast('No se pudieron guardar los cálculos: ' + (e.message || e), true);
    });
}
function restoreB313Draft() {
  if (currentReportId) return loadB313DraftForReport(currentReportId);
  applyB313Draft(null);
}
async function saveB313AveragesToDatabase() {
  if (typeof currentReportId === 'undefined' || !currentReportId)
    return { updated: 0, skipped: true };
  const elements = $$('#b313Rows tr')
    .map(tr => ({
      no: (tr.querySelector('[data-key="no"]')?.value || '').trim(),
      average: tr.querySelector('[data-key="average"]')?.value || ''
    }))
    .filter(x => x.no && x.average !== '');
  return window.inimec.saveB313Averages({
    reportId: currentReportId,
    elements
  });
}
function scheduleB313Save() {
  $('#b313SaveStatus').textContent = 'Guardando…';
  clearTimeout(b313SaveTimer);
  b313SaveTimer = setTimeout(() => saveB313Draft(false), 650);
}

$('#b313Save')?.addEventListener('click', async () => {
  const id = currentReportId;
  try {
    await saveB313DraftToDatabase();
    if (currentReportId !== id) return;
    const result = await saveB313AveragesToDatabase();
    if (currentReportId !== id) return;
    if (result.skipped)
      toast('Guarda primero los datos generales para conservar los cálculos.');
    else
      toast(
        `Cálculos guardados. Promedios actualizados en la base de datos: ${result.updated}.`
      );
  } catch (e) {
    if (currentReportId === id)
      toast('No se pudieron guardar los cálculos: ' + (e.message || e), true);
  }
});
const baseCalculateB313 = calculateB313;
calculateB313 = function (targetRow = null) {
  const result = baseCalculateB313(targetRow);
  updateB313Visibility();
  scheduleB313Save();
  return result;
};

// Organización visual de la plantilla B31.3. El DOM es el orden persistido en el borrador por reporte.
function b313CellValue(tr, key) {
  return tr.querySelector(`[data-key="${key}"]`)?.value?.trim() || '';
}
function b313VisibleRows() {
  return [...document.querySelectorAll('#b313Rows tr')];
}
function b313NaturalCompare(a, b) {
  return a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });
}
function b313RefreshMaterials() {
  const sel = document.getElementById('b313FilterMaterial');
  if (!sel) return;
  const previous = sel.value;
  const materials = [
    ...new Set(
      b313VisibleRows()
        .map(tr => b313CellValue(tr, 'material'))
        .filter(Boolean)
    )
  ].sort(b313NaturalCompare);
  sel.replaceChildren(
    new Option('Todos los materiales', ''),
    ...materials.map(m => new Option(m, m))
  );
  sel.value = materials.includes(previous) ? previous : '';
}
function updateB313Visibility() {
  const material = document.getElementById('b313FilterMaterial')?.value || '';
  const verdict = document.getElementById('b313FilterVerdict')?.value || '';
  let visible = 0;
  b313VisibleRows().forEach(tr => {
    const ok =
      (!material || b313CellValue(tr, 'material') === material) &&
      (!verdict || b313CellValue(tr, 'verdict') === verdict) &&
      (typeof matchesB313ColumnFilters !== 'function' || matchesB313ColumnFilters(tr));
    tr.hidden = !ok;
    if (ok) visible++;
  });
  const counter = document.getElementById('b313VisibleCount');
  if (counter)
    counter.textContent = `${visible} de ${b313VisibleRows().length} visibles`;
}
function sortElementsNumerically() {
  const body = document.getElementById('b313Rows');
  const rows = [...body.children];
  const numeric = row => { const match = b313CellValue(row,'no').match(/\d+/g); return match ? Number(match.at(-1)) : Infinity; };
  const active = document.activeElement;
  const sorted = rows.slice().sort((a,b) => {
    const left = numeric(a), right = numeric(b);
    if (left !== right) return left - right;
    return 0;
  });
  sorted.forEach((row,index) => { if (body.children[index] !== row) { if (body.moveBefore) body.moveBefore(row, body.children[index] || null); else body.insertBefore(row, body.children[index] || null); } });
  if (active && body.contains(active) && document.activeElement !== active) active.focus({preventScroll:true});
}
function b313SortRows() { sortElementsNumerically(); updateB313Visibility(); }
function b313ManualSort() {
  const sort = document.getElementById('b313Sort');
  if (sort) sort.value = 'manual';
  const dir = document.getElementById('b313SortDirection');
  if (dir) dir.disabled = true;
}
document.getElementById('b313Sort')?.addEventListener('change', e => {
  const dir = document.getElementById('b313SortDirection');
  dir.disabled = e.target.value === 'manual';
  if (!dir.disabled) b313SortRows();
});
document.getElementById('b313SortDirection')?.addEventListener('click', e => {
  const descending = e.currentTarget.dataset.direction !== 'desc';
  e.currentTarget.dataset.direction = descending ? 'desc' : 'asc';
  e.currentTarget.textContent = descending ? '↓ Descendente' : '↑ Ascendente';
  b313SortRows();
});
for (const id of ['b313FilterMaterial', 'b313FilterVerdict'])
  document.getElementById(id)?.addEventListener('change', updateB313Visibility);
document.getElementById('b313ResetFilters')?.addEventListener('click', () => {
  document.getElementById('b313FilterMaterial').value = '';
  document.getElementById('b313FilterVerdict').value = '';
  updateB313Visibility();
});
document.getElementById('b313Rows')?.addEventListener('input', e => {
  if (e.target.matches('[data-key="material"]')) b313RefreshMaterials();
  updateB313Visibility();
});
document.getElementById('b313Rows')?.addEventListener('change', e => {
  if (e.target.matches('[data-key="material"]')) b313RefreshMaterials();
  updateB313Visibility();
});
let b313Dragging = null;
document.getElementById('b313Rows')?.addEventListener('dragstart', e => {
  if (!e.target.closest('.b313-drag-handle')) return;
  if (
    document.getElementById('b313FilterMaterial')?.value ||
    document.getElementById('b313FilterVerdict')?.value
  ) {
    e.preventDefault();
    toast('Muestra todos los elementos antes de arrastrar.', true);
    return;
  }
  b313Dragging = e.target.closest('tr');
  b313Dragging.classList.add('b313-dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', 'b313-row');
});
document.getElementById('b313Rows')?.addEventListener('dragover', e => {
  if (!b313Dragging) return;
  e.preventDefault();
  const target = e.target.closest('tr');
  if (!target || target === b313Dragging) return;
  const rect = target.getBoundingClientRect();
  target.parentNode.insertBefore(
    b313Dragging,
    e.clientY > rect.top + rect.height / 2 ? target.nextSibling : target
  );
});
document.getElementById('b313Rows')?.addEventListener('drop', e => {
  if (b313Dragging) e.preventDefault();
});
document.getElementById('b313Rows')?.addEventListener('dragend', () => {
  if (!b313Dragging) return;
  b313Dragging.classList.remove('b313-dragging');
  b313Dragging = null;
  b313ManualSort();
  calculateB313();
  updateB313Visibility();
});

function syncPressureFromKg() {
  const kg = readPressureField('b313_pressure_kg');
  displayPressurePsi(Number.isFinite(kg) ? kg * 14.2233 : '');
  calculateB313();
}
$('#b313SyncPressure')?.addEventListener('click', syncPressureFromKg);
$('#b313_pressure_kg')?.addEventListener('input', syncPressureFromKg);
$('#b313_pressure_kg')?.addEventListener('change', syncPressureFromKg);
$('#b313_pressure_psi')?.addEventListener('input', event => {
  const field = event.target;
  field.dataset.pressureValue = field.value;
  field.dataset.pressureDisplay = field.value;
  calculateB313();
});
function roundPressurePsiDisplay() {
  displayPressurePsi(readPressurePsi());
  calculateB313();
}
$('#b313_pressure_psi')?.addEventListener('change', roundPressurePsiDisplay);
$('#b313_pressure_psi')?.addEventListener('blur', roundPressurePsiDisplay);
// Solo las filas que todavía heredan siguen los cambios generales.
Object.entries(b313RowParameters).forEach(([key, { general, manual }]) => {
  const sync = () => {
    $$('#b313Rows tr').forEach(tr => {
      if (tr.dataset[manual] === '1') return;
      const input = tr.querySelector(`[data-key="${key}"]`);
      if (input) input.value = document.getElementById(general).value;
    });
    refreshNominalRecommendations();
    calculateB313();
  };
  document.getElementById(general)?.addEventListener('input', sync);
  document.getElementById(general)?.addEventListener('change', sync);
});
[
  'b313_last_date',
  'b313_struct_default',
  'b313_w_default',
  'b313_y_default'
].forEach(id => {
  const field = $('#' + id);
  field?.addEventListener('input', () => {
    refreshNominalRecommendations();
    calculateB313();
    scheduleB313Save();
  });
  field?.addEventListener('change', () => {
    refreshNominalRecommendations();
    calculateB313();
  });
});

$('#b313Clear')?.addEventListener('click', () => {
  $('#b313Rows').replaceChildren();
  updateB313Count();
  calculateB313();
});
$('#b313Export')?.addEventListener('click', () => {
  const headers = [...b313Fields.map(x => x[1])];
  const data = [
    headers,
    ...$$('#b313Rows tr').map(tr =>
      b313Fields.map(
        ([key]) =>
          tr.querySelector(`[data-key="${key}"]`)?.value ??
          tr.querySelector(`[data-result="${key.replace('Input', '')}"]`)
            ?.textContent ??
          ''
      )
    )
  ];
  const csv = data
    .map(r =>
      r.map(x => '"' + String(x ?? '').replaceAll('"', '""') + '"').join(',')
    )
    .join('\r\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }),
    url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = 'calculos_B31_3_v1_2_1.csv';
  a.click();
  URL.revokeObjectURL(url);
});

function parseClipboardGrid(text) {
  return text
    .replace(/\r/g, '')
    .replace(/\n$/, '')
    .split('\n')
    .map(line => line.split('\t'));
}
function isGridPaste(e) {
  const text = (e.clipboardData || window.clipboardData)?.getData('text') || '';
  return text && (text.includes('\t') || text.includes('\n')) ? text : null;
}
function pasteIntoEditableTable({
  event,
  tbody,
  fields,
  selector,
  addRow,
  onFinish
}) {
  const text = isGridPaste(event);
  if (!text) return false;
  const target = event.target.closest(selector);
  if (!target) return false;
  event.preventDefault();
  const matrix = parseClipboardGrid(text),
    rows = [...tbody.querySelectorAll('tr')];
  let rowIndex = rows.indexOf(target.closest('tr'));
  if (rowIndex < 0) return true;
  const startField = target.dataset.field || target.dataset.key || target.name;
  let colIndex = fields.findIndex(f => f[0] === startField);
  if (colIndex < 0) return true;
  matrix.forEach((values, ri) => {
    let tr = tbody.querySelectorAll('tr')[rowIndex + ri];
    if (!tr) {
      addRow();
      tr = tbody.querySelectorAll('tr')[rowIndex + ri];
    }
    const cells = tr.querySelectorAll(selector);
    values.forEach((value, ci) => {
      const field = fields[colIndex + ci];
      if (!field) return;
      const cell = [...cells].find(
        x => (x.dataset.field || x.dataset.key || x.name) === field[0]
      );
      if (!cell) return;
      cell.value = value.trim();
      cell.dispatchEvent(new Event('input', { bubbles: true }));
    });
  });
  if (onFinish) onFinish();
  return true;
}
$('#catalogTable')?.addEventListener('paste', e => {
  const fields = [
    ['no_elemento'],
    ['elemento'],
    ['diametro_nominal_pulg'],
    ['especificacion_material']
  ];
  pasteIntoEditableTable({
    event: e,
    tbody: $('#catalogTable tbody'),
    fields,
    selector: 'input[data-field]',
    addRow: () => $('#catalogTable tbody').appendChild(catalogRow()),
    onFinish: () => {
      updateCatalogCount();
      scheduleCatalogSave();
      toast('Bloque pegado. Guardando automáticamente…');
    }
  });
});
$('#elementsTable')?.addEventListener('paste', e => {
  const fields = elementFields.map(([name]) => [name]);
  pasteIntoEditableTable({
    event: e,
    tbody: $('#elementsTable tbody'),
    fields,
    selector: 'input[name]',
    addRow: () => addElementRow(),
    onFinish: () => {
      updateElementCount();
      toast(
        'Bloque pegado en la tabla de inspección. Pulsa “Guardar tabla” para conservar los cambios.'
      );
    }
  });
});

let b313CatalogCache = [];
