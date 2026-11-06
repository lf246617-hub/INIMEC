const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory()
      ? walk(file)
      : file.endsWith('.js')
        ? [file]
        : [];
  });
}
for (const file of ['src', 'scripts', 'tests'].flatMap(name =>
  walk(path.join(root, name))
)) {
  const result = spawnSync(process.execPath, ['--check', file], {
    cwd: root,
    stdio: 'inherit'
  });
  if (result.status !== 0) process.exit(result.status || 1);
}
require('./build-view');
const projection = spawnSync(
  process.execPath,
  ['scripts/build-template-preview.js', '--check'],
  { cwd: root, stdio: 'inherit' }
);
if (projection.status !== 0) process.exit(projection.status || 1);
console.log('Sintaxis JavaScript y ensamblado: correctos.');
