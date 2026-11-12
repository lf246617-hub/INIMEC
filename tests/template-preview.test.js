const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const {
  source,
  target,
  buildModel
} = require('../scripts/build-template-preview');
const { headerValues, ELEMENT_COLUMNS } = require('../src/export/template-map');
const root = path.resolve(__dirname, '..');

async function previewContext() {
  const context = vm.createContext({
    ResizeObserver: class {
      observe() {}
    },
    $: () => ({}),
    $$: () => []
  });
  for (const filename of [
    'src/render/js/data/formula-defaults.js',
    'src/render/js/domain/expression-parser.js',
    'src/render/js/domain/formulas.js',
    'src/render/js/domain/element-inputs.js',
    'src/render/js/data/excel-template-preview.js',
    'src/render/js/modules/template-preview.js'
  ]) {
    vm.runInContext(
      await fs.readFile(path.join(root, filename), 'utf8'),
      context
    );
  }
  return context;
}

test('La proyección local es reproducible y corresponde al mapa y al Excel originales', async () => {
  assert.equal(await fs.readFile(target, 'utf8'), await source());
  const model = await buildModel();
  assert.equal(
    model.sha256,
    '14c959cf5c43d7d818625cc9f9710f7ce761bdfac314788d9b378f08461ffa97'
  );
  assert.equal(model.columns.length, 26);
  assert.equal(model.rows.length, 59);
  assert.deepEqual(model.elementColumns, ELEMENT_COLUMNS);
  assert.equal(model.art.filter(item => item.image).length, 2);
  assert.equal(model.art.filter(item => item.math).length, 5);
  const addresses = new Set(model.cells.map(([address]) => address));
  for (const [address] of headerValues({}, 1, 1))
    assert(addresses.has(address), address);
  for (const address of ['J46', 'C54', 'J55', 'P56', 'U56'])
    assert(addresses.has(address), address);
  assert(
    model.cells.some(
      ([address, , , rowspan, colspan]) =>
        address === 'B25' && rowspan === 3 && colspan === 1
    )
  );
});

test('Las celdas de vista previa reciben el mismo encabezado y los mismos grupos de 15 que el XLSX', async () => {
  const context = await previewContext();
  const payload = {
    report: {
      numero_reporte: 'INI-001',
      cliente: '<Cliente>',
      orden_trabajo: '',
      orden_servicio: '',
      orden_compra: 'OC-01',
      fecha_reporte: '2026-10-26',
      anio_construccion: 2000
    },
    equipment: { diametro_nominal_nps: '1 1/2' },
    operation: { temperatura_operacion: 80, unidad_temperatura: 'C' },
    parameters: { pressureKg: 2, pressurePsi: 28.4466, buildYear: 2005 },
    signatures: {
      realizo: { name: 'Ana', role: 'Inspectora', qualification: 'II' }
    },
    elements: Array.from({ length: 25 }, (_, index) => ({
      no: `E-${index + 1}`,
      current: 0.1,
      pmpoKg: 100 + index,
      previous: 'NE'
    }))
  };
  context.payload = payload;
  const pages = vm.runInContext(
    '[workbookPreviewCells(payload, 0, 2), workbookPreviewCells(payload, 1, 2)]',
    context
  );
  for (const [page, result] of Array.from(pages).entries()) {
    for (const [address, value, type] of headerValues(payload, page + 1, 2)) {
      assert.equal(result.values.get(address).value, value, address);
      assert.equal(result.values.get(address).type, type, address);
    }
    assert.equal(result.values.get('B28').value, `E-${page * 15 + 1}`);
    assert.equal(result.values.get('C54').value, 'Ana');
    assert.equal(result.values.get('J46').value, 100 + page * 15);
  }
  assert.equal(pages[0].group.length, 15);
  assert.equal(pages[1].group.length, 10);
  assert.equal(pages[1].values.get('B37').value, 'E-25');
  assert.equal(pages[1].values.get('B38').value, undefined);
});

test('La vista utiliza formatos numéricos y de fecha de la plantilla y conserva los vacíos', async () => {
  const context = await previewContext();
  const display = (value, type, format) =>
    context.workbookPreviewValue(value, type, format);
  assert.equal(display(null, 'number', '0.00'), '');
  assert.equal(display('', 'number', '0.00'), '');
  assert.equal(display(Infinity, 'number', '0.00'), '');
  assert.equal(display(28.4466, 'number', '0.00\\ "PSI"'), '28.45 PSI');
  assert.equal(display(0.1, 'number', '#,##0.000'), '0.100');
  assert.equal(display('1 1/2', 'nps', '0.000'), '1.500');
  assert.equal(display('NE', 'previous', '0.000'), 'NE');
  assert.equal(display('=SUM(A1)', 'text', ''), '=SUM(A1)');
  assert.equal(
    display('2026-10-26', 'date', 'dd/mmmm/yyyy'),
    '26/octubre/2026'
  );
  assert.equal(display('2026-10-26', 'date', 'mm-dd-yy'), '10-26-26');
  assert.equal(display('2026-02-31', 'date', 'mm-dd-yy'), '');
});

test('TVR de previsualización coincide con Excel: umbral estricto y decimales originales',async()=>{
 const context=await previewContext();
 for(const [value,expected] of [[10.000001,'>10'],[12,'>10'],[10,'10.00'],[9.123456789,'9.12'],[0,'0.00'],[-1.25,'-1.25'],[null,''],['',''],[NaN,'']])
  assert.equal(context.workbookPreviewValue(value,'remainingLife','0.00'),expected);
});
