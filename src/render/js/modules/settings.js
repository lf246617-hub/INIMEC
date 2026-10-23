const settingsDialog = document.querySelector('#settingsDialog');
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

function closeSettings() {
  if (settingsDialog?.open) settingsDialog.close();
}

document.querySelector('#openSettings')?.addEventListener('click', () => {
  const settings = readSettings();
  themeSetting.value = settings.theme === 'dark' ? 'dark' : 'light';
  settingsDialog?.showModal();
});

document.querySelector('#applySettings')?.addEventListener('click', () => {
  const settings = {
    ...readSettings(),
    theme: themeSetting.value === 'dark' ? 'dark' : 'light'
  };
  localStorage.setItem('inimec_settings', JSON.stringify(settings));
  applyTheme(settings.theme);
  closeSettings();
});

document
  .querySelector('#cancelSettings')
  ?.addEventListener('click', closeSettings);
document
  .querySelector('#closeSettings')
  ?.addEventListener('click', closeSettings);
settingsDialog?.addEventListener('click', event => {
  if (event.target === settingsDialog) closeSettings();
});

applyTheme(readSettings().theme || 'dark');
