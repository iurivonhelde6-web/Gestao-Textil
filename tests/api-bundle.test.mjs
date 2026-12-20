import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { bundled } from '../scripts/bundle-api.mjs';

test('api/whatsapp.js está atualizado e não importa arquivos relativos', async () => {
  const text = await readFile('api/whatsapp.js', 'utf8');
  assert.equal(text, await bundled(), 'rode: npm run bundle:api');
  assert.doesNotMatch(text, /from\s+["']\.{1,2}\//);
});
