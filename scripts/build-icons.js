const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
async function buildIcons(source) {
  const root = path.resolve(__dirname, '..');
  const dir = path.join(root, 'assets/branding');
  await fs.mkdir(dir, { recursive: true });
  const input = await fs.readFile(
    source || path.join(root, 'assets/templates/inimec-logo.png')
  );
  // Conversión y encuadre proporcionales; sin redibujar ni cambiar colores.
  const logo = await sharp(input).png().toBuffer();
  await fs.writeFile(path.join(dir, 'logo.png'), logo);
  const vm = require('node:vm');
  const context = vm.createContext({});
  vm.runInContext(
    await fs.readFile(
      path.join(root, 'src/render/js/data/excel-template-preview.js'),
      'utf8'
    ),
    context
  );
  const frame = vm.runInContext(
    'workbookTemplatePreview.art.find(item => item.label === "INIMEC")',
    context
  );
  await sharp(logo)
    .resize(Math.round(frame.width * 4), Math.round(frame.height * 4), {
      fit: 'contain',
      background: { r: 255, g: 255, b: 255, alpha: 0 }
    })
    .png()
    .toFile(path.join(dir, 'report-logo.png'));

  await sharp(logo)
    .resize(256, 256, {
      fit: 'contain',
      background: { r: 255, g: 255, b: 255, alpha: 0 }
    })
    .png()
    .toFile(path.join(dir, 'icon.png'));
  const { default: pngToIco } = await import('png-to-ico');
  await fs.writeFile(
    path.join(dir, 'icon.ico'),
    await pngToIco(path.join(dir, 'icon.png'))
  );
  console.log('Recursos PNG e ICO generados, conservando proporciones.');
}
if (require.main === module)
  buildIcons(process.argv[2]).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
module.exports = { buildIcons };
