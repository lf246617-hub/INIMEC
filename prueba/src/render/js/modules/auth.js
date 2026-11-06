// Contexto de edición local: no representa una cuenta ni guarda una sesión.
window.inimecUser = {name:'Prueba local',role:'CAPTURISTA',mustChangePassword:false};
function applyPermissions() {}
for (const el of $$('#section-configuracion [data-admin-only]')) el.hidden = false;
$('#testServerConnection').addEventListener('click', async () => {
  try {
    const info = await window.inimec.connectionInfo();
    $('#serverConnectionResult').textContent = `Conexión correcta · ${info.server}`;
    await loadReports();
  } catch (error) { $('#serverConnectionResult').textContent = error.message; }
});
showSection('inicio');
initialize().catch(error => toast('No se pudo conectar con la base local. Revisa .env e inicia MariaDB. '+error.message,true));
