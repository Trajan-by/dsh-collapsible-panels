import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));

test('package manifest declares a DSH web client plugin', () => {
  assert.equal(pkg.name, 'dsh-collapsible-panels');
  assert.equal(pkg.type, 'module');
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
  assert.equal(pkg.dsh.client.platform, 'web');
  assert.deepEqual(pkg.dsh.client.inject, ['@deepseek-ai/dsh-client-ui-sidebar']);
});

test('every published file and export target exists', () => {
  for (const file of pkg.files) {
    assert.ok(existsSync(path.join(root, file)), `missing file: ${file}`);
  }
  for (const target of Object.values(pkg.exports)) {
    const relative = target.startsWith('./') ? target.slice(2) : target;
    assert.ok(existsSync(path.join(root, relative)), `missing export target: ${target}`);
  }
});
