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
  const settings = {
    ...readSettings(),
    theme: themeSetting.value === 'dark' ? 'dark' : 'light'
  };
  localStorage.setItem('inimec_settings', JSON.stringify(settings));
  applyTheme(settings.theme);
  toast('Tema guardado.');
  showSection(settingsReturnSection);
});

applyTheme(readSettings().theme || 'dark');
themeSetting.value = readSettings().theme || 'dark';

async function loadExportFolder() {
  try { $('#excelFolder').value = await window.inimec.getExcelFolder(); }
  catch (error) { $('#excelFolderStatus').textContent = error.message; }
}
for (const [id, method] of [['chooseExcelFolder', 'chooseExcelFolder'], ['clearExcelFolder', 'clearExcelFolder']]) {
  document.getElementById(id).addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const folder = await window.inimec[method]();
      if (folder === null) return;
      $('#excelFolder').value = folder;
      $('#excelFolderStatus').textContent = folder ? 'Carpeta guardada en este equipo.' : 'Se preguntará el destino al exportar.';
    } catch (error) { $('#excelFolderStatus').textContent = error.message; }
    finally { button.disabled = false; }
  });
}
