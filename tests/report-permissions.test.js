const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createBackend, operations } = require('../src/services/backend');

function fixture(role = 'LECTURA') {
  const user = { id_usuario: 7, id_personal: 4, rol: role };
  const reports = new Map([
    [1, { id_reporte: 1, autor_usuario_id: 7, creado_por: 4 }],
    [2, { id_reporte: 2, autor_usuario_id: 8, creado_por: 5 }],
    [3, { id_reporte: 3, autor_usuario_id: null, creado_por: null }]
  ]);
  const writes = [];
  const auth = {
    async validate(token, { permission = 'read' } = {}) {
      if (token !== 'valid') throw new Error('AUTH_REQUIRED');
      if (
        (permission === 'admin' && user.rol !== 'ADMIN') ||
        (permission === 'write' && user.rol === 'LECTURA')
      )
        throw new Error('FORBIDDEN');
      return { user };
    }
  };
  const db = Object.fromEntries(
    Object.entries(operations).map(([name, permission]) => [
      name,
      async data => {
        if (permission !== 'read') writes.push({ name, data });
        return data;
      }
    ])
  );
  db.getReport = async id =>
    reports.has(Number(id)) ? { report: { ...reports.get(Number(id)) } } : null;
  db.getDeletedReport = db.getReport;
  return { backend: createBackend(auth, db), writes, user, db };
}

test('Lector crea con autor de la sesión y no puede reasignar un reporte al guardar', async () => {
  const { backend, writes } = fixture();
  await backend.call(
    'saveReport',
    [
      {
        report: {
          numero_reporte: 'NUEVO',
          autor_usuario_id: 8,
          creado_por: 99
        },
        role: 'ADMIN'
      }
    ],
    'valid'
  );
  assert.equal(writes[0].data.report.autor_usuario_id, 7);
  assert.equal(writes[0].data.report.creado_por, 4);
  await backend.call(
    'saveReport',
    [{ report: { id_reporte: 1, autor_usuario_id: 8, creado_por: 99 } }],
    'valid'
  );
  assert.equal(writes[1].data.report.autor_usuario_id, 7);
  assert.equal(writes[1].data.report.creado_por, 4);
  for (const id of [2, 3, 999, -1, 1.5]) {
    await assert.rejects(
      backend.call(
        'saveReport',
        [{ report: { id_reporte: id, autor_usuario_id: 7 } }],
        'valid'
      ),
      /FORBIDDEN/
    );
    await assert.rejects(
      backend.call('authorizeExport', [id], 'valid'),
      /FORBIDDEN/
    );
  }
  assert.equal(writes.length, 2);
  assert.equal(await backend.call('authorizeExport', [1], 'valid'), true);
  assert.equal(
    (await backend.call('getReport', [2], 'valid')).report.autor_usuario_id,
    8
  );
});

test('Backend protege elementos, borradores, catálogo, promedios y eliminación de reportes ajenos', async () => {
  const { backend, writes } = fixture();
  const methods = [
    'saveElements',
    'updateReportWorkflow',
    'saveReportB313Catalog',
    'saveReportB313Draft',
    'saveB313Averages',
    'deleteReport',
    'restoreReport'
  ];
  for (const method of methods) {
    const args = id =>
      ['deleteReport','restoreReport'].includes(method) ? [id] : [{ reportId: id, role: 'ADMIN' }];
    await assert.rejects(backend.call(method, args(1)), /AUTH_REQUIRED/);
    await assert.rejects(backend.call(method, args(2), 'valid'), /FORBIDDEN/);
    await assert.rejects(backend.call(method, args(3), 'valid'), /FORBIDDEN/);
    await backend.call(method, args(1), 'valid');
  }
  assert.equal(writes.length, methods.length);
});

test('Lector agrega firmantes, pero no cambia ni elimina existentes; no administra usuarios o catálogos técnicos', async () => {
  const { backend, writes } = fixture();
  await backend.call(
    'saveSignerPerson',
    [{ nombre: 'Persona nueva', rol: 'realizo' }],
    'valid'
  );
  await assert.rejects(
    backend.call(
      'saveSignerPerson',
      [{ id: 5, nombre: 'Otra persona' }],
      'valid'
    ),
    /FORBIDDEN/
  );
  for (const method of [
    'deleteSignerPerson',
    'saveB313Catalog',
    'deleteB313Catalog',
    'testConnection'
  ])
    await assert.rejects(backend.call(method, [5], 'valid'), /FORBIDDEN/);
  await assert.rejects(backend.call('saveSignerPerson', [{nombre:'Otra',rol:'realizo',predeterminado:'1'}], 'valid'), /FORBIDDEN/);
  assert.equal(writes.length, 1);
});

test('ADMIN y CAPTURISTA mantienen permisos de reporte sin reasignar autor; cambios de rol aplican por operación', async () => {
  for (const role of ['ADMIN', 'CAPTURISTA']) {
    const { backend, writes, user } = fixture(role);
    await backend.call(
      'saveReport',
      [{ report: { id_reporte: 2, autor_usuario_id: 7 } }],
      'valid'
    );
    assert.equal(writes[0].data.report.autor_usuario_id, 8);
    assert.equal(await backend.call('authorizeExport', [2], 'valid'), true);
    user.rol = 'LECTURA';
    await assert.rejects(
      backend.call('saveElements', [{ reportId: 2 }], 'valid'),
      /FORBIDDEN/
    );
    await assert.rejects(
      backend.call('authorizeExport', [2], 'valid'),
      /FORBIDDEN/
    );
  }
});

test('Papelera: el backend determina el propietario y no permite exportar un reporte eliminado',async()=>{
  for(const role of ['LECTURA','ADMIN','CAPTURISTA']) {
    const {backend,db}=fixture(role);let owner;
    db.listDeletedReports=async id=>{owner=id;return [];};
    await backend.call('listDeletedReports',[999],'valid');
    assert.equal(owner,role==='LECTURA'?7:null,'No confía en el propietario enviado por la interfaz');
    db.getReport=async()=>null;
    await assert.rejects(backend.call('authorizeExport',[1],'valid'),/FORBIDDEN/);
    await assert.rejects(backend.call('saveReport',[{report:{id_reporte:1}}],'valid'),/FORBIDDEN/);
    await backend.call('restoreReport',[1],'valid');
  }
});
