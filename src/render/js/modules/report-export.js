let reportExportBusy = false;
function finiteExportNumber(value) {
  return Number.isFinite(value) ? value : null;
}
function buildReportExportPayload() {
  const report = readGeneralReport();
  const equipment = readEquipment();
  const operation = readOperation();
  const fields = collectTemplateExportFields();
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
function renderTemplatePreview() {
  paintTemplateHeader();
  const values = collectTemplateExportFields();
  for (const field of $$('#templateFooterFields [data-template-field]')) {
    const value =
      values[field.dataset.templateField] ??
      (field.dataset.templateField === 'observaciones_generales'
        ? reportRecord.observaciones_generales
        : '') ??
      '';
    if (document.activeElement !== field) field.value = value;
  }
  renderWorkbookTemplatePreview(buildReportExportPayload());
}
async function exportCurrentReport() {
  if (reportExportBusy) return;
  if (!$('#reportForm').checkValidity()) {
    toast(
      'Completa el número de reporte y revisa los datos del encabezado.',
      true
    );
    $('#templateFields').open = true;
    return;
  }
  const payload = buildReportExportPayload();
  if (!payload.elements.length) {
    toast('Agrega al menos un elemento antes de exportar.', true);
    return;
  }
  const revision = editorRevision;
  reportExportBusy = true;
  $('#printReport').disabled = true;
  $('#openExcel').disabled = true;
  $('#exportStatus').textContent =
    `Preparando ${payload.elements.length} elementos en ${Math.ceil(payload.elements.length / 15)} hojas. Selecciona dónde guardar el Excel…`;
  try {
    const result = await window.inimec.exportReport(payload);
    if (revision !== editorRevision) return;
    if (result.canceled) {
      $('#exportStatus').textContent = 'Exportación cancelada.';
      return;
    }
    $('#openExcel').disabled = !result.xlsxPath;
    $('#exportStatus').textContent =
      `Excel editable guardado (${Math.ceil(payload.elements.length / 15)} hojas). ${result.xlsxPath}`;
    if (result.openError)
      $('#exportStatus').textContent +=
        ' No se pudo abrir automáticamente; usa el botón Abrir Excel generado.';
    toast('Excel guardado.');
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
$('#printReport').addEventListener('click', exportCurrentReport);
$('#openExcel').addEventListener('click', async () => {
  try {
    await window.inimec.openExportedFile('xlsx');
  } catch (error) {
    toast(error.message || 'No se pudo abrir el archivo.', true);
  }
});
