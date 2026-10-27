const signerRoles = ['realizo', 'reviso', 'aprobo', 'recibe'];
const signerLabels = ['REALIZÓ', 'REVISÓ', 'APROBÓ', 'RECIBE'];
let signerCatalog = [];
let selectedSigners = {};
let signatureSaveQueue = Promise.resolve();
function selectedSigner(role) {
  const id = Number(selectedSigners[role]);
  if (!id) return null;
  if (id === Number(reportRecord[`firmante_${role}_id`])) {
    return Object.fromEntries(
      ['nombre', 'puesto', 'empresa'].map(part => [
        part,
        reportRecord[`firmante_${role}_${part}`] || ''
      ])
    );
  }
  return (
    signerCatalog.find(person => person.id == id && person.rol === role) || null
  );
}
function collectSigners() {
  const record = {};
  for (const role of signerRoles) {
    record[`firmante_${role}_id`] = Number(selectedSigners[role]) || null;
    const person = selectedSigner(role);
    for (const part of ['nombre', 'puesto', 'empresa'])
      record[`firmante_${role}_${part}`] = person?.[part] || '';
  }
  return record;
}
function resetSigners() {
  selectedSigners = {};
  renderSignerSelectors();
}
function hydrateSigners() {
  selectedSigners = Object.fromEntries(
    signerRoles.map(role => [role, reportRecord[`firmante_${role}_id`] || ''])
  );
  renderSignerSelectors();
}
function reportSignatures() {
  return Object.fromEntries(
    signerRoles.map(role => {
      const person = selectedSigner(role);
      return [
        role,
        {
          name: person?.nombre || '',
          role: person?.puesto || '',
          company: person?.empresa || '',
          qualification: person?.empresa || ''
        }
      ];
    })
  );
}
function renderSignerSelectors() {
  for (const role of signerRoles) {
    const select = $(`[data-signer-role="${role}"]`);
    select.replaceChildren(new Option('Sin seleccionar', ''));
    for (const person of signerCatalog.filter(person => person.rol === role))
      select.add(
        new Option(
          `${person.nombre} · ${person.puesto} · ${person.empresa}`,
          person.id
        )
      );
    const id = String(selectedSigners[role] || '');
    if (id && ![...select.options].some(option => option.value === id))
      select.add(
        new Option(
          `${selectedSigner(role)?.nombre || 'Firmante guardado'} (selección histórica)`,
          id
        )
      );
    select.value = id;
  }
}
async function loadSignerCatalog() {
  signerCatalog = await window.inimec.listSignerCatalog();
  $('#signerCatalogRows').innerHTML = signerCatalog
    .map(
      person =>
        `<tr><td>${escapeHtml(person.nombre)}</td><td>${escapeHtml(person.puesto)}</td><td>${escapeHtml(person.empresa)}</td><td>${signerLabels[signerRoles.indexOf(person.rol)]}</td><td><button type="button" class="btn btn-secondary" data-edit-person="${Number(person.id)}">Editar</button><button type="button" class="btn btn-secondary" data-delete-person="${Number(person.id)}">Eliminar</button></td></tr>`
    )
    .join('');
  renderSignerSelectors();
}
$('#signerCatalogForm').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    await window.inimec.saveSignerPerson(formObject(form));
    form.reset();
    await loadSignerCatalog();
    toast('Persona guardada en el catálogo global.');
  } catch (error) {
    toast(error.message, true);
  }
});
$('#cancelSignerEdit').addEventListener('click', () =>
  $('#signerCatalogForm').reset()
);
$('#signerCatalogRows').addEventListener('click', async event => {
  const edit = event.target.closest('[data-edit-person]');
  if (edit) {
    setForm(
      $('#signerCatalogForm'),
      signerCatalog.find(person => person.id == edit.dataset.editPerson)
    );
    return;
  }
  const remove = event.target.closest('[data-delete-person]');
  if (
    !remove ||
    !confirm(
      '¿Eliminar esta persona del catálogo? Los reportes guardados conservarán su firma.'
    )
  )
    return;
  try {
    await window.inimec.deleteSignerPerson(Number(remove.dataset.deletePerson));
    await loadSignerCatalog();
  } catch (error) {
    toast(error.message, true);
  }
});
for (const select of $$('[data-signer-role]'))
  select.addEventListener('change', () => {
    selectedSigners[select.dataset.signerRole] = select.value;
    const revision = editorRevision;
    signatureSaveQueue = signatureSaveQueue
      .catch(() => {})
      .then(() =>
        revision === editorRevision && currentReportId
          ? saveReportData()
          : false
      );
  });
$('#signersBack').addEventListener('click', () => {
  showSection('b313');
  $('#b313ElementsPanel').scrollIntoView();
});
$('#signersNext').addEventListener('click', async () => {
  await signatureSaveQueue;
  if (!$$('#b313Rows tr').length) {
    toast('Agrega al menos un elemento.', true);
    return;
  }
  if (await saveReportData()) showSection('preview');
});
function markReportProgress(name) {
  for (const button of $$('[data-report-step]')) {
    const active = button.dataset.reportStep === name;
    button.toggleAttribute('aria-current', active);
    button.parentElement.toggleAttribute('aria-current', active);
    if (active) {
      button.setAttribute('aria-current', 'step');
      button.parentElement.setAttribute('aria-current', 'step');
    }
  }
}
for (const list of $$('.workflow-steps')) {
  const section = list.closest('.section').id.replace('section-', '');
  list.innerHTML = reportFlow
    .map(
      (step, index) =>
        `<li${step === section ? ' aria-current="step"' : ''}><button type="button" data-report-step="${step}"${step === section ? ' aria-current="step"' : ''}><span aria-hidden="true">0${index + 1}</span>${['Datos generales', 'Elementos', 'Cálculos', 'Firmantes', 'Reporte final'][index]}</button></li>`
    )
    .join('');
  list.addEventListener('click', async event => {
    const button = event.target.closest('[data-report-step]');
    if (!button) return;
    if (
      !currentReportId &&
      (!$('#reportForm').reportValidity() || !(await saveReportData()))
    )
      return;
    showSection(button.dataset.reportStep);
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
  $$('[data-column-filter]').forEach(input => {
    input.value = '';
  });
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
      if (value) columnFilters.set(index, value);
      else columnFilters.delete(index);
      updateB313Visibility();
    });
    cell.append(input);
  }
  filterRow.append(cell);
});
$('#b313Table thead').prepend(filterRow);
$('#b313ResetFilters').textContent = 'Limpiar todos los filtros';
$('#b313ResetFilters').addEventListener('click', () => {
  resetColumnFilters();
  updateB313Visibility();
});
