// Único acceso SQL de autenticación; inyectable en pruebas y reutilizable desde la API.
function createAuthRepository(pool) {
  async function transaction(work) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const result = await work(connection);
      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
  const rows = async (sql, params = [], conn = pool) =>
    (await conn.execute(sql, params))[0];
  const now = async conn =>
    Number(
      (
        await rows(
          'SELECT ROUND(UNIX_TIMESTAMP(CURRENT_TIMESTAMP(3))*1000) AS now_ms',
          [],
          conn
        )
      )[0].now_ms
    );
  const userSql =
    'SELECT u.*, p.nombre, p.correo, p.puesto, p.especialidad, p.numero_certificacion, p.telefono, p.activo AS personal_activo FROM usuarios u LEFT JOIN personal p ON p.id_personal=u.id_personal';
  return { pool, transaction, rows, now, userSql };
}
module.exports = { createAuthRepository };
