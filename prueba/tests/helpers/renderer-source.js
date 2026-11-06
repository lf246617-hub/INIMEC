const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const scriptRoot = path.join(root, 'src/render/js');

function rendererFiles() {
  const manifest = JSON.parse(fs.readFileSync(path.join(scriptRoot, 'manifest.json'), 'utf8'));
  return Array.isArray(manifest) ? manifest : manifest.scripts;
}
function readRendererSource() {
  return rendererFiles().map(file => fs.readFileSync(path.join(scriptRoot, file), 'utf8')).join('\n');
}
function loadDomainContext() {
  const context = vm.createContext({});
  for (const file of rendererFiles().filter(file => /^(data|domain)\//.test(file))) {
    vm.runInContext(fs.readFileSync(path.join(scriptRoot, file), 'utf8'), context, { filename: file });
  }
  return context;
}
module.exports = { root, readRendererSource, loadDomainContext };
