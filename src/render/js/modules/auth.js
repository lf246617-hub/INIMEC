let endingSession = false;
let sessionGeneration = 0;
let users = [];
let profileDirty = false;
let profileSaving = false;
const writeButtons = [
  'generalesNext',
  'saveEquipment',
  'saveElements',
  'addRow',
  'catalogAdd',
  'catalogPrefixAll',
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
  for (const input of $$('[data-formula]')) input.disabled = user?.role !== 'ADMIN';
  $('#restoreFormulas').disabled = user?.role !== 'ADMIN';
  if (user?.role !== 'ADMIN') $('#saveFormulas').disabled = true;
  for (const el of $$('[data-admin-only]')) el.hidden = user?.role !== 'ADMIN';
  for (const control of $$('[data-report-state],[data-delete-report]')) {
    const id = Number(control.dataset.reportState || control.dataset.deleteReport);
    const report = cachedReports.find(row=>Number(row.id_reporte) === id);
    control.disabled = control.dataset.busy === 'true' || !report || !canManageReport(report);
  }
  const readonly = Boolean(user && !canEditReport());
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
    '#reportForm input,#reportForm textarea,#reportForm select,#equipmentForm input,#equipmentForm select,#operationForm input,#operationForm select,#elementsTable input,#catalogTable input,#b313GeneralPanel input,#b313GlobalsPanel input,#b313GlobalsPanel select,#b313Rows input,#b313Rows select,[data-signer-role],#templateHeaderFields input,#templateHeaderFields textarea,#templateHeaderFields select,[data-template-field]';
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
    '#catalogTable .row-delete,#b313Rows .row-delete,#elementsTable .row-delete,#b313Rows .b313-struct-toggle,#b313Rows [data-reset-global]'
  ))
    el.disabled = readonly;
  $('#defaultSignerToggle').disabled = user?.role === 'LECTURA';
  for (const el of $$('[data-edit-person],[data-delete-person],[data-default-person]'))
    el.disabled = user?.role === 'LECTURA';
  if ($('#activeUserName').textContent !== (user?.name || ''))
    $('#activeUserName').textContent = user?.name || '';
  if ($('#activeUserRole').textContent !== (user?.role || ''))
    $('#activeUserRole').textContent = user?.role || '';
  const roleLabel = user?.role === 'LECTURA' ? 'Lector' : user?.role || '';
  if ($('#profileRole').textContent !== roleLabel)
    $('#profileRole').textContent = roleLabel;
  if (!profileDirty) setForm($('#profileForm'), user || {});
}
new MutationObserver(applyPermissions).observe($('#mainContent'), {
  childList: true,
  subtree: true
});
function passwordScreen() {
  document.body.classList.add('auth-locked');
  $('#loginForm').hidden = true;
  $('#forgotPasswordForm').hidden = true;
  $('#invitationForm').hidden = true;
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
  ++sessionGeneration;
  window.inimecUser = null;
  FormulaEngine.set(FormulaEngine.defaults);
  resetFormulaEditor();
  users = [];
  profileDirty = false;
  $('#profileStatus').textContent = '';
  $('#userSearch').value = '';
  lastActivity = 0;
  for (const dialog of $$('dialog[open]')) dialog.close();
  for (const menu of $$('.user-menu')) menu.open = false;
  $('#invitationForm').hidden = true;
  $('#forgotPasswordForm').hidden = true;
  $('#forgotPasswordForm').reset();
  $('#loginMessage').textContent = '';
  $('#forgotMessage').textContent = '';
  $('#invitationForm').reset();
  $('#loginForm').reset();
  $('#passwordForm').reset();
  $('#loginPassword').type = 'password';
  $('#togglePassword').setAttribute('aria-label', 'Mostrar contraseña');
  $('#togglePassword').setAttribute('aria-pressed', 'false');
  currentReportId = null;
  reportRecord = {};
  cachedReports = [];
  deletedReports = [];
  $('#reportTrash').open = false;
  $('#trashSearch').value = '';
  $('#trashStatus').textContent = '';
  b313CatalogCache = [];
  signerCatalog = [];
  selectedSigners = {};
  signerDefaultsReady = Promise.resolve();
  $('#signerSearch').value = '';
  $('#excelFolder').textContent = '';
  $('#excelFolderStatus').textContent = '';
  b313UndoStack.length = 0;
  for (const selector of [
    '#b313Rows',
    '#catalogTable tbody',
    '#elementsTable tbody',
    '#reportPreviewPages',
    '#userRows',
    '#sessionRows',
    '#signerCatalogRows',
    '#allReportRows',
    '#recentRows',
    '#deletedReportRows'
  ])
    $(selector)?.replaceChildren();
  for (const form of $$('#mainContent form')) form.reset();
  for (const panel of ['#b313GeneralPanel', '#templateFields'])
    resetFields($(panel));
  resetColumnFilters(true);
  renderSignerSelectors();
  resetB313Parameters();
  markReportProgress('inicio');
  applyPermissions();
  ++editorRevision;
  clearTimeout(catalogSaveTimer);
  clearTimeout(b313SaveTimer);
  for (const key of Object.keys(localStorage))
    if (key.startsWith('inimec_b313_draft_')) localStorage.removeItem(key);
}
function exitToLogin(message) {
  clearSensitiveState();
  $('#loginForm').hidden = false;
  $('#loginForm button[type="submit"]').disabled = false;
  $('#authMessage').textContent = userMessage(message);
  endingSession = false;
  $('#loginForm [name="username"]').focus();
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
  await initialize();
  document.body.classList.remove('auth-locked');
  showSection('inicio');
  if (result.persistent === false)
    toast(
      'Este equipo no dispone de almacén seguro; la sesión se mantendrá solo mientras la aplicación esté abierta.',
      true
    );
}
for (const button of $$('[data-password-toggle]')) {
  const input = document.getElementById(button.getAttribute('aria-controls'));
  button.addEventListener('click', () => {
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(visible));
    button.setAttribute(
      'aria-label',
      visible ? 'Ocultar contraseña' : 'Mostrar contraseña'
    );
  });
  input.form.addEventListener('reset', () => {
    input.type = 'password';
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', 'Mostrar contraseña');
  });
}
$('#loginForm').addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.currentTarget.querySelector('button[type="submit"]');
  button.disabled = true;
  $('#loginMessage').textContent = '';
  $('#authMessage').textContent = '';
  for (const input of $$('#loginForm input'))
    input.removeAttribute('aria-invalid');
  try {
    await acceptSession(
      await window.inimec.login(formObject(event.currentTarget))
    );
    $('#loginForm').reset();
  } catch (error) {
    const invalid = /LOGIN_FAILED|Usuario o contraseña incorrectos/.test(
      error.message
    );
    $('#loginMessage').textContent = invalid
      ? 'Usuario o contraseña incorrectos.'
      : userMessage(error);
    if (invalid)
      for (const input of $$('#loginForm input'))
        input.setAttribute('aria-invalid', 'true');
    $('#loginPassword').value = '';
  } finally {
    button.disabled = false;
  }
});
async function logout() {
  if (endingSession) return;
  endingSession = true;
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
function requestLogout() {
  if (!endingSession) $('#logoutDialog').showModal();
}
$('#logoutButton').addEventListener('click', requestLogout);
$('#passwordLogout').addEventListener('click', requestLogout);
$('#cancelLogout').addEventListener('click', () => $('#logoutDialog').close());
$('#confirmLogout').addEventListener('click', () => {
  $('#logoutDialog').close();
  logout();
});
$('#openProfile').addEventListener('click', () => {
  $('.user-menu').open = false;
  showSection('perfil');
});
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
    $('#authMessage').textContent = userMessage(error);
  }
});
async function refreshSession(activity = false) {
  if (!window.inimecUser || endingSession) return;
  const generation = sessionGeneration;
  try {
    const result = await (activity
      ? window.inimec.sessionActivity()
      : window.inimec.sessionStatus());
    if (generation !== sessionGeneration || endingSession) return;
    window.inimecUser = result.user;
    applyPermissions();
    if (result.user.mustChangePassword && $('#passwordForm').hidden)
      passwordScreen();
  } catch (error) {
    if (generation !== sessionGeneration || endingSession) return;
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
let editingUserId = null;
let usersRequest = 0;
let usersBusy = false;
function resetUserEditor() {
  editingUserId = null;
  $('#inviteUserButton').textContent = 'Enviar invitación por correo';
}
function sessionLabel(user) {
  if (user.invitationPending) return 'Pendiente de activación';
  if (user.online)
    return user.sessionCount > 1
      ? `En línea · ${user.sessionCount} sesiones`
      : 'En línea';
  return 'Sin sesión en línea';
}
function renderUserRows() {
  if (window.inimecUser?.role !== 'ADMIN') return;
  const signature = JSON.stringify(users);
  if ($('#userRows').children.length && $('#userRows').dataset.signature === signature) {sheetFilters.get('usuarios')?.refresh();return;}
  $('#userRows').dataset.signature = signature;
  $('#userRows').innerHTML = users
    .map(
      user =>
        `<tr><td>${escapeHtml(user.name)}</td><td>${escapeHtml(user.username)}</td><td>${escapeHtml(user.email)}</td><td>${escapeHtml(user.role)}</td><td data-user-presence>${escapeHtml(sessionLabel(user))}</td><td><button type="button" class="btn btn-secondary" data-edit-user="${Number(user.id)}">Editar</button><button type="button" class="btn btn-secondary" data-${user.invitationPending ? 'invite' : 'reset'}-user="${Number(user.id)}">${user.invitationPending ? 'Reenviar invitación' : 'Restablecer acceso por correo'}</button>${user.id !== window.inimecUser.id ? `<button type="button" class="btn btn-secondary" data-delete-user="${Number(user.id)}">Eliminar</button>` : ''}</td></tr>`
    )
    .join('');
  if (!$('#userRows').children.length)
    $('#userRows').innerHTML =
      '<tr><td colspan="6">Sin coincidencias.</td></tr>';
}
async function loadUsers() {
  const request = ++usersRequest;
  const generation = sessionGeneration;
  try {
    const result = await window.inimec.listUsers();
    if (
      request !== usersRequest ||
      generation !== sessionGeneration ||
      window.inimecUser?.role !== 'ADMIN'
    )
      return;
    users = result;
    renderUserRows();
    $('#usersStatus').textContent = '';
  } catch (error) {
    if (request !== usersRequest || generation !== sessionGeneration) return;
    for (const cell of $$('[data-user-presence]'))
      cell.textContent = 'Sin comprobar';
    $('#usersStatus').textContent =
      'No se pudo actualizar la lista de usuarios.';
    throw error;
  }
}
$('#userForm').addEventListener('reset', resetUserEditor);
$('#userForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (usersBusy) return;
  const id = editingUserId;
  const data = formObject(event.currentTarget);
  const generation = sessionGeneration;
  usersBusy = true;
  $('#inviteUserButton').disabled = true;
  try {
    if (id !== null) await window.inimec.saveUser({ ...data, id });
    else await window.inimec.inviteUser(data);
    if (generation !== sessionGeneration) return;
    $('#userForm').reset();
    await loadUsers();
    toast(
      id === null
        ? 'Invitación enviada. El código vence en 24 horas.'
        : 'Usuario actualizado.'
    );
    await refreshSession();
  } catch (error) {
    if (generation !== sessionGeneration) return;
    toast(error.message, true);
    await loadUsers().catch(() => {});
  } finally {
    usersBusy = false;
    $('#inviteUserButton').disabled = false;
  }
});
$('#userRows').addEventListener('click', async event => {
  const button = event.target.closest(
    '[data-edit-user],[data-invite-user],[data-reset-user],[data-delete-user]'
  );
  if (!button || usersBusy) return;
  const id = Number(
    button.dataset.editUser ||
      button.dataset.inviteUser ||
      button.dataset.resetUser ||
      button.dataset.deleteUser
  );
  const user = users.find(person => person.id === id);
  if (!user) return;
  if (button.dataset.editUser) {
    $('#userForm').reset();
    editingUserId = id;
    setForm($('#userForm'), user);
    $('#inviteUserButton').textContent = 'Guardar cambios';
    return;
  }
  const removing = Boolean(button.dataset.deleteUser);
  const recovering = Boolean(button.dataset.resetUser);
  if (
    removing &&
    !confirm(
      `¿Eliminar el acceso de ${user.name} (${user.username})? Sus sesiones se cerrarán y sus reportes se conservarán.`
    )
  )
    return;
  if (
    recovering &&
    !confirm(
      `¿Enviar un código para restablecer el acceso de ${user.username} a ${user.email}?`
    )
  )
    return;
  usersBusy = true;
  button.disabled = true;
  const generation = sessionGeneration;
  try {
    if (removing) await window.inimec.deleteUser({ id });
    else if (recovering) await window.inimec.resetUserAccess({ id });
    else await window.inimec.resendInvitation({ id });
    if (generation !== sessionGeneration) return;
    if (removing && editingUserId === id) $('#userForm').reset();
    await loadUsers();
    toast(
      removing
        ? 'Acceso eliminado. Los reportes se conservaron.'
        : 'Código enviado por correo. Vence en 24 horas.'
    );
  } catch (error) {
    if (generation === sessionGeneration) toast(error.message, true);
  } finally {
    usersBusy = false;
    button.disabled = false;
  }
});
// La consulta de presencia no renueva la actividad ni la duración de las sesiones.
setInterval(() => {
  if (
    !usersBusy &&
    window.inimecUser?.role === 'ADMIN' &&
    !endingSession &&
    document.body.dataset.activeSection === 'usuarios'
  )
    loadUsers().catch(() => {});
}, 15000);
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
    $('#serverConnectionResult').textContent = userMessage(error);
  }
});
window.inimec
  .restoreSession()
  .then(acceptSession)
  .catch(error => {
    $('#loginForm').hidden = false;
    $('#authMessage').textContent = userMessage(error);
  });

function showAccessForm(name) {
  for (const id of [
    'loginForm',
    'invitationForm',
    'forgotPasswordForm',
    'passwordForm'
  ])
    $('#' + id).hidden = id !== name;
  $('#authMessage').textContent = '';
  $('#loginMessage').textContent = '';
  $('#forgotMessage').textContent = '';
  $('#' + name).reset();
}
$('#openInvitation').addEventListener('click', () =>
  showAccessForm('invitationForm')
);
$('#openForgotPassword').addEventListener('click', () =>
  showAccessForm('forgotPasswordForm')
);
$('#forgotBack').addEventListener('click', () => showAccessForm('loginForm'));
$('#forgotCode').addEventListener('click', () =>
  showAccessForm('invitationForm')
);
$('#forgotPasswordForm').addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  try {
    const result = await window.inimec.requestPasswordReset(
      formObject(event.currentTarget)
    );
    $('#forgotMessage').textContent = result.message;
  } catch {
    $('#forgotMessage').textContent =
      'No se pudo conectar con el servidor. Inténtalo de nuevo.';
  } finally {
    button.disabled = false;
  }
});
$('#cancelInvitation').addEventListener('click', () => exitToLogin(''));
$('#invitationForm').addEventListener('submit', async event => {
  event.preventDefault();
  const data = formObject(event.currentTarget);
  if (data.password !== data.confirmation) {
    $('#authMessage').textContent = 'Las contraseñas no coinciden.';
    return;
  }
  const button = event.submitter;
  button.disabled = true;
  try {
    await window.inimec.redeemInvitation(data);
    exitToLogin(
      'Acceso confirmado. Inicia sesión con tu usuario y contraseña personal.'
    );
    $('#loginForm [name="username"]').value = data.username;
  } catch (error) {
    $('#authMessage').textContent = userMessage(error);
  } finally {
    button.disabled = false;
  }
});

$('#profileForm').addEventListener('input', () => {
  profileDirty = true;
});
$('#profileForm').addEventListener('reset', event => {
  event.preventDefault();
  profileDirty = false;
  $('#profileStatus').textContent = '';
  for (const input of $$('#profileForm input'))
    input.value = window.inimecUser?.[input.name] || '';
});
$('#profileForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (profileSaving) return;
  const generation = sessionGeneration;
  profileSaving = true;
  $('#saveProfile').disabled = true;
  $('#profileStatus').textContent = '';
  const submitted = formObject(event.currentTarget);
  try {
    const result = await window.inimec.saveProfile(submitted);
    if (generation !== sessionGeneration) return;
    ++sessionGeneration;
    window.inimecUser = result.user;
    profileDirty =
      JSON.stringify(formObject($('#profileForm'))) !==
      JSON.stringify(submitted);
    applyPermissions();
    $('#profileStatus').textContent = 'Perfil actualizado.';
  } catch (error) {
    if (generation === sessionGeneration)
      $('#profileStatus').textContent = userMessage(error);
  } finally {
    profileSaving = false;
    $('#saveProfile').disabled = false;
  }
});
