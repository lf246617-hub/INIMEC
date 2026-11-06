const { randomBytes, randomUUID, createHash } = require('node:crypto');
const { hashPassword, verifyPassword } = require('./passwords');
const roles = ['ADMIN', 'CAPTURISTA', 'LECTURA'];
const digest = value =>
  createHash('sha256').update(String(value)).digest('hex');
const fail = (code, message) =>
  Object.assign(new Error(`${code}: ${message}`), { code });
const roleOf = user =>
  user.rol === 'ADMINISTRADOR'
    ? 'ADMIN'
    : roles.includes(user.rol)
      ? user.rol
      : 'LECTURA';
const publicUser = user => ({
  id: Number(user.id_usuario),
  name: user.nombre || user.nombre_usuario,
  username: user.nombre_usuario,
  email: user.correo || '',
  position: user.puesto || '',
  specialty: user.especialidad || '',
  certification: user.numero_certificacion || '',
  phone: user.telefono || '',
  role: roleOf(user),
  active: Boolean(user.activo),
  mustChangePassword: Boolean(user.cambio_clave_obligatorio)
});
function identity(data) {
  if (!data || !/^[\w.-]{3,80}$/.test(data.username || ''))
    throw new Error(
      'Usuario: usa de 3 a 80 letras, números, puntos, guiones o guiones bajos.'
    );
  if (
    typeof data.name !== 'string' ||
    !data.name.trim() ||
    data.name.trim().length > 120
  )
    throw new Error('Indica un nombre de hasta 120 caracteres.');
  if (
    typeof data.email !== 'string' ||
    data.email.length > 150 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)
  )
    throw new Error('Indica un correo válido.');
  if (!roles.includes(data.role)) throw new Error('Rol inválido.');
}
function createAuthService(repo, options = {}) {
  const maxMs = options.maxMs ?? 8 * 60 * 60 * 1000;
  const idleMs = options.idleMs ?? 30 * 60 * 1000;
  if (
    !Number.isFinite(maxMs) ||
    maxMs <= 0 ||
    !Number.isFinite(idleMs) ||
    idleMs <= 0
  )
    throw new Error('Duración de sesión inválida.');
  const audit = (event, userId = null, device = null, conn) =>
    repo.rows(
      'INSERT INTO auth_accesos (id_usuario,evento,dispositivo) VALUES (?,?,?)',
      [userId, event, device],
      conn
    );
  async function validate(
    token,
    { allowTemporary = false, permission = 'read' } = {},
    conn
  ) {
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token))
      throw fail('AUTH_REQUIRED', 'Inicia sesión.');
    const sessions = await repo.rows(
      'SELECT * FROM auth_sesiones WHERE token_hash=?',
      [digest(token)],
      conn
    );
    const session = sessions[0];
    const now = await repo.now(conn);
    if (
      !session ||
      session.revocada ||
      now >= Number(session.expira_ms) ||
      now - Number(session.actividad_ms) >= idleMs
    )
      throw fail('AUTH_EXPIRED', 'La sesión terminó. Vuelve a iniciar sesión.');
    const user = (
      await repo.rows(
        repo.userSql + ' WHERE u.id_usuario=?',
        [session.id_usuario],
        conn
      )
    )[0];
    if (!user || !user.activo)
      throw fail('AUTH_REVOKED', 'Tu cuenta o sesión ya no está activa.');
    if (user.cambio_clave_obligatorio && !allowTemporary)
      throw fail(
        'PASSWORD_CHANGE_REQUIRED',
        'Cambia la contraseña temporal para continuar.'
      );
    const role = roleOf(user);
    if (
      (permission === 'admin' && role !== 'ADMIN') ||
      (permission === 'write' && !['ADMIN', 'CAPTURISTA'].includes(role))
    )
      throw fail('FORBIDDEN', 'Tu rol no permite esta operación.');
    return { user, session, now };
  }
  async function createUser(data, conn) {
    identity(data);
    const hash = await hashPassword(data.password);
    // Reutiliza la persona histórica al volver a crear su acceso tras eliminarlo.
    const existing = (
      await repo.rows(
        'SELECT p.id_personal FROM personal p WHERE p.correo=? AND NOT EXISTS (SELECT 1 FROM usuarios u WHERE u.id_personal=p.id_personal) FOR UPDATE',
        [data.email.trim()],
        conn
      )
    )[0];
    const p = existing
      ? { insertId: existing.id_personal }
      : await repo.rows(
          'INSERT INTO personal (nombre,correo,activo) VALUES (?,?,1)',
          [data.name.trim(), data.email.trim()],
          conn
        );
    if (existing)
      await repo.rows(
        'UPDATE personal SET nombre=? WHERE id_personal=?',
        [data.name.trim(), p.insertId],
        conn
      );
    const result = await repo.rows(
      'INSERT INTO usuarios (id_personal,nombre_usuario,hash_contrasena,rol,activo,cambio_clave_obligatorio) VALUES (?,?,?,?,1,?)',
      [
        p.insertId,
        data.username,
        hash,
        data.role,
        data.temporary === false ? 0 : 1
      ],
      conn
    );
    return Number(result.insertId);
  }
  async function bootstrap(data) {
    return repo.transaction(async conn => {
      const config = (
        await repo.rows(
          'SELECT inicializado FROM auth_config WHERE id=1 FOR UPDATE',
          [],
          conn
        )
      )[0];
      if (!config || config.inicializado)
        throw new Error(
          'La inicialización ya fue completada. Usa Administración de usuarios.'
        );
      const id = await createUser(
        { ...data, role: 'ADMIN', temporary: false },
        conn
      );
      await repo.rows(
        'UPDATE auth_config SET inicializado=1 WHERE id=1',
        [],
        conn
      );
      await audit('ADMIN_INICIAL', id, null, conn);
      return { id };
    });
  }
  async function login({ username, password, device }) {
    if (
      typeof username !== 'string' ||
      !/^[\w.-]{3,80}$/.test(username) ||
      typeof password !== 'string' ||
      password.length > 128
    )
      throw fail('LOGIN_FAILED', 'Usuario o contraseña incorrectos.');
    const key = digest(username.toLowerCase());
    // Serializa los intentos por usuario, incluso entre computadoras.
    const outcome = await repo.transaction(async conn => {
      await repo.rows(
        'INSERT IGNORE INTO auth_intentos (clave) VALUES (?)',
        [key],
        conn
      );
      const attempt = (
        await repo.rows(
          'SELECT * FROM auth_intentos WHERE clave=? FOR UPDATE',
          [key],
          conn
        )
      )[0];
      const now = await repo.now(conn);
      if (now < Number(attempt.bloqueo_hasta_ms))
        return {
          error: fail(
            'LOGIN_FAILED',
            'Espera unos minutos antes de volver a intentar.'
          )
        };
      const user = (
        await repo.rows(
          repo.userSql + ' WHERE u.nombre_usuario=? FOR UPDATE',
          [username],
          conn
        )
      )[0];
      const valid =
        user && (await verifyPassword(password, user.hash_contrasena));
      if (!valid || !user.activo) {
        const failures = Number(attempt.fallos) + 1;
        await repo.rows(
          'UPDATE auth_intentos SET fallos=?,bloqueo_hasta_ms=? WHERE clave=?',
          [
            failures >= 5 ? 0 : failures,
            failures >= 5 ? now + 15 * 60000 : 0,
            key
          ],
          conn
        );
        await audit('LOGIN_FALLIDO', user?.id_usuario || null, null, conn);
        return {
          error: fail('LOGIN_FAILED', 'Usuario o contraseña incorrectos.')
        };
      }
      await repo.rows('DELETE FROM auth_intentos WHERE clave=?', [key], conn);
      const token = randomBytes(32).toString('hex');
      const id = randomUUID();
      const deviceName = String(device || 'Equipo').slice(0, 100);
      await repo.rows(
        'INSERT INTO auth_sesiones (id,token_hash,id_usuario,dispositivo,creada_ms,expira_ms,actividad_ms,rotada_ms,presencia_ms) VALUES (?,?,?,?,?,?,?,?,?)',
        [
          id,
          digest(token),
          user.id_usuario,
          deviceName,
          now,
          now + maxMs,
          now,
          now,
          now
        ],
        conn
      );
      await repo.rows(
        'UPDATE usuarios SET ultimo_acceso=CURRENT_TIMESTAMP WHERE id_usuario=?',
        [user.id_usuario],
        conn
      );
      await audit('LOGIN', user.id_usuario, deviceName, conn);
      return { token, user: publicUser(user), expiresAt: now + maxMs };
    });
    if (outcome.error) throw outcome.error;
    return outcome;
  }
  async function status(token) {
    const { user, session, now } = await validate(token, {
      allowTemporary: true
    });
    await repo.rows(
      'UPDATE auth_sesiones SET presencia_ms=? WHERE id=? AND revocada=0',
      [now, session.id]
    );
    return { user: publicUser(user), expiresAt: Number(session.expira_ms) };
  }
  async function restore(token) {
    return repo.transaction(async conn => {
      const { user, session, now } = await validate(
        token,
        { allowTemporary: true },
        conn
      );
      const replacement = randomBytes(32).toString('hex');
      const result = await repo.rows(
        'UPDATE auth_sesiones SET token_hash=?,rotada_ms=?,presencia_ms=? WHERE id=? AND token_hash=? AND revocada=0',
        [digest(replacement), now, now, session.id, digest(token)],
        conn
      );
      if (!result.affectedRows)
        throw fail('AUTH_REVOKED', 'La sesión ya fue renovada.');
      return {
        token: replacement,
        user: publicUser(user),
        expiresAt: Number(session.expira_ms)
      };
    });
  }
  async function activity(token) {
    const { session, now } = await validate(token, {
      allowTemporary: true
    });
    await repo.rows(
      'UPDATE auth_sesiones SET actividad_ms=? WHERE id=? AND revocada=0',
      [now, session.id]
    );
    return status(token);
  }
  async function logout(token) {
    if (!token) return;
    const sessions = await repo.rows(
      'SELECT * FROM auth_sesiones WHERE token_hash=?',
      [digest(token)]
    );
    await repo.rows('UPDATE auth_sesiones SET revocada=1 WHERE token_hash=?', [
      digest(token)
    ]);
    if (sessions[0])
      await audit('LOGOUT', sessions[0].id_usuario, sessions[0].dispositivo);
  }
  async function changePassword(token, data) {
    await validate(token, { allowTemporary: true });
    const hash = await hashPassword(data.password);
    return repo.transaction(async conn => {
      const { user } = await validate(token, { allowTemporary: true }, conn);
      const fresh = (
        await repo.rows(
          'SELECT hash_contrasena FROM usuarios WHERE id_usuario=? FOR UPDATE',
          [user.id_usuario],
          conn
        )
      )[0];
      if (!(await verifyPassword(data.currentPassword, fresh.hash_contrasena)))
        throw new Error('La contraseña actual es incorrecta.');
      if (data.currentPassword === data.password)
        throw new Error('La contraseña nueva debe ser diferente.');
      await repo.rows(
        'UPDATE usuarios SET hash_contrasena=?,cambio_clave_obligatorio=0 WHERE id_usuario=?',
        [hash, user.id_usuario],
        conn
      );
      await repo.rows(
        'UPDATE auth_sesiones SET revocada=1 WHERE id_usuario=?',
        [user.id_usuario],
        conn
      );
      await audit('CAMBIO_CLAVE', user.id_usuario, null, conn);
      return { changed: true };
    });
  }
  async function saveProfile(token, data) {
    return repo.transaction(async conn => {
      await repo.rows(
        'SELECT inicializado FROM auth_config WHERE id=1 FOR UPDATE',
        [],
        conn
      );
      const { user } = await validate(token, {}, conn);
      const profile = Object.fromEntries(
        ['name', 'username', 'email'].map(key => [
          key,
          typeof data?.[key] === 'string' ? data[key].trim() : data?.[key]
        ])
      );
      if (typeof profile.username !== 'string')
        throw new Error('Indica un usuario válido.');
      identity({ ...profile, role: roleOf(user) });
      const fields = {
        position: 100,
        specialty: 100,
        certification: 80,
        phone: 40
      };
      for (const [key, limit] of Object.entries(fields)) {
        const value = data?.[key] ?? '';
        if (
          typeof value !== 'string' ||
          value.trim().length > limit ||
          /[\x00-\x1f\x7f]/.test(value)
        )
          throw new Error('Revisa los datos personales y su longitud máxima.');
        profile[key] = value.trim();
      }
      if (
        profile.phone &&
        (!/^[+\d][\d\s()+.\-#xextEXT]*$/.test(profile.phone) ||
          !/\d/.test(profile.phone))
      )
        throw new Error('Indica un teléfono válido.');
      const values = [
        profile.name,
        profile.email,
        profile.position || null,
        profile.specialty || null,
        profile.certification || null,
        profile.phone || null
      ];
      let personalId = user.id_personal;
      if (personalId)
        await repo.rows(
          'UPDATE personal SET nombre=?,correo=?,puesto=?,especialidad=?,numero_certificacion=?,telefono=? WHERE id_personal=?',
          [...values, personalId],
          conn
        );
      else
        personalId = (
          await repo.rows(
            'INSERT INTO personal (nombre,correo,puesto,especialidad,numero_certificacion,telefono,activo) VALUES (?,?,?,?,?,?,1)',
            values,
            conn
          )
        ).insertId;
      await repo.rows(
        'UPDATE usuarios SET id_personal=?,nombre_usuario=? WHERE id_usuario=?',
        [personalId, profile.username, user.id_usuario],
        conn
      );
      if (
        profile.email !== user.correo ||
        profile.username !== user.nombre_usuario
      )
        await repo.rows(
          "UPDATE auth_invitaciones SET estado='revocada' WHERE id_usuario=? AND estado IN ('pendiente','enviada')",
          [user.id_usuario],
          conn
        );
      await audit('PERFIL_EDITADO', user.id_usuario, null, conn);
      const updated = (
        await repo.rows(
          repo.userSql + ' WHERE u.id_usuario=?',
          [user.id_usuario],
          conn
        )
      )[0];
      return { user: publicUser(updated) };
    });
  }
  async function listUsers(token) {
    await validate(token, { permission: 'admin' });
    const users = await repo.rows(repo.userSql + ' ORDER BY u.nombre_usuario');
    const invited = await repo.rows(
      "SELECT DISTINCT i.id_usuario FROM auth_invitaciones i WHERE NOT EXISTS (SELECT 1 FROM auth_invitaciones used WHERE used.id_usuario=i.id_usuario AND used.estado='usada')"
    );
    const ids = new Set(invited.map(row => Number(row.id_usuario)));
    const now = await repo.now();
    const sessions = await repo.rows(
      'SELECT id_usuario,COUNT(*) AS connections FROM auth_sesiones WHERE revocada=0 AND expira_ms>? AND actividad_ms>? AND presencia_ms>? GROUP BY id_usuario',
      [now, now - idleMs, now - 60000]
    );
    const counts = new Map(
      sessions.map(row => [Number(row.id_usuario), Number(row.connections)])
    );
    return users.map(user => ({
      ...publicUser(user),
      invitationPending: !user.activo && ids.has(Number(user.id_usuario)),
      online: Boolean(user.activo && counts.get(Number(user.id_usuario))),
      sessionCount: user.activo ? counts.get(Number(user.id_usuario)) || 0 : 0
    }));
  }
  async function saveUser(token, data) {
    identity(data);
    return repo.transaction(async conn => {
      await repo.rows(
        'SELECT inicializado FROM auth_config WHERE id=1 FOR UPDATE',
        [],
        conn
      );
      await validate(token, { permission: 'admin' }, conn);
      if (!data.id) {
        const id = await createUser({ ...data, temporary: true }, conn);
        await audit('USUARIO_CREADO', id, null, conn);
        return { id };
      }
      const user = (
        await repo.rows(repo.userSql + ' WHERE u.id_usuario=?', [data.id], conn)
      )[0];
      if (!user) throw new Error('Usuario no encontrado.');
      const active =
        data.active === undefined ? Boolean(user.activo) : data.active === true;
      if (roleOf(user) === 'ADMIN' && (!active || data.role !== 'ADMIN')) {
        const admins = await repo.rows(
          "SELECT id_usuario FROM usuarios WHERE rol IN ('ADMIN','ADMINISTRADOR') AND activo=1 AND hash_contrasena LIKE '$argon2id$%'",
          [],
          conn
        );
        if (!admins.some(admin => Number(admin.id_usuario) !== Number(data.id)))
          throw new Error('Debe quedar al menos un administrador activo.');
      }
      let personalId = user.id_personal;
      if (!personalId)
        personalId = (
          await repo.rows(
            'INSERT INTO personal (nombre,correo,activo) VALUES (?,?,1)',
            [data.name.trim(), data.email.trim()],
            conn
          )
        ).insertId;
      else
        await repo.rows(
          'UPDATE personal SET nombre=?,correo=? WHERE id_personal=?',
          [data.name.trim(), data.email.trim(), personalId],
          conn
        );
      await repo.rows(
        'UPDATE usuarios SET id_personal=?,nombre_usuario=?,rol=?,activo=? WHERE id_usuario=?',
        [personalId, data.username, data.role, active ? 1 : 0, data.id],
        conn
      );
      if (!active)
        await repo.rows(
          'UPDATE auth_sesiones SET revocada=1 WHERE id_usuario=?',
          [data.id],
          conn
        );
      await repo.rows(
        "UPDATE auth_invitaciones SET estado='revocada' WHERE id_usuario=? AND estado IN ('pendiente','enviada')",
        [data.id],
        conn
      );
      await audit('USUARIO_EDITADO', data.id, null, conn);
      return { id: data.id };
    });
  }
  async function deleteUser(token, { id }) {
    if (!Number.isSafeInteger(Number(id)) || Number(id) <= 0)
      throw new Error('Usuario inválido.');
    return repo.transaction(async conn => {
      await repo.rows(
        'SELECT inicializado FROM auth_config WHERE id=1 FOR UPDATE',
        [],
        conn
      );
      const { user: actor } = await validate(
        token,
        { permission: 'admin' },
        conn
      );
      if (Number(actor.id_usuario) === Number(id))
        throw new Error('No puedes eliminar tu propia cuenta.');
      const target = (
        await repo.rows(
          repo.userSql + ' WHERE u.id_usuario=? FOR UPDATE',
          [id],
          conn
        )
      )[0];
      if (!target) throw new Error('Usuario no encontrado.');
      if (roleOf(target) === 'ADMIN') {
        const remaining = await repo.rows(
          "SELECT id_usuario FROM usuarios WHERE id_usuario<>? AND rol IN ('ADMIN','ADMINISTRADOR') AND activo=1 AND hash_contrasena LIKE '$argon2id$%'",
          [id],
          conn
        );
        if (!remaining.length)
          throw new Error('Debe quedar al menos un administrador activo.');
      }
      // Las claves foráneas eliminan sesiones e invitaciones. Personal/reportes se conservan.
      await audit(
        'USUARIO_ELIMINADO',
        Number(id),
        `ADMIN ${actor.id_usuario}`,
        conn
      );
      await repo.rows(
        'DELETE FROM auth_intentos WHERE clave=?',
        [digest(target.nombre_usuario.toLowerCase())],
        conn
      );
      await repo.rows('DELETE FROM usuarios WHERE id_usuario=?', [id], conn);
      return { deleted: true };
    });
  }
  async function resetPassword(token, data) {
    await validate(token, { permission: 'admin' });
    const hash = await hashPassword(data.password);
    return repo.transaction(async conn => {
      await validate(token, { permission: 'admin' }, conn);
      const result = await repo.rows(
        'UPDATE usuarios SET hash_contrasena=?,cambio_clave_obligatorio=1 WHERE id_usuario=?',
        [hash, data.id],
        conn
      );
      if (!result.affectedRows) throw new Error('Usuario no encontrado.');
      await repo.rows(
        'UPDATE auth_sesiones SET revocada=1 WHERE id_usuario=?',
        [data.id],
        conn
      );
      await repo.rows(
        'DELETE FROM auth_intentos WHERE clave=?',
        [
          digest(
            String(
              (
                await repo.rows(
                  'SELECT nombre_usuario FROM usuarios WHERE id_usuario=?',
                  [data.id],
                  conn
                )
              )[0].nombre_usuario
            ).toLowerCase()
          )
        ],
        conn
      );
      await repo.rows(
        "UPDATE auth_invitaciones SET estado='revocada' WHERE id_usuario=? AND estado IN ('pendiente','enviada')",
        [data.id],
        conn
      );
      await audit('RESTABLECER_CLAVE', data.id, null, conn);
      return { reset: true };
    });
  }
  async function listSessions(token) {
    const { user } = await validate(token);
    const now = await repo.now();
    return repo.rows(
      'SELECT id,id_usuario,dispositivo,creada_ms,expira_ms,actividad_ms FROM auth_sesiones WHERE revocada=0 AND expira_ms>? AND actividad_ms>?' +
        (roleOf(user) === 'ADMIN' ? '' : ' AND id_usuario=?'),
      roleOf(user) === 'ADMIN'
        ? [now, now - idleMs]
        : [now, now - idleMs, user.id_usuario]
    );
  }
  async function revokeSession(token, { id }) {
    const { user } = await validate(token);
    await repo.rows(
      'UPDATE auth_sesiones SET revocada=1 WHERE id=?' +
        (roleOf(user) === 'ADMIN' ? '' : ' AND id_usuario=?'),
      roleOf(user) === 'ADMIN' ? [id] : [id, user.id_usuario]
    );
    await audit('SESION_REVOCADA', user.id_usuario);
    return { revoked: true };
  }
  const invitations = require('./invitations').createInvitations({
    repo,
    validate,
    createUser,
    audit,
    mailer: options.mailer
  });
  return {
    ...invitations,
    bootstrap,
    login,
    status,
    restore,
    activity,
    logout,
    validate,
    changePassword,
    saveProfile,
    listUsers,
    saveUser,
    deleteUser,
    resetPassword,
    listSessions,
    revokeSession
  };
}
module.exports = { createAuthService, publicUser, fail };
