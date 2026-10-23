function num(id) {
  const v = Number(document.getElementById(id)?.value);
  return Number.isFinite(v) ? v : 0;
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
const b313UndoStack = [];
function snapshotB313Row(tr) {
  return {
    ...Object.fromEntries(
      [...tr.querySelectorAll('[data-key]')].map(i => [i.dataset.key, i.value])
    ),
    manualVerdict: tr.dataset.manualVerdict === '1',
    manualS: tr.dataset.manualS === '1'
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
function addB313Row(values = {}) {
  const tr = document.createElement('tr');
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
      td.textContent = '—';
      td.title = 'Resultado calculado automáticamente';
    } else {
      const input = document.createElement('input');
      input.dataset.key = key;
      input.setAttribute('aria-label', label);
      input.type = type === 'select' ? 'text' : type;
      if (type === 'number') input.step = 'any';
      if (key === 'previous') input.placeholder = '';
      if (key === 'struct') {
        input.readOnly = true;
        input.title =
          'Calculado desde la tabla Carbon Steel Minimum Structural Thickness (Table D.2a) por NPS y clase de presión.';
        input.placeholder = 'Automático';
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
        wrap.style.cssText =
          'position:relative;display:flex;width:100%;min-width:0;align-items:stretch;';
        input.style.cssText =
          'display:block;flex:1 1 auto;width:1%;min-width:0;box-sizing:border-box;border-top-right-radius:0;border-bottom-right-radius:0;';
        const arrow = document.createElement('button');
        arrow.type = 'button';
        arrow.textContent = '▾';
        arrow.title = 'Mostrar catálogo completo de espesores nominales';
        arrow.setAttribute(
          'aria-label',
          'Mostrar catálogo completo de espesores nominales'
        );
        arrow.style.cssText =
          'flex:0 0 28px;min-width:28px;padding:0;border:1px solid #9ca3af;border-left:0;border-top-right-radius:4px;border-bottom-right-radius:4px;background:#f3f4f6;color:#111827;cursor:pointer;';
        const panel = document.createElement('div');
        panel.dataset.nominalPreset = '1';
        panel.style.cssText =
          'display:none;position:fixed;left:0;top:0;width:320px;max-width:calc(100vw - 16px);max-height:70vh;overflow:auto;background:#fff;border:1px solid #9ca3af;border-radius:4px;box-shadow:0 6px 18px rgba(0,0,0,.24);z-index:2147483000;';
        arrow.addEventListener('click', () => {
          const opening = panel.style.display === 'none';
          document.querySelectorAll('[data-nominal-preset]').forEach(el => {
            el.style.display = 'none';
          });
          if (opening) {
            updateNominalThickness(tr, input.value);
            const rect = wrap.getBoundingClientRect();
            const width = Math.max(280, rect.width);
            panel.style.width = Math.min(width, window.innerWidth - 16) + 'px';
            panel.style.left =
              Math.max(
                8,
                Math.min(
                  rect.left,
                  window.innerWidth -
                    Math.min(width, window.innerWidth - 16) -
                    8
                )
              ) + 'px';
            const maxH = Math.min(Math.round(window.innerHeight * 0.7), 520);
            panel.style.maxHeight = maxH + 'px';
            const below = window.innerHeight - rect.bottom;
            panel.style.top =
              (below >= Math.min(260, maxH) || below >= rect.top
                ? Math.min(rect.bottom + 2, window.innerHeight - maxH - 8)
                : Math.max(8, rect.top - maxH - 2)) + 'px';
            panel.style.display = 'block';
          }
        });
        panel.addEventListener('click', e => {
          const option = e.target.closest('[data-nominal-value]');
          if (!option) return;
          input.value = option.dataset.nominalValue;
          input.dataset.nominalSource = 'catalog';
          tr.dataset.manualNominal = '1';
          const od = tr.querySelector('[data-key="od"]');
          if (od) od.value = option.dataset.nominalOd || od.value;
          panel.style.display = 'none';
          calculateB313();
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
        input.value =
          values[key] ??
          (key === 'no'
            ? 'E-'
            : key === 'e'
              ? $('#b313_e_default')?.value || '1'
              : key === 'smys'
                ? ''
                : key === 'struct'
                  ? ''
                  : key === 'previousYear'
                    ? $('#b313_prev_date')?.value || ''
                    : '');
        // Los valores manuales explícitos se distinguen del autocompletado por material.
        if (key === 'previousYear') {
          input.min = '1900';
          input.max = '2100';
          input.step = '1';
          input.placeholder = 'AAAA';
          if (
            values[key] !== undefined &&
            String(values[key]) !== String($('#b313_prev_date')?.value || '')
          )
            tr.dataset.manualPreviousYear = '1';
        }
        if (key === 'no') input.placeholder = 'E-001';
        input.addEventListener('input', () => {
          if (key === 'smys') tr.dataset.manualS = '1';
          if (key === 'material') syncRowAllowableStress(tr, { force: true });
          if (key === 'previousYear') tr.dataset.manualPreviousYear = '1';
          if (key === 'nps') {
            tr.dataset.manualNominal = '';
            updateNominalThickness(tr);
            recommendNominalFromInspection(tr);
          } else if (key === 'average') {
            tr.dataset.manualNominal = '';
            recommendNominalFromInspection(tr);
          }
          calculateB313();
          scheduleB313Save();
        });
        input.addEventListener('change', () => {
          if (key === 'smys') tr.dataset.manualS = '1';
          if (key === 'material') syncRowAllowableStress(tr, { force: true });
          if (key === 'previousYear') tr.dataset.manualPreviousYear = '1';
          if (key === 'nps') {
            tr.dataset.manualNominal = '';
            updateNominalThickness(tr);
            recommendNominalFromInspection(tr);
          } else if (key === 'average') {
            tr.dataset.manualNominal = '';
            recommendNominalFromInspection(tr);
          }
          calculateB313();
          scheduleB313Save();
        });
      }
      input.addEventListener('keydown', e => {
        if (
          ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter'].includes(
            e.key
          )
        ) {
          const cells = [
              ...$('#b313Rows').querySelectorAll(
                'input:not([readonly])[data-key],select[data-key]'
              )
            ],
            i = cells.indexOf(input);
          let target = -1;
          const cols = b313Fields.filter(f => f[2] !== 'readonly').length;
          if (
            e.key === 'ArrowLeft' &&
            (input.selectionStart === 0 || input.type === 'number')
          )
            target = i - 1;
          if (
            e.key === 'ArrowRight' &&
            (input.selectionEnd === input.value.length ||
              input.type === 'number')
          )
            target = i + 1;
          if (e.key === 'Enter') {
            const rowInputs = [...tr.querySelectorAll('[data-key]')],
              atLast = rowInputs.indexOf(input) === rowInputs.length - 1;
            if (atLast) {
              e.preventDefault();
              addB313Row();
              const next = $$('#b313Rows tr')
                .at(-1)
                ?.querySelector('input[data-key="no"]');
              next?.focus();
              return;
            }
            target = i + 1;
          }
          if (e.key === 'ArrowUp') target = i - cols;
          if (e.key === 'ArrowDown') target = i + cols;
          if (target >= 0 && target < cells.length) {
            e.preventDefault();
            cells[target].focus();
            if (cells[target].select) cells[target].select();
          }
        }
      });
      if (key !== 'initial') td.appendChild(input);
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
  grip.draggable = true;
  grip.tabIndex = 0;
  grip.textContent = '⠿';
  grip.title = 'Arrastrar para cambiar el orden de esta fila';
  grip.setAttribute('aria-label', 'Arrastrar elemento para ordenar');
  action.appendChild(grip);
  action.appendChild(del);
  tr.insertBefore(action, tr.firstChild);
  $('#b313Rows').appendChild(tr);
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
  search.style.cssText =
    'position:sticky;top:0;display:block;width:100%;box-sizing:border-box;padding:6px;border:0;border-bottom:1px solid #d1d5db;z-index:1;';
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
        op.style.cssText =
          'display:block;width:100%;padding:6px 8px;text-align:left;border:0;border-bottom:1px solid #eee;background:#fff;color:#111827;cursor:pointer;white-space:nowrap;';
        if (
          String(r.wall_in) === String(prior) &&
          String(r.nps) === String(nps)
        )
          op.style.background = '#e5eefb';
        op.addEventListener(
          'mouseenter',
          () => (op.style.background = '#e5eefb')
        );
        op.addEventListener(
          'mouseleave',
          () =>
            (op.style.background =
              String(r.wall_in) === String(prior) &&
              String(r.nps) === String(nps)
                ? '#e5eefb'
                : '#fff')
        );
        list.appendChild(op);
      });
    if (!list.children.length) {
      const empty = document.createElement('div');
      empty.textContent = 'No se encontraron espesores en el catálogo.';
      empty.style.cssText = 'padding:8px;color:#6b7280;';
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
document.addEventListener('click', e => {
  if (!e.target.closest('.b313-nominal-controls'))
    document
      .querySelectorAll('[data-nominal-preset]')
      .forEach(el => (el.style.display = 'none'));
});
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
    buildYear = num('b313_build_date'),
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

function fmtEnd(v, which) {
  if (!Number.isFinite(v)) return '—';
  const mode =
    document.getElementById(which === 'ST' ? 'b313_round_st' : 'b313_round_lt')
      ?.value || 'round';
  return mode === 'round' ? String(Math.round(v)) : fmt(v, 4);
}
function auditNumber(v, n = 5) {
  return Number.isFinite(v)
    ? Number(v).toLocaleString('en-US', {
        useGrouping: false,
        maximumFractionDigits: n
      })
    : '—';
}
function renderB313FormulaDetails(rows) {
  const host = document.getElementById('b313FormulaDetails');
  if (!host) return;
  if (!rows.length) {
    host.innerHTML =
      '<p>Captura datos para ver las fórmulas con valores numéricos.</p>';
    return;
  }
  const esc = s =>
    String(s ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  host.innerHTML = rows
    .map((r, i) => {
      const v = r.v,
        f = (x, n = 5) => auditNumber(x, n);
      const prev = v.previous === 'NE' ? 'NE' : f(v.previous);
      const lines = [
        [
          'Objetivo para recomendar nominal',
          'Promedio actual + 0.020 in',
          `${f(v.average)} + 0.020`,
          Number(
            $$('#b313Rows tr')[i]?.dataset.nominalEstimatedOriginal || NaN
          ),
          'Criterio interno solicitado para el proyecto; no es una tolerancia de ASME.'
        ],
        [
          'Selección del espesor nominal',
          'Espesor del catálogo más cercano que sea ≥ promedio actual + 0.020 in',
          `${f(Number($$('#b313Rows tr')[i]?.dataset.nominalEstimatedOriginal || NaN), 5)} → catálogo por NPS ${esc(normalizeNps(v.nps) || '—')}`,
          v.initial,
          'ASME B36.10M-2004, Tabla 1; catálogo dimensional. Selección automática editable.'
        ],
        [
          'Denominador del espesor (tb)',
          '2 × S × E × W + Y × P',
          `2 × ${f(v.smys, 2)} × ${f(r.e)} × ${f(r.w)} + ${f(r.y)} × ${f(r.pressure, 3)}`,
          r.denTb,
          'ASME B31.3, párrafo de cálculo de presión aplicable; verificar edición y condiciones de diseño.'
        ],
        [
          'Espesor estructural (te)',
          'Consulta por NPS y clase de presión en Table D.2a',
          `NPS ${esc(normalizeNps(v.nps) || '—')} / presión ${f(num('b313_pressure_kg'), 3)} kg/cm²`,
          r.struct,
          'Carbon Steel Minimum Structural Thickness, Table D.2a (archivo de referencia del proyecto); verificar aplicabilidad a material, temperatura y servicio.'
        ],
        [
          'Espesor calculado (tb)',
          'P × Dext ÷ denominador tb',
          `${f(r.pressure, 3)} × ${f(v.od)} ÷ ${f(r.denTb)}`,
          r.tb,
          'ASME B31.3, ecuación de espesor por presión interna (validar ecuación/edición aplicable).'
        ],
        [
          'Espesor de alerta (ta)',
          'máx(tb, te) + 0.02',
          `máx(${f(r.tb)}, ${f(r.struct)}) + 0.02`,
          r.tAlert,
          'Criterio interno del proyecto INIMEC: margen fijo de 0.02 in; no atribuir a ASME.'
        ],
        [
          'Espesor requerido',
          'máx(tb, te)',
          `máx(${f(r.tb)}, ${f(r.struct)})`,
          r.tRequired,
          'Criterio interno del proyecto: máximo entre espesor calculado por presión y espesor estructural de referencia.'
        ],
        [
          'END (ST)',
          'Año de última inspección − año de inspección previa',
          `${esc(r.lastYear ?? '—')} − ${esc(v.previousYear ?? ($('#b313_prev_date')?.value || '—'))}`,
          r.shortYears,
          'Intervalo temporal calculado por el sistema a partir de los años capturados.'
        ],
        [
          'Velocidad de corrosión ST',
          v.previous === 'NE'
            ? 'Si espesor anterior = NE, Vc(ST)=0.00625; si no, (anterior − actual) ÷ END(ST)'
            : '(espesor anterior − espesor actual) ÷ END(ST)',
          v.previous === 'NE'
            ? 'NE → 0.00625 in/año'
            : `(${prev} − ${f(v.current)}) ÷ ${f(r.shortYears, 6)}`,
          r.vcS,
          'Criterio de cálculo del proyecto / práctica de integridad; confirmar con procedimiento de inspección aprobado.'
        ],
        [
          'END (LT)',
          'Año de última inspección − año de construcción',
          `${esc(r.lastYear ?? '—')} − ${esc($('#b313_build_date')?.value || '—')}`,
          r.longYears,
          'Intervalo temporal de largo plazo; depende de que el año de construcción sea confiable.'
        ],
        [
          'Velocidad de corrosión LT',
          '(espesor inicial − espesor actual) ÷ END(LT)',
          `(${f(v.initial)} − ${f(v.current)}) ÷ ${f(r.longYears, 6)}`,
          r.vcL,
          'Cálculo de tendencia del proyecto; requiere espesor inicial/nominal confirmado para ser representativo.'
        ],
        [
          'Velocidad usada',
          'MAX(velocidad ST, velocidad LT)',
          `máx(${f(r.vcS)}, ${f(r.vcL)})`,
          r.vcUsed,
          'Criterio conservador implementado en este proyecto; no es una fórmula universal obligatoria de ASME.'
        ],
        [
          'Vida remanente (TVR)',
          '(espesor actual − espesor requerido) ÷ velocidad usada',
          `(${f(v.current)} − ${f(r.tRequired)}) ÷ ${f(r.vcUsed)}`,
          r.life,
          'Estimación de vida remanente basada en la velocidad adoptada; requiere revisión de integridad mecánica.'
        ],
        [
          'Denominador PMPO',
          'Dext − (2 × Y × tm)',
          `${f(v.od)} − (2 × ${f(r.y)} × ${f(v.current)})`,
          r.pdenPmpo,
          'Ecuación implementada en el proyecto; contrastar con la ecuación/criterio aplicable de ASME B31.3 antes de uso de ingeniería.'
        ],
        [
          'PMPO (psi)',
          '(2 × tm × S × E × W) ÷ denominador PMPO',
          `(2 × ${f(v.current)} × ${f(v.smys, 2)} × ${f(r.e)} × ${f(r.w)}) ÷ ${f(r.pdenPmpo)}`,
          r.pmpo,
          'Resultado preliminar del algoritmo del proyecto; confirmar la ecuación y factores con el código aplicable.'
        ],
        [
          'PMPO (kg/cm²)',
          'PMPO (psi) ÷ 14.2233',
          `${f(r.pmpo, 2)} ÷ 14.2233`,
          r.pmpo / 14.2233,
          'Conversión de unidades: 1 kgf/cm² ≈ 14.2233 psi.'
        ]
      ];
      return `<section class="b313-formula-card"><h4>Elemento ${esc(v.no || i + 1)} · ${esc(v.elemento || '')}</h4>
 <div class="b313-audit-inputs"><span>P = <b>${f(r.pressure, 3)} psi</b></span><span>Dext = <b>${f(v.od)} in</b></span><span>S = <b>${f(v.smys, 2)} psi</b></span><span>E = <b>${f(r.e)}</b></span><span>W = <b>${f(r.w)}</b></span><span>Y = <b>${f(r.y)}</b></span><span>Espesor inicial/nominal sugerido = <b>${f(v.initial)} in</b></span><span>Nominal estimado desde tm = <b>${esc($$('#b313Rows tr')[i]?.dataset.nominalEstimatedOriginal || '—')} in</b></span><span>Referencia nominal = <b>ASME B36.10M-2004, Tabla 1 (dimensiones; no calcula presión admisible)</b></span><span>Espesor anterior = <b>${prev} in</b></span><span>Espesor actual = <b>${f(v.current)} in</b></span><span>NPS / clase seleccionada = <b>${esc(normalizeNps(v.nps) || '—')} / ${Number.isFinite(r.struct) ? `${f(getStructuralThickness(v.nps, num('b313_pressure_kg')).pressureClass, 2)} kg/cm²` : 'sin coincidencia'}</b></span><span>Espesor estructural = <b>${f(r.struct)} in</b></span></div>
 <div class="table-wrap"><table class="b313-formula-table"><thead><tr><th>Operación</th><th>Fórmula</th><th>Sustitución numérica</th><th>Resultado interno</th><th>Referencia / criterio</th><th>Presentación</th></tr></thead><tbody>${lines.map((a, j) => `<tr><td>${a[0]}</td><td><code>${a[1]}</code></td><td><code>${a[2]}</code></td><td>${f(a[3], 8)}</td><td>${esc(a[4] || 'Referencia no documentada; verificar antes de uso de ingeniería.')}</td><td><select data-audit-round="${i}-${j}" data-audit-number="${a[3]}"><option value="decimals" selected>Decimales</option><option value="round">Redondear</option></select><span data-audit-value="${i}-${j}">${f(a[3], 8)}</span></td></tr>`).join('')}</tbody></table></div></section>`;
    })
    .join('');
  host.querySelectorAll('select[data-audit-round]').forEach(select => {
    select.addEventListener('change', () => {
      const span = host.querySelector(
        `[data-audit-value="${select.dataset.auditRound}"]`
      );
      const value = Number(select.dataset.auditNumber);
      span.textContent = !Number.isFinite(value)
        ? '—'
        : select.value === 'round'
          ? String(Math.round(value))
          : auditNumber(value, 8);
    });
  });
}
function setResult(tr, key, value, cls = '') {
  const td = tr.querySelector(`[data-result="${key}"]`);
  if (!td) return;
  // El dictamen contiene un control editable: textContent eliminaría el selector.
  const verdict =
    key === 'verdict' ? td.querySelector('select[data-key="verdict"]') : null;
  if (verdict) {
    verdict.value = value;
    updateVerdictStyle(verdict);
    td.className = `verdict-cell ${cls}`.trim();
  } else {
    td.textContent = value;
    td.className = cls;
  }
}
function calculateB313() {
  const pressure = num('b313_pressure_psi'),
    pressureKg = num('b313_pressure_kg'),
    lastDate = $('#b313_last_date').value,
    buildDate = num('b313_build_date');
  let rows = [],
    issues = [];
  $$('#b313Rows tr').forEach((tr, idx) => {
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
    const result = calculateB313Element(v, {
      pressure,
      pressureKg,
      lastDate,
      buildDate,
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
    if (structInput)
      structInput.value = Number.isFinite(struct) ? String(struct) : '';
    if (!valid) {
      if (!Number.isFinite(struct))
        issues.push(
          `Fila ${idx + 1}: se calcularon los resultados independientes; falta el espesor estructural para completar espesor requerido, alerta y dictamen automático. Revisa NPS y presión (máximo de tabla: 433.89 kg/cm²).`
        );
      issues.push(
        `Fila ${idx + 1}: faltan valores válidos de Dext., S, espesor actual o presión; los resultados que dependen de ellos quedan pendientes.`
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
  });
  const complete = rows.filter(r => Number.isFinite(r.tb));
  $('#b313Summary').innerHTML =
    `<div><small>Elementos calculados</small><strong>${complete.length} / ${rows.length}</strong></div><div><small>No cumplen</small><strong>${rows.filter(r => r.verdict === 'NO CUMPLE').length}</strong></div><div><small>Cumplen</small><strong>${rows.filter(r => r.verdict === 'CUMPLE').length}</strong></div><div><small>Presión de operación</small><strong>${fmt(pressure, 2)} psi</strong></div>` +
    (issues.length ? `<p class="calc-issues">${issues.join('<br>')}</p>` : '');
  const auditBody = $('#b313AuditRows');
  const escAudit = x =>
    String(x ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  if (!rows.length) {
    auditBody.innerHTML =
      '<tr><td colspan="26">No hay elementos capturados.</td></tr>';
  } else
    auditBody.innerHTML = rows
      .map((r, i) => {
        const v = r.v;
        const value = (x, n = 5) => fmt(x, n);
        const previous = v.previous === 'NE' ? 'NE' : value(v.previous);
        const element = tr =>
          tr.querySelector('input[data-key="elemento"]')?.value || '';
        const label = element($$('#b313Rows tr')[i]);
        const rowCls =
          r.verdict === 'NO CUMPLE'
            ? 'calc-bad'
            : r.verdict === 'CUMPLE'
              ? 'calc-good'
              : '';
        return `<tr><td>${escAudit(v.no || '')}</td><td>${escAudit(label)}</td><td>${value(r.pressure, 3)}</td><td>${value(v.od)}</td><td>${value(v.smys, 2)}</td><td>${value(r.e)}</td><td>${value(r.w)}</td><td>${value(r.y)}</td><td>${value(v.initial)}</td><td>${escAudit(previous)}</td><td>${value(v.current)}</td><td>${escAudit(fmtEnd(r.shortYears, 'ST'))}</td><td>${escAudit(fmtEnd(r.longYears, 'LT'))}</td><td>${value(r.denTb, 8)}</td><td>${value(r.tb, 3)}</td><td>${value(r.struct, 3)}</td><td>${value(r.tAlert, 3)}</td><td>${value(r.tRequired, 3)}</td><td>${value(r.vcS, 5)}</td><td>${value(r.vcL, 5)}</td><td>${value(r.vcUsed, 4)}</td><td>${value(r.life, 2)}</td><td>${value(r.pdenPmpo, 4)}</td><td>${value(r.pmpo, 2)}</td><td>${value(r.pmpo / 14.2233, 2)}</td><td class="${rowCls}">${escAudit(r.verdict)}</td></tr>`;
      })
      .join('');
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
      if (inp) {
        inp.value = val.trim();
        if (field[0] === 'smys') tr.dataset.manualS = '1';
        if (field[0] === 'material')
          syncRowAllowableStress(tr, { force: true });
        if (
          field[0] === 'previousYear' &&
          String(inp.value) !== String($('#b313_prev_date')?.value || '')
        )
          tr.dataset.manualPreviousYear = '1';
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
    ].reduce((o, id) => ((o[id] = $('#' + id)?.value || ''), o), {}),
    rows: $$('#b313Rows tr').map(tr => ({
      ...Object.fromEntries(
        [...tr.querySelectorAll('[data-key]')].map(i => [
          i.dataset.key,
          i.value
        ])
      ),
      manualVerdict: tr.dataset.manualVerdict === '1',
      manualS: tr.dataset.manualS === '1'
    }))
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
  b313UndoStack.length = 0; // Nunca restaurar una eliminación de otro reporte.
  clearTimeout(b313SaveTimer);
  Object.entries(b313DefaultParameters).forEach(([id, value]) => {
    if ($('#' + id)) $('#' + id).value = value;
  });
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
    $('#b313Rows').replaceChildren();
    b313RefreshMaterials();
    updateB313Count();
    return;
  }
  Object.entries(d.fields || {}).forEach(([id, v]) => {
    if ($('#' + id)) $('#' + id).value = v;
  });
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
calculateB313 = function () {
  const result = baseCalculateB313();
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
      (!verdict || b313CellValue(tr, 'verdict') === verdict);
    tr.hidden = !ok;
    if (ok) visible++;
  });
  const counter = document.getElementById('b313VisibleCount');
  if (counter)
    counter.textContent = `${visible} de ${b313VisibleRows().length} visibles`;
}
function b313SortRows() {
  const key = document.getElementById('b313Sort')?.value;
  if (!key || key === 'manual') return;
  const direction =
    document.getElementById('b313SortDirection')?.dataset.direction === 'desc'
      ? -1
      : 1;
  const body = document.getElementById('b313Rows');
  const rows = b313VisibleRows();
  rows.sort((a, b) => {
    const av = b313CellValue(a, key),
      bv = b313CellValue(b, key);
    if (key === 'nps') {
      const na = Number(av.replace(',', '.')),
        nb = Number(bv.replace(',', '.'));
      if (!av || !bv) return !av ? (!bv ? 0 : 1) : -1;
      if (Number.isFinite(na) && Number.isFinite(nb))
        return direction * (na - nb);
    }
    return direction * b313NaturalCompare(av, bv);
  });
  body.append(...rows);
  calculateB313();
  updateB313Visibility();
}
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

$('#b313SyncPressure')?.addEventListener('click', () => {
  $('#b313_pressure_psi').value = fmt(num('b313_pressure_kg') * 14.2233, 4);
  calculateB313();
});
$('#b313_pressure_kg')?.addEventListener('change', () => {
  $('#b313_pressure_psi').value = fmt(num('b313_pressure_kg') * 14.2233, 4);
  calculateB313();
});
// Los parámetros generales se aplican en tiempo real. El año general solo rellena filas vinculadas; cada año de fila es la fuente de verdad para sus cálculos.
$('#b313_prev_date')?.addEventListener('input', () => {
  $$('#b313Rows tr').forEach(tr => {
    if (tr.dataset.manualPreviousYear !== '1') {
      const field = tr.querySelector('[data-key="previousYear"]');
      if (field) field.value = $('#b313_prev_date').value || '';
    }
  });
  refreshNominalRecommendations();
  calculateB313();
  scheduleB313Save();
});
[
  'b313_pressure_psi',
  'b313_last_date',
  'b313_build_date',
  'b313_struct_default',
  'b313_e_default',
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

['b313_round_st', 'b313_round_lt'].forEach(id =>
  document.getElementById(id)?.addEventListener('change', () => calculateB313())
);
