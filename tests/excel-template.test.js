const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { test } = require('node:test');
const JSZip = require('jszip');
const { DOMParser } = require('@xmldom/xmldom');
const { createReportWorkbook } = require('../src/export/excel-template');

const root = path.resolve(__dirname, '..');
const templatePath = path.join(root, 'assets/templates/PLANTILLA.xlsx');
const suppliedTemplateHash = '14c959cf5c43d7d818625cc9f9710f7ce761bdfac314788d9b378f08461ffa97';
const spreadsheetNS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const relationshipNS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const docRelationshipNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const parse = xml => new DOMParser().parseFromString(xml, 'application/xml');
const nodes = (document, tag, namespace = spreadsheetNS) => Array.from(document.getElementsByTagNameNS(namespace, tag));
const excelDate = iso => Date.parse(iso + 'T00:00:00Z') / 86400000 + 25569;

function payload(count) {
  return {
    report: {
      numero_reporte: 'INI-EXCEL-026', cliente: 'Cliente & Inspección', udc: 'UDC-026',
      fecha_reporte: '2026-10-26', nombre_linea: 'LÍNEA-01', norma_referencia: 'ASME B31.3',
      orden_trabajo: 'OT-010', orden_compra: 'OC-020', instalacion: 'Instalación de prueba',
      localizacion: 'Área 3', descripcion_obra: 'Inspección de líneas', area_contractual: 'AC-003',
      observaciones_generales: 'Observaciones de ensayo'
    },
    equipment: { diametro_nominal_nps: 2.5 },
    operation: { fluido_servicio: 'Agua', temperatura_operacion: 30, unidad_temperatura: 'C' },
    parameters: { pressureKg: 2, pressurePsi: 28.4466, lastDate: '2026-10-26', buildYear: 2000, previousYear: 2020 },
    elements: Array.from({ length: count }, (_, index) => ({
      no: `E-${String(index + 1).padStart(3, '0')}`, elemento: `Elemento ${index + 1}`,
      nps: 2.5, od: 2.875, nivel: '1', material: 'A-106 Gr. B and A-234 Gr. WPB',
      smys: 20000, e: 0.85, initial: 0.203, previous: index % 2 ? 0.18 : 'NE',
      tb: 0.00240501, struct: 0.08, tAlert: 0.10, current: 0.15, technique: 'ME',
      vcS: 0.00625, vcL: 0.00203846, life: 11.2,
      nextDate: '2031-10-25', retireDate: '2037-12-30',
      pmpo: 1798.5783, pmpoKg: 126.4528, verdict: 'CUMPLE',
      not_in_template: 'NO INSERTAR ESTE CAMPO'
    }))
  };
}

async function workbook(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const wb = parse(await zip.file('xl/workbook.xml').async('string'));
  const rels = parse(await zip.file('xl/_rels/workbook.xml.rels').async('string'));
  const relationships = new Map(nodes(rels, 'Relationship', relationshipNS).map(node => [node.getAttribute('Id'), node.getAttribute('Target')]));
  const strings = zip.file('xl/sharedStrings.xml')
    ? nodes(parse(await zip.file('xl/sharedStrings.xml').async('string')), 'si').map(si => nodes(si, 't').map(t => t.textContent).join('')) : [];
  const sheets = [];
  for (const sheet of nodes(wb, 'sheet')) {
    const target = relationships.get(sheet.getAttributeNS(docRelationshipNS, 'id'));
    const filename = target.startsWith('/') ? target.slice(1) : path.posix.normalize('xl/' + target);
    const document = parse(await zip.file(filename).async('string'));
    const cells = new Map(nodes(document, 'c').map(cell => [cell.getAttribute('r'), cell]));
    sheets.push({ name: sheet.getAttribute('name'), filename, document, cells });
  }
  function cell(sheet, address) {
    const node = sheet.cells.get(address);
    if (!node) return { value: '', formula: null, style: null, type: null };
    const type = node.getAttribute('t');
    const v = nodes(node, 'v')[0]?.textContent ?? '';
    return {
      value: type === 'inlineStr' ? nodes(node, 't').map(t => t.textContent).join('')
        : type === 's' ? strings[Number(v)] : v === '' ? '' : Number(v),
      formula: nodes(node, 'f')[0]?.textContent ?? null,
      style: node.getAttribute('s'), type
    };
  }
  return { zip, wb, sheets, cell };
}

function rowValues(data, sheet, row) {
  const cols = 'BCDEFGHIJKLMNOPQRSTUVWX'.split('');
  return cols.map(col => data.cell(sheet, col + row).value);
}

test('La plantilla empaquetada conserva exactamente el Excel proporcionado', async () => {
  const original = await fs.readFile(templatePath);
  assert.equal(crypto.createHash('sha256').update(original).digest('hex'), suppliedTemplateHash);
});

test('Exportación de 1, 15, 16, 25, 45 y 46 elementos mantiene 15 por hoja y limpia las filas restantes', async () => {
  for (const count of [1, 15, 16, 25, 45, 46]) {
    const request = payload(count);
    const copy = structuredClone(request);
    const data = await workbook(await createReportWorkbook(request));
    assert.equal(data.sheets.length, Math.ceil(count / 15), `${count} elementos`);
    const allNumbers = [];
    data.sheets.forEach((sheet, pageIndex) => {
      assert.equal(data.cell(sheet, 'E8').value, request.report.numero_reporte);
      assert.equal(data.cell(sheet, 'D9').value, request.report.cliente);
      assert.equal(data.cell(sheet, 'O9').value, request.report.udc);
      assert.equal(data.cell(sheet, 'V8').value, '');
      assert.equal(data.cell(sheet, 'Y8').value, '');
      for (let offset = 0; offset < 15; offset++) {
        const index = pageIndex * 15 + offset;
        const row = 28 + offset;
        if (index < count) {
          const number = request.elements[index].no;
          assert.equal(data.cell(sheet, 'B' + row).value, number);
          assert.equal(data.cell(sheet, 'C' + row).value, request.elements[index].elemento);
          allNumbers.push(number);
        } else assert.deepEqual(rowValues(data, sheet, row), Array(23).fill(''), `No debe repetir el elemento anterior en hoja ${pageIndex + 1}, fila ${row}`);
      }
    });
    assert.deepEqual(allNumbers, request.elements.map(element => element.no));
    assert.deepEqual(request, copy, 'Generar el Excel no debe mutar la captura del usuario');
  }
  assert.equal(crypto.createHash('sha256').update(await fs.readFile(templatePath)).digest('hex'), suppliedTemplateHash, 'La exportación trabaja sobre copias y no modifica la plantilla empaquetada');
});

test('El mapa de campos corresponde a las celdas originales, con números y fechas editables', async () => {
  const request = payload(25);
  const data = await workbook(await createReportWorkbook(request));
  for (const sheet of data.sheets) {
    const expected = {
      E8: 'INI-EXCEL-026', S8: excelDate('2026-10-26'), D9: 'Cliente & Inspección', K9: 'OT-010', O9: 'UDC-026', U9: 'ASME B31.3',
      E10: 'LÍNEA-01', T10: 'OC-020', E11: 'Instalación de prueba', M11: 'Área 3', R11: 'Agua',
      E12: 'Inspección de líneas', X12: 'AC-003', D13: 2.5, J13: 2, L13: 28.4466, Q13: 30, R13: 86, V13: 2000,
      D28: 2.5, E28: 2.875, F28: '1', G28: 'A-106 Gr. B and A-234 Gr. WPB', H28: 20000, I28: 0.85,
      J28: 0.203, L28: 0.00240501, M28: 0.08, N28: 0.1, O28: 0.15, P28: 'ME', Q28: 0.00625,
      R28: 0.00203846, S28: '>10', T28: excelDate('2031-10-25'), U28: excelDate('2037-12-30'), V28: 1798.5783, W28: 126.4528, X28: 'CUMPLE'
    };
    for (const [address, value] of Object.entries(expected)) {
      assert.equal(data.cell(sheet, address).value, value, `${sheet.name}!${address}`);
      assert.equal(data.cell(sheet, address).formula, null, 'Los datos recibidos no son fórmulas ejecutables');
    }
    assert(!sheet.document.toString().includes('NO INSERTAR ESTE CAMPO'), 'Solo se exportan las columnas pedidas por la plantilla');
  }
});

test('Se preservan estilos, combinaciones, márgenes y logotipos al duplicar la hoja', async () => {
  const original = await workbook(await fs.readFile(templatePath));
  const data = await workbook(await createReportWorkbook(payload(25)));
  const merges = sheet => nodes(sheet.document, 'mergeCell').map(node => node.getAttribute('ref')).sort();
  const margins = sheet => Array.from(nodes(sheet.document, 'pageMargins')[0].attributes).map(node => [node.name, node.value]).sort();
  assert.deepEqual(await data.zip.file('xl/styles.xml').async('nodebuffer'), await original.zip.file('xl/styles.xml').async('nodebuffer'));
  for (const file of Object.keys(original.zip.files).filter(file => file.startsWith('xl/media/'))) {
    assert(data.zip.file(file), `Falta logotipo ${file}`);
    assert.deepEqual(await data.zip.file(file).async('nodebuffer'), file === 'xl/media/image1.png' ? await fs.readFile(path.join(__dirname,'../assets/branding/report-logo.png')) : await original.zip.file(file).async('nodebuffer'));
  }
  for (const sheet of data.sheets) {
    assert.deepEqual(merges(sheet), merges(original.sheets[0]));
    assert.deepEqual(margins(sheet), margins(original.sheets[0]));
    for (const address of ['E8', 'S8', 'D9', 'B28', 'M28', 'T28', 'X42']) assert.equal(data.cell(sheet, address).style, original.cell(original.sheets[0], address).style, `Estilo ${address}`);
    const setup = nodes(sheet.document, 'pageSetup')[0];
    assert.equal(setup.getAttribute('orientation'), 'landscape');
    assert.equal(setup.getAttribute('fitToWidth'), '1');
    assert.equal(setup.getAttribute('fitToHeight'), '1');
    assert.equal(nodes(sheet.document, 'drawing').length, 1, 'Cada hoja conserva su dibujo');
  }
  const areas = nodes(data.wb, 'definedName').filter(node => node.getAttribute('name') === '_xlnm.Print_Area');
  assert.equal(areas.length, data.sheets.length);
  for (const area of areas) assert.match(area.textContent, /\$A\$1:\$Z\$59$/);
});

test('La copia no abre referencias externas ni muestra fórmulas rotas; los textos con = se mantienen literales', async () => {
  const request = payload(1);
  request.report.cliente = '=HYPERLINK("https://example.invalid","cliente")';
  request.report.nombre_linea = '+SUM(1,2)';
  request.elements[0].material = '=1+1';
  const data = await workbook(await createReportWorkbook(request));
  assert.equal(data.cell(data.sheets[0], 'D9').value, request.report.cliente);
  assert.equal(data.cell(data.sheets[0], 'G28').value, '=1+1');
  assert.equal(data.cell(data.sheets[0], 'G28').formula, null);
  assert.equal(data.cell(data.sheets[0], 'E10').formula, null);
  assert.equal(nodes(data.wb, 'externalReference').length, 0);
  for (const [filename, file] of Object.entries(data.zip.files)) {
    if (file.dir || !filename.endsWith('.xml')) continue;
    const xml = await file.async('string');
    assert(!xml.includes('#REF!'), `Referencia rota en ${filename}`);
  }
  assert(!Object.keys(data.zip.files).some(filename => filename.startsWith('xl/externalLinks/')));
});

test('Los datos ausentes quedan vacíos y cero elementos no genera un reporte ficticio', async () => {
  const request = { report: {}, equipment: {}, operation: {}, parameters: {}, elements: [{ no: 'E-1', elemento: 'Sin mediciones' }] };
  const data = await workbook(await createReportWorkbook(request));
  for (const address of ['E8', 'S8', 'D9', 'T10', 'J13', 'L13', 'Q13', 'R13', 'V13', 'D28', 'L28', 'M28', 'S28', 'T28', 'U28', 'V28', 'W28']) {
    assert.equal(data.cell(data.sheets[0], address).value, '', `${address} no debe inventar un valor`);
  }
  await assert.rejects(() => createReportWorkbook({ ...request, elements: [] }), /element/i);
});


test('Los vacíos con espacios, mediciones no finitas y fechas imposibles no se convierten en ceros o fechas inventadas', async () => {
  const request = payload(1);
  request.report.fecha_reporte = '2026-02-30';
  request.parameters.pressureKg = '   ';
  request.equipment.diametro_nominal_nps = '   ';
  Object.assign(request.elements[0], { nps: '   ', current: NaN, pmpo: Infinity, nextDate: '2031-02-29', retireDate: 'no-fecha' });
  const data = await workbook(await createReportWorkbook(request));
  for (const address of ['S8', 'J13', 'D13', 'D28', 'O28', 'V28', 'T28', 'U28']) {
    assert.equal(data.cell(data.sheets[0], address).value, '', `${address} debe quedar vacío`);
  }
});

test('Las firmas van solo a sus campos de plantilla y los caracteres de control no dañan el XLSX', async () => {
  const request = payload(16);
  request.report.cliente = 'Cliente\u0000\u0001 de ensayo';
  request.signatures = {
    realizo: { name: 'Ana Pérez', role: 'Analista', qualification: 'UT Nivel II' },
    reviso: { name: 'Luis Gómez', role: 'Supervisor', qualification: 'Integridad' },
    aprobo: { name: 'Rosa Díaz', role: 'Responsable', qualification: 'Ingeniería' },
    recibe: { name: 'Mario Sol', role: 'Cliente', qualification: 'Operación' }
  };
  const data = await workbook(await createReportWorkbook(request));
  for (const sheet of data.sheets) {
    assert.equal(data.cell(sheet, 'D9').value, 'Cliente de ensayo');
    for (const [col, role] of [['C', 'realizo'], ['J', 'reviso'], ['P', 'aprobo'], ['U', 'recibe']]) {
      assert.equal(data.cell(sheet, col + '54').value, request.signatures[role].name);
      assert.equal(data.cell(sheet, col + '55').value, request.signatures[role].role);
      assert.equal(data.cell(sheet, col + '56').value, request.signatures[role].qualification);
    }
  }
});

test('TVR en Excel: >10 es texto y hasta 10 conserva valor numérico exacto y formato de plantilla',async()=>{
 const values=[10.000001,11.2,10,9.123456789,0,-1.25,null,'',NaN,Infinity];
 const data=payload(values.length);data.elements.forEach((element,index)=>element.life=values[index]);
 const before=structuredClone(data.elements);
 const exported=await workbook(await createReportWorkbook(data));
 const original=await workbook(await fs.readFile(templatePath));
 for(const [index,value] of values.entries()) {
  const address=`S${28+index}`;
  const cell=exported.cell(exported.sheets[0],address);
  const expected=typeof value==='number'&&Number.isFinite(value)?value>10?'>10':value:'';
  assert.equal(cell.value,expected,address);
  assert.equal(cell.style,original.cell(original.sheets[0],address).style);
  if(expected==='>10')assert.equal(cell.type,'inlineStr');
  else if(typeof expected==='number')assert.notEqual(cell.type,'inlineStr');
 }
 assert.deepEqual(data.elements,before);
});


test('Excel muestra un solo prefijo en números históricos sin modificar la captura',async()=>{
  const request=payload(3);request.elements[0].no='12';request.elements[1].no='e-13';request.elements[2].no='E-E-14';
  const before=structuredClone(request);
  const data=await workbook(await createReportWorkbook(request));
  assert.deepEqual([28,29,30].map(row=>data.cell(data.sheets[0],'B'+row).value),['E-12','E-13','E-14']);
  assert.deepEqual(request,before);
});

test('Excel conserva prefijos personalizados sin anteponer E-',async()=>{
  const request=payload(2);request.elements[0].no='TUB-12';request.elements[1].no='L2/13';
  const data=await workbook(await createReportWorkbook(request));
  assert.equal(data.cell(data.sheets[0],'B28').value,'TUB-12');
  assert.equal(data.cell(data.sheets[0],'B29').value,'L2/13');
});
