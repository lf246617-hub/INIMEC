let endingSession = false;
let users = [];
const writeButtons = [
  'startReport',
  'newReport',
  'generalesNext',
  'catalogAdd',
  'catalogSave',
  'continueB313',
  'b313AddRow',
  'b313Save',
  'b313Clear',
  'b313Undo',
  'b313Export',
  'b313Finish',
  'signersNext',
  'saveReport',
  'exportExcel',
  'exportReport',
  'printReport',
  'openExcel'
];
function applyPermissions() {
  const user = window.inimecUser;
  for (const el of $$('[data-admin-only]')) el.hidden = user?.role !== 'ADMIN';
  const readonly = user?.role === 'LECTURA';
  document.body.classList.toggle('read-only', readonly);
  for (const id of writeButtons) {
    const el = document.getElementById(id);
    if (el) {
      if (readonly && !el.disabled) {
        el.dataset.authDisabled = '1';
        el.disabled = true;
      } else if (!readonly && el.dataset.authDisabled) {
        el.disabled = false;
        delete el.dataset.authDisabled;
      }
    }
  }
  const selector =
    '#reportForm input,#reportForm textarea,#reportForm select,#equipmentForm input,#operationForm input,#catalogTable input,#b313GeneralPanel input,#b313Rows input,#b313Rows select,#signerCatalogForm input,#signerCatalogForm select,#signerCatalogForm button,[data-signer-role],#templateHeaderFields input,#templateHeaderFields textarea,#templateHeaderFields select,[data-template-field]';
  for (const el of $$(selector)) {
    if (readonly && !el.disabled) {
      el.dataset.authDisabled = '1';
      el.disabled = true;
    } else if (!readonly && el.dataset.authDisabled) {
      el.disabled = false;
      delete el.dataset.authDisabled;
    }
  }
  for (const el of $$(
    '#catalogTable .row-delete,#b313Rows .row-delete,#b313Rows .b313-struct-toggle,[data-edit-person],[data-delete-person]'
  ))
    el.disabled = readonly;
  if ($('#activeUserName').textContent !== (user?.name || ''))
    $('#activeUserName').textContent = user?.name || '';
  if ($('#activeUserRole').textContent !== (user?.role || ''))
    $('#activeUserRole').textContent = user?.role || '';
}
new MutationObserver(applyPermissions).observe($('#mainContent'), {
  childList: true,
  subtree: true
});
function passwordScreen() {
  document.body.classList.add('auth-locked');
  $('#loginForm').hidden = true;
  $('#passwordForm').hidden = false;
  $('#authMessage').textContent = window.inimecUser?.mustChangePassword
    ? 'Cambia tu contraseña temporal para continuar.'
    : '';
  $('#cancelPasswordChange').hidden = Boolean(
    window.inimecUser?.mustChangePassword
  );
  $('#passwordForm').reset();
}
function clearSensitiveState() {
  document.body.classList.add('auth-locked');
  $('#loginForm').hidden = true;
  $('#passwordForm').hidden = true;
  $('#authMessage').textContent = 'Cerrando sesión…';
  window.inimecUser = null;
  currentReportId = null;
  reportRecord = {};
  cachedReports = [];
  b313CatalogCache = [];
  signerCatalog = [];
  selectedSigners = {};
  b313UndoStack.length = 0;
  for (const selector of [
    '#b313Rows',
    '#catalogTable tbody',
    '#elementsTable tbody',
    '#reportPreviewPages',
    '#userRows',
    '#sessionRows',
    '#signerCatalogRows'
  ])
    $(selector)?.replaceChildren();
  for (const form of $$('#mainContent form')) form.reset();
  ++editorRevision;
  clearTimeout(catalogSaveTimer);
  clearTimeout(b313SaveTimer);
  for (const key of Object.keys(localStorage))
    if (key.startsWith('inimec_b313_draft_')) localStorage.removeItem(key);
}
function exitToLogin(message) {
  if (endingSession) return;
  endingSession = true;
  clearSensitiveState();
  sessionStorage.setItem('inimec_auth_notice', message);
  location.reload();
}
async function acceptSession(result) {
  window.inimecUser = result.user;
  if (!result.user) {
    $('#loginForm').hidden = false;
    $('#authMessage').textContent =
      sessionStorage.getItem('inimec_auth_notice') || '';
    sessionStorage.removeItem('inimec_auth_notice');
    return;
  }
  applyPermissions();
  if (result.user.mustChangePassword) {
    passwordScreen();
    return;
  }
  document.body.classList.remove('auth-locked');
  await initialize();
  showSection('inicio');
  if (result.persistent === false)
    toast(
      'Este equipo no dispone de almacén seguro; la sesión se mantendrá solo mientras la aplicación esté abierta.',
      true
    );
}
$('#togglePassword').addEventListener('click', () => {
  const visible = $('#loginPassword').type === 'password';
  $('#loginPassword').type = visible ? 'text' : 'password';
  $('#togglePassword').textContent = visible ? 'Ocultar' : 'Mostrar';
  $('#togglePassword').setAttribute('aria-pressed', String(visible));
});
$('#loginForm').addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.currentTarget.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    await acceptSession(
      await window.inimec.login(formObject(event.currentTarget))
    );
    $('#loginForm').reset();
  } catch (error) {
    $('#authMessage').textContent = error.message;
    $('#loginPassword').value = '';
  } finally {
    button.disabled = false;
  }
});
async function logout() {
  if (endingSession) return;
  clearSensitiveState();
  let result;
  try {
    result = await window.inimec.logout();
  } catch {
    /* La pantalla queda bloqueada aunque el servidor no responda. */
  }
  exitToLogin(
    result?.pendingRevocation
      ? 'Sesión cerrada en este equipo. La revocación del servidor se reintentará al conectar.'
      : 'Sesión cerrada.'
  );
}
$('#logoutButton').addEventListener('click', logout);
$('#passwordLogout').addEventListener('click', logout);
$('#openPasswordChange').addEventListener('click', passwordScreen);
$('#cancelPasswordChange').addEventListener('click', () => {
  if (!window.inimecUser?.mustChangePassword)
    document.body.classList.remove('auth-locked');
});
$('#passwordForm').addEventListener('submit', async event => {
  event.preventDefault();
  const data = formObject(event.currentTarget);
  if (data.password !== data.confirmation) {
    $('#authMessage').textContent = 'Las contraseñas no coinciden.';
    return;
  }
  try {
    await window.inimec.changePassword(data);
    exitToLogin(
      'Contraseña actualizada. Inicia sesión con la nueva contraseña.'
    );
  } catch (error) {
    $('#authMessage').textContent = error.message;
  }
});
$('#loginTheme').value = readSettings().theme || 'dark';
$('#loginTheme').addEventListener('change', event => {
  const theme = event.target.value;
  localStorage.setItem(
    'inimec_settings',
    JSON.stringify({ ...readSettings(), theme })
  );
  applyTheme(theme);
  themeSetting.value = theme;
});
async function refreshSession(activity = false) {
  if (!window.inimecUser || endingSession) return;
  try {
    const result = await (activity
      ? window.inimec.sessionActivity()
      : window.inimec.sessionStatus());
    window.inimecUser = result.user;
    applyPermissions();
    if (result.user.mustChangePassword && $('#passwordForm').hidden)
      passwordScreen();
  } catch (error) {
    exitToLogin(
      /UNAVAILABLE|servidor|conectar/.test(error.message)
        ? 'No se puede verificar la sesión: servidor no disponible.'
        : 'La sesión expiró o fue revocada. Vuelve a iniciar sesión.'
    );
  }
}
let lastActivity = 0;
for (const eventName of ['pointerdown', 'keydown'])
  document.addEventListener(
    eventName,
    event => {
      if (
        !event.isTrusted ||
        !window.inimecUser ||
        Date.now() - lastActivity < 30000
      )
        return;
      lastActivity = Date.now();
      refreshSession(true);
    },
    { capture: true }
  );
setInterval(() => refreshSession(false), 15000);
window.inimec.onAuthInvalid?.(message => {
  if (window.inimecUser) exitToLogin(message);
});
async function loadUsers() {
  users = await window.inimec.listUsers();
  $('#userRows').innerHTML = users
    .map(
      user =>
        `<tr><td>${escapeHtml(user.name)}</td><td>${escapeHtml(user.username)}</td><td>${escapeHtml(user.email)}</td><td>${escapeHtml(user.role)}</td><td>${user.active ? 'Activo' : 'Inactivo'}</td><td><button type="button" class="btn btn-secondary" data-edit-user="${Number(user.id)}">Editar</button><button type="button" class="btn btn-secondary" data-reset-user="${Number(user.id)}">Restablecer acceso</button></td></tr>`
    )
    .join('');
}
$('#userForm').addEventListener('reset', () => {
  $('#temporaryPasswordLabel').hidden = false;
  $('#userForm [name="password"]').required = true;
});
$('#userForm').addEventListener('submit', async event => {
  event.preventDefault();
  const data = formObject(event.currentTarget);
  data.active = data.active === 'true';
  data.id = Number(data.id) || null;
  try {
    await window.inimec.saveUser(data);
    $('#userForm').reset();
    await loadUsers();
    toast('Usuario guardado.');
    await refreshSession();
  } catch (error) {
    toast(error.message, true);
  }
});
$('#userRows').addEventListener('click', event => {
  const edit = event.target.closest('[data-edit-user]');
  const reset = event.target.closest('[data-reset-user]');
  if (edit) {
    const user = users.find(user => user.id === Number(edit.dataset.editUser));
    setForm($('#userForm'), {
      ...user,
      active: String(user.active),
      password: ''
    });
    $('#temporaryPasswordLabel').hidden = true;
    $('#userForm [name="password"]').required = false;
  }
  if (reset) {
    const user = users.find(
      user => user.id === Number(reset.dataset.resetUser)
    );
    $('#resetAccessForm').reset();
    $('#resetAccessForm [name="id"]').value = user.id;
    $('#resetAccessTitle').textContent = `Restablecer acceso: ${user.name}`;
    $('#resetAccessForm').hidden = false;
  }
});
$('#cancelResetAccess').addEventListener('click', () => {
  $('#resetAccessForm').reset();
  $('#resetAccessForm').hidden = true;
});
$('#resetAccessForm').addEventListener('submit', async event => {
  event.preventDefault();
  try {
    await window.inimec.resetPassword(formObject(event.currentTarget));
    $('#resetAccessForm').reset();
    $('#resetAccessForm').hidden = true;
    toast(
      'Contraseña temporal asignada. Las sesiones anteriores fueron revocadas.'
    );
    await refreshSession();
  } catch (error) {
    toast(error.message, true);
  }
});
async function showSessions() {
  const sessions = await window.inimec.listSessions();
  $('#sessionRows').innerHTML = sessions
    .map(
      s =>
        `<tr><td>${Number(s.id_usuario)}</td><td>${escapeHtml(s.dispositivo)}</td><td>${escapeHtml(new Date(Number(s.creada_ms)).toLocaleString())}</td><td><button class="btn btn-secondary" data-revoke-session="${escapeHtml(s.id)}">Cerrar sesión</button></td></tr>`
    )
    .join('');
  if (!$('#sessionsDialog').open) $('#sessionsDialog').showModal();
}
$('#openSessions').addEventListener('click', () =>
  showSessions().catch(error => toast(error.message, true))
);
$('#closeSessions').addEventListener('click', () =>
  $('#sessionsDialog').close()
);
$('#sessionRows').addEventListener('click', async event => {
  const button = event.target.closest('[data-revoke-session]');
  if (!button) return;
  try {
    await window.inimec.revokeSession({ id: button.dataset.revokeSession });
    await refreshSession();
    if (!endingSession) await showSessions();
  } catch (error) {
    toast(error.message, true);
  }
});
$('#testServerConnection').addEventListener('click', async () => {
  try {
    const info = await window.inimec.connectionInfo();
    $('#serverConnectionResult').textContent =
      `Conexión correcta · ${info.mode} · ${info.server}`;
  } catch (error) {
    $('#serverConnectionResult').textContent = error.message;
  }
});
window.inimec
  .restoreSession()
  .then(acceptSession)
  .catch(error => {
    $('#loginForm').hidden = false;
    $('#authMessage').textContent = error.message;
  });
