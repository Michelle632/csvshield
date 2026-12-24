import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as esm from '../src/index.mjs';

const cjs = createRequire(import.meta.url)('../cjs/index.cjs');
const plain = (rows) => rows.map((row) => ({ ...row }));

for (const [kind, api] of [['esm', esm], ['cjs', cjs]]) {
  test('a header repeated three times keeps the other columns (' + kind + ')', () => {
    assert.deepEqual(
      plain(api.parseSafeCsv('id,email,id,role,id\n1,a@b.example,2,admin,3', { hasHeader: true })),
      [{ id: '3', email: 'a@b.example', role: 'admin' }]
    );
  });

  test('skipped headers do not shift repeated headers (' + kind + ')', () => {
    assert.deepEqual(
      plain(api.parseSafeCsv('id,__proto__,__proto__,__proto__,id,id\n1,2,3,4,5,6', { hasHeader: true, onDangerousHeader: 'skip' })),
      [{ id: '6' }]
    );
  });

  // OWASP lists the full-width forms because Excel reads them as formulas in
  // some locales. The README promises the OWASP list.
  test('full-width formula triggers are neutralized (' + kind + ')', () => {
    for (const value of ['\uFF1D1+1', '\uFF0B1', '\uFF0D1', '\uFF20SUM(A1)', ' \uFF1D1']) {
      assert.equal(api.sanitizeCell(value), "'" + value);
      assert.equal(api.inspectCsv(value).safe, false);
    }
  });

  test('a cell with many formula lines is cheap (' + kind + ')', () => {
    // The best of five runs, so that a busy computer does not fail the test.
    const cell = '=\n'.repeat(100000);
    let best = Infinity;
    for (let round = 0; round < 5; round++) {
      const start = process.cpuUsage();
      api.sanitizeCell(cell);
      const used = process.cpuUsage(start);
      best = Math.min(best, (used.user + used.system) / 1e6);
    }
    assert.ok(best < 0.35, 'sanitizing took ' + best + ' s');
  });
}
