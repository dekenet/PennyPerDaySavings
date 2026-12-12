const test = require('node:test');
const assert = require('node:assert');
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
  const content = await (await fetch(base + '/content/2')).text();
  assert.match(content, /penny-per-day/);
  const script = await fetch(base + '/scripts/2');
  assert.strictEqual(script.status, 200);
});

test('unknown route returns 404', async () => {
  assert.strictEqual((await fetch(base + '/nope')).status, 404);
});
