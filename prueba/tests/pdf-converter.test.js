const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { convertWorkbookToPdf } = require('../src/export/pdf-converter');

async function fixture(t) {
  const directory = await fs.mkdtemp(
    path.join(os.tmpdir(), 'inimec-converter-test-')
  );
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const xlsxPath = path.join(
    directory,
    'Reporte con espacios y acentos á.xlsx'
  );
  const pdfPath = path.join(directory, 'Reporte editable.pdf');
  const original = Buffer.from(
    'PK\u0003\u0004xlsx de prueba; el motor está simulado'
  );
  await fs.writeFile(xlsxPath, original);
  return { directory, xlsxPath, pdfPath, original };
}

async function fakeLibreOffice(_executable, args) {
  const directory = args[args.indexOf('--outdir') + 1];
  const source = args.at(-1);
  await fs.writeFile(
    path.join(directory, path.basename(source, '.xlsx') + '.pdf'),
    '%PDF-1.4\nPDF simulado de prueba\n%%EOF\n'
  );
  return { stdout: 'convertido', stderr: '' };
}

test('El conversor usa el XLSX como argumento y conserva sus bytes, con rutas que contienen espacios', async t => {
  const { xlsxPath, pdfPath, original } = await fixture(t);
  let command;
  const result = await convertWorkbookToPdf(xlsxPath, pdfPath, {
    engine: 'libreoffice',
    libreOfficePath: process.execPath,
    run: async (executable, args, settings) => {
      command = { executable, args, settings };
      return fakeLibreOffice(executable, args);
    }
  });
  assert.equal(result.engine, 'libreoffice');
  assert.equal(command.args.at(-1), xlsxPath);
  assert.equal(
    command.args[command.args.indexOf('--convert-to') + 1],
    'pdf:calc_pdf_Export'
  );
  assert(
    command.args.some(value => value.startsWith('-env:UserInstallation=file:'))
  );
  assert.equal(
    command.settings.shell,
    undefined,
    'No debe interpolar rutas en un shell'
  );
  assert.deepEqual(await fs.readFile(xlsxPath), original);
  assert((await fs.readFile(pdfPath, 'utf8')).startsWith('%PDF-'));
});

test('Un destino existente requiere reemplazo explícito y no inicia el motor', async t => {
  const { xlsxPath, pdfPath } = await fixture(t);
  await fs.writeFile(pdfPath, 'PDF anterior');
  let called = false;
  await assert.rejects(
    convertWorkbookToPdf(xlsxPath, pdfPath, {
      run: async () => {
        called = true;
      }
    }),
    { code: 'PDF_DESTINATION_EXISTS' }
  );
  assert.equal(called, false);
  assert.equal(await fs.readFile(pdfPath, 'utf8'), 'PDF anterior');
});

test('Una salida vacía del motor no se confunde con un PDF previo y conserva ambos archivos anteriores', async t => {
  const { xlsxPath, pdfPath, original } = await fixture(t);
  await fs.writeFile(pdfPath, '%PDF-1.4\nAnterior\n');
  await assert.rejects(
    convertWorkbookToPdf(xlsxPath, pdfPath, {
      overwrite: true,
      engine: 'libreoffice',
      libreOfficePath: process.execPath,
      run: async () => ({ stdout: 'conversion successful', stderr: '' })
    }),
    { code: 'PDF_CONVERSION_FAILED' }
  );
  assert.equal(await fs.readFile(pdfPath, 'utf8'), '%PDF-1.4\nAnterior\n');
  assert.deepEqual(await fs.readFile(xlsxPath), original);
});

test('Rechaza una salida que tiene extensión PDF pero no firma PDF', async t => {
  const { xlsxPath, pdfPath } = await fixture(t);
  await assert.rejects(
    convertWorkbookToPdf(xlsxPath, pdfPath, {
      engine: 'libreoffice',
      libreOfficePath: process.execPath,
      run: async (_exe, args) => {
        const directory = args[args.indexOf('--outdir') + 1];
        await fs.writeFile(
          path.join(directory, path.basename(xlsxPath, '.xlsx') + '.pdf'),
          'ERROR DEL MOTOR'
        );
      }
    }),
    { code: 'PDF_CONVERSION_FAILED' }
  );
  await assert.rejects(fs.access(pdfPath), { code: 'ENOENT' });
});

test('En Windows intenta Excel y utiliza LibreOffice si Excel no está disponible', async t => {
  const { xlsxPath, pdfPath } = await fixture(t);
  const calls = [];
  const result = await convertWorkbookToPdf(xlsxPath, pdfPath, {
    platform: 'win32',
    powershellPath: 'powershell.exe',
    libreOfficePath: process.execPath,
    run: async (executable, args) => {
      calls.push({ executable, args });
      if (executable === 'powershell.exe')
        throw Object.assign(new Error('Excel no instalado'), {
          code: 'ENOENT'
        });
      return fakeLibreOffice(executable, args);
    }
  });
  assert.equal(calls[0].executable, 'powershell.exe');
  assert(calls[0].args.includes(xlsxPath));
  assert(
    calls[0].args.some(argument => argument.endsWith('export-excel-pdf.ps1'))
  );
  assert.equal(result.engine, 'libreoffice');
});

test('Un fallo de escritura del destino se distingue de la falta de un motor', async t => {
  const { xlsxPath, pdfPath, original } = await fixture(t);
  await fs.mkdir(pdfPath);
  await assert.rejects(
    convertWorkbookToPdf(xlsxPath, pdfPath, {
      overwrite: true,
      engine: 'libreoffice',
      libreOfficePath: process.execPath,
      run: fakeLibreOffice
    }),
    { code: 'PDF_WRITE_FAILED' }
  );
  assert.deepEqual(await fs.readFile(xlsxPath), original);
});

test('La cancelación no inicia otra conversión ni crea un PDF', async t => {
  const { xlsxPath, pdfPath } = await fixture(t);
  const controller = new AbortController();
  controller.abort();
  let called = false;
  await assert.rejects(
    convertWorkbookToPdf(xlsxPath, pdfPath, {
      signal: controller.signal,
      run: async () => {
        called = true;
      }
    }),
    { code: 'PDF_CANCELLED' }
  );
  assert.equal(called, false);
  await assert.rejects(fs.access(pdfPath), { code: 'ENOENT' });
});

test('Las rutas inválidas o un Excel ausente fallan antes de iniciar aplicaciones', async t => {
  const { directory, xlsxPath, pdfPath } = await fixture(t);
  await assert.rejects(convertWorkbookToPdf('relativo.xlsx', pdfPath), {
    code: 'PDF_INVALID_PATH'
  });
  await assert.rejects(
    convertWorkbookToPdf(path.join(directory, 'no-existe.xlsx'), pdfPath),
    { code: 'PDF_INPUT_NOT_FOUND' }
  );
  await assert.rejects(
    convertWorkbookToPdf(xlsxPath, path.join(directory, 'salida.txt')),
    { code: 'PDF_INVALID_PATH' }
  );
});
