module.exports = {
  host: process.env.INIMEC_DB_HOST || '127.0.0.1',
  port: Number(process.env.INIMEC_DB_PORT || 3306),
  user: process.env.INIMEC_DB_USER || 'root',
  password: process.env.INIMEC_DB_PASSWORD || '',
  database: process.env.INIMEC_DB_NAME || 'reportes_b31_3',
  waitForConnections: true, connectionLimit: 10, queueLimit: 0, dateStrings: true
};
