var Budget = function(){
    const F = typeof Finance !== 'undefined' ? Finance : require('../../../public/javascripts/finance.js');
    const text = v => typeof v === 'string' ? v.trim().slice(0, 100) : '';
    const clamp = (v, min, max) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min; };
    const cents = v => Math.round(clamp(v, 0, 1e12));
    const month = v => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : '';
    const list = (rows, row) => Array.isArray(rows) ? rows.filter(r => r && typeof r === 'object').slice(0, 500).map(row) : [];
    // Money is integer cents and APR is an annual percentage, matching Finance.
    // start + termMonths are optional and only describe fixed-term loans such as a mortgage.
    const normalize = (b = {}) => ({
        year: Number.isInteger(b.year) ? b.year : new Date().getFullYear(),
        roundPaymentsUpTo: cents(b.roundPaymentsUpTo),
        income: list(b.income, r => ({ name: text(r.name), account: text(r.account), amount: cents(r.amount) })),
        expenses: list(b.expenses, r => ({ category: text(r.category), name: text(r.name), account: text(r.account), amount: cents(r.amount) })),
        debts: list(b.debts, r => ({
            name: text(r.name), balance: cents(r.balance), apr: clamp(r.apr, 0, 100),
            payment: cents(r.payment), extra: cents(r.extra),
            start: month(r.start), termMonths: Math.round(clamp(r.termMonths, 0, 1200))
        }))
    });
    const sum = rows => rows.reduce((total, r) => total + r.amount, 0);
    const totals = b => {
        const income = sum(b.income), expenses = sum(b.expenses);
        return { income, expenses, leftOver: income - expenses };
    };
    const roundUp = (amount, to) => to > 0 && amount > 0 ? Math.ceil(amount / to) * to : amount;
    const monthsSince = (start, today) => {
        const [y, m] = start.split('-').map(Number);
        return (today.getFullYear() - y) * 12 + today.getMonth() + 1 - m;
    };
    const addMonths = (today, n) => new Date(today.getFullYear(), today.getMonth() + n, 1);
    const debt = (d, roundTo = 0, today = new Date()) => {
        const pay = roundUp(d.payment + d.extra, roundTo);
        const run = F.amortize({ principal: d.balance, apr: d.apr, payment: pay });
        const termLeft = d.start && d.termMonths ? Math.max(0, d.termMonths - monthsSince(d.start, today)) : null;
        return {
            pay,
            monthlyInterest: Math.round(d.balance * d.apr / 1200),
            months: run.months,
            paidOff: run.paidOff,
            payoff: run.paidOff ? addMonths(today, run.months) : null,
            termLeft,
            termEnds: termLeft === null ? null : addMonths(today, termLeft)
        };
    };

    if (typeof document !== 'undefined') {
        const columns = {
            income: [['name', 'text', 'Name'], ['account', 'text', 'Account'], ['amount', 'money', 'Monthly ($)']],
            expenses: [['category', 'text', 'Category'], ['name', 'text', 'Name'], ['account', 'text', 'Account'], ['amount', 'money', 'Monthly ($)']],
            debts: [['name', 'text', 'Name'], ['balance', 'money', 'Balance ($)'], ['apr', 'rate', 'APR (%)'], ['payment', 'money', 'Payment ($)'],
                ['extra', 'money', 'Extra ($)'], ['pay', 'derived'], ['monthlyInterest', 'derived'], ['payoff', 'derived'],
                ['start', 'month', 'Loan start'], ['termMonths', 'int', 'Term (months)'], ['termEnds', 'derived']]
        };
        const form = document.forms['budget'];
        const el = id => document.getElementById(id);
        const field = name => form.elements[name];
        const monthName = d => d ? d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '';
        let state = normalize(), loadedYear = null, dirty = false;

        const status = (message, warn = false) => {
            el('budget-status').textContent = message;
            el('budget-status').classList.toggle('warn', warn);
        };
        const toInput = (type, value) => type === 'money' ? (value / 100).toFixed(2) : type === 'int' && !value ? '' : String(value);
        const fromInput = (type, value) =>
            type === 'money' ? Math.round(parseFloat(value) * 100) || 0
            : type === 'rate' || type === 'int' ? parseFloat(value) || 0
            : value;
        const input = (type, value, label) => {
            const i = document.createElement('input');
            i.type = type === 'text' ? 'text' : type === 'month' ? 'month' : 'number';
            if (type === 'money') { i.step = '0.01'; i.min = '0'; }
            if (type === 'rate') { i.step = '0.001'; i.min = '0'; i.max = '100'; }
            if (type === 'int') { i.step = '1'; i.min = '0'; }
            i.value = toInput(type, value);
            i.setAttribute('aria-label', label);
            return i;
        };
        const button = (label, data) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'link';
            b.textContent = label;
            Object.assign(b.dataset, data);
            return b;
        };
        const render = () => {
            for (const kind of Object.keys(columns)) {
                el('budget-' + kind).replaceChildren(...state[kind].map((row, idx) => {
                    const tr = document.createElement('tr');
                    for (const [key, type, label] of columns[kind]) {
                        const td = tr.insertCell();
                        if (type === 'derived') {
                            td.className = 'derived';
                            td.dataset.derived = key;
                            continue;
                        }
                        const i = input(type, row[key], label);
                        Object.assign(i.dataset, { kind, idx, key, type });
                        td.append(i);
                    }
                    tr.insertCell().append(button('Remove', { remove: kind, idx }));
                    return tr;
                }));
            }
            field('year').value = state.year;
            field('round').value = toInput('money', state.roundPaymentsUpTo);
            recalculate();
        };
        const recalculate = () => {
            const t = totals(state);
            el('budget-income-total').textContent = F.dollars(t.income);
            el('budget-expense-total').textContent = F.dollars(t.expenses);
            el('budget-left').textContent = (t.leftOver < 0 ? '-' : '') + F.dollars(Math.abs(t.leftOver));
            el('budget-left-stat').classList.toggle('warn', t.leftOver < 0);
            let debtPay = 0;
            el('budget-debts').querySelectorAll('tr').forEach((tr, idx) => {
                const row = state.debts[idx];
                const d = debt(row, state.roundPaymentsUpTo);
                debtPay += d.pay;
                const cell = key => tr.querySelector(`[data-derived="${key}"]`);
                cell('pay').textContent = '$' + F.dollars(d.pay);
                cell('monthlyInterest').textContent = '$' + F.dollars(d.monthlyInterest);
                cell('payoff').textContent = row.balance === 0 ? 'Paid off' : d.paidOff ? monthName(d.payoff) : 'Never';
                cell('payoff').classList.toggle('warn', !d.paidOff);
                cell('termEnds').textContent = monthName(d.termEnds);
            });
            el('budget-debt-total').textContent = F.dollars(debtPay);
        };
        const changed = () => { dirty = true; status('Unsaved changes.'); };
        const load = async year => {
            status('Loading…');
            try {
                const res = await fetch('/api/budget/' + year);
                if (res.status === 404) {
                    state = normalize({ year, roundPaymentsUpTo: 10000 });
                    status(`No budget saved for ${year} yet. Add rows and save to start one.`);
                } else if (!res.ok) {
                    throw new Error((await res.json().catch(() => ({}))).error || res.statusText);
                } else {
                    state = normalize(await res.json());
                    status(`Loaded ${year}.`);
                }
                loadedYear = year;
                dirty = false;
                render();
            } catch (e) {
                field('year').value = loadedYear ?? year;
                status('Could not load the budget: ' + e.message, true);
            }
        };
        const save = async () => {
            try {
                const res = await fetch('/api/budget/' + state.year, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(state)
                });
                const body = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(body.error || res.statusText);
                dirty = false;
                status(`Saved ${state.year}.`);
            } catch (e) {
                status('Could not save: ' + e.message, true);
            }
        };

        form.addEventListener('submit', e => { e.preventDefault(); save(); });
        form.addEventListener('input', e => {
            const i = e.target;
            if (i.dataset.kind) state[i.dataset.kind][i.dataset.idx][i.dataset.key] = fromInput(i.dataset.type, i.value);
            else if (i.name === 'round') state.roundPaymentsUpTo = fromInput('money', i.value);
            else return;
            recalculate();
            changed();
        });
        field('year').addEventListener('change', () => {
            const year = parseInt(field('year').value, 10);
            if (!(year >= 1000 && year <= 9999) || year === loadedYear) { field('year').value = loadedYear; return; }
            if (dirty && !confirm(`Discard unsaved changes to ${loadedYear}?`)) { field('year').value = loadedYear; return; }
            load(year);
        });
        form.addEventListener('click', e => {
            const b = e.target.closest('button[data-add], button[data-remove]');
            if (!b) return;
            if (b.dataset.add) state[b.dataset.add].push(normalize({ [b.dataset.add]: [{}] })[b.dataset.add][0]);
            else state[b.dataset.remove].splice(Number(b.dataset.idx), 1);
            render();
            changed();
        });
        load(parseInt(field('year').value, 10));
    }
    return { normalize, totals, debt };
}();
if (typeof module !== 'undefined') module.exports = Budget;
