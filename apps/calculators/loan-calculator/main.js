var LoanCalculator = function(){
    const F = typeof Finance !== 'undefined' ? Finance : require('../../../public/javascripts/finance.js');
    const num = (v, min, max, fallback) => {
        const n = parseFloat(v);
        return Number.isNaN(n) ? fallback : Math.min(max, Math.max(min, n));
    };
    // Mortgage: the payment is derived from the term. Card: the payment is an input.
    // interestSaved compares against the same loan with no extra payment.
    const plan = ({ mode, balance, apr, years, payment, extra }) => {
        const principal = Math.round(num(balance, 0, 1e10, 0));
        const rate = num(apr, 0, 100, 0);
        const extraCents = Math.round(num(extra, 0, 1e9, 0));
        const base = mode === 'card'
            ? Math.round(num(payment, 0, 1e9, 0))
            : F.mortgagePayment(principal, rate, num(years, 1, 50, 30));
        const finalMonth = mode === 'card' ? undefined : Math.round(num(years, 1, 50, 30) * 12);
        const run = p => F.amortize({ principal, apr: rate, payment: p, finalMonth });
        const result = run(base + extraCents);
        const withoutExtra = extraCents ? run(base) : result;
        return {
            payment: base + extraCents,
            ...result,
            interestSaved: withoutExtra.paidOff && result.paidOff ? withoutExtra.totalInterest - result.totalInterest : 0
        };
    };
    const duration = months => {
        const y = Math.floor(months / 12), m = months % 12;
        return [y && `${y} yr`, (m || !y) && `${m} mo`].filter(Boolean).join(' ');
    };

    if (typeof document !== 'undefined') {
        const W = 600, H = 300;
        const el = id => document.getElementById(id);
        const field = name => document.getElementsByName(name)[0];
        const cents = name => Math.round(parseFloat(field(name).value) * 100) || 0;
        var calculate = () => {
            const mode = field('mode').value;
            document.querySelectorAll('.loan-mortgage').forEach(e => { e.style.display = mode === 'mortgage' ? '' : 'none'; });
            document.querySelectorAll('.loan-card').forEach(e => { e.style.display = mode === 'card' ? '' : 'none'; });
            const r = plan({ mode, balance: cents('balance'), apr: field('apr').value, years: field('years').value, payment: cents('payment'), extra: cents('extra') });
            el('loan-payment').textContent = F.dollars(r.payment);
            el('loan-result').classList.toggle('warn', !r.paidOff);
            el('loan-ymax').textContent = '$' + F.dollars(r.balances[0]);
            el('loan-xend').textContent = duration(r.months);
            el('loan-result').textContent = r.paidOff ? `Paid off in ${duration(r.months)}.` : 'This payment never pays off the balance.';
            el('loan-interest').textContent = F.dollars(r.totalInterest);
            el('loan-saved').textContent = r.interestSaved > 0 ? `Extra payments save $${F.dollars(r.interestSaved)} in interest.` : '';
            el('loan-curve').setAttribute('points', F.polyline(r.balances, W, H, r.balances[0]));
        };
        document.forms['loan'].addEventListener('input', calculate);
        calculate();
    }
    return { plan, duration };
}();
if (typeof module !== 'undefined') module.exports = LoanCalculator;
