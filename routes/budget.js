const fs = require('fs/promises');
const path = require('path');
const express = require('express');
const Budget = require('../apps/calculators/budget/main.js');

const router = express.Router();
const dataDir = () => process.env.PPDS_DATA_DIR || path.join(__dirname, '..', 'data');
const file = year => path.join(dataDir(), `budget-${year}.json`);
const localAddresses = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const localHosts = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

// Budgets are personal financial data and the server listens on every interface,
// so only answer this computer. The Host check also blocks DNS-rebinding pages.
router.use((req, res, next) => {
  if (localAddresses.has(req.socket.remoteAddress) && localHosts.has(req.hostname)) return next();
  res.status(403).json({ error: 'Budgets are only available from this computer.' });
});

router.param('year', (req, res, next, year) =>
  /^\d{4}$/.test(year) ? next() : res.status(400).json({ error: 'Year must be four digits.' }));

router.get('/:year', async (req, res) => {
  try {
    res.type('json').send(await fs.readFile(file(req.params.year), 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    res.status(404).json({ error: `No budget saved for ${req.params.year}.` });
  }
});

router.put('/:year', async (req, res) => {
  if (!req.is('application/json')) return res.status(415).json({ error: 'Send the budget as JSON.' });
  const budget = Budget.normalize({ ...req.body, year: Number(req.params.year) });
  const target = file(req.params.year), temp = target + '.tmp';
  await fs.mkdir(dataDir(), { recursive: true });
  // Write then rename so a failed save never leaves a half-written budget.
  await fs.writeFile(temp, JSON.stringify(budget, null, 2) + '\n');
  await fs.rename(temp, target);
  res.json(budget);
});

module.exports = router;
