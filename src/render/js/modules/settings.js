const themeSetting = document.querySelector('#themeSetting');

function readSettings() {
  try {
    return JSON.parse(localStorage.getItem('inimec_settings') || '{}');
  } catch {
    return {};
  }
}

function applyTheme(theme) {
  document.body.classList.toggle('theme-dark', theme === 'dark');
  document.body.classList.toggle('theme-light', theme !== 'dark');
  document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'light';
}

document.querySelector('#applySettings')?.addEventListener('click', () => {
  let prefix;
  try {prefix = ElementInputs.validatePrefix($('#elementPrefixSetting').value);}
  catch (error) {$('#elementPrefixError').textContent = error.message;$('#elementPrefixSetting').focus();return;}
  $('#elementPrefixError').textContent = '';
  $('#elementPrefixSetting').value = prefix;
  const settings = {
    ...readSettings(),
    elementPrefix: prefix,
    theme: themeSetting.value === 'dark' ? 'dark' : 'light'
  };
  if (prefix !== currentElementPrefix()) {
    settings.catalogPrefixAll = false;
    $('#catalogPrefixAll').checked = false;
  }
  localStorage.setItem('inimec_settings', JSON.stringify(settings));
  applyTheme(settings.theme);
  refreshElementPrefix();

  showSection(settingsReturnSection, { retainCatalog: true });
});

applyTheme(readSettings().theme || 'dark');
themeSetting.value = readSettings().theme || 'dark';
$('#elementPrefixSetting').value = currentElementPrefix();
refreshElementPrefix();

function displayExportFolder(folder) {
  $('#excelFolder').textContent = folder || 'Documentos';
  $('#clearExcelFolder').disabled = !folder;
}
async function loadExportFolder() {
  $('#excelFolderStatus').textContent = '';
  try { displayExportFolder(await window.inimec.getExcelFolder()); }
  catch (error) { $('#excelFolderStatus').textContent = userMessage(error); }
}
for (const [id, method] of [['chooseExcelFolder', 'chooseExcelFolder'], ['clearExcelFolder', 'clearExcelFolder']]) {
  document.getElementById(id).addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const folder = await window.inimec[method]();
      if (folder === null) return;
      displayExportFolder(folder);
      $('#excelFolderStatus').textContent = folder ? 'Carpeta guardada en este equipo.' : 'El selector de destino se abrirá en Documentos.';
    } catch (error) { $('#excelFolderStatus').textContent = userMessage(error); }
    finally { button.disabled = id === 'clearExcelFolder' && $('#excelFolder').textContent === 'Documentos'; }
  });
}
