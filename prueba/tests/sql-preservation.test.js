const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { test } = require('node:test');
const root = path.resolve(__dirname, '..');
const hashes = JSON.parse(fs.readFileSync(path.join(root, 'docs/sql-original-sha256.json'), 'utf8'));
test('Los siete archivos SQL mantienen exactamente los bytes recibidos en el ZIP', () => {
  assert.equal(Object.keys(hashes).length, 7);
  for (const [file, expected] of Object.entries(hashes)) {
    const actual = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex');
    assert.equal(actual, expected, `${file} fue modificado`);
  }
});
