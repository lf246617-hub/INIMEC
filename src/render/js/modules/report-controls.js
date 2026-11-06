const signerRoles = ['realizo', 'reviso', 'aprobo', 'recibe'];
const signerLabels = ['REALIZÓ', 'REVISÓ', 'APROBÓ', 'RECIBE'];
let signerCatalog = [];
let selectedSigners = {};
let signatureSaveQueue = Promise.resolve();
let signerDefaultsReady = Promise.resolve();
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
  if (!window.inimecUser) { signerDefaultsReady = Promise.resolve(); return; }
  const revision = editorRevision;
  signerDefaultsReady = loadSignerCatalog().then(() => {
    if (revision !== editorRevision || currentReportId) return;
    selectedSigners = Object.fromEntries(signerRoles.map(role => [role,
      signerCatalog.find(person => person.rol === role && Number(person.predeterminado) === 1)?.id || ''
    ]));
    renderSignerSelectors();
  });
  signerDefaultsReady.catch(error => toast(error.message, true));
}
function hydrateSigners() {
  signerDefaultsReady = Promise.resolve();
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
    const optionsKey = JSON.stringify([signerCatalog.filter(person => person.rol === role),selectedSigners[role] || '',selectedSigner(role)]);
    if (select.dataset.optionsKey === optionsKey) { select.value = String(selectedSigners[role] || ''); continue; }
    select.dataset.optionsKey = optionsKey;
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
  const revision = editorRevision;
  const people = await window.inimec.listSignerCatalog();
  if (revision !== editorRevision || !window.inimecUser) return;
  signerCatalog = people;
  const body = $('#signerCatalogRows');
  const existing = new Map([...body.children].map(row => [Number(row.dataset.personId), row]));
  signerCatalog.forEach((person, index) => {
    let row = existing.get(Number(person.id));
    if (!row) {
      row = document.createElement('tr'); row.dataset.personId = person.id;
      row.innerHTML = '<td></td><td></td><td></td><td></td><td><button type="button" class="signer-star" data-default-person="'+Number(person.id)+'">'+iconMarkup('star')+'</button></td><td><button type="button" class="btn btn-secondary" data-edit-person="'+Number(person.id)+'">Editar</button><button type="button" class="btn btn-secondary" data-delete-person="'+Number(person.id)+'">Eliminar</button></td>';
    }
    const signature = JSON.stringify(person);
    if (row.dataset.signature !== signature) {
      [person.nombre,person.puesto,person.empresa,signerLabels[signerRoles.indexOf(person.rol)]].forEach((value,i) => {row.cells[i].textContent = value || '';});
      const active = Number(person.predeterminado) === 1;
      row.cells[4].dataset.filterValue = active ? 'Sí' : 'No';
      const star = row.querySelector('[data-default-person]');
      star.setAttribute('aria-pressed', String(active));
      star.setAttribute('aria-label', `${active ? 'Firmante predeterminado' : 'Establecer como predeterminado'}: ${person.nombre}`);
      star.title = active ? 'Firmante predeterminado' : 'Establecer como predeterminado';
      row.dataset.signature = signature;
    }
    if (body.children[index] !== row) body.insertBefore(row, body.children[index] || null);
    existing.delete(Number(person.id));
  });
  for (const row of existing.values()) row.remove();
  if (typeof sheetFilters !== 'undefined') sheetFilters.get('firmantes')?.refresh();
  renderSignerSelectors();
}
function setDefaultSignerToggle(value) {
  const enabled = Number(value) === 1;
  $('#signerCatalogForm [name="predeterminado"]').value = enabled ? '1' : '0';
  $('#defaultSignerToggle').setAttribute('aria-pressed', String(enabled));
  $('#defaultSignerToggle').setAttribute('aria-label', enabled ? 'Firmante predeterminado' : 'Establecer como predeterminado');
  $('#defaultSignerToggle').title = $('#defaultSignerToggle').getAttribute('aria-label');
}
$('#defaultSignerToggle').addEventListener('click', () => {
  setDefaultSignerToggle($('#defaultSignerToggle').getAttribute('aria-pressed') === 'true' ? 0 : 1);
});
$('#signerCatalogForm').addEventListener('reset', () => {
  $('#signerCatalogForm [name="id"]').value = '';
  setDefaultSignerToggle(0);
});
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
  const star = event.target.closest('[data-default-person]');
  if (star) {
    if (star.disabled) return;
    star.disabled = true;
    try {
      await window.inimec.setDefaultSigner({id:Number(star.dataset.defaultPerson),enabled:star.getAttribute('aria-pressed') !== 'true'});
      await loadSignerCatalog();
      const editing = signerCatalog.find(person => person.id == $('#signerCatalogForm [name="id"]').value);
      if (editing) setDefaultSignerToggle(editing.predeterminado);
    } catch (error) { toast(error.message,true); }
    finally {star.disabled = window.inimecUser?.role === 'LECTURA';}
    return;
  }
  const edit = event.target.closest('[data-edit-person]');
  if (edit) {
    const person = signerCatalog.find(person => person.id == edit.dataset.editPerson);
    setForm($('#signerCatalogForm'), person);
    setDefaultSignerToggle(person.predeterminado);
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
