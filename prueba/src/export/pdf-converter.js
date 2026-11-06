const fs = require('node:fs/promises');
const fsConstants = require('node:fs').constants;
const path = require('node:path');
const os = require('node:os');
const { randomUUID } = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);
const excelScript = path.resolve(
  __dirname,
  '../../scripts/export-excel-pdf.ps1'
);

class PdfConversionError extends Error {
  constructor(message, code, details = []) {
    super(message);
    this.name = 'PdfConversionError';
    this.code = code;
    this.details = details;
  }
}

async function executableExists(file) {
  try {
    await fs.access(file, fsConstants.X_OK);
    return (await fs.stat(file)).isFile();
  } catch {
    return false;
  }
}

async function findExecutable(names, platform = process.platform) {
  const directories = (process.env.PATH || '')
    .split(path.delimiter)
    .filter(Boolean);
  for (const name of names) {
    if (path.isAbsolute(name)) {
      if (await executableExists(name)) return name;
      continue;
    }
    for (const directory of directories) {
      const candidate = path.join(directory, name);
      if (await executableExists(candidate)) return candidate;
      if (platform === 'win32' && !path.extname(candidate)) {
        for (const extension of ['.exe', '.com']) {
          if (await executableExists(candidate + extension))
            return candidate + extension;
        }
      }
    }
  }
  return null;
}

async function findLibreOffice(options) {
  if (options.libreOfficePath) {
    if (!(await executableExists(options.libreOfficePath))) {
      throw new PdfConversionError(
        'La ruta de LibreOffice configurada no es válida.',
        'PDF_ENGINE_NOT_FOUND'
      );
    }
    return options.libreOfficePath;
  }
  if (process.env.INIMEC_LIBREOFFICE_PATH) {
    if (!(await executableExists(process.env.INIMEC_LIBREOFFICE_PATH))) {
      throw new PdfConversionError(
        'INIMEC_LIBREOFFICE_PATH no apunta a un ejecutable válido.',
        'PDF_ENGINE_NOT_FOUND'
      );
    }
    return process.env.INIMEC_LIBREOFFICE_PATH;
  }
  const candidates = ['soffice', 'libreoffice'];
  if (options.platform === 'win32') {
    candidates.unshift('soffice.exe');
    for (const root of [
      process.env.ProgramFiles,
      process.env['ProgramFiles(x86)']
    ].filter(Boolean)) {
      candidates.push(path.join(root, 'LibreOffice', 'program', 'soffice.exe'));
    }
  } else if (options.platform === 'darwin') {
    candidates.push('/Applications/LibreOffice.app/Contents/MacOS/soffice');
  }
  return findExecutable(candidates, options.platform);
}

async function assertPdf(file) {
  const handle = await fs.open(file, 'r');
  try {
    const signature = Buffer.alloc(5);
    const { bytesRead } = await handle.read(signature, 0, signature.length, 0);
    if (
      bytesRead !== 5 ||
      signature.toString('ascii') !== '%PDF-' ||
      (await handle.stat()).size < 10
    ) {
      throw new Error('El motor no produjo un archivo PDF válido.');
    }
  } finally {
    await handle.close();
  }
}

async function publishPdf(source, destination, overwrite) {
  if (!overwrite) {
    await fs.copyFile(source, destination, fsConstants.COPYFILE_EXCL);
    return;
  }
  // Preparar el reemplazo junto al destino conserva el PDF anterior si falla
  // una copia o el archivo está abierto. El rename final usa el mismo volumen.
  const staging = path.join(
    path.dirname(destination),
    `.inimec-${randomUUID()}.pdf.tmp`
  );
  try {
    await fs.copyFile(source, staging, fsConstants.COPYFILE_EXCL);
    await fs.rename(staging, destination);
  } finally {
    await fs.rm(staging, { force: true }).catch(() => {});
  }
}

async function cleanupExcelProcess(infoPath, powershell, run) {
  // El script comprueba PID, nombre y hora de inicio: nunca termina otro Excel.
  try {
    await fs.access(infoPath);
    await run(
      powershell,
      [
        '-NoLogo',
        '-NoProfile',
        '-NonInteractive',
        '-File',
        excelScript,
        '-CleanupOnly',
        '-ProcessInfoPath',
        infoPath
      ],
      {
        timeout: 15000,
        windowsHide: true,
        maxBuffer: 1024 * 1024
      }
    );
  } catch {
    // No se convierte un fallo de limpieza en un falso éxito de exportación.
  }
}

async function viaExcel(xlsxPath, directory, options) {
  const powershell =
    options.powershellPath ||
    (await findExecutable(['powershell.exe', 'pwsh.exe'], options.platform));
  if (!powershell)
    throw new Error('Microsoft Excel requiere PowerShell en Windows.');
  const output = path.join(directory, 'excel.pdf');
  const infoPath = path.join(directory, 'excel-process.json');
  try {
    await options.run(
      powershell,
      [
        '-NoLogo',
        '-NoProfile',
        '-NonInteractive',
        '-File',
        excelScript,
        '-WorkbookPath',
        xlsxPath,
        '-PdfPath',
        output,
        '-ProcessInfoPath',
        infoPath
      ],
      {
        timeout: options.timeoutMs,
        signal: options.signal,
        windowsHide: true,
        maxBuffer: 1024 * 1024
      }
    );
    await assertPdf(output);
    return output;
  } finally {
    await cleanupExcelProcess(infoPath, powershell, options.run);
  }
}

async function viaLibreOffice(xlsxPath, directory, options) {
  const executable = await findLibreOffice(options);
  if (!executable) throw new Error('No se encontró LibreOffice.');
  const outputDirectory = path.join(directory, 'libreoffice');
  const profile = path.join(directory, 'profile');
  await fs.mkdir(outputDirectory);
  const args = [
    `-env:UserInstallation=${pathToFileURL(profile).href}`,
    '--headless',
    '--nologo',
    '--nodefault',
    '--nofirststartwizard',
    '--convert-to',
    'pdf:calc_pdf_Export',
    '--outdir',
    outputDirectory,
    xlsxPath
  ];
  await options.run(executable, args, {
    timeout: options.timeoutMs,
    signal: options.signal,
    windowsHide: true,
    maxBuffer: 1024 * 1024,
    env: { ...process.env, SAL_USE_VCLPLUGIN: 'svp' }
  });
  const output = path.join(
    outputDirectory,
    path.basename(xlsxPath, path.extname(xlsxPath)) + '.pdf'
  );
  await assertPdf(output);
  return output;
}

/** Convierte el XLSX ya generado. No modifica ni vuelve a guardar el Excel editable. */
async function convertWorkbookToPdf(xlsxPath, pdfPath, settings = {}) {
  if (
    !path.isAbsolute(xlsxPath) ||
    !path.isAbsolute(pdfPath) ||
    path.extname(xlsxPath).toLowerCase() !== '.xlsx' ||
    path.extname(pdfPath).toLowerCase() !== '.pdf' ||
    path.resolve(xlsxPath) === path.resolve(pdfPath)
  ) {
    throw new PdfConversionError(
      'La conversión necesita rutas absolutas de un Excel .xlsx y un PDF .pdf distintos.',
      'PDF_INVALID_PATH'
    );
  }
  const options = {
    platform: process.platform,
    engine: 'auto',
    timeoutMs: 120000,
    overwrite: false,
    run: execFileAsync,
    ...settings
  };
  if (!['auto', 'excel', 'libreoffice'].includes(options.engine)) {
    throw new PdfConversionError(
      'Motor de conversión no válido.',
      'PDF_INVALID_ENGINE'
    );
  }
  if (!Number.isFinite(options.timeoutMs) || options.timeoutMs <= 0) {
    throw new PdfConversionError(
      'Tiempo de conversión no válido.',
      'PDF_INVALID_TIMEOUT'
    );
  }
  let source;
  try {
    source = await fs.stat(xlsxPath);
  } catch (error) {
    throw new PdfConversionError(
      'No se encontró el Excel que se debe convertir.',
      'PDF_INPUT_NOT_FOUND',
      [{ code: error.code }]
    );
  }
  if (!source.isFile())
    throw new PdfConversionError(
      'No se encontró el Excel que se debe convertir.',
      'PDF_INPUT_NOT_FOUND'
    );
  await fs.access(path.dirname(pdfPath), fsConstants.W_OK);
  if (!options.overwrite) {
    try {
      await fs.access(pdfPath);
      throw new PdfConversionError(
        'El PDF de destino ya existe. Elige otro nombre o confirma su reemplazo.',
        'PDF_DESTINATION_EXISTS'
      );
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'inimec-pdf-'));
  const attempts = [];
  try {
    const engines =
      options.engine === 'auto'
        ? options.platform === 'win32'
          ? ['excel', 'libreoffice']
          : ['libreoffice']
        : [options.engine];
    for (const engine of engines) {
      let generated;
      try {
        if (options.signal?.aborted)
          throw Object.assign(new Error('Conversión cancelada.'), {
            code: 'ABORT_ERR'
          });
        if (engine === 'excel' && options.platform !== 'win32')
          throw new Error(
            'Microsoft Excel COM solo está disponible en Windows.'
          );
        generated = await (engine === 'excel' ? viaExcel : viaLibreOffice)(
          xlsxPath,
          temporary,
          options
        );
      } catch (error) {
        if (error.code === 'ABORT_ERR' || options.signal?.aborted) {
          throw new PdfConversionError(
            'La generación del PDF se canceló. El Excel se conserva.',
            'PDF_CANCELLED'
          );
        }
        attempts.push({
          engine,
          message: error.message,
          code: error.code || null
        });
        continue;
      }
      try {
        await publishPdf(generated, pdfPath, options.overwrite);
      } catch (error) {
        if (error.code === 'EEXIST') {
          throw new PdfConversionError(
            'El PDF de destino ya existe. No se reemplazó.',
            'PDF_DESTINATION_EXISTS'
          );
        }
        throw new PdfConversionError(
          'No se pudo guardar el PDF. Cierra el archivo si está abierto o elige una carpeta con permiso de escritura.',
          'PDF_WRITE_FAILED',
          [{ code: error.code || null }]
        );
      }
      return { engine, pdfPath };
    }
    throw new PdfConversionError(
      'El Excel editable se conserva, pero no se pudo generar el PDF. Instala Microsoft Excel o LibreOffice y vuelve a intentarlo. Si ya está instalado, comprueba que abre el archivo correctamente.',
      'PDF_CONVERSION_FAILED',
      attempts
    );
  } finally {
    await fs
      .rm(temporary, { recursive: true, force: true, maxRetries: 3 })
      .catch(() => {});
  }
}

module.exports = { convertWorkbookToPdf, PdfConversionError };
