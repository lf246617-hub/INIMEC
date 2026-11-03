// Solo bases de ensayo explícitas. Nunca apunta automáticamente a reportes_b31_3.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const mysql = require('mysql2/promise');
const { randomUUID } = require('node:crypto');
const { createAuthRepository } = require('../../src/auth/repository');
const { createAuthService } = require('../../src/auth/service');
const { createBackend } = require('../../src/services/backend');
const { run } = require('../../scripts/crear-admin');
let pool, auth, backend, admin;
const password = 'Admin-12345';
const workerPassword = 'Temp-12345';
const enabled = Boolean(process.env.INIMEC_TEST_DB_PORT);
before(async () => {
  if (!enabled) return;
  const name = 'inimec_auth_test_' + randomUUID().replaceAll('-', '');
  const root = await mysql.createConnection({
    host: '127.0.0.1',
    port: Number(process.env.INIMEC_TEST_DB_PORT),
    user: process.env.INIMEC_TEST_DB_USER || 'root',
    password: process.env.INIMEC_TEST_DB_PASSWORD || '',
    multipleStatements: true
  });
  try {
    await root.query(
      'CREATE DATABASE `' +
        name +
        '` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci'
    );
    await root.query('USE `' + name + '`');
    // Las tablas originales demuestran migración aditiva sobre datos existentes.
    const schema = await fs.readFile(
      path.join(__dirname, '../../database/instalacion_v1_7_0.sql'),
      'utf8'
    );
    await root.query(
      schema
        .replace(/CREATE DATABASE reportes_b31_3[^;]*;/, '')
        .replaceAll('USE reportes_b31_3;', '')
    );
    await root.query(
      "INSERT INTO reportes(numero_reporte,cliente) VALUES ('CONSERVAR-1','Cliente existente')"
    );
    await root.query(
      await fs.readFile(
        path.join(
          __dirname,
          '../../database/migracion_v1_8_0_autenticacion.sql'
        ),
        'utf8'
      )
    );
    await root.query(
      await fs.readFile(
        path.join(
          __dirname,
          '../../database/migracion_v1_8_1_invitaciones.sql'
        ),
        'utf8'
      )
    );
    await root.query(
      await fs.readFile(
        path.join(__dirname, '../../database/migracion_v1_8_3_presencia.sql'),
        'utf8'
      )
    );
    await root.query(await fs.readFile(path.join(__dirname,'../../database/migracion_v1_8_4_autor_reporte.sql'),'utf8'));
    assert.equal(
      (
        await root.query(
          'SELECT cliente FROM reportes WHERE numero_reporte=?',
          ['CONSERVAR-1']
        )
      )[0][0].cliente,
      'Cliente existente'
    );
    pool = mysql.createPool({
      host: '127.0.0.1',
      port: Number(process.env.INIMEC_TEST_DB_PORT),
      user: process.env.INIMEC_TEST_DB_USER || 'root',
      password: process.env.INIMEC_TEST_DB_PASSWORD || '',
      database: name,
      connectionLimit: 5
    });
    auth = createAuthService(createAuthRepository(pool));
    backend = createBackend(auth, {
      listReports: async () => ['reporte'],
      getReport: async () => ({report:{id_reporte:1,autor_usuario_id:admin.user.id}}),
      saveReport: async () => ({ saved: true })
    });
  } finally {
    await root.end();
  }
});
after(async () => {
  await pool?.end();
});
test(
  'MariaDB real: CMD, bootstrap único, credenciales Argon2id, sesiones, revocación y roles',
  { skip: !enabled },
  async () => {
    const answers = [
      'Administrador de prueba',
      'administrador',
      'admin@example.test',
      password,
      password
    ];
    await run({
      prompt: async () => answers.shift(),
      bootstrap: data => auth.bootstrap(data)
    });
    await assert.rejects(
      auth.bootstrap({
        name: 'Segundo',
        username: 'segundo',
        email: 'segundo@example.test',
        password
      }),
      /inicialización ya/
    );
    const hash = (
      await pool.query(
        "SELECT hash_contrasena FROM usuarios WHERE nombre_usuario='administrador'"
      )
    )[0][0].hash_contrasena;
    assert.match(hash, /^\$argon2id\$/);
    assert(!hash.includes(password));
    await assert.rejects(
      auth.login({
        username: 'administrador',
        password: 'incorrecta',
        device: 'PC-A'
      }),
      /LOGIN_FAILED/
    );
    admin = await auth.login({
      username: 'administrador',
      password,
      device: 'PC-A'
    });
    const other = await auth.login({
      username: 'administrador',
      password,
      device: 'PC-B'
    });
    assert.notEqual(admin.token, other.token);
    assert.equal((await auth.listSessions(admin.token)).length, 2);
    const reopened = await auth.restore(admin.token);
    assert.notEqual(reopened.token, admin.token);
    assert.equal(reopened.expiresAt, admin.expiresAt);
    await assert.rejects(auth.status(admin.token), /AUTH_EXPIRED/);
    admin = reopened;
    const otherSession = (await auth.listSessions(admin.token)).find(
      s => s.dispositivo === 'PC-B'
    );
    await auth.revokeSession(admin.token, { id: otherSession.id });
    await assert.rejects(auth.status(other.token), /AUTH_EXPIRED/);
    const worker = await auth.saveUser(admin.token, {
      name: 'Trabajador',
      username: 'trabajador',
      email: 'worker@example.test',
      password: workerPassword,
      role: 'CAPTURISTA',
      active: true
    });
    const first = await auth.login({
      username: 'trabajador',
      password: workerPassword,
      device: 'PC-C'
    });
    assert(first.user.mustChangePassword);
    await assert.rejects(
      backend.call('listReports', [], first.token),
      /PASSWORD_CHANGE_REQUIRED/
    );
    await auth.changePassword(first.token, {
      currentPassword: workerPassword,
      password: 'Nueva-12345'
    });
    await assert.rejects(auth.status(first.token), /AUTH_EXPIRED/);
    const session = await auth.login({
      username: 'trabajador',
      password: 'Nueva-12345',
      device: 'PC-C'
    });
    assert.deepEqual(await backend.call('saveReport', [{}], session.token), {
      saved: true
    });
    await assert.rejects(auth.listUsers(session.token), /FORBIDDEN/);
    await auth.saveUser(admin.token, {
      id: worker.id,
      name: 'Trabajador',
      username: 'trabajador',
      email: 'worker@example.test',
      role: 'LECTURA',
      active: true
    });
    assert.deepEqual(await backend.call('listReports', [], session.token), [
      'reporte'
    ]);
    await assert.rejects(
      backend.call('saveReport', [{ report: {id_reporte:1, autor_usuario_id:worker.id}, role: 'ADMIN' }], session.token),
      /FORBIDDEN/
    );
    await assert.rejects(
      backend.call('authorizeExport', [], session.token),
      /FORBIDDEN/
    );
    await auth.saveUser(admin.token, {
      id: worker.id,
      name: 'Trabajador',
      username: 'trabajador',
      email: 'worker@example.test',
      role: 'LECTURA',
      active: false
    });
    await assert.rejects(
      auth.status(session.token),
      /AUTH_EXPIRED|AUTH_REVOKED/
    );
    await assert.rejects(
      auth.login({
        username: 'trabajador',
        password: 'Nueva-12345',
        device: 'PC-C'
      }),
      /LOGIN_FAILED/
    );
    await auth.saveUser(admin.token, {
      id: worker.id,
      name: 'Trabajador',
      username: 'trabajador',
      email: 'worker@example.test',
      role: 'CAPTURISTA',
      active: true
    });
    await auth.resetPassword(admin.token, {
      id: worker.id,
      password: workerPassword
    });
    assert(
      (
        await auth.login({
          username: 'trabajador',
          password: workerPassword,
          device: 'PC-C'
        })
      ).user.mustChangePassword
    );
    await assert.rejects(
      auth.saveUser(admin.token, {
        id: admin.user.id,
        name: 'Admin',
        username: 'administrador',
        email: 'admin@example.test',
        role: 'LECTURA',
        active: true
      }),
      /administrador activo/
    );
    await auth.logout(admin.token);
    await assert.rejects(auth.status(admin.token), /AUTH_EXPIRED/);
    assert(
      (await pool.query('SELECT COUNT(*) AS total FROM auth_accesos'))[0][0]
        .total >= 8
    );
    assert.equal(
      (
        await pool.query(
          "SELECT cliente FROM reportes WHERE numero_reporte='CONSERVAR-1'"
        )
      )[0][0].cliente,
      'Cliente existente'
    );
  }
);
test(
  'MariaDB real: estado/polling no renuevan inactividad ni duración máxima',
  { skip: !enabled },
  async () => {
    const session = await auth.login({
      username: 'administrador',
      password,
      device: 'PC-TIME'
    });
    const digest = require('node:crypto')
      .createHash('sha256')
      .update(session.token)
      .digest('hex');
    const before = (
      await pool.query('SELECT * FROM auth_sesiones WHERE token_hash=?', [
        digest
      ])
    )[0][0];
    await auth.status(session.token);
    await auth.status(session.token);
    const after = (
      await pool.query('SELECT * FROM auth_sesiones WHERE token_hash=?', [
        digest
      ])
    )[0][0];
    assert.equal(Number(after.actividad_ms), Number(before.actividad_ms));
    await pool.query(
      'UPDATE auth_sesiones SET actividad_ms=actividad_ms-1800001 WHERE token_hash=?',
      [digest]
    );
    await assert.rejects(auth.activity(session.token), /AUTH_EXPIRED/);
    const active = await auth.login({
      username: 'administrador',
      password,
      device: 'PC-MAX'
    });
    const hash = require('node:crypto')
      .createHash('sha256')
      .update(active.token)
      .digest('hex');
    await auth.activity(active.token);
    await pool.query(
      'UPDATE auth_sesiones SET expira_ms=0 WHERE token_hash=?',
      [hash]
    );
    await assert.rejects(auth.status(active.token), /AUTH_EXPIRED/);
    await assert.rejects(auth.restore(active.token), /AUTH_EXPIRED/);
  }
);
test(
  'MariaDB real: cambiar contraseña revoca todas las computadoras y bloqueo de intentos',
  { skip: !enabled },
  async () => {
    const first = await auth.login({
      username: 'administrador',
      password,
      device: 'PC-1'
    });
    const second = await auth.login({
      username: 'administrador',
      password,
      device: 'PC-2'
    });
    await auth.changePassword(first.token, {
      currentPassword: password,
      password: 'Admin-45678'
    });
    await assert.rejects(auth.status(first.token), /AUTH_EXPIRED/);
    await assert.rejects(auth.status(second.token), /AUTH_EXPIRED/);
    for (let n = 0; n < 5; n++)
      await assert.rejects(
        auth.login({
          username: 'administrador',
          password: 'erronea',
          device: 'PC-1'
        }),
        /LOGIN_FAILED/
      );
    await assert.rejects(
      auth.login({
        username: 'administrador',
        password: 'Admin-45678',
        device: 'PC-1'
      }),
      /Espera/
    );
  }
);

test(
  'MariaDB real: invitación ADMIN, correo simulado, activación única y contraseña personal',
  { skip: !enabled },
  async () => {
    const { hashPassword } = require('../../src/auth/passwords');
    const [person] = await pool.execute(
      "INSERT INTO personal(nombre,correo,activo) VALUES ('Admin invitaciones','invitador@example.test',1)"
    );
    const [created] = await pool.execute(
      "INSERT INTO usuarios(id_personal,nombre_usuario,hash_contrasena,rol,activo,cambio_clave_obligatorio) VALUES (?,?,?,'ADMIN',1,0)",
      [person.insertId, 'invitador', await hashPassword('Invita-123')]
    );
    let mailFailure = false;
    const outbox = [];
    const service = createAuthService(createAuthRepository(pool), {
      mailer: {
        assertConfigured() {},
        async sendInvitation(mail) {
          outbox.push(mail);
          if (mailFailure) throw new Error('SMTP falló');
        }
      }
    });
    const api = createBackend(service, {});
    const session = await service.login({
      username: 'invitador',
      password: 'Invita-123',
      device: 'prueba-invitaciones'
    });
    const data = {
      name: 'Trabajador invitado',
      username: 'invitado',
      email: 'trabajador@example.test',
      role: 'CAPTURISTA'
    };
    await assert.rejects(api.call('inviteUser', [data]), /AUTH_REQUIRED/);
    const result = await api.call('inviteUser', [data], session.token);
    assert.equal(result.sent, true);
    assert(!result.code);
    assert.equal(outbox[0].username, data.username);
    assert.equal(outbox[0].email, data.email);
    assert.match(outbox[0].code, /^[A-F0-9]{4}(?:-[A-F0-9]{4}){3}$/);
    const [rows] = await pool.execute(
      'SELECT * FROM auth_invitaciones WHERE id_usuario=?',
      [result.id]
    );
    assert.equal(rows[0].codigo_hash.length, 64);
    assert(!JSON.stringify(rows).includes(outbox[0].code));
    const remaining =
      Number(rows[0].expira_ms) - (await createAuthRepository(pool).now());
    assert(remaining > 86390000 && remaining <= 86400000);
    await assert.rejects(
      service.login({ username: 'invitado', password: 'Personal-12' }),
      /LOGIN_FAILED/
    );
    await assert.rejects(
      api.call('redeemInvitation', [
        { username: 'invitado', code: outbox[0].code, password: 'corta' }
      ]),
      /8 y 12/
    );
    const account = await api.call('redeemInvitation', [
      {
        username: 'invitado',
        code: outbox[0].code,
        password: 'Personal-12',
        role: 'ADMIN'
      }
    ]);
    assert(account.activated);
    await assert.rejects(
      api.call('redeemInvitation', [
        { username: 'invitado', code: outbox[0].code, password: 'Otra-123' }
      ]),
      /inválido/
    );
    const worker = await service.login({
      username: 'invitado',
      password: 'Personal-12',
      device: 'PC-invitado'
    });
    assert.equal(worker.user.role, 'CAPTURISTA');
    assert.equal(worker.user.mustChangePassword, false);
    await assert.rejects(
      service.inviteUser(worker.token, { ...data, username: 'prohibido' }),
      /FORBIDDEN/
    );
    await assert.rejects(
      service.resendInvitation(session.token, { id: result.id }),
      /pendientes/
    );
    // Reenvío invalida el código anterior; cinco errores y fecha vencida bloquean la activación.
    const pending = await service.inviteUser(session.token, {
      ...data,
      username: 'pendiente',
      email: 'pendiente@example.test'
    });
    const old = outbox.at(-1).code;
    await service.resendInvitation(session.token, { id: pending.id });
    const fresh = outbox.at(-1).code;
    await assert.rejects(
      service.redeemInvitation({
        username: 'pendiente',
        code: old,
        password: 'Personal-12'
      }),
      /inválido/
    );
    for (let i = 0; i < 4; i++)
      await assert.rejects(
        service.redeemInvitation({
          username: 'pendiente',
          code: '0000',
          password: 'Personal-12'
        }),
        /inválido/
      );
    await assert.rejects(
      service.redeemInvitation({
        username: 'pendiente',
        code: fresh,
        password: 'Personal-12'
      }),
      /inválido/
    );
    await service.resendInvitation(session.token, { id: pending.id });
    await pool.execute(
      "UPDATE auth_invitaciones SET expira_ms=0 WHERE id_usuario=? AND estado='enviada'",
      [pending.id]
    );
    await assert.rejects(
      service.redeemInvitation({
        username: 'pendiente',
        code: outbox.at(-1).code,
        password: 'Personal-12'
      }),
      /inválido/
    );
    mailFailure = true;
    await assert.rejects(
      service.resendInvitation(session.token, { id: pending.id }),
      /SMTP/
    );
    await assert.rejects(
      service.redeemInvitation({
        username: 'pendiente',
        code: outbox.at(-1).code,
        password: 'Personal-12'
      }),
      /inválido/
    );
    mailFailure = false;
    await service.resendInvitation(session.token, { id: pending.id });
    const concurrent = await Promise.allSettled(
      [1, 2].map(() =>
        service.redeemInvitation({
          username: 'pendiente',
          code: outbox.at(-1).code,
          password: 'Personal-12'
        })
      )
    );
    assert.equal(concurrent.filter(r => r.status === 'fulfilled').length, 1);
    const disabled = await service.inviteUser(session.token, {
      ...data,
      username: 'cancelado',
      email: 'cancelado@example.test'
    });
    const revokedCode = outbox.at(-1).code;
    await service.saveUser(session.token, {
      ...data,
      id: disabled.id,
      username: 'cancelado',
      email: 'cancelado@example.test',
      active: false
    });
    await assert.rejects(
      service.redeemInvitation({
        username: 'cancelado',
        code: revokedCode,
        password: 'Personal-12'
      }),
      /inválido/
    );
    await service.resendInvitation(session.token, { id: disabled.id });
    const resetCode = outbox.at(-1).code;
    await service.resetPassword(session.token, {
      id: disabled.id,
      password: 'Temporal-12'
    });
    await assert.rejects(
      service.redeemInvitation({
        username: 'cancelado',
        code: resetCode,
        password: 'Personal-12'
      }),
      /inválido/
    );
    const users = await service.listUsers(session.token);
    assert.equal(users.find(u => u.id === pending.id).invitationPending, false);
    assert(created.insertId);
  }
);

test(
  'MariaDB real: presencia simultánea sin renovar caducidad, recuperación por correo y eliminación conservando reportes',
  { skip: !enabled },
  async () => {
    const { hashPassword } = require('../../src/auth/passwords');
    const [person] = await pool.execute(
      "INSERT INTO personal(nombre,correo,activo) VALUES ('Admin gestión','gestion@example.test',1)"
    );
    await pool.execute(
      "INSERT INTO usuarios(id_personal,nombre_usuario,hash_contrasena,rol,activo,cambio_clave_obligatorio) VALUES (?,?,?,'ADMIN',1,0)",
      [person.insertId, 'gestion', await hashPassword('Gestion-123')]
    );
    const outbox = [];
    let mailFailure = false;
    const service = createAuthService(createAuthRepository(pool), {
      mailer: {
        assertConfigured() {},
        async sendInvitation(mail) {
          if (mailFailure) throw new Error('SMTP simulado');
          outbox.push(mail);
        }
      }
    });
    const api = createBackend(service, {});
    const admin = await service.login({
      username: 'gestion',
      password: 'Gestion-123',
      device: 'PC-admin'
    });
    const data = {
      name: 'Persona de gestión',
      username: 'gestionada',
      email: 'gestionada@example.test',
      role: 'LECTURA'
    };
    await assert.rejects(
      service.inviteUser(admin.token, { ...data, id: admin.user.id }),
      /invitación nueva/
    );
    const invited = await service.inviteUser(admin.token, data);
    await service.redeemInvitation({
      username: data.username,
      code: outbox.at(-1).code,
      password: 'Personal-12'
    });
    const a = await service.login({
      username: data.username,
      password: 'Personal-12',
      device: 'PC-A'
    });
    const b = await service.login({
      username: data.username,
      password: 'Personal-12',
      device: 'PC-B'
    });
    let user = (await service.listUsers(admin.token)).find(
      u => u.id === invited.id
    );
    assert.equal(user.online, true);
    assert.equal(user.sessionCount, 2);
    const [before] = await pool.execute(
      'SELECT actividad_ms,expira_ms FROM auth_sesiones WHERE id_usuario=?',
      [invited.id]
    );
    await service.status(a.token);
    const [after] = await pool.execute(
      'SELECT actividad_ms,expira_ms FROM auth_sesiones WHERE id_usuario=?',
      [invited.id]
    );
    assert.deepEqual(before, after, 'Consultar presencia no prolonga vigencia');
    await service.logout(b.token);
    assert.equal(
      (await service.listUsers(admin.token)).find(u => u.id === invited.id)
        .sessionCount,
      1
    );
    await pool.execute(
      'UPDATE auth_sesiones SET presencia_ms=0 WHERE id_usuario=?',
      [invited.id]
    );
    assert.equal(
      (await service.listUsers(admin.token)).find(u => u.id === invited.id)
        .online,
      false
    );
    await service.status(a.token);
    assert.equal(
      (await service.listUsers(admin.token)).find(u => u.id === invited.id)
        .online,
      true
    );
    await service.saveUser(admin.token, {
      ...data,
      id: invited.id,
      name: 'Nombre editado'
    });
    assert.equal(
      (await service.status(a.token)).user.active,
      true,
      'Editar sin Estado conserva la cuenta habilitada'
    );
    await assert.rejects(
      api.call('deleteUser', [{ id: invited.id }]),
      /AUTH_REQUIRED/
    );
    await assert.rejects(
      api.call('deleteUser', [{ id: admin.user.id }], a.token),
      /FORBIDDEN/
    );
    await assert.rejects(
      api.call('resetUserAccess', [{ id: admin.user.id }], a.token),
      /FORBIDDEN/
    );
    await assert.rejects(
      service.deleteUser(admin.token, { id: admin.user.id }),
      /propia cuenta/
    );
    // Una cuenta activa recibe recuperación explícita, no reenvío de activación.
    await assert.rejects(
      service.resendInvitation(admin.token, { id: invited.id }),
      /pendientes/
    );
    mailFailure = true;
    await assert.rejects(
      service.resetUserAccess(admin.token, { id: invited.id }),
      /SMTP/
    );
    await service.validate(a.token);
    mailFailure = false;
    for (let i = 0; i < 5; i++)
      await assert.rejects(
        service.login({ username: data.username, password: 'incorrecta' }),
        /LOGIN_FAILED/
      );
    await service.resetUserAccess(admin.token, { id: invited.id });
    assert.equal(outbox.at(-1).recovery, true);
    await service.validate(a.token); // El envío por sí solo no bloquea al trabajador.
    await service.redeemInvitation({
      username: data.username,
      code: outbox.at(-1).code,
      password: 'Personal-34'
    });
    await assert.rejects(service.validate(a.token), /AUTH_EXPIRED/);
    const renewed = await service.login({
      username: data.username,
      password: 'Personal-34',
      device: 'PC-recuperado'
    });
    const [owner] = await pool.execute(
      'SELECT id_personal FROM usuarios WHERE id_usuario=?',
      [invited.id]
    );
    const personalId = owner[0].id_personal;
    const [report] = await pool.execute(
      "INSERT INTO reportes(numero_reporte,cliente,creado_por) VALUES ('NO-BORRAR-USUARIO','Cliente conservado',?)",
      [personalId]
    );
    await service.resetUserAccess(admin.token, { id: invited.id });
    const staleCode = outbox.at(-1).code;
    await api.call('deleteUser', [{ id: invited.id }], admin.token);
    assert.equal(
      (await service.listUsers(admin.token)).some(u => u.id === invited.id),
      false
    );
    await assert.rejects(service.validate(renewed.token), /AUTH_EXPIRED/);
    await assert.rejects(
      service.redeemInvitation({
        username: data.username,
        code: staleCode,
        password: 'Personal-56'
      }),
      /inválido/
    );
    const [reports] = await pool.execute(
      'SELECT cliente,creado_por FROM reportes WHERE id_reporte=?',
      [report.insertId]
    );
    assert.equal(reports[0].cliente, 'Cliente conservado');
    assert.equal(reports[0].creado_por, personalId);
    const [sessions] = await pool.execute(
      'SELECT id FROM auth_sesiones WHERE id_usuario=?',
      [invited.id]
    );
    assert.equal(sessions.length, 0);
    const [codes] = await pool.execute(
      'SELECT id FROM auth_invitaciones WHERE id_usuario=?',
      [invited.id]
    );
    assert.equal(codes.length, 0);
    // Puede volverse a dar acceso a la misma persona sin borrar su historial.
    const recreated = await service.inviteUser(admin.token, data);
    assert.notEqual(recreated.id, invited.id);
    const [newOwner] = await pool.execute(
      'SELECT id_personal FROM usuarios WHERE id_usuario=?',
      [recreated.id]
    );
    assert.equal(newOwner[0].id_personal, personalId);
    await service.redeemInvitation({
      username: data.username,
      code: outbox.at(-1).code,
      password: 'Personal-56'
    });
    const finalSession = await service.login({
      username: data.username,
      password: 'Personal-56',
      device: 'PC-expira'
    });
    await pool.execute(
      'UPDATE auth_sesiones SET actividad_ms=0 WHERE id_usuario=?',
      [recreated.id]
    );
    assert.equal(
      (await service.listUsers(admin.token)).find(u => u.id === recreated.id)
        .online,
      false
    );
    await assert.rejects(service.status(finalSession.token), /AUTH_EXPIRED/);
  }
);

test('MariaDB real: Lector conserva autoría, modifica solo reportes propios y agrega firmantes', {skip:!enabled}, async()=>{
  const {hashPassword}=require('../../src/auth/passwords');
  const vm=require('node:vm');
  const context=vm.createContext({module:{exports:{}}, require:name=>{
    if(name==='mysql2/promise')return {createPool:()=>pool};
    if(name==='../config/db-config')return {};
    throw new Error(name);
  }});
  vm.runInContext(await fs.readFile(path.join(__dirname,'../../src/database/index.js'),'utf8'),context);
  const db=context.module.exports;
  const api=createBackend(auth,db);
  const [person]=await pool.execute("INSERT INTO personal(nombre,correo,activo) VALUES ('Lector autor','lectorautor@example.test',1)");
  const [created]=await pool.execute("INSERT INTO usuarios(id_personal,nombre_usuario,hash_contrasena,rol,activo,cambio_clave_obligatorio) VALUES (?,?,?,'LECTURA',1,0)",[person.insertId,'lectorautor',await hashPassword('Lector-123')]);
  const session=await auth.login({username:'lectorautor',password:'Lector-123',device:'PC-lector'});
  const [previous]=await pool.execute("SELECT * FROM reportes WHERE numero_reporte='CONSERVAR-1'");
  const oldId=previous[0].id_reporte;
  assert.equal(previous[0].autor_usuario_id,null);
  assert.equal((await api.call('getReport',[oldId],session.token)).report.cliente,'Cliente existente');
  const own=await api.call('saveReport',[{report:{numero_reporte:'AUTOR-LECTOR',estado:'BORRADOR',cliente:'Cliente lector',autor_usuario_id:999,creado_por:999}}],session.token);
  assert.equal(own.autor_usuario_id,created.insertId);
  const saved=await api.call('getReport',[own.id],session.token);
  assert.equal(saved.report.creado_por,person.insertId);
  assert.equal(saved.report.autor_usuario_id,created.insertId);
  await api.call('saveReport',[{...saved,report:{...saved.report,cliente:'Cliente actualizado',autor_usuario_id:999}}],session.token);
  const reopened=await api.call('getReport',[own.id],session.token);
  assert.equal(reopened.report.cliente,'Cliente actualizado');
  assert.equal(reopened.report.autor_usuario_id,created.insertId);
  assert.equal(await api.call('authorizeExport',[own.id],session.token),true);
  const catalog={rows:[{no_elemento:'E-1',elemento:'Tramo',diametro_nominal_pulg:2}]};
  await api.call('saveReportB313Catalog',[{reportId:own.id,...catalog}],session.token);
  await api.call('saveReportB313Draft',[{reportId:own.id,draft:{rows:[{no:'E-1',previousYear:'2020',buildYear:'2000'}]}}],session.token);
  const draft=await api.call('getReportB313Draft',[own.id],session.token);
  assert.equal(draft.rows[0].buildYear,'2000');
  await api.call('saveElements',[{reportId:own.id,elements:[{numero_elemento:'E-1',descripcion_elemento:'Tramo propio'}]}],session.token);
  await api.call('saveB313Averages',[{reportId:own.id,elements:[{no:'E-1',average:0.12}]}],session.token);
  for(const [method,args] of [
    ['saveReport',[{report:{id_reporte:oldId,numero_reporte:'NO',autor_usuario_id:created.insertId}}]],
    ['saveReportB313Catalog',[{reportId:oldId,...catalog}]],
    ['saveReportB313Draft',[{reportId:oldId,draft}]],
    ['saveElements',[{reportId:oldId,elements:[]}]],
    ['saveB313Averages',[{reportId:oldId,elements:[]}]],
    ['deleteReport',[oldId]],['authorizeExport',[oldId]]
  ])await assert.rejects(api.call(method,args,session.token),/FORBIDDEN/);
  const [after]=await pool.execute('SELECT * FROM reportes WHERE id_reporte=?',[oldId]);
  assert.deepEqual(after,previous);
  const signer=await api.call('saveSignerPerson',[{nombre:'Firmante Lector',puesto:'Inspector',empresa:'INIMEC',rol:'realizo'}],session.token);
  assert((await api.call('listSignerCatalog',[],session.token)).some(p=>p.id===signer.id));
  await assert.rejects(api.call('saveSignerPerson',[{id:signer.id,nombre:'Otro',rol:'realizo'}],session.token),/FORBIDDEN/);
  await assert.rejects(api.call('deleteSignerPerson',[signer.id],session.token),/FORBIDDEN/);
  await api.call('deleteReport',[own.id],session.token);
  assert.equal(await api.call('getReport',[own.id],session.token),null);
});

test('MariaDB real: Olvidé mi contraseña envía al correo registrado, limita reintentos y mantiene respuestas uniformes', {skip:!enabled}, async()=>{
  const outbox=[];
  const service=createAuthService(createAuthRepository(pool),{mailer:{assertConfigured(){},async sendInvitation(mail){outbox.push(mail);}}});
  const api=createBackend(service,{});
  const [users]=await pool.execute("SELECT * FROM usuarios WHERE nombre_usuario='lectorautor'");
  const user=users[0];
  const oldSession=await service.login({username:'lectorautor',password:'Lector-123',device:'PC-recuperacion'});
  const unknown=await api.call('requestPasswordReset',[{identifier:'desconocido@example.test'}]);
  assert.equal(outbox.length,0);
  const known=await api.call('requestPasswordReset',[{identifier:'lectorautor',email:'otro@example.test'}]);
  assert.deepEqual(known,unknown);
  assert.equal(outbox.length,1);
  assert.equal(outbox[0].email,'lectorautor@example.test');
  assert.equal(outbox[0].username,'lectorautor');
  assert.equal(outbox[0].recovery,true);
  await api.call('requestPasswordReset',[{identifier:'LECTORAUTOR'}]);
  assert.equal(outbox.length,1,'El límite no distingue mayúsculas');
  const [unchanged]=await pool.execute('SELECT hash_contrasena,activo FROM usuarios WHERE id_usuario=?',[user.id_usuario]);
  assert.equal(unchanged[0].hash_contrasena,user.hash_contrasena);
  assert.equal(unchanged[0].activo,1);
  await service.validate(oldSession.token);
  const [entries]=await pool.execute("SELECT * FROM auth_invitaciones WHERE id_usuario=? AND estado='enviada'",[user.id_usuario]);
  const remaining=Number(entries[0].expira_ms)-await createAuthRepository(pool).now();
  assert(remaining>86390000&&remaining<=86400000);
  assert(!JSON.stringify(entries).includes(outbox[0].code));
  await api.call('redeemInvitation',[{username:'lectorautor',code:outbox[0].code,password:'Personal-56'}]);
  await assert.rejects(service.validate(oldSession.token),/AUTH_EXPIRED/);
  await assert.rejects(api.call('redeemInvitation',[{username:'lectorautor',code:outbox[0].code,password:'Personal-78'}]),/inválido/);
  await service.login({username:'lectorautor',password:'Personal-56',device:'PC-nueva'});
  await api.call('requestPasswordReset',[{identifier:'lectorautor@example.test'}]);
  assert.equal(outbox.length,2,'También admite correo');
  await pool.execute('UPDATE usuarios SET activo=0 WHERE id_usuario=?',[user.id_usuario]);
  await pool.execute('UPDATE auth_intentos SET bloqueo_hasta_ms=0');
  assert.deepEqual(await api.call('requestPasswordReset',[{identifier:'lectorautor'}]),unknown);
  assert.equal(outbox.length,2,'Las cuentas desactivadas no reciben recuperación pública');
});

test('MariaDB real: perfil propio validado, persistencia y protección de rol, estado y cuentas ajenas', {skip:!enabled},async()=>{
 const {hashPassword}=require('../../src/auth/passwords');
 const [person]=await pool.execute("INSERT INTO personal(nombre,correo,puesto,activo) VALUES ('Perfil original','perfil@example.test','Original',1)");
 const [account]=await pool.execute("INSERT INTO usuarios(id_personal,nombre_usuario,hash_contrasena,rol,activo,cambio_clave_obligatorio) VALUES (?,?,?,'LECTURA',1,0)",[person.insertId,'perfil',await hashPassword('Perfil-123')]);
 const [otherPerson]=await pool.execute("INSERT INTO personal(nombre,correo,activo) VALUES ('Otra persona','otroperfil@example.test',1)");
 const [other]=await pool.execute("INSERT INTO usuarios(id_personal,nombre_usuario,hash_contrasena,rol,activo,cambio_clave_obligatorio) VALUES (?,?,?,'ADMIN',1,0)",[otherPerson.insertId,'otroperfil',await hashPassword('Otra-12345')]);
 const outbox=[];
 const service=createAuthService(createAuthRepository(pool),{mailer:{assertConfigured(){},async sendInvitation(mail){outbox.push(mail);}}});
 const api=createBackend(service,{});
 const session=await service.login({username:'perfil',password:'Perfil-123',device:'PC-perfil'});
 const data={name:'Nombre actualizado',username:'perfil.nuevo',email:'perfil.nuevo@example.test',position:'Inspector',specialty:'Integridad mecánica',certification:'CERT-456',phone:'+52 55 1234 5678'};
 await assert.rejects(api.call('saveProfile',[data]),/AUTH_REQUIRED/);
 await service.requestPasswordReset({identifier:'perfil'});
 assert.equal(outbox.length,1);
 const result=await api.call('saveProfile',[{...data,id:other.insertId,role:'ADMIN',active:false,id_personal:otherPerson.insertId}],session.token);
 assert.equal(result.user.id,account.insertId);assert.equal(result.user.role,'LECTURA');assert.equal(result.user.active,true);
 for(const [key,value]of Object.entries(data))assert.equal(result.user[key],value);
 const fresh=createAuthService(createAuthRepository(pool));
 const reopened=await fresh.login({username:'perfil.nuevo',password:'Perfil-123',device:'PC-reapertura'});
 for(const [key,value]of Object.entries(data))assert.equal(reopened.user[key],value);
 const [unaffected]=await pool.execute('SELECT nombre,correo FROM personal WHERE id_personal=?',[otherPerson.insertId]);
 assert.equal(unaffected[0].nombre,'Otra persona');assert.equal(unaffected[0].correo,'otroperfil@example.test');
 const [codes]=await pool.execute('SELECT estado FROM auth_invitaciones WHERE id_usuario=?',[account.insertId]);
 assert(codes.every(code=>code.estado==='revocada'));
 for(const change of [{name:' '},{username:'no espacios'},{username:123},{email:'incorrecto'},{phone:'abc'},{phone:'+'},{position:'x'.repeat(101)},{specialty:42},{certification:'x'.repeat(81)}])
  await assert.rejects(api.call('saveProfile',[{...data,...change}],session.token));
 for(const change of [{username:'otroperfil'},{email:'otroperfil@example.test'}])
  await assert.rejects(api.call('saveProfile',[{...data,name:'No persistir',...change}],session.token),error=>error.code==='ER_DUP_ENTRY');
 const retained=(await service.status(session.token)).user;
 for(const [key,value]of Object.entries(data))assert.equal(retained[key],value,'Rollback: '+key);
 await service.logout(session.token);
 await assert.rejects(api.call('saveProfile',[data],session.token),/AUTH_EXPIRED/);
 const [events]=await pool.execute("SELECT evento FROM auth_accesos WHERE id_usuario=? AND evento='PERFIL_EDITADO'",[account.insertId]);
 assert.equal(events.length,1);
});
