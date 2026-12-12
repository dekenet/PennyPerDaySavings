const test = require('node:test');
const assert = require('node:assert');
const F = require('../public/javascripts/finance.js');
const loan = require('../apps/calculators/loan-calculator/main.js');

test('dollars formats cents with separators and two decimals', () => {
  assert.strictEqual(F.dollars(137800), '1,378.00');
  assert.strictEqual(F.dollars(1), '0.01');
});

test('compound adds interest on the prior balance each period', () => {
  assert.deepStrictEqual(F.compound([100, 100, 100], 0.1), [100, 210, 331]);
  assert.deepStrictEqual(F.compound([100, 100], 0), [100, 200]);
});

test('mortgagePayment matches the standard amortization payment', () => {
  assert.strictEqual(F.mortgagePayment(30000000, 6.5, 30), 189620);
  assert.strictEqual(F.mortgagePayment(120000, 0, 1), 10000);
});

test('amortize: pays off, and reports when the payment cannot', () => {
  const ok = F.amortize({ principal: 100000, apr: 12, payment: 10000 });
  assert.strictEqual(ok.paidOff, true);
  assert.strictEqual(ok.balances[0], 100000);
  assert.strictEqual(ok.balances.at(-1), 0);
  assert.strictEqual(ok.totalPaid, 100000 + ok.totalInterest);
  const never = F.amortize({ principal: 500000, apr: 24, payment: 10000 }); // interest alone is $100/mo
  assert.strictEqual(never.paidOff, false);
  assert.strictEqual(never.months, 0);
});

test('mortgage mode: 30y fixed term runs 360 months', () => {
  const r = loan.plan({ mode: 'mortgage', balance: 30000000, apr: 6.5, years: 30, extra: 0 });
  assert.strictEqual(r.payment, 189620);
  assert.ok(r.paidOff);
  assert.strictEqual(r.months, 360);
  assert.ok(r.totalInterest > 38200000 && r.totalInterest < 38300000);
  assert.strictEqual(r.interestSaved, 0);
});

test('extra payments shorten the loan and save interest', () => {
  const base = loan.plan({ mode: 'mortgage', balance: 30000000, apr: 6.5, years: 30, extra: 0 });
  const extra = loan.plan({ mode: 'mortgage', balance: 30000000, apr: 6.5, years: 30, extra: 50000 });
  assert.ok(extra.months < base.months);
  assert.strictEqual(extra.interestSaved, base.totalInterest - extra.totalInterest);
});

test('card mode uses the given payment and flags payments that never pay off', () => {
  const ok = loan.plan({ mode: 'card', balance: 500000, apr: 24, payment: 15000, extra: 0 });
  assert.ok(ok.paidOff);
  const never = loan.plan({ mode: 'card', balance: 500000, apr: 24, payment: 10000, extra: 0 });
  assert.strictEqual(never.paidOff, false);
});

test('duration formats months as years and months', () => {
  assert.strictEqual(loan.duration(360), '30 yr');
  assert.strictEqual(loan.duration(14), '1 yr 2 mo');
  assert.strictEqual(loan.duration(5), '5 mo');
});
