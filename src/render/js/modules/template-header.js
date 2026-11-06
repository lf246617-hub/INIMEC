// Una captura compartida para Datos generales y Completar datos de la plantilla.
let templateExportValues = {};
const templateSignerKeys = ['realizo', 'reviso', 'aprobo', 'recibe'];
const templateHeaderKeys = new Set(
  templateHeaderFields.map(field => field.key)
);
let headerSyncingCalculation = false;

function headerFieldsHtml(mirror = false) {
  return templateHeaderFields
    .map(field => {
      const attributes = `${mirror ? `data-template-field="${field.key}"` : `name="${field.key}" data-header-field="${field.key}"`} data-template-cell="${field.cell}"`;
      const control =
        field.type === 'textarea'
          ? `<textarea ${attributes} rows="2"></textarea>`
          : `<input ${attributes} type="${field.type || 'text'}"${field.required ? ' required' : ''}${field.type === 'number' ? ` step="${field.step || 'any'}"` : ''}${field.min ? ` min="${field.min}"` : ''}${field.max ? ` max="${field.max}"` : ''} placeholder="${field.key === 'pressureKg' ? 'kg/cm²' : field.key === 'temperatureC' ? '°C' : ''}" value="${field.initial || ''}">`;
      return `<label${field.hidden ? ' hidden' : ''}${field.type === 'textarea' ? ' class="span-2"' : ''}>${escapeHtml(field.label)}${control}</label>`;
    })
    .join('');
}
$('#generalHeaderFields').innerHTML = headerFieldsHtml();
$('#templateHeaderFields').innerHTML = headerFieldsHtml(true);

function headerNumber(value) {
  return value !== '' && value != null && Number.isFinite(Number(value))
    ? Number(value)
    : null;
}
function headerConverted(value, convert) {
  const number = headerNumber(value);
  if (number === null) return '';
  const converted = convert(number);
  return Number.isFinite(converted) ? String(converted) : '';
}
function readTemplateHeader() {
  const values = Object.fromEntries(
    templateHeaderFields.map(({ key }) => [
      key,
      $(`[data-header-field="${key}"]`).value
    ])
  );
  // La precisión de PSI se conserva aunque se presente con dos decimales.
  if (Object.hasOwn(templateExportValues, 'pressurePsi'))
    values.pressurePsi = templateExportValues.pressurePsi;
  else {
    const field = $('[data-header-field="pressurePsi"]');
    if (field.dataset.precisionDisplay === field.value)
      values.pressurePsi = field.dataset.precisionValue;
  }
  return values;
}
function paintTemplateHeader() {
  const values = readTemplateHeader();
  for (const { key } of templateHeaderFields) {
    const value =
      key === 'pressurePsi' && headerNumber(values[key]) !== null
        ? Number(values[key]).toFixed(2)
        : String(values[key] ?? '');
    for (const field of $$(
      `[data-header-field="${key}"], [data-template-field="${key}"]`
    )) {
      if (document.activeElement !== field) field.value = value;
      if (key === 'pressurePsi') {
        field.dataset.precisionValue = values[key] ?? '';
        field.dataset.precisionDisplay = field.value;
      }
    }
  }
}
function writeHeaderValues(values) {
  for (const { key } of templateHeaderFields) {
    if (!Object.hasOwn(values, key)) continue;
    $(`[data-header-field="${key}"]`).value = values[key] ?? '';
    if (key === 'pressurePsi') {
      const field = $('[data-header-field="pressurePsi"]');
      field.dataset.precisionValue = values[key] ?? '';
      field.dataset.precisionDisplay = field.value;
    }
  }
  paintTemplateHeader();
}
function syncHeaderCalculation({ notify = false, key } = {}) {
  const values = readTemplateHeader();
  $('#b313_pressure_kg').value = values.pressureKg;
  displayPressurePsi(values.pressurePsi);
  $('#b313_build_date').value = values.anio_construccion;
  if (notify) {
    if (key === 'anio_construccion') {
      headerSyncingCalculation = true;
      try {
        $('#b313_build_date').dispatchEvent(
          new Event('input', { bubbles: true })
        );
      } finally {
        headerSyncingCalculation = false;
      }
    } else {
      refreshNominalRecommendations();
      calculateB313();
    }
  }
}
function collectTemplateExportFields() {
  return { ...templateExportValues };
}
function resetTemplateExportFields() {
  templateExportValues = {};
  if (typeof resetSigners === 'function') resetSigners();
  $$('[data-template-field]').forEach(field => {
    field.value = '';
  });
  $('#openExcel').disabled = true;
  $('#exportStatus').textContent =
    'Se usará PLANTILLA.xlsx: 15 elementos por hoja.';
}
function hydrateTemplateHeaderFromRecord(
  report = {},
  equipment = {},
  operation = {}
) {
  const temperature = headerNumber(operation.temperatura_operacion);
  const celsius =
    temperature === null
      ? ''
      : operation.unidad_temperatura === 'F'
        ? formulaValue('fToC', {value:temperature})
        : temperature;
  const pressure = headerNumber(operation.presion_operacion);
  const converters = {psi:'psiToKg',bar:'barToKg',kPa:'kpaToKg',MPa:'mpaToKg'};
  const converter = converters[operation.unidad_presion];
  const kg = pressure === null ? '' : converter ? formulaValue(converter, {value:pressure}) : pressure;
  const psi =
    headerNumber(operation.presion_operacion_psi) ??
    (operation.unidad_presion === 'psi' && pressure !== null
      ? pressure
      : headerConverted(kg, value => formulaValue('kgToPsi', {value})));
  writeHeaderValues({
    ...Object.fromEntries(
      templateHeaderFields
        .filter(({ key }) => Object.hasOwn(report, key))
        .map(({ key }) => [key, report[key]])
    ),
    orden_trabajo: report.orden_trabajo ?? report.orden_servicio ?? '',
    instalacion: report.instalacion ?? report.ubicacion_tecnica ?? '',
    fluido_servicio: operation.fluido_servicio ?? report.tipo_producto ?? '',
    diametro_nominal_nps: equipment.diametro_nominal_nps ?? '',
    pressureKg: kg,
    pressurePsi: psi,
    temperatureC: celsius,
    temperatureF: headerConverted(celsius, value => formulaValue('cToF', {value}))
  });
  applySavedConversionRules();
  syncHeaderCalculation();
}
function applyTemplateExportFields(values = {}, calculationFields = {}) {
  templateExportValues =
    values && typeof values === 'object' && !Array.isArray(values)
      ? { ...values }
      : {};
  // Compatibilidad con borradores 1.4.0 y con los parámetros de cálculo previos.
  if (
    !Object.hasOwn(templateExportValues, 'temperatureC') &&
    Object.hasOwn(templateExportValues, 'temperatura_operacion')
  ) {
    const celsius =
      templateExportValues.unidad_temperatura === 'F'
        ? headerConverted(
            templateExportValues.temperatura_operacion,
            value => formulaValue('fToC', {value})
          )
        : templateExportValues.temperatura_operacion;
    templateExportValues.temperatureC = celsius;
    templateExportValues.temperatureF = headerConverted(
      celsius,
      value => formulaValue('cToF', {value})
    );
  }
  const recovered = {};
  for (const [key, id] of [
    ['pressureKg', 'b313_pressure_kg'],
    ['pressurePsi', 'b313_pressure_psi'],
    ['anio_construccion', 'b313_build_date']
  ]) {
    if (Object.hasOwn(calculationFields, id))
      recovered[key] = calculationFields[id];
  }
  Object.assign(
    recovered,
    Object.fromEntries(
      Object.entries(templateExportValues).filter(([key]) =>
        templateHeaderKeys.has(key)
      )
    )
  );
  if (Object.hasOwn(recovered, 'pressurePsi'))
    templateExportValues.pressurePsi = recovered.pressurePsi;
  writeHeaderValues(recovered);
  for (const field of $$('[data-template-field]')) {
    if (!templateHeaderKeys.has(field.dataset.templateField))
      field.value = templateExportValues[field.dataset.templateField] ?? '';
  }
  applySavedConversionRules();
  syncHeaderCalculation();
  hydrateSigners();
}
function applySavedConversionRules() {
  const header = readTemplateHeader();
  const converted = {};
  if (FormulaEngine.current.values.kgToPsi !== FormulaEngine.defaults.kgToPsi)
    converted.pressurePsi = headerConverted(header.pressureKg, value => formulaValue('kgToPsi', {value}));
  if (FormulaEngine.current.values.cToF !== FormulaEngine.defaults.cToF)
    converted.temperatureF = headerConverted(header.temperatureC, value => formulaValue('cToF', {value}));
  Object.assign(templateExportValues, converted);
  writeHeaderValues(converted);
}
function readGeneralReport() {
  const values = readTemplateHeader();
  return {
    estado: 'BORRADOR',
    ...reportRecord,
    ...collectSigners(),
    ...formObject($('#reportForm')),
    orden_servicio: values.orden_trabajo,
    ubicacion_tecnica: values.instalacion,
    tipo_producto: values.fluido_servicio,
    observaciones_generales:
      templateExportValues.observaciones_generales ??
      reportRecord.observaciones_generales ??
      ''
  };
}
function headerEquipmentValues() {
  const values = readTemplateHeader();
  return {
    diametro_nominal_nps:
      workbookTemplatePreview.nominalDiameter(values.diametro_nominal_nps) ??
      '',
    nombre_linea: values.nombre_linea
  };
}
function headerOperationValues() {
  const values = readTemplateHeader();
  return {
    presion_operacion: values.pressureKg,
    unidad_presion: 'kg/cm2',
    presion_operacion_psi: values.pressurePsi,
    temperatura_operacion: values.temperatureC,
    unidad_temperatura: 'C',
    temperatura_operacion_f: values.temperatureF,
    fluido_servicio: values.fluido_servicio
  };
}
function updateTemplateHeader(key, value, { fromCalculation = false } = {}) {
  const changes = { [key]: value };
  if (key === 'pressureKg')
    changes.pressurePsi = headerConverted(value, number => formulaValue('kgToPsi', {value:number}));
  if (key === 'pressurePsi')
    changes.pressureKg = headerConverted(value, number => formulaValue('psiToKg', {value:number}));
  if (key === 'temperatureC')
    changes.temperatureF = headerConverted(
      value,
      number => formulaValue('cToF', {value:number})
    );
  if (key === 'temperatureF')
    changes.temperatureC = headerConverted(
      value,
      number => formulaValue('fToC', {value:number})
    );
  Object.assign(templateExportValues, changes);
  if (typeof showFormulaErrors === 'function') showFormulaErrors();
  writeHeaderValues(changes);
  if (['pressureKg', 'pressurePsi', 'anio_construccion'].includes(key)) {
    syncHeaderCalculation({ notify: !fromCalculation, key });
    if (fromCalculation) baseCalculateB313();
  }
  if (currentReportId) scheduleB313Save();
}
document.addEventListener('input', event => {
  const field = event.target.closest(
    '[data-header-field], [data-template-field]'
  );
  if (field) {
    const key = field.dataset.headerField || field.dataset.templateField;
    if (templateHeaderKeys.has(key)) updateTemplateHeader(key, field.value);
    else {
      templateExportValues[key] = field.value;
      if (currentReportId) scheduleB313Save();
    }
    if ($('#section-preview').classList.contains('show'))
      renderTemplatePreview();
    return;
  }
  const calculationKeys = {
    b313_pressure_kg: 'pressureKg',
    b313_pressure_psi: 'pressurePsi',
    b313_build_date: 'anio_construccion'
  };
  const key = calculationKeys[event.target.id];
  if (key && !headerSyncingCalculation)
    updateTemplateHeader(key, event.target.value, { fromCalculation: true });
});
document.addEventListener('change', event => {
  if (
    event.target.matches(
      '[data-header-field="pressurePsi"], [data-template-field="pressurePsi"]'
    )
  ) {
    const number = headerNumber(event.target.value);
    event.target.value = number === null ? '' : number.toFixed(2);
    paintTemplateHeader();
  }
});
