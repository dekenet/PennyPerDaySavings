const test = require('node:test');
const assert = require('node:assert');
const { savings } = require('../apps/calculators/penny-per-day-savings/main.js');

test('day 1 saves one cent', () => {
  assert.deepStrictEqual(savings(1), { today: '0.01', total: '0.01' });
});

test('day 365 totals $667.95', () => {
  assert.deepStrictEqual(savings(365), { today: '3.65', total: '667.95' });
});

test('schedule is cumulative and ends at the day-365 total', () => {
  const s = require('../apps/calculators/penny-per-day-savings/main.js').schedule();
  assert.strictEqual(s.length, 365);
  assert.strictEqual(s[0], 1);
  assert.strictEqual(s[364], 66795);
});

test('chart marker sits at chart corners for day 1 and day 365', () => {
  const { marker, curvePoints } = require('../apps/calculators/penny-per-day-savings/main.js');
  assert.deepStrictEqual(marker(1, 600, 300), { x: 0, y: 300 });
  assert.deepStrictEqual(marker(365, 600, 300), { x: 600, y: 0 });
  assert.strictEqual(curvePoints(600, 300).split(' ').length, 365);
});

test('input is clamped to 1..365 and bad input defaults to day 1', () => {
  assert.strictEqual(savings(0).today, '0.01');
  assert.strictEqual(savings(1000).today, '3.65');
  assert.strictEqual(savings('abc').today, '0.01');
});
