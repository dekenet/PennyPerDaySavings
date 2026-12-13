const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const B = require('../apps/calculators/budget/main.js');

test('normalize coerces untrusted input into a clean budget', () => {
  const b = B.normalize({
    year: 2027,
    income: [{ name: '  Pay ', account: 'PNC', amount: '340000' }, null, 'junk'],
    expenses: { not: 'a list' },
    debts: [{ name: 'Card', balance: -5, apr: 250, payment: 1.6, start: '2016-13', termMonths: 'x', extra: 'abc' }]
  });
  assert.deepStrictEqual(b.income, [{ name: 'Pay', account: 'PNC', amount: 340000 }]);
  assert.deepStrictEqual(b.expenses, []);
  assert.deepStrictEqual(b.debts, [{ name: 'Card', balance: 0, apr: 100, payment: 2, extra: 0, start: '', termMonths: 0 }]);
});

test('totals report a shortfall as negative left over', () => {
  const b = B.normalize({ income: [{ amount: 640000 }], expenses: [{ amount: 600000 }, { amount: 44500 }] });
  assert.deepStrictEqual(B.totals(b), { income: 640000, expenses: 644500, leftOver: -4500 });
});

test('payments round up to the chosen amount before computing payoff', () => {
  const loan = { balance: 2797324, apr: 4.5, payment: 30000, extra: 2674 };
  assert.strictEqual(B.debt(loan, 10000).pay, 40000);
  assert.strictEqual(B.debt(loan, 0).pay, 32674);
  assert.ok(B.debt(loan, 10000).months < B.debt(loan, 0).months);
});

test('fixed-term loans count months elapsed since the start', () => {
  const mortgage = { balance: 27247110, apr: 3.875, payment: 254607, extra: 0, start: '2016-04', termMonths: 360 };
  const d = B.debt(mortgage, 0, new Date(2026, 11, 12));
  assert.strictEqual(d.termLeft, 232);
  assert.strictEqual(d.termEnds.getFullYear(), 2046);
  assert.strictEqual(d.termEnds.getMonth(), 3);
  assert.strictEqual(B.debt({ ...mortgage, start: '' }).termLeft, null);
});

test('payoff is null when the payment never beats the interest', () => {
  const d = B.debt({ balance: 1639969, apr: 25.24, payment: 30000, extra: 0 });
  assert.strictEqual(d.paidOff, false);
  assert.strictEqual(d.payoff, null);
  assert.strictEqual(B.debt({ balance: 0, apr: 20, payment: 0, extra: 0 }).paidOff, true);
});

test.describe('budget API', () => {
  const app = require('../app');
  let server, base, dir;
  test.before(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ppds-'));
    process.env.PPDS_DATA_DIR = dir;
    server = app.listen(0);
    await new Promise(r => server.once('listening', r));
    base = `http://localhost:${server.address().port}/api/budget`;
  });
  test.after(() => {
    server.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('saves normalized JSON and loads it back', async () => {
    assert.strictEqual((await fetch(base + '/2027')).status, 404);
    const put = await fetch(base + '/2027', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ year: 1999, income: [{ name: 'Pay', amount: 100, extra: 'dropped' }] })
    });
    assert.strictEqual(put.status, 200);
    const saved = await (await fetch(base + '/2027')).json();
    assert.strictEqual(saved.year, 2027);
    assert.deepStrictEqual(saved.income, [{ name: 'Pay', account: '', amount: 100 }]);
    assert.deepStrictEqual(fs.readdirSync(dir), ['budget-2027.json']);
  });

  test('rejects bad years and non-JSON saves', async () => {
    assert.strictEqual((await fetch(base + '/..%2F..%2Fapp')).status, 400);
    const put = await fetch(base + '/2027', { method: 'PUT', body: 'year=2027' });
    assert.strictEqual(put.status, 415);
  });

  test('refuses requests addressed to a non-local host', async () => {
    const { port } = server.address();
    const status = await new Promise((resolve, reject) => {
      http.get({ host: 'localhost', port, path: '/api/budget/2027', headers: { Host: 'evil.example' } }, res => {
        res.resume();
        resolve(res.statusCode);
      }).on('error', reject);
    });
    assert.strictEqual(status, 403);
  });
});
