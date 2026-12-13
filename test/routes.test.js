const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const app = require('../app');

let server, base;
test.before(async () => {
  server = app.listen(0);
  await new Promise(r => server.once('listening', r));
  base = `http://localhost:${server.address().port}`;
});
test.after(() => server.close());

test('home page renders', async () => {
  const res = await fetch(base + '/');
  assert.strictEqual(res.status, 200);
  assert.match(await res.text(), /Penny Per Day Savings/);
});

test('penny-per-day content and script are served', async () => {
  const idx = fs.readdirSync('./apps/calculators').indexOf('penny-per-day-savings');
  const content = await (await fetch(base + '/content/' + idx)).text();
  assert.match(content, /penny-per-day/);
  const script = await fetch(base + '/scripts/' + idx);
  assert.strictEqual(script.status, 200);
});

test('budget summary states that debt payments are excluded', async () => {
  const idx = fs.readdirSync('./apps/calculators').indexOf('budget');
  const content = await (await fetch(base + '/content/' + idx)).text();
  assert.match(content, /After expenses, before debt payments/);
});

test('unknown route returns 404', async () => {
  assert.strictEqual((await fetch(base + '/nope')).status, 404);
});
