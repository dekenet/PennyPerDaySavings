var PennyPerDaySavings = function(){
    const toDollars = cents => (cents / 100).toFixed(2);
    // Day n saves n cents, so the total is the triangular number n(n+1)/2.
    const savings = input => {
        const day = Math.min(365, Math.max(1, parseInt(input) || 1));
        return { today: toDollars(day), total: toDollars(day * (day + 1) / 2) };
    };
    if (typeof document !== 'undefined') {
        const _day = document.getElementsByName('day')[0];
        const _today = document.getElementsByName('today')[0];
        const _total = document.getElementsByName('total')[0];
        var calculate = () => {
            const s = savings(_day.value);
            _today.textContent = s.today;
            _total.textContent = s.total;
        };
        _day.addEventListener('input', calculate);
        calculate();
    }
    return { savings };
}();
if (typeof module !== 'undefined') module.exports = PennyPerDaySavings;
