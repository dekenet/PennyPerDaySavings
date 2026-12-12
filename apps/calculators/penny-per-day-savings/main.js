var PennyPerDaySavings = function(){
    const DAYS = 365;
    const toDollars = cents => (cents / 100).toFixed(2);
    const clampDay = input => Math.min(DAYS, Math.max(1, parseInt(input) || 1));
    // Day n saves n cents, so the total is the triangular number n(n+1)/2.
    const savings = input => {
        const day = clampDay(input);
        return { today: toDollars(day), total: toDollars(day * (day + 1) / 2) };
    };
    // Cumulative cents saved at the end of each day, index 0 = day 1.
    const schedule = () => Array.from({ length: DAYS }, (_, i) => (i + 1) * (i + 2) / 2);
    const xy = (day, width, height) => {
        const totals = schedule();
        return [(day - 1) / (DAYS - 1) * width, height - totals[day - 1] / totals[DAYS - 1] * height];
    };
    // SVG polyline points scaled into a width x height box (y grows downward).
    const curvePoints = (width, height) =>
        Array.from({ length: DAYS }, (_, i) => xy(i + 1, width, height).map(v => v.toFixed(1)).join(',')).join(' ');
    const marker = (input, width, height) => {
        const [x, y] = xy(clampDay(input), width, height);
        return { x: +x.toFixed(1), y: +y.toFixed(1) };
    };
    if (typeof document !== 'undefined') {
        const W = 600, H = 300;
        const _day = document.getElementsByName('day')[0];
        const _today = document.getElementsByName('today')[0];
        const _total = document.getElementsByName('total')[0];
        const _curve = document.getElementById('ppd-curve');
        const _marker = document.getElementById('ppd-marker');
        _curve.setAttribute('points', curvePoints(W, H));
        var calculate = () => {
            const s = savings(_day.value);
            const m = marker(_day.value, W, H);
            _today.textContent = s.today;
            _total.textContent = s.total;
            _marker.setAttribute('cx', m.x);
            _marker.setAttribute('cy', m.y);
        };
        _day.addEventListener('input', calculate);
        calculate();
    }
    return { savings, schedule, curvePoints, marker };
}();
if (typeof module !== 'undefined') module.exports = PennyPerDaySavings;
