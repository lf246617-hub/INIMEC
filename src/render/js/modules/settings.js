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
