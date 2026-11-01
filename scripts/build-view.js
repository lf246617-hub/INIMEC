const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const viewDir = path.join(root, 'src/render/views');
const sectionsDir = path.join(viewDir, 'sections');
const sectionNames = ['inicio', 'generales', 'equipo', 'elementos', 'catalogo', 'b313', 'preview', 'consultar', 'configuracion', 'firmantes', 'usuarios'];
const marker = '<!-- SECTIONS_INJECT_HERE -->';
let html = fs.readFileSync(path.join(viewDir, 'shell.html'), 'utf8');
if (html.split(marker).length !== 2) throw new Error('La plantilla debe contener un único marcador de secciones.');
const sections = sectionNames.map(name => fs.readFileSync(path.join(sectionsDir, `${name}.html`), 'utf8')).join('\n');
html = html.replace(marker, () => sections);

// The source manifest is the single source of truth for renderer load order.
const manifestPath = path.join(root, 'src/render/js/manifest.json');
if (fs.existsSync(manifestPath)) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const files = Array.isArray(manifest) ? manifest : manifest.scripts;
  if (!Array.isArray(files) || !files.length) throw new Error('Manifest de JavaScript vacío o inválido.');
  const scriptRoot = path.join(root, 'src/render/js');
  const tags = files.map(file => {
    if (typeof file !== 'string' || !/^[a-zA-Z0-9_./-]+\.js$/.test(file)) throw new Error('Ruta de script inválida.');
    const resolved = path.resolve(scriptRoot, file);
    if (!resolved.startsWith(scriptRoot + path.sep) || !fs.statSync(resolved).isFile()) throw new Error(`Script inválido: ${file}`);
    return `  <script src="../js/${file}"></script>`;
  }).join('\n');
  html = html.replace(/(?:[ \t]*<script src="\.\.\/js\/[^\"]+"><\/script>\s*)+/g, tags + '\n');
  if (!html.includes(tags)) throw new Error('No se encontró el bloque de scripts de la plantilla.');
}
fs.writeFileSync(path.join(viewDir, 'index.html'), html, 'utf8');
console.log('Vista ensamblada desde secciones:', sectionNames.join(', '));
