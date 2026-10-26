// Navegación, firmas y filtros de presentación. No modifica el motor de cálculo.
const signerRoles = ['realizo', 'reviso', 'aprobo', 'recibe'];
function collectSigners() {
  return formObject($('#signersForm'));
}
function resetSigners() { resetFields($('#signersForm')); }
function hydrateSigners() {
  const legacy = collectTemplateExportFields();
  for (const role of signerRoles) {
    for (const [part, old] of [['nombre', 'name'], ['puesto', 'role'], ['empresa', 'company']]) {
      const name = `firmante_${role}_${part}`;
      $(`#signersForm [name="${name}"]`).value = reportRecord[name] ?? legacy[`${role}_${old}`] ?? '';
    }
  }
}
function reportSignatures() {
  const fields = collectSigners();
  return Object.fromEntries(signerRoles.map(role => [role, {
    name: fields[`firmante_${role}_nombre`],
    role: fields[`firmante_${role}_puesto`],
    company: fields[`firmante_${role}_empresa`],
    qualification: fields[`firmante_${role}_empresa`]
  }]));
}
$('#signersForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (!currentReportId) { toast('Crea o abre un reporte para guardar sus firmantes.', true); return; }
  if (await saveReportData()) toast('Firmantes guardados en el reporte.');
});
for (const list of $$('.workflow-steps')) {
  [...list.children].forEach((item, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.reportStep = reportFlow[index];
    button.innerHTML = item.innerHTML;
    if (item.hasAttribute('aria-current')) button.setAttribute('aria-current', 'step');
    item.replaceChildren(button);
    button.addEventListener('click', async () => {
      if (!currentReportId) {
        if (!$('#reportForm').reportValidity() || !(await saveReportData())) return;
      }
      showSection(reportFlow[index]);
    });
  });
}
const columnFilters = new Map();
function matchesB313ColumnFilters(row) {
  for (const [index, query] of columnFilters) {
    const cell = row.cells[index];
    const control = cell?.querySelector('input[data-key], select[data-key]');
    const value = control ? control.value : cell?.textContent || '';
    if (!value.toLocaleLowerCase('es').includes(query)) return false;
  }
  return true;
}
function resetColumnFilters() {
  columnFilters.clear();
  $$('[data-column-filter]').forEach(input => { input.value = ''; });
}
const filterRow = document.createElement('tr');
filterRow.className = 'b313-column-filters';
[...$('#b313Table thead tr').cells].forEach((heading, index) => {
  const cell = document.createElement('th');
  if (index > 0) {
    const input = document.createElement('input');
    input.type = 'text';
    input.dataset.columnFilter = index;
    input.placeholder = 'Filtrar…';
    input.setAttribute('aria-label', `Filtrar ${heading.textContent.trim()}`);
    input.addEventListener('input', () => {
      const value = input.value.trim().toLocaleLowerCase('es');
      if (value) columnFilters.set(index, value); else columnFilters.delete(index);
      updateB313Visibility();
    });
    cell.append(input);
  }
  filterRow.append(cell);
});
$('#b313Table thead').prepend(filterRow);
$('#b313ResetFilters').textContent = 'Limpiar todos los filtros';
$('#b313ResetFilters').addEventListener('click', () => { resetColumnFilters(); updateB313Visibility(); });
