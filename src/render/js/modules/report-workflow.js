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
  if (!confirm(`¿Eliminar el reporte ${report.numero_reporte} y sus datos asociados? Esta acción no se puede deshacer.`)) return;
  button.dataset.busy = 'true';button.disabled = true;
  try {
    await (reportWorkflowQueues.get(Number(report.id_reporte)) || Promise.resolve()).catch(() => {});
    if (Number(currentReportId) === Number(report.id_reporte)) {clearTimeout(b313SaveTimer);clearTimeout(catalogSaveTimer);}
    await window.inimec.deleteReport(Number(report.id_reporte));
    if (Number(currentReportId) === Number(report.id_reporte)) {
      currentReportId = null;reportRecord = {};resetEditor();showSection('inicio');
    }
    await loadReports();toast('Reporte eliminado.');
  } catch (error) {toast(error.message,true);delete button.dataset.busy;button.disabled = !canManageReport(report);}
}
for (const body of [$('#allReportRows'),$('#recentRows')]) {
  body.addEventListener('change',handleReportListChange);
  body.addEventListener('click',handleReportListClick);
}
