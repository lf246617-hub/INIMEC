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
      if (name === '../render/js/domain/element-inputs') return require('../src/render/js/domain/element-inputs');
      if (name === '../services/report-workflow') return require('../src/services/report-workflow');
      throw new Error(`Unexpected dependency ${name}`);
    }
  });
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, '../src/database/index.js'), 'utf8'),
    context
  );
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
  assert(
    calls.some(
      call =>
        /FROM reporte_catalogo_b313 WHERE id_reporte = \?/.test(call.sql) &&
        call.values[0] === 41
    )
  );
  assert(
    calls.some(
      call =>
        /FROM reporte_b313_borradores WHERE id_reporte=\?/.test(call.sql) &&
        call.values[0] === 42
    )
  );
  assert(
    calls.some(call => /LIMIT 0/.test(call.sql)),
    'Debe comprobar el esquema sin modificarlo'
  );
});

test('Un esquema incompleto requiere revisión explícita y jamás intenta una migración', async () => {
  const calls = [];
  const db = databaseWithPool({
    query: async sql => {
      calls.push(sql);
      const error = new Error('missing table');
      error.code = 'ER_NO_SUCH_TABLE';
      throw error;
    }
  });
  await assert.rejects(
    db.listReportB313Catalog(7),
    error =>
      error.code === 'INIMEC_SCHEMA_REQUIRED' &&
      /No se modificó ninguna tabla/.test(error.message)
  );
  assert.equal(calls.length, 1);
  assert.match(calls[0].trim(), /^SELECT\b/i);
});

test('Los errores de autenticación mantienen el diagnóstico original', async () => {
  const cause = Object.assign(new Error('denied'), {
    code: 'ER_ACCESS_DENIED_ERROR'
  });
  const db = databaseWithPool({
    query: async () => {
      throw cause;
    }
  });
  await assert.rejects(db.listB313Catalog(), error => error === cause);
});

test('Guardar y abrir firmantes conserva las doce columnas por reporte con parámetros SQL', async () => {
  const columns = ['realizo', 'reviso', 'aprobo', 'recibe'].flatMap(role =>
    ['nombre', 'puesto', 'empresa'].map(part => `firmante_${role}_${part}`)
  );
  const record = {
    id_reporte: 42,
    numero_reporte: 'FIRMAS-42',
    ...Object.fromEntries(columns.map(key => [key, `dato ${key}`]))
  };
  const calls = [];
  const execute = async (sql, values) => {
    calls.push({ sql, values });
    if (/SELECT estado,estado_manual,paso_alcanzado/.test(sql)) return [[{estado:'BORRADOR',estado_manual:0,paso_alcanzado:2}]];
    if (/SELECT \* FROM reportes/.test(sql)) return [[record]];
    return [[]];
  };
  const connection = {
    execute,
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {}
  };
  const db = databaseWithPool({
    getConnection: async () => connection,
    execute
  });
  await db.saveReport({ report: record });
  const update = calls.find(call => call.sql.startsWith('UPDATE reportes'));
  assert(update);
  for (const column of columns) {
    assert(update.sql.includes('`' + column + '` = ?'));
    assert(update.values.includes(record[column]));
  }
  const opened = await db.getReport(42);
  for (const column of columns)
    assert.equal(opened.report[column], record[column]);
  const migration = fs.readFileSync(
    path.join(__dirname, '../database/migracion_v1_6_0_firmantes.sql'),
    'utf8'
  );
  const schema = fs.readFileSync(
    path.join(__dirname, '../database/instalacion_v1_6_0.sql'),
    'utf8'
  );
  assert.doesNotMatch(migration, /\b(DROP|DELETE|UPDATE)\b/i);
  for (const column of columns) {
    assert(migration.includes(`ADD COLUMN ${column} VARCHAR(200) NULL`));
    assert(schema.includes(`${column} VARCHAR(200) NULL`));
  }
});

test('Catálogo global valida rol, usa parámetros y retira personas sin borrar reportes', async () => {
  const calls = [];
  const conn = {
    beginTransaction: async () => {}, commit: async () => {}, rollback: async () => {}, release: () => {},
    execute: async (sql, values) => {
      calls.push({ sql, values });
      return sql.startsWith('SELECT')
        ? [[{ id: 3, nombre: 'Ana', rol: 'realizo' }]]
        : [{ insertId: 3, affectedRows: 1 }];
    }
  };
  const db = databaseWithPool({ ...conn, getConnection: async () => conn });
  await assert.rejects(
    db.saveSignerPerson({ nombre: 'Ana', rol: 'otro' }),
    /Rol/
  );
  await db.saveSignerPerson({
    nombre: 'Ana',
    puesto: 'Inspectora',
    empresa: 'Empresa',
    rol: 'realizo'
  });
  await db.saveSignerPerson({
    id: 3,
    nombre: 'Ana editada',
    puesto: 'Inspectora',
    empresa: 'Empresa',
    rol: 'reviso'
  });
  await db.deleteSignerPerson(3);
  assert.equal((await db.listSignerCatalog())[0].id, 3);
  assert(
    calls.some(
      call =>
        call.sql.startsWith('INSERT INTO firmantes_catalogo') &&
        call.values[3] === 'realizo'
    )
  );
  assert(
    calls.some(
      call => call.sql.includes('SET activo=0') && call.values[0] === 3
    )
  );
  assert(calls.every(call => !call.sql.includes('DELETE FROM reportes')));
});

test('Los años por fila y el borrador se guardan en una misma transacción; un fallo revierte ambos', async () => {
  for (const failure of [false, true]) {
    const calls = [];
    let committed = false,
      rolledBack = false,
      released = false;
    const conn = {
      beginTransaction: async () => {},
      commit: async () => {
        committed = true;
      },
      rollback: async () => {
        rolledBack = true;
      },
      release: () => {
        released = true;
      },
      execute: async (sql, values) => {
        calls.push({ sql, values });
        if (sql.startsWith('SELECT id_reporte FROM reportes')) return [[{id_reporte:7}]];
        if (failure && sql.startsWith('INSERT INTO reporte_elemento_anios'))
          throw new Error('fallo simulado');
        return [[]];
      }
    };
    const db = databaseWithPool({
      query: async () => [[]],
      getConnection: async () => conn
    });
    const operation = db.saveReportB313Draft({
      reportId: 7,
      draft: {
        rows: [
          { no: 'E-2', previousYear: '2018', buildYear: '1990' },
          { no: 'E-10', previousYear: '', buildYear: '' }
        ]
      }
    });
    if (failure) await assert.rejects(operation, /fallo/);
    else await operation;
    assert.equal(committed, !failure);
    assert.equal(rolledBack, failure);
    assert.equal(released, true);
    const inserts = calls.filter(call =>
      call.sql.startsWith('INSERT INTO reporte_elemento_anios')
    );
    assert.deepEqual(Array.from(inserts[0].values), [7, 0, 'E-2', 2018, 1990]);
    if (!failure)
      assert.deepEqual(Array.from(inserts[1].values), [
        7,
        1,
        'E-10',
        null,
        null
      ]);
    assert(calls.some(call => call.sql.includes('FOR UPDATE')));
  }
});

test('Guardar selección valida el rol y conserva la firma histórica aunque cambie el catálogo', async () => {
  const previous = {
    id_reporte: 42,
    numero_reporte: 'F-42',
    firmante_realizo_id: 3,
    firmante_realizo_nombre: 'Nombre histórico',
    firmante_realizo_puesto: 'Puesto histórico',
    firmante_realizo_empresa: 'Empresa histórica'
  };
  const calls = [];
  let rolledBack = false;
  const execute = async (sql, values) => {
    calls.push({ sql, values });
    if (/SELECT estado,estado_manual,paso_alcanzado/.test(sql)) return [[{estado:'BORRADOR',estado_manual:0,paso_alcanzado:2}]];
    if (/SELECT \* FROM reportes/.test(sql)) return [[previous]];
    if (/SELECT nombre,puesto,empresa FROM firmantes_catalogo/.test(sql)) {
      return [
        values[0] === 4 && values[1] === 'reviso'
          ? [{ nombre: 'Revisora', puesto: 'Supervisora', empresa: 'Empresa' }]
          : []
      ];
    }
    return [[]];
  };
  const connection = {
    execute,
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {
      rolledBack = true;
    },
    release: () => {}
  };
  const db = databaseWithPool({ getConnection: async () => connection });
  const report = {
    ...previous,
    firmante_realizo_nombre: 'Cambio no autorizado',
    firmante_reviso_id: 4,
    firmante_aprobo_id: null,
    firmante_aprobo_nombre: 'Debe vaciarse'
  };
  const saved = await db.saveReport({ report });
  assert.equal(saved.signers.firmante_realizo_nombre, 'Nombre histórico');
  assert.equal(saved.signers.firmante_reviso_nombre, 'Revisora');
  assert.equal(saved.signers.firmante_aprobo_nombre, null);
  assert.equal(
    calls.filter(call => /FROM firmantes_catalogo/.test(call.sql)).length,
    1
  );
  await assert.rejects(
    db.saveReport({ report: { ...previous, firmante_recibe_id: 4 } }),
    /no está disponible para ese rol/
  );
  assert.equal(rolledBack, true);
});


test('Cambiar un predeterminado es transaccional y un error revierte el reemplazo del rol', async () => {
  const calls = [];
  let fail = false;
  const conn = {
    beginTransaction: async () => calls.push('begin'),
    commit: async () => calls.push('commit'),
    rollback: async () => calls.push('rollback'),
    release: () => calls.push('release'),
    execute: async (sql, values) => {
      calls.push({sql, values});
      if (fail && sql.startsWith('INSERT')) throw new Error('duplicate');
      return [{affectedRows: 1, insertId: 8}];
    }
  };
  const db = databaseWithPool({getConnection: async () => conn});
  assert.equal((await db.saveSignerPerson({nombre:'Ana',rol:'realizo',predeterminado:'1'})).id,8);
  assert.match(calls[1].sql, /SET predeterminado=0 WHERE rol=\?/);
  assert.equal(calls[1].values[0], 'realizo');
  assert.equal(calls[2].values[4], 1);
  assert.deepEqual(calls.slice(-2), ['commit','release']);
  calls.length = 0;
  fail = true;
  await assert.rejects(db.saveSignerPerson({nombre:'Ana',rol:'realizo',predeterminado:1}), /duplicate/);
  assert.deepEqual(calls.slice(-2), ['rollback','release']);
  assert.equal(calls.includes('commit'), false);
});

test('La estrella cambia solo la preferencia del rol, preserva datos personales y revierte si el firmante no existe',async()=>{
  const calls=[];let missing=false;
  const conn={beginTransaction:async()=>calls.push('begin'),commit:async()=>calls.push('commit'),rollback:async()=>calls.push('rollback'),release:()=>calls.push('release'),
    execute:async(sql,values)=>{calls.push({sql,values});return sql.startsWith('SELECT')?[missing?[]:[{id:3,rol:'realizo'}]]:[{affectedRows:1}];}};
  const db=databaseWithPool({getConnection:async()=>conn});
  await db.setDefaultSigner({id:3,enabled:true});
  assert.equal(calls[2].values[0],'realizo');
  assert.deepEqual(Array.from(calls[3].values),[1,3]);
  assert(calls.filter(item=>item.sql?.startsWith('UPDATE')).every(item=>!item.sql.includes('nombre=')));
  calls.length=0;await db.setDefaultSigner({id:3,enabled:false});
  assert.equal(calls.filter(item=>item.sql?.startsWith('UPDATE')).length,1);
  calls.length=0;missing=true;
  await assert.rejects(db.setDefaultSigner({id:3,enabled:true}),/disponible/);
  assert.deepEqual(calls.slice(-2),['rollback','release']);
});

test('Estado del reporte se actualiza con bloqueo, transacción y rollback; guardar datos conserva el estado vigente', async () => {
  let stored={estado:'APROBADO',estado_manual:0,paso_alcanzado:5};
  let fail=false;
  const calls=[];
  const connection={
    beginTransaction:async()=>calls.push('begin'),commit:async()=>calls.push('commit'),rollback:async()=>calls.push('rollback'),release:()=>calls.push('release'),
    execute:async(sql,values)=>{
      calls.push({sql,values});
      if(sql.startsWith('SELECT estado,'))return [[{...stored}]];
      if(sql.startsWith('UPDATE reportes SET estado=')){
        if(fail)throw new Error('Fallo SQL de prueba');
        stored={estado:values[0],estado_manual:values[1],paso_alcanzado:values[2]};
      }
      return [[]];
    }
  };
  const db=databaseWithPool({getConnection:async()=>connection});
  await db.saveReport({report:{id_reporte:42,numero_reporte:'ESTADO-42',estado:'BORRADOR'}});
  const update=calls.find(call=>call.sql?.startsWith('UPDATE reportes SET `'));
  assert(update.sql.includes('`estado` = ?'));
  assert(update.values.includes('APROBADO'));
  const manual=await db.updateReportWorkflow({reportId:42,event:'manual',status:'BORRADOR'});
  assert.equal(manual.estado_manual,1);
  assert.equal(manual.paso_alcanzado,5);
  const automatic=await db.updateReportWorkflow({reportId:42,event:'automatic'});
  assert.equal(automatic.estado,'APROBADO');
  assert(calls.filter(call=>call.sql?.startsWith('SELECT estado,')).every(call=>call.sql.endsWith('FOR UPDATE')));
  fail=true;
  await assert.rejects(db.updateReportWorkflow({reportId:42,event:'manual',status:'BORRADOR'}),/Fallo SQL/);
  assert.deepEqual(calls.slice(-2),['rollback','release']);
  await assert.rejects(db.updateReportWorkflow({reportId:-1,event:'automatic'}),/inválido/);
});
test('Eliminar reporte usa ID parametrizado y detecta reportes ya eliminados',async()=>{
  const calls=[];let affectedRows=1;
  const db=databaseWithPool({execute:async(sql,values)=>{calls.push({sql,values});return [{affectedRows}];}});
  assert.equal((await db.deleteReport(42)).deleted,true);
  assert.equal(calls[0].sql,'UPDATE reportes SET eliminado_en = CURRENT_TIMESTAMP WHERE id_reporte = ? AND eliminado_en IS NULL');
  assert.doesNotMatch(calls[0].sql,/DELETE/);
  assert.equal(calls[0].values[0],42);
  affectedRows=0;await assert.rejects(db.deleteReport(42),/ya no está disponible/);
});
test('Migración de estados es aditiva y conserva el ENUM y los reportes históricos',()=>{
  const sql=fs.readFileSync(path.join(__dirname,'../database/migracion_v1_9_1_estado_reportes.sql'),'utf8');
  assert.match(sql,/ADD COLUMN estado_manual/);assert.match(sql,/ADD COLUMN paso_alcanzado/);
  assert.doesNotMatch(sql,/\b(DROP|DELETE|TRUNCATE|MODIFY)\b/i);
  assert.match(sql,/estado IN \('CERRADO','CANCELADO'\)/);
});

test('Papelera conserva datos, filtra activos y recupera sin reconstruir el reporte',async()=>{
  const calls=[];
  const db=databaseWithPool({execute:async(sql,values)=>{calls.push({sql,values});return sql.startsWith('SELECT')?[[]]:[{affectedRows:1}];}});
  await db.listReports('ejemplo');await db.getReport(42);
  assert(calls.every(call=>call.sql.includes('eliminado_en IS NULL')));
  calls.length=0;await db.listDeletedReports(7);
  assert.match(calls[0].sql,/eliminado_en IS NOT NULL AND autor_usuario_id = \?/);
  assert.equal(calls[0].values[0],7);
  assert.equal((await db.restoreReport(42)).restored,true);
  assert.match(calls[1].sql,/SET eliminado_en = NULL WHERE id_reporte = \? AND eliminado_en IS NOT NULL/);
  assert.equal(calls[1].values[0],42);
  assert.doesNotMatch(calls.map(call=>call.sql).join(' '),/DELETE|INSERT|DROP/);
  const sql=fs.readFileSync(path.join(__dirname,'../database/migracion_v1_9_2_papelera.sql'),'utf8');
  assert.match(sql,/ADD COLUMN eliminado_en DATETIME NULL DEFAULT NULL/);
  assert.doesNotMatch(sql,/DELETE|DROP|UPDATE|TRUNCATE/i);
});

test('Un guardado pendiente no modifica datos de un reporte enviado a la papelera',async()=>{
  const calls=[];
  const conn={beginTransaction:async()=>{},commit:async()=>calls.push('commit'),rollback:async()=>calls.push('rollback'),release:()=>{},execute:async sql=>{calls.push(sql);return [[]];}};
  const db=databaseWithPool({query:async()=>[[]],getConnection:async()=>conn});
  await assert.rejects(db.saveReportB313Draft({reportId:42,draft:{rows:[]}}),/ya no está disponible/);
  await assert.rejects(db.saveReportB313Catalog({reportId:42,rows:[]}),/No se encontró/);
  await assert.rejects(db.saveElements({reportId:42,elements:[]}),/ya no está disponible/);
  assert.equal(calls.filter(call=>call==='rollback').length,3);
  assert(calls.every(call=>call==='rollback'||call.startsWith('SELECT')));
});

test('Catálogo normaliza números en backend, rechaza duplicados equivalentes y conserva códigos históricos',async()=>{
  const calls=[];
  const prior=[{id_catalogo:3,no_elemento:'9'},{id_catalogo:4,no_elemento:'T-1'}];
  const conn={beginTransaction:async()=>{},commit:async()=>calls.push({sql:'COMMIT'}),rollback:async()=>calls.push({sql:'ROLLBACK'}),release:()=>{},
    execute:async(sql,values)=>{
      calls.push({sql,values});
      if(sql.startsWith('SELECT id_reporte'))return [[{id_reporte:42}]];
      if(sql.startsWith('SELECT id_catalogo,no_elemento'))return [prior];
      return [[]];
    }};
  const db=databaseWithPool({query:async()=>[[]],getConnection:async()=>conn,execute:async()=>[[]]});
  const row=(no,id)=>({no_elemento:no,id_catalogo:id,elemento:'Tubo'});
  await db.saveReportB313Catalog({reportId:42,rows:[row('12'),row(' e-013 '),row('9',3),row('T-1',4)]});
  assert.deepEqual(calls.filter(call=>call.sql.startsWith('INSERT INTO reporte_catalogo')).map(call=>call.values[1]),['E-12','E-013','9','T-1']);
  assert(calls.filter(call=>call.sql.startsWith('INSERT INTO reporte_catalogo')).every(call=>call.sql.includes('no_elemento=VALUES(no_elemento)')),'También actualiza mayúsculas si la collation considera iguales e-12 y E-12');
  calls.length=0;
  await assert.rejects(db.saveReportB313Catalog({reportId:42,rows:[row('12'),row('E-012')]}),/ya está usado/);
  assert.equal(calls.at(-1).sql,'ROLLBACK');assert.equal(calls.some(call=>call.sql.startsWith('INSERT')),false);
  await assert.rejects(db.saveReportB313Catalog({reportId:42,rows:[row('E-')]}),/Escribe el número/);
  calls.length=0;
  await db.saveReportB313Catalog({reportId:42,rows:[row('TUB-21'),row('L2/22')]});
  assert.deepEqual(calls.filter(call=>call.sql.startsWith('INSERT INTO reporte_catalogo')).map(call=>call.values[1]),['TUB-21','L2/22']);
  await assert.rejects(db.saveReportB313Catalog({reportId:42,rows:[row('TUB-12'),row('E-012')]}),/ya está usado/);
});
