const { fail, publicUser } = require('../auth/service');
const operations = {
  testConnection: 'admin',
  listReports: 'read',
  listDeletedReports: 'read',
  restoreReport: 'write',
  getReport: 'read',
  getElements: 'read',
  saveReport: 'write',
  updateReportWorkflow: 'write',
  deleteReport: 'write',
  saveElements: 'write',
  saveB313Averages: 'write',
  listReportB313Catalog: 'read',
  saveReportB313Catalog: 'write',
  getReportB313Draft: 'read',
  saveReportB313Draft: 'write',
  listB313Catalog: 'read',
  saveB313Catalog: 'write',
  deleteB313Catalog: 'write',
  getB313Diameter: 'read',
  listSignerCatalog: 'read',
  setDefaultSigner: 'write',
  saveSignerPerson: 'write',
  deleteSignerPerson: 'write'
};
const authOperations = new Set([
  'status',
  'restore',
  'activity',
  'logout',
  'changePassword',
  'saveProfile',
  'listUsers',
  'saveUser',
  'resetPassword',
  'inviteUser',
  'resendInvitation',
  'resetUserAccess',
  'deleteUser',
  'listSessions',
  'revokeSession'
]);
const reportWrites = new Set([
  'restoreReport',
  'updateReportWorkflow',
  'saveReport',
  'deleteReport',
  'saveElements',
  'saveB313Averages',
  'saveReportB313Catalog',
  'saveReportB313Draft'
]);
function createBackend(auth, db) {
  async function reportAccess(user, id, deleted = false) {
    if (!Number.isSafeInteger(Number(id)) || Number(id) <= 0)
      throw fail('FORBIDDEN', 'Reporte inválido.');
    const stored = await (deleted ? db.getDeletedReport(Number(id)) : db.getReport(Number(id)));
    if (!stored) throw fail('FORBIDDEN', 'Reporte no disponible.');
    if (
      publicUser(user).role === 'LECTURA' &&
      Number(stored.report.autor_usuario_id) !== Number(user.id_usuario)
    )
      throw fail(
        'FORBIDDEN',
        'Solo puedes modificar o generar tus propios reportes.'
      );
    return stored.report;
  }
  return {
    async call(method, args = [], token) {
      if (!Array.isArray(args) || args.length > 3)
        throw new Error('Solicitud inválida.');
      if (method === 'requestPasswordReset')
        return auth.requestPasswordReset(args[0] || {});
      if (method === 'redeemInvitation')
        return auth.redeemInvitation(args[0] || {});
      if (method === 'login') return auth.login(args[0] || {});
      if (authOperations.has(method)) return auth[method](token, ...args);
      if (method === 'authorizeExport') {
        const { user } = await auth.validate(token);
        await reportAccess(user, args[0]);
        if (publicUser(user).role !== 'LECTURA') await auth.validate(token, { permission: 'write' });
        return true;
      }
      if (!Object.hasOwn(operations, method))
        throw fail('FORBIDDEN', 'Operación no permitida.');
      const scoped = reportWrites.has(method) || method === 'saveSignerPerson';
      const { user } = await auth.validate(token, {
        permission: scoped ? 'read' : operations[method]
      });
      if (method === 'listDeletedReports') return db.listDeletedReports(publicUser(user).role === 'LECTURA' ? user.id_usuario : null);
      if (!scoped) return db[method](...args);
      if (publicUser(user).role !== 'LECTURA')
        await auth.validate(token, { permission: 'write' });
      if (method === 'saveSignerPerson') {
        if (publicUser(user).role === 'LECTURA' && [true, 1, '1'].includes(args[0]?.predeterminado))
          throw fail('FORBIDDEN', 'Solo Administrador y Capturista pueden cambiar firmantes predeterminados.');
        if (publicUser(user).role === 'LECTURA' && args[0]?.id)
          throw fail(
            'FORBIDDEN',
            'Puedes agregar firmantes, pero no modificar personas existentes.'
          );
        return db.saveSignerPerson(args[0]);
      }
      if (method === 'saveReport') {
        const data = args[0] || {};
        const id = data.report?.id_reporte;
        const existing = id ? await reportAccess(user, id) : null;
        const report = {
          ...data.report,
          autor_usuario_id: existing
            ? existing.autor_usuario_id
            : user.id_usuario,
          creado_por: existing ? existing.creado_por : user.id_personal || null
        };
        return db.saveReport({ ...data, report });
      }
      const id = ['deleteReport','restoreReport'].includes(method) ? args[0] : args[0]?.reportId;
      await reportAccess(user, id, method === 'restoreReport');
      return db[method](...args);
    }
  };
}
function createLocalBackend() {
  const mysql = require('mysql2/promise');
  const pool = mysql.createPool(require('../config/db-config'));
  const { createAuthRepository } = require('../auth/repository');
  const { createAuthService } = require('../auth/service');
  const auth = createAuthService(createAuthRepository(pool), {
    mailer: require('../auth/mailer').createMailer(),
    maxMs: Number(process.env.INIMEC_SESSION_MAX_HOURS || 8) * 3600000,
    idleMs: Number(process.env.INIMEC_SESSION_IDLE_MINUTES || 30) * 60000
  });
  return { ...createBackend(auth, require('../database')), auth, pool };
}
function publicError(error) {
  if (['ER_NO_SUCH_TABLE', 'ER_BAD_FIELD_ERROR'].includes(error.code))
    return 'La base de datos necesita actualizarse. Solicita la actualización al administrador.';
  if (error.code === 'ER_DUP_ENTRY') {
    if (/reportes|uq_reportes_numero/i.test(`${error.sql || ''} ${error.sqlMessage || ''}`))
      return 'Ya existe un reporte con ese número. Revisa también la papelera.';
    return 'El usuario o correo ya está registrado.';
  }
  if (/ECONN|ETIMEDOUT|EHOST|ENOTFOUND|ER_ACCESS_DENIED/.test(error.code || ''))
    return 'AUTH_UNAVAILABLE: No se puede conectar con el servidor. Revisa la red y la configuración de MariaDB.';
  if (error.sql || error.sqlMessage)
    return 'No se pudo completar la operación en MariaDB. Consulta al administrador.';
  return error.message || 'No se pudo completar la operación.';
}
module.exports = {
  createBackend,
  createLocalBackend,
  operations,
  publicError
};
