$('#testServerConnection').addEventListener('click', async () => {
  try {
    const info = await window.inimec.connectionInfo();
    $('#serverConnectionResult').textContent = `Conexión correcta · ${info.mode} · ${info.server}`;
  } catch (error) {
    $('#serverConnectionResult').textContent = userMessage(error);
  }
});
initialize().catch(error => toast(error.message, true)).finally(() => {
  showSection('inicio');
  document.body.dataset.appReady = 'true';
});
