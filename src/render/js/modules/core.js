const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
let currentReportId = null;
let editorRevision = 0; // Descarta respuestas de una pantalla que ya se cerró.
let cachedReports = [];
let toastTimer;

function toast(message, bad = false) {
  const el = $('#toast');
  el.textContent = message;
  el.className = bad ? 'show bad' : 'show';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = ''), 3200);
}
function escapeHtml(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    c =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]
  );
}
const reportFlow = ['generales', 'catalogo', 'b313', 'preview'];
function syncReportFlowNav(name) {
  // La pantalla de Inicio tiene la única acción Nuevo reporte.
  // Los pasos de captura usan su botón contextual Guardar y continuar.
  document.body.dataset.activeSection = name;
}
async function advanceReportFlow() {
  const current = reportFlow.findIndex(x =>
    $(`#section-${x}`)?.classList.contains('show')
  );
  if (current === 0) {
    if (!$('#reportForm').reportValidity()) return false;
    if (!(await saveReportData())) return false;
    showSection('catalogo');
    return true;
  }
  if (current === 1) {
    if (!currentReportId) {
      toast('Guarda primero los datos generales.', true);
      showSection('generales');
      return false;
    }
    const revision = editorRevision;
    if (!(await saveB313CatalogAndContinue())) return false;
    if (revision !== editorRevision) return false;
    showSection('b313');
    return true;
  }
  if (current === 2) {
    if (!currentReportId) {
      toast('Guarda primero los datos generales.', true);
      showSection('generales');
      return false;
    }
    if (!$$('#b313Rows tr').length) {
      toast('Agrega al menos un elemento.', true);
      return false;
    }
    const revision = editorRevision;
    try {
      calculateB313();
      await saveB313DraftToDatabase();
      if (revision !== editorRevision) return false;
      showSection('preview');
      return true;
    } catch (err) {
      if (revision === editorRevision)
        toast(
          'No se pudieron guardar los cálculos: ' + (err.message || err),
          true
        );
      return false;
    }
  }
  if (current === 3) {
    refreshPreview();
    window.print();
    return true;
  }
  return false;
}

// Menú desplegable: solo controla presentación; no modifica datos ni guardados.
const sidebarToggle = $('#toggleSidebar');
const sidebarScrim = $('#sidebarScrim');
const sidebar = $('#appSidebar');
function setSidebarOpen(open) {
  const returnFocus = !open && sidebar?.contains(document.activeElement);
  document.body.classList.toggle('menu-open', Boolean(open));
  sidebarToggle?.setAttribute('aria-expanded', String(Boolean(open)));
  sidebarToggle?.setAttribute(
    'aria-label',
    open ? 'Cerrar menú de módulos' : 'Abrir menú de módulos'
  );
  sidebar?.setAttribute('aria-hidden', String(!open));
  if (sidebarScrim) sidebarScrim.hidden = !open;
  if (open) sidebar?.querySelector('.nav-item')?.focus();
  else if (returnFocus) sidebarToggle?.focus();
}
sidebarToggle?.addEventListener('click', () =>
  setSidebarOpen(!document.body.classList.contains('menu-open'))
);
sidebarScrim?.addEventListener('click', () => setSidebarOpen(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') setSidebarOpen(false);
});
const backTargets = {
  generales: 'inicio',
  catalogo: 'generales',
  b313: 'catalogo',
  preview: 'b313',
  consultar: 'inicio',
  equipo: 'generales',
  elementos: 'catalogo'
};
$('#contextBack')?.addEventListener('click', () => {
  const current = document.body.dataset.activeSection;
  showSection(backTargets[current] || 'inicio');
});
function showSection(name) {
  syncReportFlowNav(name);
  setSidebarOpen(false);
  const back = $('#contextBack');
  if (back) {
    back.hidden = !backTargets[name] || name === 'preview';
    back.textContent =
      name === 'generales' || name === 'consultar' ? '← Inicio' : '← Regresar';
  }
  $$('.section').forEach(s =>
    s.classList.toggle('show', s.id === `section-${name}`)
  );
  $$('.nav-item').forEach(b =>
    b.classList.toggle('active', b.dataset.section === name)
  );
  const titles = {
    inicio: 'Panel principal',
    catalogo: 'Catálogo de elementos B31.3',
    generales: 'Datos generales',
    equipo: 'Equipo y operación',
    elementos: 'Tabla de inspección',
    b313: 'Cálculos B31.3',
    preview: 'Previsualización del reporte',
    consultar: 'Consultar reportes'
  };
  $('#pageTitle').textContent = titles[name] || 'INIMEC';
  if (name === 'preview') refreshPreview();
  if (name === 'consultar') loadReports($('#searchReports').value);
  if (name === 'inicio') loadReports();
}
// La barra lateral se expande únicamente mientras el cursor está encima.
// La expansión y retracción se controlan con :hover en CSS.
$$('[data-section]').forEach(b =>
  b.addEventListener('click', () => {
    const destination = b.dataset.section;
    if (
      ['catalogo', 'b313', 'preview'].includes(destination) &&
      !currentReportId
    ) {
      toast('Primero crea o abre un reporte para continuar.', true);
      showSection('generales');
      return;
    }
    showSection(destination);
  })
);
$$('[data-goto]').forEach(b =>
  b.addEventListener('click', () => showSection(b.dataset.goto))
);

function formObject(form) {
  if (!form)
    throw new Error(
      'No se encontró el bloque de datos que se intenta guardar.'
    );
  const result = {};
  // FormData acepta solamente elementos <form>, no contenedores <div>.
  if (form instanceof HTMLFormElement) {
    new FormData(form).forEach((value, name) => {
      result[name] = value;
    });
  } else {
    $$('input[name], select[name], textarea[name]', form).forEach(field => {
      if (
        field.disabled ||
        ((field.type === 'checkbox' || field.type === 'radio') &&
          !field.checked)
      )
        return;
      result[field.name] = field.value;
    });
  }
  return result;
}
function resetFields(container) {
  if (!container) return;
  if (container instanceof HTMLFormElement) {
    container.reset();
    return;
  }
  // Restablecer valores iniciales de controles que pertenecen a un <div>.
  $$('input, select, textarea', container).forEach(field => {
    if (field.tagName === 'SELECT') {
      const initial = [...field.options].find(option => option.defaultSelected);
      field.selectedIndex = initial
        ? [...field.options].indexOf(initial)
        : field.options.length
          ? 0
          : -1;
    } else if (field.type === 'checkbox' || field.type === 'radio') {
      field.checked = field.defaultChecked;
    } else {
      field.value = field.defaultValue;
    }
  });
}
function setForm(form, values = {}) {
  $$('input,select,textarea', form).forEach(el => {
    if (el.name && Object.prototype.hasOwnProperty.call(values, el.name))
      el.value = values[el.name] ?? '';
  });
}
function readEquipment() {
  return formObject($('#equipmentForm'));
}
function readOperation() {
  return formObject($('#operationForm'));
}
function resetEditor() {
  editorRevision++;
  showSection('generales');
  // Conservar el reporte anterior y empezar siempre un espacio de trabajo vacío.
  if (currentReportId && typeof saveB313Draft === 'function')
    saveB313Draft(false);
  if (typeof clearTimeout === 'function') {
    clearTimeout(catalogSaveTimer);
    clearTimeout(b313SaveTimer);
  }
  currentReportId = null;
  b313CatalogCache = [];
  $('#catalogTable tbody')?.replaceChildren();
  $('#b313Rows')?.replaceChildren();
  $('#elementsTable tbody')?.replaceChildren();
  $('#reportBadge').textContent = 'Nuevo reporte B31.3 sin guardar';
  resetFields($('#reportForm'));
  resetFields($('#equipmentForm'));
  resetFields($('#operationForm'));
  if ($('#id_reporte')) $('#id_reporte').value = '';
  if ($('#saveHint'))
    $('#saveHint').textContent = 'Los cambios aún no se han guardado.';
  if (typeof resetB313Parameters === 'function') resetB313Parameters();
  updateCatalogCount();
  updateB313Count();
  updateElementCount();
  showSection('generales');
  $('#reportForm input[name="numero_reporte"]')?.focus();
}
// Un solo manejador para los dos botones Nuevo reporte (inicio y barra superior).
// La delegación resiste cambios futuros en la estructura de las vistas.
document.addEventListener('click', event => {
  const target = event.target.closest?.('#startReport, #newReport');
  if (!target) return;
  event.preventDefault();
  resetEditor();
});
$('#generalesNext')?.addEventListener('click', advanceReportFlow);
$('#b313Finish')?.addEventListener('click', advanceReportFlow);
$('#previewBack')?.addEventListener('click', () => showSection('b313'));

$('#reportForm').addEventListener('submit', async e => {
  e.preventDefault();
  await saveReportData();
});
async function saveReportData() {
  const revision = editorRevision;
  try {
    const data = {
      report: {
        ...formObject($('#reportForm')),
        id_reporte: currentReportId || ''
      },
      equipment: readEquipment(),
      operation: readOperation()
    };
    const result = await window.inimec.saveReport(data);
    if (revision !== editorRevision) return false;
    currentReportId = result.id;
    $('#id_reporte').value = currentReportId;
    $('#reportBadge').textContent = `Reporte: ${result.numero_reporte}`;
    $('#saveHint').textContent =
      `Guardado correctamente · ID ${currentReportId}`;
    toast(`Reporte ${result.numero_reporte} guardado.`);
    await loadReports();
    return revision === editorRevision;
  } catch (err) {
    toast(err.message || 'No se pudo guardar el reporte.', true);
    console.error(err);
    return false;
  }
}
$('#saveEquipment').addEventListener('click', async () => {
  if (!currentReportId) {
    toast('Guarda primero los datos generales del reporte.', true);
    showSection('generales');
    return;
  }
  const ok = await saveReportData();
  if (ok) toast('Equipo y condiciones de operación guardados.');
});
$('#addRow').addEventListener('click', () => addElementRow());
$('#saveElements').addEventListener('click', saveElements);
$('#loadElements').addEventListener('click', loadElements);
$('#refreshPreview')?.addEventListener('click', refreshPreview);
$('#printReport').addEventListener('click', () => {
  refreshPreview();
  window.print();
});
$('#searchButton').addEventListener('click', () =>
  loadReports($('#searchReports').value)
);
$('#searchReports').addEventListener('keydown', e => {
  if (e.key === 'Enter') loadReports(e.target.value);
});

const elementFields = [
  ['numero_elemento', 'N.º', true],
  ['descripcion_elemento', 'Elemento', true],
  ['nivel_inspeccion', 'Nivel'],
  ['diametro_nominal_nps', 'NPS'],
  ['diametro_exterior_pulg', 'Ø exterior'],
  ['longitud_inspeccion_m', 'Longitud'],
  ['especificacion_material', 'Material'],
  ['espesor_nominal_pulg', 'Espesor nominal'],
  ['espesor_inicial_pulg', 'Espesor inicial'],
  ['espesor_promedio_actual_pulg', 'Espesor promedio actual'],
  ['espesor_anterior_pulg', 'Espesor anterior'],
  ['tecnica_espesor_actual', 'Técnica'],
  ['notas', 'Notas']
];
function addElementRow(data = {}) {
  const tr = document.createElement('tr');
  if (data.id_elemento) tr.dataset.id = data.id_elemento;
  elementFields.forEach(([name, label]) => {
    const td = document.createElement('td');
    const input = document.createElement('input');
    input.name = name;
    input.setAttribute('aria-label', label);
    input.value = data[name] ?? '';
    if (
      [
        'diametro_nominal_nps',
        'diametro_exterior_pulg',
        'longitud_inspeccion_m',
        'espesor_nominal_pulg',
        'espesor_inicial_pulg',
        'espesor_promedio_actual_pulg'
      ].includes(name)
    )
      ((input.type = 'number'), (input.step = 'any'));
    if (name === 'espesor_anterior_pulg') {
      input.type = 'text';
      input.placeholder = 'Espesor numérico o NE';
    }
    if (name === 'numero_elemento') input.placeholder = '1';
    if (name === 'descripcion_elemento')
      input.placeholder = 'Tramo / codo / tee';
    if (name === 'notas') input.placeholder = 'Opcional';
    td.appendChild(input);
    tr.appendChild(td);
  });
  const action = document.createElement('td');
  const del = document.createElement('button');
  del.className = 'row-delete';
  del.textContent = '×';
  del.title = 'Quitar fila';
  del.addEventListener('click', () => {
    tr.remove();
    updateElementCount();
  });
  action.appendChild(del);
  tr.appendChild(action);
  $('#elementsTable tbody').appendChild(tr);
  updateElementCount();
}
function updateElementCount() {
  $('#elementCount').textContent =
    `${$('#elementsTable tbody').children.length} elementos`;
}
function readElementRows() {
  return $$('#elementsTable tbody tr').map(tr => {
    const item = {};
    if (tr.dataset.id) item.id_elemento = tr.dataset.id;
    $$('input', tr).forEach(input => (item[input.name] = input.value));
    return item;
  });
}
async function saveElements() {
  if (!currentReportId) {
    toast('Guarda primero los datos generales del reporte.', true);
    showSection('generales');
    return;
  }
  try {
    const revision = editorRevision;
    const result = await window.inimec.saveElements({
      reportId: currentReportId,
      elements: readElementRows()
    });
    if (revision !== editorRevision) return;
    $('#elementsTable tbody').replaceChildren();
    result.forEach(addElementRow);
    updateElementCount();
    toast('Tabla de inspección guardada.');
  } catch (err) {
    toast(err.message || 'No se pudo guardar la tabla.', true);
    console.error(err);
  }
}
async function loadElements() {
  if (!currentReportId) {
    toast('Primero abre o guarda un reporte.', true);
    return;
  }
  try {
    const revision = editorRevision;
    const rows = await window.inimec.getElements(currentReportId);
    if (revision !== editorRevision) return;
    $('#elementsTable tbody').replaceChildren();
    rows.forEach(addElementRow);
    if (!rows.length) addElementRow();
    updateElementCount();
    toast(`${rows.length} elementos cargados.`);
  } catch (err) {
    toast(err.message || 'No se pudieron cargar los elementos.', true);
  }
}

function statusBadge(status) {
  const cls =
    status === 'APROBADO'
      ? 'state-aprobado'
      : status === 'BORRADOR'
        ? 'state-borrador'
        : '';
  return `<span class="state ${cls}">${escapeHtml((status || 'BORRADOR').replaceAll('_', ' '))}</span>`;
}
function renderReportRow(r, recent = false) {
  const tr = document.createElement('tr');
  const fields = recent
    ? [r.numero_reporte, r.udc || '—', r.cliente || '—', r.fecha_reporte || '—']
    : [
        r.numero_reporte,
        r.udc || '—',
        r.cliente || '—',
        r.obra || '—',
        r.fecha_reporte || '—'
      ];
  fields.forEach((v, i) => {
    const td = document.createElement('td');
    td.textContent = v || '—';
    if (i === 0) td.style.fontWeight = '700';
    tr.appendChild(td);
  });
  const state = document.createElement('td');
  state.innerHTML = statusBadge(r.estado);
  tr.appendChild(state);
  const action = document.createElement('td');
  const btn = document.createElement('button');
  btn.className = 'row-action';
  btn.textContent = 'Abrir';
  btn.addEventListener('click', () => openReport(r.id_reporte));
  action.appendChild(btn);
  tr.appendChild(action);
  return tr;
}
async function loadReports(term = '') {
  try {
    cachedReports = await window.inimec.listReports(term);
    const all = $('#allReportRows');
    all.replaceChildren();
    const recent = $('#recentRows');
    recent.replaceChildren();
    cachedReports.forEach(r => {
      all.appendChild(renderReportRow(r));
    });
    cachedReports
      .slice(0, 5)
      .forEach(r => recent.appendChild(renderReportRow(r, true)));
    if (!cachedReports.length) {
      all.innerHTML =
        '<tr><td colspan="7" class="empty">No se encontraron reportes.</td></tr>';
      recent.innerHTML =
        '<tr><td colspan="6" class="empty">Todavía no hay reportes guardados.</td></tr>';
    }
    $('#statTotal').textContent = cachedReports.length;
    $('#statDrafts').textContent = cachedReports.filter(
      r => r.estado === 'BORRADOR'
    ).length;
  } catch (err) {
    $('#allReportRows').innerHTML =
      '<tr><td colspan="7" class="empty">No se pudieron cargar los reportes.</td></tr>';
    $('#recentRows').innerHTML =
      '<tr><td colspan="6" class="empty">No se pudo conectar con la base de datos.</td></tr>';
    console.error(err);
  }
}
async function openReport(id) {
  const revision = ++editorRevision;
  try {
    if (currentReportId && typeof saveB313Draft === 'function')
      saveB313Draft(false);
    clearTimeout(catalogSaveTimer);
    clearTimeout(b313SaveTimer);
    const data = await window.inimec.getReport(id);
    if (revision !== editorRevision) return;
    if (!data) {
      toast('No se encontró el reporte.', true);
      return;
    }
    currentReportId = Number(data.report.id_reporte);
    resetFields($('#reportForm'));
    resetFields($('#equipmentForm'));
    resetFields($('#operationForm'));
    b313CatalogCache = [];
    $('#catalogTable tbody').replaceChildren();
    $('#b313Rows').replaceChildren();
    $('#elementsTable tbody').replaceChildren();
    resetB313Parameters();
    $('#id_reporte').value = currentReportId;
    setForm($('#reportForm'), data.report);
    setForm($('#equipmentForm'), data.equipment);
    setForm($('#operationForm'), data.operation);
    $('#reportBadge').textContent = `Reporte: ${data.report.numero_reporte}`;
    $('#saveHint').textContent =
      'Reporte cargado. Puedes editarlo y guardar los cambios.';
    await Promise.all([
      loadElements(),
      loadB313Catalog(),
      loadB313DraftForReport(currentReportId)
    ]);
    if (revision !== editorRevision) return;
    showSection('generales');
    toast(`Reporte ${data.report.numero_reporte} abierto.`);
  } catch (err) {
    toast(err.message || 'No se pudo abrir el reporte.', true);
    console.error(err);
  }
}
function pairs(items) {
  let html = '';
  for (let i = 0; i < items.length; i += 2) {
    html += `<tr><td class="key">${escapeHtml(items[i][0])}</td><td>${escapeHtml(items[i][1] || '—')}</td>`;
    if (items[i + 1])
      html += `<td class="key">${escapeHtml(items[i + 1][0])}</td><td>${escapeHtml(items[i + 1][1] || '—')}</td>`;
    else html += '<td class="key"></td><td>—</td>';
    html += '</tr>';
  }
  return html;
}
function refreshPreview() {
  const r = formObject($('#reportForm'));
  const e = readEquipment();
  const o = readOperation();
  $('#pv_numero').textContent = r.numero_reporte || 'SIN NÚMERO';
  $('#previewGeneral').innerHTML = pairs([
    ['UDC', r.udc],
    ['Cliente', r.cliente],
    ['Obra / proyecto', r.obra],
    ['Contrato', r.contrato_numero],
    ['Orden de servicio', r.orden_servicio],
    ['Línea', r.nombre_linea],
    ['Isométrico', r.isometrico_numero],
    ['TAG SAP', r.tag_sap],
    ['Tipo de producto', r.tipo_producto],
    ['Norma', r.norma_referencia],
    [
      'Presión máxima de operación',
      $('#b313_pressure_kg')?.value
        ? `${$('#b313_pressure_kg').value} kg/cm²`
        : ''
    ],
    ['Fecha del reporte', r.fecha_reporte],
    [
      'Periodo de inspección',
      [r.fecha_inspeccion_inicio, r.fecha_inspeccion_fin]
        .filter(Boolean)
        .join(' a ')
    ],
    ['Año de construcción', r.anio_construccion],
    ['Estado', (r.estado || 'BORRADOR').replaceAll('_', ' ')]
  ]);
  const equipmentPreview = $('#previewEquipment');
  if (equipmentPreview)
    equipmentPreview.innerHTML = pairs([
      ['Identificador', e.identificador_equipo],
      ['Tipo de equipo', e.tipo_equipo],
      ['NPS', e.diametro_nominal_nps],
      ['Diámetro exterior (pulg)', e.diametro_exterior_pulg],
      ['Material', e.especificacion_material],
      ['Grupo de material', e.grupo_material],
      ['Cédula', e.cedula],
      ['Espesor nominal (pulg)', e.espesor_nominal_pulg],
      [
        'Presión de operación',
        o.presion_operacion
          ? `${o.presion_operacion} ${o.unidad_presion || ''}`
          : ''
      ],
      [
        'Temperatura de operación',
        o.temperatura_operacion
          ? `${o.temperatura_operacion} °${o.unidad_temperatura || 'C'}`
          : ''
      ],
      ['Fluido de servicio', o.fluido_servicio],
      [
        'Presión de diseño',
        o.presion_diseno
          ? `${o.presion_diseno} ${o.unidad_presion_diseno || ''}`
          : ''
      ]
    ]);
  // Los resultados de la plantilla B31.3 se toman de la tabla actual; no se inventan datos.
  const tbody = $('#previewCalcRows');
  tbody.replaceChildren();
  const fields = [
    'no',
    'elemento',
    'nps',
    'od',
    'material',
    'smys',
    'e',
    'initial',
    'minCurrent',
    'pressureThickness',
    'struct',
    'alert',
    'st',
    'lt',
    'remaining',
    'nextInspection',
    'pmpoPsi',
    'pmpoKg',
    'verdict'
  ];
  const fieldMap = {
    pressureThickness: 'tb',
    minCurrent: 'current',
    alert: 'tAlert',
    st: 'vcShort',
    lt: 'vcLong',
    remaining: 'life',
    nextInspection: 'nextDate',
    pmpoPsi: 'pmpoPsi',
    pmpoKg: 'pmpoKg'
  };
  $$('#b313Rows tr').forEach(source => {
    const tr = document.createElement('tr');
    fields.forEach(key => {
      const td = document.createElement('td');
      const actual =
        source.querySelector(`[data-key="${fieldMap[key] || key}"]`) ||
        source.querySelector(`[data-result="${fieldMap[key] || key}"]`);
      td.textContent =
        (actual?.value ?? actual?.textContent ?? '').trim() || '—';
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  if (!tbody.children.length)
    tbody.innerHTML =
      '<tr><td colspan="19">Sin elementos calculados.</td></tr>';
  $('#pv_observaciones').textContent =
    r.observaciones_generales || 'Sin observaciones registradas.';
}
async function initialize() {
  try {
    const status = await window.inimec.testConnection();
    $('#dbStatus').textContent = `MySQL conectado · ${status.database}`;
    $('#statConnection').textContent = 'Conectado';
    $('#statConnection').style.color = 'var(--green)';
    await loadReports();
  } catch (err) {
    $('#dbStatus').textContent = 'MySQL sin conexión';
    $('#statConnection').textContent = 'Sin conexión';
    $('#statConnection').style.color = 'var(--red)';
    toast(
      'No se pudo conectar a MySQL. Revisa puerto, usuario y contraseña.',
      true
    );
    console.error(err);
  }
  addElementRow();
}
initialize();

const b313Fields = [
  ['no', 'No.', 'text'],
  ['elemento', 'ELEMENTO', 'text'],
  ['nps', 'D (Pulg.)', 'text'],
  ['od', 'Dext. (Pulg.)', 'number'],
  ['nivel', 'Nivel', 'text'],
  ['material', 'Espec. De Material', 'text'],
  ['smys', 'S', 'number'],
  ['e', 'E', 'number'],
  ['average', 'Espesor promedio actual (in)', 'number'],
  ['initial', 'Espesor nominal (in)', 'select'],
  ['previous', 'Espesor anterior (in)', 'text'],
  ['tbInput', 'Espesor Req. Por presión interna tb (in)', 'readonly'],
  ['struct', 'Espesor Minimo Estructural te (in)', 'number'],
  ['tAlertInput', 'Espesor Minimo de alerta ta (in)', 'readonly'],
  ['current', 'Espesor Minimo actual tm (in)', 'number'],
  ['technique', 'Técnica con la que se encontró el "tm"', 'text'],
  ['vcShortInput', 'Velocidad de Corrosión (in/año) ST', 'readonly'],
  ['vcLongInput', 'Velocidad de Corrosión (in/año) LT', 'readonly'],
  ['lifeInput', 'TVR (años)', 'readonly'],
  ['nextDateInput', 'Fecha de Próxima Inspección', 'readonly'],
  ['retireDateInput', 'Fecha de Retiro Probable', 'readonly'],
  ['pmpoPsiInput', 'PMPO (lbs/plg²)', 'readonly'],
  ['pmpoKgInput', 'PMPO (kg/cm²)', 'readonly'],
  ['verdictInput', 'DICTAMEN', 'select'],
  ['previousYear', 'AÑO DE INSPECCIÓN PREVIA', 'number'],
  ['buildYear', 'AÑO DE CONSTRUCCIÓN', 'number']
];
