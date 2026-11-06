module.exports = {
  host: process.env.INIMEC_DB_HOST || '127.0.0.1',
  port: Number(process.env.INIMEC_DB_PORT || 3306),
  user: process.env.INIMEC_DB_USER || 'inimec_prueba',
  password: process.env.INIMEC_DB_PASSWORD || '',
  database: process.env.INIMEC_DB_NAME || 'reportes_b31_3_prueba',
  connectTimeout: 10000,
  ...(process.env.INIMEC_DB_TLS_CA ? { ssl: { ca: require('node:fs').readFileSync(process.env.INIMEC_DB_TLS_CA), rejectUnauthorized: true } } : {}),
  waitForConnections: true, connectionLimit: 10, queueLimit: 0, dateStrings: true
};
