const { fail } = require('../auth/service');
const operations = {
  testConnection: 'admin',
  listReports: 'read',
  getReport: 'read',
  getElements: 'read',
  saveReport: 'write',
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
  saveSignerPerson: 'write',
  deleteSignerPerson: 'write'
};
const authOperations = new Set([
  'status',
  'restore',
  'activity',
  'logout',
  'changePassword',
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
function createBackend(auth, db) {
  return {
    async call(method, args = [], token) {
      if (!Array.isArray(args) || args.length > 3)
        throw new Error('Solicitud inválida.');
      if (method === 'redeemInvitation')
        return auth.redeemInvitation(args[0] || {});
      if (method === 'login') return auth.login(args[0] || {});
      if (authOperations.has(method)) return auth[method](token, ...args);
      if (method === 'authorizeExport') {
        await auth.validate(token, { permission: 'write' });
        return true;
      }
      if (!Object.hasOwn(operations, method))
        throw fail('FORBIDDEN', 'Operación no permitida.');
      await auth.validate(token, { permission: operations[method] });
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
    return 'Falta aplicar la migración correspondiente (autenticación 1.8.0, invitaciones 1.8.1 y presencia 1.8.3). Solicita la actualización al administrador.';
  if (error.code === 'ER_DUP_ENTRY')
    return 'El usuario o correo ya está registrado.';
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
