const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

function databaseWithPool(pool) {
  const context = vm.createContext({
    module: { exports: {} },
    require: name => {
      if (name === 'mysql2/promise') return { createPool: () => pool };
      if (name === '../config/db-config') return {};
      throw new Error(`Unexpected dependency ${name}`);
    }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/database/index.js'), 'utf8'), context);
  return context.module.exports;
}

test('Leer catálogos y borradores solo envía SELECT y conserva el ID de reporte', async () => {
  const calls = [];
  const read = async (sql, values) => {
    calls.push({ sql, values });
    assert.match(sql.trim(), /^SELECT\b/i);
    return [[], []];
  };
  const db = databaseWithPool({ query: read, execute: read });
  await db.listB313Catalog();
  await db.listReportB313Catalog(41);
  assert.equal(await db.getReportB313Draft(42), null);
  assert(calls.some(call => /FROM reporte_catalogo_b313 WHERE id_reporte = \?/.test(call.sql) && call.values[0] === 41));
  assert(calls.some(call => /FROM reporte_b313_borradores WHERE id_reporte=\?/.test(call.sql) && call.values[0] === 42));
  assert(calls.some(call => /LIMIT 0/.test(call.sql)), 'Debe comprobar el esquema sin modificarlo');
});

test('Un esquema incompleto requiere revisión explícita y jamás intenta una migración', async () => {
  const calls = [];
  const db = databaseWithPool({ query: async sql => {
    calls.push(sql);
    const error = new Error('missing table');
    error.code = 'ER_NO_SUCH_TABLE';
    throw error;
  } });
  await assert.rejects(db.listReportB313Catalog(7), error => error.code === 'INIMEC_SCHEMA_REQUIRED' && /No se modificó ninguna tabla/.test(error.message));
  assert.equal(calls.length, 1);
  assert.match(calls[0].trim(), /^SELECT\b/i);
});

test('Los errores de autenticación mantienen el diagnóstico original', async () => {
  const cause = Object.assign(new Error('denied'), { code: 'ER_ACCESS_DENIED_ERROR' });
  const db = databaseWithPool({ query: async () => { throw cause; } });
  await assert.rejects(db.listB313Catalog(), error => error === cause);
});

test('Guardar y abrir firmantes conserva las doce columnas por reporte con parámetros SQL', async () => {
  const columns = ['realizo','reviso','aprobo','recibe'].flatMap(role => ['nombre','puesto','empresa'].map(part => `firmante_${role}_${part}`));
  const record = { id_reporte: 42, numero_reporte: 'FIRMAS-42', ...Object.fromEntries(columns.map(key => [key, `dato ${key}`])) };
  const calls = [];
  const execute = async (sql, values) => {
    calls.push({sql,values});
    if (/SELECT \* FROM reportes/.test(sql)) return [[record]];
    return [[]];
  };
  const connection = { execute, beginTransaction: async()=>{}, commit:async()=>{}, rollback:async()=>{}, release:()=>{} };
  const db = databaseWithPool({ getConnection: async()=>connection, execute });
  await db.saveReport({ report: record });
  const update = calls.find(call => call.sql.startsWith('UPDATE reportes'));
  assert(update);
  for (const column of columns) { assert(update.sql.includes('`'+column+'` = ?')); assert(update.values.includes(record[column])); }
  const opened = await db.getReport(42);
  for(const column of columns) assert.equal(opened.report[column],record[column]);
  const migration = fs.readFileSync(path.join(__dirname,'../database/migracion_v1_6_0_firmantes.sql'),'utf8');
  const schema = fs.readFileSync(path.join(__dirname,'../database/instalacion_v1_6_0.sql'),'utf8');
  assert.doesNotMatch(migration, /\b(DROP|DELETE|UPDATE)\b/i);
  for(const column of columns) { assert(migration.includes(`ADD COLUMN ${column} VARCHAR(200) NULL`)); assert(schema.includes(`${column} VARCHAR(200) NULL`)); }
});
