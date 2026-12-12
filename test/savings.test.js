const test = require('node:test');
const assert = require('node:assert');
const { savings } = require('../apps/calculators/penny-per-day-savings/main.js');

test('day 1 saves one cent', () => {
  assert.deepStrictEqual(savings(1), { today: '0.01', total: '0.01' });
});

test('day 365 totals $667.95', () => {
  assert.deepStrictEqual(savings(365), { today: '3.65', total: '667.95' });
});

test('input is clamped to 1..365 and bad input defaults to day 1', () => {
  assert.strictEqual(savings(0).today, '0.01');
  assert.strictEqual(savings(1000).today, '3.65');
  assert.strictEqual(savings('abc').today, '0.01');
});
