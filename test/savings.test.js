const test = require('node:test');
const assert = require('node:assert');
const m = require('../apps/calculators/penny-per-day-savings/main.js');

const penny = m.normalize();

test('default plan is penny-per-day: day 365 totals $667.95', () => {
  assert.deepStrictEqual(penny, { start: 1, step: 1, days: 365, period: 'day', rate: 0 });
  assert.deepStrictEqual(m.summary(penny, 1), { today: '0.01', total: '0.01' });
  assert.deepStrictEqual(m.summary(penny, 365), { today: '3.65', total: '667.95' });
});

test('closed-form total matches the schedule for any plan', () => {
  const plan = m.normalize({ start: 50, step: 7, days: 100 });
  const s = m.schedule(plan);
  assert.strictEqual(s.length, 100);
  assert.strictEqual(s[99], Array.from({ length: 100 }, (_, i) => 50 + 7 * i).reduce((a, b) => a + b));
  assert.strictEqual(s[0], 50);
  assert.strictEqual(s[1], 50 + 57);
});

test('flat plan (step 0) saves the same amount daily', () => {
  const plan = m.normalize({ start: 100, step: 0, days: 30 });
  assert.strictEqual(m.amountOnDay(plan, 30), 100);
  assert.strictEqual(m.totalByDay(plan, 30), 3000);
});

test('normalize clamps and falls back on bad input', () => {
  assert.deepStrictEqual(m.normalize({ start: 'abc', step: -5, days: 99999 }), { start: 1, step: -5, days: 1, period: 'day', rate: 0 });
  assert.strictEqual(m.summary(penny, 1000).today, '3.65');
  assert.strictEqual(m.summary(penny, 0).today, '0.01');
});

test('dayReachingTarget finds the first day or null', () => {
  assert.strictEqual(m.dayReachingTarget(penny, 1), 1);
  assert.strictEqual(m.dayReachingTarget(penny, 66795), 365);
  assert.strictEqual(m.dayReachingTarget(penny, 66796), null);
  assert.strictEqual(m.dayReachingTarget(penny, 0), null);
});

test('chart: marker at corners; target above total rescales the axis', () => {
  assert.deepStrictEqual(m.marker(penny, 1, 600, 300), { x: 0, y: 300 });
  assert.deepStrictEqual(m.marker(penny, 365, 600, 300), { x: 600, y: 0 });
  assert.strictEqual(m.curvePoints(penny, 600, 300).split(' ').length, 365);
  assert.strictEqual(m.targetY(penny, 133590, 300), 0);
  assert.strictEqual(m.marker(penny, 365, 600, 300, 133590).y, 150);
  assert.strictEqual(m.targetY(penny, 0, 300), null);
});

test('52-week challenge totals $1,378; reverse totals the same and ends at $1', () => {
  const fwd = m.normalize(m.PRESETS.week52);
  const rev = m.normalize(m.PRESETS.week52reverse);
  assert.strictEqual(fwd.period, 'week');
  assert.strictEqual(m.totalByDay(fwd, 52), 137800);
  assert.strictEqual(rev.days, 52);
  assert.strictEqual(m.totalByDay(rev, 52), 137800);
  assert.strictEqual(m.amountOnDay(rev, 1), 5200);
  assert.strictEqual(m.amountOnDay(rev, 52), 100);
});

test('interest grows the balance beyond plain contributions and ends at the same day count', () => {
  const plain = m.normalize({ start: 100, step: 0, days: 52, period: 'week' });
  const earning = m.normalize({ start: 100, step: 0, days: 52, period: 'week', rate: 5 });
  assert.strictEqual(m.totalByDay(plain, 52), 5200);
  assert.ok(m.totalByDay(earning, 52) > 5200);
  assert.strictEqual(m.schedule(earning).length, 52);
  assert.strictEqual(m.totalByDay(earning, 52), m.schedule(earning)[51]);
});

test('negative step stops before amounts go below zero', () => {
  const plan = m.normalize({ start: 500, step: -200, days: 50 });
  assert.strictEqual(plan.days, 3);
  assert.strictEqual(m.amountOnDay(plan, plan.days), 100);
});
