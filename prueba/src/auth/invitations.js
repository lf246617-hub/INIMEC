const {
  randomBytes,
  randomUUID,
  createHash,
  timingSafeEqual
} = require('node:crypto');
const { hashPassword, validatePassword } = require('./passwords');
const digest = text => createHash('sha256').update(text).digest('hex');
const invalid = () =>
  new Error(
    'Usuario o código inválido, vencido o ya utilizado. Solicita otra invitación al administrador.'
  );
function createInvitations({ repo, validate, createUser, audit, mailer }) {
  async function issue(token, data, mode) {
    const self = mode === 'self';
    if (!self) await validate(token, { permission: 'admin' });
    if (mode === 'new' && data.id)
      throw new Error(
        'Para una invitación nueva pulsa Nuevo / cancelar. Para una cuenta existente usa su acción de la tabla.'
      );
    if (
      !self &&
      mode !== 'new' &&
      (!Number.isSafeInteger(Number(data.id)) || Number(data.id) <= 0)
    )
      throw new Error('Usuario inválido.');
    if (!mailer) throw new Error('El envío SMTP no está configurado.');
    mailer.assertConfigured();
    const code = randomBytes(8).toString('hex').toUpperCase();
    const id = randomUUID();
    const invitation = await repo.transaction(async conn => {
      // Mismo orden de bloqueos que administración de usuarios.
      await repo.rows(
        'SELECT inicializado FROM auth_config WHERE id=1 FOR UPDATE',
        [],
        conn
      );
      if (!self) await validate(token, { permission: 'admin' }, conn);
      let user;
      if (self) {
        const key = digest('forgot:' + data.identifier.toLowerCase());
        await repo.rows(
          'INSERT IGNORE INTO auth_intentos (clave) VALUES (?)',
          [key],
          conn
        );
        const attempt = (
          await repo.rows(
            'SELECT bloqueo_hasta_ms FROM auth_intentos WHERE clave=? FOR UPDATE',
            [key],
            conn
          )
        )[0];
        const now = await repo.now(conn);
        if (Number(attempt.bloqueo_hasta_ms) > now) return null;
        await repo.rows(
          'UPDATE auth_intentos SET bloqueo_hasta_ms=? WHERE clave=?',
          [now + 5 * 60000, key],
          conn
        );
        user = (
          await repo.rows(
            repo.userSql +
              ' WHERE (u.nombre_usuario=? OR p.correo=?) AND u.activo=1 LIMIT 1 FOR UPDATE',
            [data.identifier, data.identifier],
            conn
          )
        )[0];
        if (!user?.correo) return null;
      }
      if (mode !== 'new' && !self) {
        user = (
          await repo.rows(
            repo.userSql + ' WHERE u.id_usuario=? FOR UPDATE',
            [data.id],
            conn
          )
        )[0];
        const previous = await repo.rows(
          'SELECT estado FROM auth_invitaciones WHERE id_usuario=?',
          [data.id],
          conn
        );
        if (!user) throw new Error('Usuario no encontrado.');
        if (
          mode === 'resend' &&
          (user.activo ||
            !previous.length ||
            previous.some(entry => entry.estado === 'usada'))
        )
          throw new Error(
            'Solo puedes reenviar invitaciones a cuentas pendientes de activación.'
          );
        if (!user.correo)
          throw new Error(
            'La cuenta no tiene correo electrónico. Edita sus datos primero.'
          );
      } else if (!self) {
        const userId = await createUser(
          {
            ...data,
            password: randomBytes(6).toString('hex'),
            temporary: true
          },
          conn
        );
        await repo.rows(
          'UPDATE usuarios SET activo=0 WHERE id_usuario=?',
          [userId],
          conn
        );
        user = (
          await repo.rows(
            repo.userSql + ' WHERE u.id_usuario=?',
            [userId],
            conn
          )
        )[0];
      }
      await repo.rows(
        "UPDATE auth_invitaciones SET estado='revocada' WHERE id_usuario=? AND estado IN ('pendiente','enviada')",
        [user.id_usuario],
        conn
      );
      const now = await repo.now(conn);
      await repo.rows(
        'INSERT INTO auth_invitaciones (id,id_usuario,codigo_hash,expira_ms,estado) VALUES (?,?,?,?,?)',
        [id, user.id_usuario, digest(code), now + 24 * 3600000, 'pendiente'],
        conn
      );
      await audit('INVITACION_CREADA', user.id_usuario, null, conn);
      return {
        userId: user.id_usuario,
        recovery: mode === 'recover' || self,
        email: user.correo,
        username: user.nombre_usuario
      };
    });
    if (!invitation) return { sent: false };
    try {
      await mailer.sendInvitation({
        ...invitation,
        code: code.match(/.{4}/g).join('-')
      });
    } catch (error) {
      await repo.rows(
        "UPDATE auth_invitaciones SET estado='fallida' WHERE id=? AND estado='pendiente'",
        [id]
      );
      throw error;
    }
    const result = await repo.rows(
      "UPDATE auth_invitaciones SET estado='enviada' WHERE id=? AND estado='pendiente'",
      [id]
    );
    if (!result.affectedRows)
      throw new Error(
        'Se emitió otra invitación durante el envío. Usa el código más reciente.'
      );
    await audit('INVITACION_ENVIADA', invitation.userId);
    return { sent: true, id: invitation.userId }; // El código nunca se devuelve a la interfaz.
  }
  async function redeemInvitation(data) {
    validatePassword(data.password);
    if (
      typeof data.username !== 'string' ||
      !/^[\w.-]{3,80}$/.test(data.username) ||
      typeof data.code !== 'string' ||
      data.code.length > 40
    )
      throw invalid();
    const code = data.code.replace(/[\s-]/g, '').toUpperCase();
    const outcome = await repo.transaction(async conn => {
      const user = (
        await repo.rows(
          repo.userSql + ' WHERE u.nombre_usuario=? FOR UPDATE',
          [data.username],
          conn
        )
      )[0];
      if (!user) return false;
      const entry = (
        await repo.rows(
          "SELECT * FROM auth_invitaciones WHERE id_usuario=? AND estado='enviada' ORDER BY expira_ms DESC LIMIT 1 FOR UPDATE",
          [user.id_usuario],
          conn
        )
      )[0];
      const now = await repo.now(conn);
      if (!entry || now >= Number(entry.expira_ms) || entry.intentos >= 5)
        return false;
      if (
        !timingSafeEqual(
          Buffer.from(entry.codigo_hash, 'hex'),
          Buffer.from(digest(code), 'hex')
        )
      ) {
        await repo.rows(
          'UPDATE auth_invitaciones SET intentos=intentos+1 WHERE id=?',
          [entry.id],
          conn
        );
        return false;
      }
      const hash = await hashPassword(data.password);
      await repo.rows(
        'UPDATE usuarios SET hash_contrasena=?,activo=1,cambio_clave_obligatorio=0 WHERE id_usuario=?',
        [hash, user.id_usuario],
        conn
      );
      await repo.rows(
        "UPDATE auth_invitaciones SET estado='usada' WHERE id=?",
        [entry.id],
        conn
      );
      await repo.rows(
        'UPDATE auth_sesiones SET revocada=1 WHERE id_usuario=?',
        [user.id_usuario],
        conn
      );
      await repo.rows(
        'DELETE FROM auth_intentos WHERE clave=?',
        [digest(user.nombre_usuario.toLowerCase())],
        conn
      );
      await audit('INVITACION_ACEPTADA', user.id_usuario, null, conn);
      return true;
    });
    if (!outcome) throw invalid();
    return { activated: true };
  }
  return {
    requestPasswordReset: async data => {
      const message =
        'Si existe una cuenta habilitada, recibirás un código en su correo. Puedes solicitar otro después de 5 minutos.';
      if (
        typeof data.identifier === 'string' &&
        data.identifier.trim().length >= 3 &&
        data.identifier.length <= 150
      ) {
        try {
          await issue(null, { identifier: data.identifier.trim() }, 'self');
        } catch {
          /* Respuesta uniforme para no revelar cuentas ni fallos SMTP. */
        }
      }
      return { message };
    },
    inviteUser: (token, data) => issue(token, data, 'new'),
    resendInvitation: (token, data) => issue(token, data, 'resend'),
    resetUserAccess: (token, data) => issue(token, data, 'recover'),
    redeemInvitation
  };
}
module.exports = { createInvitations };
