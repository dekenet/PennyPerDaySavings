var PennyPerDaySavings = function(){
    const DEFAULT_PLAN = { start: 1, step: 1, days: 365 }; // cents; day n saves start + step*(n-1)
    const toDollars = cents => (cents / 100).toFixed(2);
    const int = (v, min, max, fallback) => {
        const n = parseInt(v);
        return Number.isNaN(n) ? fallback : Math.min(max, Math.max(min, n));
    };
    const normalize = (p = {}) => ({
        start: int(p.start, 0, 1e6, DEFAULT_PLAN.start),
        step: int(p.step, 0, 1e6, DEFAULT_PLAN.step),
        days: int(p.days, 1, 3650, DEFAULT_PLAN.days)
    });
    const clampDay = (plan, day) => int(day, 1, plan.days, 1);
    const amountOnDay = (plan, day) => plan.start + plan.step * (day - 1);
    // Sum of an arithmetic series: n*start + step*n(n-1)/2.
    const totalByDay = (plan, day) => day * plan.start + plan.step * day * (day - 1) / 2;
    // Cumulative cents at the end of each day, index 0 = day 1.
    const schedule = plan => Array.from({ length: plan.days }, (_, i) => totalByDay(plan, i + 1));
    // First day the cumulative total reaches targetCents, or null if the plan never gets there.
    const dayReachingTarget = (plan, targetCents) => {
        if (!(targetCents > 0)) return null;
        const i = schedule(plan).findIndex(t => t >= targetCents);
        return i === -1 ? null : i + 1;
    };
    const summary = (plan, day) => {
        const d = clampDay(plan, day);
        return { today: toDollars(amountOnDay(plan, d)), total: toDollars(totalByDay(plan, d)) };
    };
    // Scale chart points into a width x height box (y grows downward); yMax is the top of the chart.
    const scale = (plan, yMax) => (day, width, height) => {
        const x = plan.days === 1 ? 0 : (day - 1) / (plan.days - 1) * width;
        const y = yMax ? height - totalByDay(plan, day) / yMax * height : height;
        return [+x.toFixed(1), +y.toFixed(1)];
    };
    const yMaxFor = (plan, targetCents) => Math.max(totalByDay(plan, plan.days), targetCents || 0);
    const curvePoints = (plan, width, height, targetCents) => {
        const pos = scale(plan, yMaxFor(plan, targetCents));
        return Array.from({ length: plan.days }, (_, i) => pos(i + 1, width, height).join(',')).join(' ');
    };
    const marker = (plan, day, width, height, targetCents) => {
        const [x, y] = scale(plan, yMaxFor(plan, targetCents))(clampDay(plan, day), width, height);
        return { x, y };
    };
    // Y position of the target line, or null when there is no target.
    const targetY = (plan, targetCents, height) =>
        targetCents > 0 ? +(height - targetCents / yMaxFor(plan, targetCents) * height).toFixed(1) : null;

    if (typeof document !== 'undefined') {
        const W = 600, H = 300;
        const el = id => document.getElementById(id);
        const field = name => document.getElementsByName(name)[0];
        const read = () => {
            const plan = normalize({ start: field('start').value, step: field('step').value, days: field('days').value });
            const target = Math.round(parseFloat(field('target').value) * 100) || 0;
            return { plan, target, day: field('day').value };
        };
        var calculate = () => {
            const { plan, target, day } = read();
            const s = summary(plan, day);
            const m = marker(plan, day, W, H, target);
            const hit = dayReachingTarget(plan, target);
            const ty = targetY(plan, target, H);
            el('ppd-today').textContent = s.today;
            el('ppd-total').textContent = s.total;
            el('ppd-goal').textContent = !target ? '' : hit ? `Goal reached on day ${hit}.` : 'Goal not reached with this plan.';
            el('ppd-curve').setAttribute('points', curvePoints(plan, W, H, target));
            el('ppd-marker').setAttribute('cx', m.x);
            el('ppd-marker').setAttribute('cy', m.y);
            el('ppd-target').setAttribute('visibility', ty === null ? 'hidden' : 'visible');
            if (ty !== null) { el('ppd-target').setAttribute('y1', ty); el('ppd-target').setAttribute('y2', ty); }
            field('day').max = plan.days;
        };
        document.forms['penny-per-day'].addEventListener('input', calculate);
        calculate();
    }
    return { DEFAULT_PLAN, normalize, amountOnDay, totalByDay, schedule, dayReachingTarget, summary, curvePoints, marker, targetY };
}();
if (typeof module !== 'undefined') module.exports = PennyPerDaySavings;
