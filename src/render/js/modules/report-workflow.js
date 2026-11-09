const reportStateLabels = {BORRADOR:'Borrador',EN_REVISION:'En proceso',APROBADO:'Aprobado',CERRADO:'Cerrado',CANCELADO:'Cancelado'};
const reportWorkflowQueues = new Map();
function canManageReport(record) {
  const user = window.inimecUser;
  return Boolean(user && !user.mustChangePassword && (['ADMIN','CAPTURISTA'].includes(user.role) ||
    (user.role === 'LECTURA' && Number(record.autor_usuario_id) === Number(user.id))));
}
function reportStateLabel(state) {return reportStateLabels[state] || state || 'Borrador';}
function queueReportWorkflow(reportId,event,status) {
  const revision = editorRevision;
  const previous = reportWorkflowQueues.get(Number(reportId)) || Promise.resolve();
  const task = previous.catch(() => {}).then(async () => {
    const workflow = await window.inimec.updateReportWorkflow({reportId:Number(reportId),event,status});
    if (Number(currentReportId) === Number(reportId) && editorRevision === revision) {
      Object.assign(reportRecord,workflow);
      $('#reportBadge').textContent = `Reporte: ${reportRecord.numero_reporte} · ${reportStateLabel(workflow.estado)}`;
    }
    await loadReports();
    return workflow;
  });
  reportWorkflowQueues.set(Number(reportId),task);
  task.finally(() => {if (reportWorkflowQueues.get(Number(reportId)) === task) reportWorkflowQueues.delete(Number(reportId));}).catch(() => {});
  return task;
}
function markCalculationsReached() {
  if (!currentReportId || !canEditReport() || Number(reportRecord.paso_alcanzado) >= 3 || reportWorkflowQueues.has(Number(currentReportId))) return;
  queueReportWorkflow(currentReportId,'calculations').catch(error => toast(`No se pudo guardar el avance: ${error.message}`,true));
}
async function handleReportListChange(event) {
  const select = event.target.closest('[data-report-state]');if (!select) return;
  const report = cachedReports.find(row => Number(row.id_reporte) === Number(select.dataset.reportState));
  if (!report || !canManageReport(report)) return;
  const chosen = select.value;
  select.dataset.busy = 'true';select.disabled = true;
  try {await queueReportWorkflow(report.id_reporte,chosen === 'AUTO' ? 'automatic' : 'manual',chosen);}
  catch (error) {select.value = report.estado;toast(error.message,true);}
  finally {delete select.dataset.busy;select.disabled = !canManageReport(report);}
}
async function handleReportListClick(event) {
  const button = event.target.closest('[data-delete-report]');if (!button) return;
  const report = cachedReports.find(row => Number(row.id_reporte) === Number(button.dataset.deleteReport));
  if (!report || !canManageReport(report) || button.disabled) return;
  if (!confirm(`¿Mover el reporte ${report.numero_reporte} a la papelera? Podrás recuperarlo desde Consultar reportes.`)) return;
  button.dataset.busy = 'true';button.disabled = true;
  try {
    await (reportWorkflowQueues.get(Number(report.id_reporte)) || Promise.resolve()).catch(() => {});
    if (Number(currentReportId) === Number(report.id_reporte)) {clearTimeout(b313SaveTimer);clearTimeout(catalogSaveTimer);}
    await window.inimec.deleteReport(Number(report.id_reporte));
    if (Number(currentReportId) === Number(report.id_reporte)) {
      currentReportId = null;reportRecord = {};resetEditor();showSection('inicio');
    }
    await loadReports();if ($('#reportTrash').open) await loadDeletedReports();toast('Reporte enviado a la papelera.');
  } catch (error) {toast(error.message,true);delete button.dataset.busy;button.disabled = !canManageReport(report);}
}
for (const body of [$('#allReportRows'),$('#recentRows')]) {
  body.addEventListener('change',handleReportListChange);
  body.addEventListener('click',handleReportListClick);
}

let deletedReports = [];
let trashRequest = 0;
function renderDeletedReports() {
  const query = $('#trashSearch').value.trim().toLocaleLowerCase('es');
  const rows = deletedReports.filter(report => [report.numero_reporte,report.cliente].some(value => String(value || '').toLocaleLowerCase('es').includes(query)));
  const body = $('#deletedReportRows');
  body.replaceChildren();
  for (const report of rows) {
    const row = document.createElement('tr');
    const date = new Date(report.eliminado_en);
    for (const value of [report.numero_reporte,report.cliente,reportStateLabel(report.estado),Number.isNaN(date.getTime()) ? '' : date.toLocaleString('es-MX')]) {
      const cell = document.createElement('td');cell.textContent = value || '';row.append(cell);
    }
    const cell = document.createElement('td');
    const button = document.createElement('button');
    button.type = 'button';button.className = 'btn btn-primary';button.textContent = 'Recuperar';
    button.dataset.restoreReport = report.id_reporte;
    button.setAttribute('aria-label',`Recuperar reporte ${report.numero_reporte}`);
    button.disabled = !canManageReport(report);
    cell.append(button);row.append(cell);body.append(row);
  }
  if (!rows.length) {
    const row = document.createElement('tr');const cell = document.createElement('td');
    cell.colSpan = 5;cell.className = 'empty';
    cell.textContent = query ? 'No se encontraron reportes con esa búsqueda.' : 'No hay reportes en la papelera.';
    row.append(cell);body.append(row);
  }
}
async function loadDeletedReports() {
  const generation = sessionGeneration;
  const request = ++trashRequest;
  $('#trashStatus').textContent = 'Cargando…';
  try {
    const rows = await window.inimec.listDeletedReports();
    if (generation !== sessionGeneration || request !== trashRequest) return;
    deletedReports = rows;renderDeletedReports();$('#trashStatus').textContent = '';
  } catch (error) {
    if (generation !== sessionGeneration || request !== trashRequest) return;
    $('#trashStatus').textContent = userMessage(error);
  }
}
$('#reportTrash').addEventListener('toggle',event => {if (event.currentTarget.open) loadDeletedReports();});
$('#refreshTrash').addEventListener('click',loadDeletedReports);
$('#trashSearch').addEventListener('input',renderDeletedReports);
$('#trashSearch').addEventListener('keydown',event => {if (event.key === 'Escape') {event.currentTarget.value = '';renderDeletedReports();}});
$('#deletedReportRows').addEventListener('click',async event => {
  const button = event.target.closest('[data-restore-report]');
  if (!button || button.disabled) return;
  const report = deletedReports.find(row => Number(row.id_reporte) === Number(button.dataset.restoreReport));
  if (!report || !canManageReport(report)) return;
  const generation = sessionGeneration;
  button.disabled = true;
  try {
    await window.inimec.restoreReport(Number(report.id_reporte));
    if (generation !== sessionGeneration) return;
    await loadDeletedReports();await loadReports();toast('Reporte recuperado.');
  } catch (error) {
    if (generation !== sessionGeneration) return;
    $('#trashStatus').textContent = userMessage(error);button.disabled = !canManageReport(report);
  }
});
