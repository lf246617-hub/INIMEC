// Datos adicionales solicitados por PLANTILLA.xlsx; se guardan en el borrador.
let templateExportValues = {};
let reportExportBusy = false;
const templateSignerKeys = ['realizo', 'reviso', 'aprobo', 'recibe'];
function collectTemplateExportFields() {
  return { ...templateExportValues };
}
function applyTemplateExportFields(values = {}) {
  templateExportValues =
    values && typeof values === 'object' && !Array.isArray(values)
      ? { ...values }
      : {};
}
function resetTemplateExportFields() {
  templateExportValues = {};
  document.querySelectorAll('[data-template-field]').forEach(field => {
    field.value = field.tagName === 'SELECT' ? 'C' : '';
  });
  document.querySelector('#openExcel').disabled = true;
  document.querySelector('#openPdf').disabled = true;
  document.querySelector('#exportStatus').textContent =
    'Se usará PLANTILLA.xlsx: 15 elementos por hoja.';
}
function finiteExportNumber(value) {
  return Number.isFinite(value) ? value : null;
}
function buildReportExportPayload() {
  const report = formObject($('#reportForm'));
  const equipment = readEquipment();
  const operation = readOperation();
  const defaults = {
    orden_trabajo: report.orden_trabajo || report.orden_servicio || '',
    orden_compra: report.orden_compra || '',
    instalacion: report.instalacion || report.ubicacion_tecnica || '',
    localizacion: report.localizacion || '',
    area_contractual: report.area_contractual || '',
    fluido_servicio: operation.fluido_servicio || report.tipo_producto || '',
    diametro_nominal_nps: equipment.diametro_nominal_nps || '',
    temperatura_operacion: operation.temperatura_operacion || '',
    unidad_temperatura: operation.unidad_temperatura || 'C'
  };
  const fields = { ...defaults, ...templateExportValues };
  for (const name of [
    'orden_trabajo',
    'orden_compra',
    'instalacion',
    'localizacion',
    'area_contractual'
  ])
    report[name] = fields[name];
  // Las alternativas antiguas no deben reintroducir un dato que se borró aquí.
  if (Object.hasOwn(templateExportValues, 'orden_trabajo'))
    report.orden_servicio = fields.orden_trabajo;
  if (Object.hasOwn(templateExportValues, 'instalacion'))
    report.ubicacion_tecnica = fields.instalacion;
  if (Object.hasOwn(templateExportValues, 'fluido_servicio'))
    report.tipo_producto = fields.fluido_servicio;
  equipment.diametro_nominal_nps = fields.diametro_nominal_nps;
  operation.fluido_servicio = fields.fluido_servicio;
  operation.temperatura_operacion = fields.temperatura_operacion;
  operation.unidad_temperatura = fields.unidad_temperatura;
  if (
    Object.hasOwn(templateExportValues, 'temperatura_operacion') ||
    Object.hasOwn(templateExportValues, 'unidad_temperatura')
  )
    delete operation.temperatura_operacion_f;
  const parameters = {
    pressureKg: finiteExportNumber(readPressureField('b313_pressure_kg')),
    pressurePsi: finiteExportNumber(readPressurePsi()),
    lastDate: $('#b313_last_date').value,
    previousYear: finiteExportNumber(readPressureField('b313_prev_date')),
    buildYear: finiteExportNumber(readPressureField('b313_build_date'))
  };
  const calculate =
    typeof baseCalculateB313 === 'function' ? baseCalculateB313 : calculateB313;
  // Siempre se exportan todos los elementos, incluso los ocultos por un filtro.
  const elements = calculate().map(row => ({
    ...row.v,
    e: row.e,
    tb: row.tb,
    struct: row.struct,
    tAlert: row.tAlert,
    vcS: row.vcS,
    vcL: row.vcL,
    life: row.life,
    nextDate: row.nextDate,
    retireDate: row.retireDate,
    pmpo: row.pmpo,
    pmpoKg: row.pmpo / 14.2233,
    verdict: row.verdict
  }));
  const signatures = Object.fromEntries(
    templateSignerKeys.map(key => [
      key,
      Object.fromEntries(
        ['name', 'role', 'qualification'].map(part => [
          part,
          fields[`${key}_${part}`] || ''
        ])
      )
    ])
  );
  return {
    report,
    equipment,
    operation,
    parameters,
    elements,
    signatures,
    openAfterExport: $('#openExcelAfterExport').checked
  };
}
function templatePreviewNumber(value, decimals = 3) {
  return value !== null &&
    value !== undefined &&
    value !== '' &&
    Number.isFinite(Number(value))
    ? Number(value).toFixed(decimals)
    : '';
}
function templatePreviewDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return '';
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
}
function renderTemplatePreview() {
  const payload = buildReportExportPayload();
  const { report, operation, equipment, parameters, elements, signatures } =
    payload;
  const values = {
    orden_trabajo: report.orden_trabajo,
    orden_compra: report.orden_compra,
    instalacion: report.instalacion,
    localizacion: report.localizacion,
    area_contractual: report.area_contractual,
    fluido_servicio: operation.fluido_servicio,
    diametro_nominal_nps: equipment.diametro_nominal_nps,
    temperatura_operacion: operation.temperatura_operacion,
    unidad_temperatura: operation.unidad_temperatura,
    ...templateExportValues
  };
  $$('[data-template-field]').forEach(field => {
    const value = String(
      values[field.dataset.templateField] ??
        (field.tagName === 'SELECT' ? 'C' : '')
    );
    if (field.value !== value && document.activeElement !== field)
      field.value = value;
  });
  const perPage = 15,
    total = Math.max(1, Math.ceil(elements.length / perPage));
  const columns = [
    ['no', 'No. ELEMENTO'],
    ['elemento', 'ELEMENTO'],
    ['nps', 'D (pulg.)'],
    ['od', 'Dext. (pulg.)'],
    ['nivel', 'Nivel'],
    ['material', 'Espec. de material'],
    ['smys', 'S'],
    ['e', 'E'],
    ['initial', 'Espesor inicial o nominal'],
    ['previous', 'Espesor anterior (in)'],
    ['tb', 'tb (in)'],
    ['struct', 'te (in)'],
    ['tAlert', 'ta (in)'],
    ['current', 'tm (in)'],
    ['technique', 'Técnica'],
    ['vcS', 'Vc ST (in/año)'],
    ['vcL', 'Vc LT (in/año)'],
    ['life', 'TVR (años)'],
    ['nextDate', 'Próxima inspección'],
    ['retireDate', 'Retiro probable'],
    ['pmpo', 'PMPO (psi)'],
    ['pmpoKg', 'PMPO (kg/cm²)'],
    ['verdict', 'Dictamen']
  ];
  const html = Array.from({ length: total }, (_, page) => {
    const group = elements.slice(page * perPage, (page + 1) * perPage);
    const numberId = page === 0 ? ' id="pv_numero"' : '';
    const temperature =
      operation.temperatura_operacion === ''
        ? null
        : Number(operation.temperatura_operacion);
    const celsius = Number.isFinite(temperature)
      ? operation.unidad_temperatura === 'F'
        ? ((temperature - 32) * 5) / 9
        : temperature
      : null;
    const header = [
      ['Reporte', report.numero_reporte],
      ['Fecha', templatePreviewDate(report.fecha_reporte)],
      ['Hoja', `${page + 1} de ${total}`],
      ['Cliente', report.cliente],
      ['Orden de trabajo', report.orden_trabajo],
      ['UDC', report.udc],
      ['Norma de referencia', report.norma_referencia],
      ['Nombre de la línea', report.nombre_linea || equipment.nombre_linea],
      ['Orden de compra', report.orden_compra],
      ['Instalación', report.instalacion],
      ['Localización', report.localizacion],
      ['Servicio', operation.fluido_servicio],
      ['Descripción de la obra', report.descripcion_obra],
      ['Área contractual', report.area_contractual],
      ['Diámetro nominal (NPS)', equipment.diametro_nominal_nps],
      [
        'Presión máxima de operación',
        [
          parameters.pressureKg !== null
            ? templatePreviewNumber(parameters.pressureKg, 2) + ' kg/cm²'
            : '',
          parameters.pressurePsi !== null
            ? templatePreviewNumber(parameters.pressurePsi, 2) + ' psi'
            : ''
        ]
          .filter(Boolean)
          .join(' / ')
      ],
      [
        'Temperatura máxima de operación',
        celsius === null
          ? ''
          : `${templatePreviewNumber(celsius, 2)} °C / ${templatePreviewNumber((celsius * 9) / 5 + 32, 2)} °F`
      ],
      ['Año de construcción', parameters.buildYear ?? report.anio_construccion]
    ];
    const rows = Array.from({ length: perPage }, (_, index) => {
      const item = group[index];
      return (
        '<tr' +
        (item ? ' data-filled="true"' : '') +
        '>' +
        columns
          .map(([key]) => {
            let value = item?.[key] ?? '';
            if (item) {
              if (['nextDate', 'retireDate'].includes(key))
                value = templatePreviewDate(value);
              else if (
                ['od', 'initial', 'tb', 'struct', 'tAlert', 'current'].includes(
                  key
                )
              )
                value = templatePreviewNumber(value, 3);
              else if (key === 'previous' && value !== 'NE')
                value = templatePreviewNumber(value, 3);
              else if (['vcS', 'vcL'].includes(key))
                value = templatePreviewNumber(value, 5);
              else if (['life', 'pmpo', 'pmpoKg'].includes(key))
                value = templatePreviewNumber(value, 2);
              else if (typeof value === 'number' && !Number.isFinite(value))
                value = '';
            }
            return `<td>${escapeHtml(value)}</td>`;
          })
          .join('') +
        '</tr>'
      );
    }).join('');
    return `<article class="report-paper template-report" ${page === 0 ? 'id="reportPreview"' : ''} data-template-page="${page + 1}">
      <div class="template-head"><img src="../../../assets/templates/inimec-logo.png" alt="INIMEC"><div><b>REPORTE DE MEDICIÓN DE ESPESORES POR ULTRASONIDO A LÍNEAS</b><small>HOJA ${page + 1} DE ${total}</small><strong${numberId}>${escapeHtml(report.numero_reporte || '')}</strong></div><img src="../../../assets/templates/perenco-logo.jpeg" alt="Logotipo de la plantilla"></div>
      <div class="report-band">DATOS GENERALES Y ACTIVIDADES</div><table class="report-data"><tbody ${page === 0 ? 'id="previewGeneral"' : ''}>${header.map(([label, value]) => `<tr><td class="key">${escapeHtml(label)}</td><td>${escapeHtml(value ?? '')}</td></tr>`).join('')}</tbody></table>
      <div class="template-subtitle">Cálculo espesor mínimo requerido y Presión Máxima Permisible de Operación (ASME B31.3)</div><div class="template-subtitle">Determinación de la Velocidad de Corrosión y Cálculo de Vida Remanente (API 570)</div>
      <div class="table-wrap template-table-wrap"><table class="report-elements" ${page === 0 ? 'id="previewCalcTable"' : ''}><thead><tr>${columns.map(([, label]) => `<th>${escapeHtml(label)}</th>`).join('')}</tr></thead><tbody ${page === 0 ? 'id="previewCalcRows"' : ''}>${rows}</tbody></table></div>
      <div class="report-band">OBSERVACIONES</div><p class="report-observations" ${page === 0 ? 'id="pv_observaciones"' : ''}>${escapeHtml(report.observaciones_generales || '')}</p>
      <div class="signature-grid template-signatures">${templateSignerKeys.map((key, index) => `<div><span>${['REALIZÓ', 'REVISÓ', 'APROBÓ', 'RECIBE'][index]}</span><div>${escapeHtml(signatures[key].name)}</div><small>${escapeHtml(signatures[key].role)}</small><small>${escapeHtml(signatures[key].qualification)}</small></div>`).join('')}</div>
    </article>`;
  }).join('');
  $('#reportPreviewPages').innerHTML = html;
}
async function exportCurrentReport() {
  if (reportExportBusy) return;
  const payload = buildReportExportPayload();
  if (!payload.elements.length) {
    toast('Agrega al menos un elemento antes de exportar.', true);
    return;
  }
  const revision = editorRevision;
  reportExportBusy = true;
  $('#printReport').disabled = true;
  $('#openExcel').disabled = true;
  $('#openPdf').disabled = true;
  $('#exportStatus').textContent =
    `Preparando ${payload.elements.length} elementos en ${Math.ceil(payload.elements.length / 15)} hojas. Selecciona dónde guardar el Excel y el PDF…`;
  try {
    const result = await window.inimec.exportReport(payload);
    if (revision !== editorRevision) return;
    if (result.canceled) {
      $('#exportStatus').textContent = 'Exportación cancelada.';
      return;
    }
    $('#openExcel').disabled = !result.xlsxPath;
    $('#openPdf').disabled = !result.pdfPath;
    $('#exportStatus').textContent = result.pdfError
      ? `Excel editable guardado: ${result.xlsxPath}. PDF no generado: ${result.pdfError}`
      : `Excel editable y PDF guardados (${Math.ceil(payload.elements.length / 15)} hojas). ${result.xlsxPath}`;
    if (result.openError)
      $('#exportStatus').textContent +=
        ' No se pudo abrir automáticamente; usa el botón Abrir Excel generado.';
    toast(
      result.pdfError
        ? 'Excel guardado. No se pudo generar el PDF.'
        : 'Excel y PDF guardados.',
      Boolean(result.pdfError)
    );
  } catch (error) {
    if (revision === editorRevision) {
      $('#exportStatus').textContent =
        error.message || 'No se pudo exportar el reporte.';
      toast($('#exportStatus').textContent, true);
    }
  } finally {
    reportExportBusy = false;
    $('#printReport').disabled = false;
  }
}
$('#templateFields').addEventListener('input', event => {
  const field = event.target.closest('[data-template-field]');
  if (!field) return;
  templateExportValues[field.dataset.templateField] = field.value;
  renderTemplatePreview();
  scheduleB313Save();
});
$('#printReport').addEventListener('click', exportCurrentReport);
for (const [id, kind] of [
  ['openExcel', 'xlsx'],
  ['openPdf', 'pdf']
]) {
  $('#' + id).addEventListener('click', async () => {
    try {
      await window.inimec.openExportedFile(kind);
    } catch (error) {
      toast(error.message || 'No se pudo abrir el archivo.', true);
    }
  });
}
