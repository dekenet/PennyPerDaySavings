// Shared money math. All amounts are integer cents; rates are annual percentages.
var Finance = function(){
    // Cumulative balance after each period when amounts are added at period end and the balance earns `rate` per period.
    const compound = (amounts, rate) => {
        let balance = 0;
        return amounts.map(a => (balance = Math.round(balance * (1 + rate)) + a));
    };
    // Level monthly payment that repays `principal` over `years` at `apr`.
    const mortgagePayment = (principal, apr, years) => {
        const n = Math.max(1, Math.round(years * 12));
        const r = apr / 1200;
        return r === 0 ? Math.round(principal / n) : Math.round(principal * r / (1 - Math.pow(1 + r, -n)));
    };
    // Month-by-month repayment. balances[0] is the starting principal.
    // paidOff is false when the payment never beats the interest or maxMonths is hit.
    // finalMonth (optional) makes that month's payment settle whatever remains, absorbing rounding drift.
    const amortize = ({ principal, apr, payment, maxMonths = 1200, finalMonth }) => {
        const r = apr / 1200;
        const balances = [principal];
        let balance = principal, totalInterest = 0, months = 0;
        while (balance > 0 && months < maxMonths) {
            const interest = Math.round(balance * r);
            if (payment <= interest) break;
            const due = balance + interest;
            balance = months + 1 === finalMonth ? 0 : due - Math.min(payment, due);
            totalInterest += interest;
            months++;
            balances.push(balance);
        }
        return { months, totalInterest, totalPaid: principal + totalInterest, balances, paidOff: balance === 0 };
    };
    // SVG polyline points for values spread across width, 0 at the bottom and yMax at the top.
    const polyline = (values, width, height, yMax) =>
        values.map((v, i) => {
            const x = values.length === 1 ? 0 : i / (values.length - 1) * width;
            const y = yMax ? height - v / yMax * height : height;
            return `${x.toFixed(1)},${y.toFixed(1)}`;
        }).join(' ');
    const dollars = cents => (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return { compound, mortgagePayment, amortize, polyline, dollars };
}();
if (typeof module !== 'undefined') module.exports = Finance;
