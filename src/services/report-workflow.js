const manualStates = new Set(['BORRADOR','EN_REVISION','APROBADO']);
function nextReportWorkflow(report, event, status) {
  const state = {
    estado: report.estado || 'BORRADOR',
    estado_manual: Number(report.estado_manual) === 1 ? 1 : 0,
    paso_alcanzado: Math.max(Number(report.paso_alcanzado) || 2, 2)
  };
  if (event === 'calculations') state.paso_alcanzado = Math.max(3,state.paso_alcanzado);
  else if (event === 'exported') {state.paso_alcanzado = 5;state.estado_manual = 0;}
  else if (event === 'manual') {
    if (!manualStates.has(status)) throw new Error('Estado de reporte inválido.');
    state.estado = status; state.estado_manual = 1;
  } else if (event === 'automatic') state.estado_manual = 0;
  else throw new Error('Transición de reporte inválida.');
  if (!state.estado_manual)
    state.estado = state.paso_alcanzado >= 5 ? 'APROBADO' : state.paso_alcanzado >= 3 ? 'EN_REVISION' : 'BORRADOR';
  return state;
}
module.exports = {nextReportWorkflow};
