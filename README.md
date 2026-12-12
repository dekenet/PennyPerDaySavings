# Penny Per Day Savings

A small financial **planning** tool: model a savings plan or a loan, see the numbers and a chart, and find out when you hit your goal. (Tracking actual progress may come later.)

## Calculators

| Calculator | What it does |
| --- | --- |
| Savings Plan | Start amount, change per period, number of periods (days or weeks), annual interest and a goal. Presets: penny-per-day (365 days, $667.95), 52-week challenge ($1,378) and its reverse. |
| Loan Calculator | Mortgage (payment from term) or credit card payoff (payment you choose), with extra monthly payments, total interest and interest saved. |
| Basic / Graphing | Early prototypes. |

## Run

```
npm install
npm start      # node
npm run dev    # nodemon
npm test       # node:test
```

CI runs `npm test` on every pull request.

## Layout

```
apps/calculators/<name>/   index.html + main.js  (auto-listed in the nav, label from folder name)
public/javascripts/finance.js   shared money math (compound, amortize, mortgagePayment, polyline)
routes/index.js            serves /content/:i and /scripts/:i for the i-th calculator
test/                      node:test suites
```

## Conventions

- **Money is integer cents** everywhere in the math; only inputs and display use dollars.
- **Pure functions first.** Each `main.js` exports its model with `module.exports` and touches the DOM only when `document` exists, so it is unit-testable in Node.
- **Add a calculator:** create `apps/calculators/<name>/` with `index.html` and `main.js`, reuse `Finance`, add tests. Shared styles live in `public/stylesheets/style.css` (`.fields`, `.stats`, `.note`, `.chart`).

## Ideas

Mortgage taxes/insurance/down payment, variable-rate loans, saving for a goal date, progress tracking.
