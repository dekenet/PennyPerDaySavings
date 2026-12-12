var PennyPerDaySavings = function(){
    const F = typeof Finance !== 'undefined' ? Finance : require('../../../public/javascripts/finance.js');
    const PERIODS_PER_YEAR = { day: 365, week: 52 };
    const DEFAULT_PLAN = { start: 1, step: 1, days: 365 }; // cents; period n saves start + step*(n-1)
    const PRESETS = {
        penny: { start: 1, step: 1, days: 365, period: 'day' },
        week52: { start: 100, step: 100, days: 52, period: 'week' },
        week52reverse: { start: 5200, step: -100, days: 52, period: 'week' }
    };
    const toDollars = F.dollars;
    const int = (v, min, max, fallback) => {
        const n = parseInt(v);
        return Number.isNaN(n) ? fallback : Math.min(max, Math.max(min, n));
    };
    // A negative step ends the plan before an amount would drop below zero.
    const normalize = (p = {}) => {
        const start = int(p.start, 0, 1e7, DEFAULT_PLAN.start);
        const step = int(p.step, -1e7, 1e7, DEFAULT_PLAN.step);
        let days = int(p.days, 1, 3650, DEFAULT_PLAN.days);
        if (step < 0) days = Math.min(days, Math.floor(start / -step) + 1);
        const rate = Math.min(100, Math.max(0, parseFloat(p.rate) || 0));
        return { start, step, days, period: p.period === 'week' ? 'week' : 'day', rate };
    };
    const clampDay = (plan, day) => int(day, 1, plan.days, 1);
    const amountOnDay = (plan, day) => plan.start + plan.step * (day - 1);
    const ratePerPeriod = plan => plan.rate / 100 / PERIODS_PER_YEAR[plan.period];
    // Cumulative cents at the end of each period (including interest), index 0 = period 1.
    const schedule = plan => F.compound(Array.from({ length: plan.days }, (_, i) => amountOnDay(plan, i + 1)), ratePerPeriod(plan));
    // Without interest this is the arithmetic series n*start + step*n(n-1)/2; with interest it comes from the schedule.
    const totalByDay = (plan, day) =>
        plan.rate ? schedule({ ...plan, days: day })[day - 1] : day * plan.start + plan.step * day * (day - 1) / 2;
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
    const yMaxFor = (plan, targetCents) => Math.max(totalByDay(plan, plan.days), targetCents || 0);
    const curvePoints = (plan, width, height, targetCents) =>
        F.polyline(schedule(plan), width, height, yMaxFor(plan, targetCents));
    const marker = (plan, day, width, height, targetCents) => {
        const d = clampDay(plan, day);
        const yMax = yMaxFor(plan, targetCents);
        const x = plan.days === 1 ? 0 : (d - 1) / (plan.days - 1) * width;
        const y = yMax ? height - totalByDay(plan, d) / yMax * height : height;
        return { x: +x.toFixed(1), y: +y.toFixed(1) };
    };
    // Y position of the target line, or null when there is no target.
    const targetY = (plan, targetCents, height) =>
        targetCents > 0 ? +(height - targetCents / yMaxFor(plan, targetCents) * height).toFixed(1) : null;

    if (typeof document !== 'undefined') {
        const W = 600, H = 300;
        const el = id => document.getElementById(id);
        const field = name => document.getElementsByName(name)[0];
        const cents = name => Math.round(parseFloat(field(name).value) * 100) || 0;
        const read = () => {
            const plan = normalize({ start: cents('start'), step: cents('step'), days: field('days').value, period: field('period').value, rate: field('rate').value });
            return { plan, target: cents('target'), day: field('day').value };
        };
        const applyPreset = key => {
            const p = PRESETS[key];
            if (!p) return;
            field('start').value = p.start / 100;
            field('step').value = p.step / 100;
            field('days').value = p.days;
            field('period').value = p.period;
            field('rate').value = 0;
            field('day').value = p.days;
        };
        var calculate = () => {
            const { plan, target, day } = read();
            const s = summary(plan, day);
            const m = marker(plan, day, W, H, target);
            const hit = dayReachingTarget(plan, target);
            const ty = targetY(plan, target, H);
            el('ppd-today').textContent = s.today;
            el('ppd-total').textContent = s.total;
            el('ppd-ymax').textContent = '$' + F.dollars(yMaxFor(plan, target));
            el('ppd-xend').textContent = `${plan.period} ${plan.days}`;
            const unit = plan.period;
            el('ppd-goal').classList.toggle('warn', !!target && !hit);
            el('ppd-goal').textContent = !target ? '' : hit ? `Goal reached on ${unit} ${hit}.` : 'Goal not reached with this plan.';
            document.querySelectorAll('.ppd-unit').forEach(e => { e.textContent = unit; });
            el('ppd-curve').setAttribute('points', curvePoints(plan, W, H, target));
            el('ppd-marker').setAttribute('cx', m.x);
            el('ppd-marker').setAttribute('cy', m.y);
            el('ppd-target').setAttribute('visibility', ty === null ? 'hidden' : 'visible');
            if (ty !== null) { el('ppd-target').setAttribute('y1', ty); el('ppd-target').setAttribute('y2', ty); }
            field('day').max = plan.days;
        };
        field('plan').addEventListener('change', () => { applyPreset(field('plan').value); calculate(); });
        document.forms['penny-per-day'].addEventListener('input', e => {
            if (e.target.name !== 'plan' && e.target.name !== 'day' && e.target.name !== 'target' && e.target.name !== 'rate') field('plan').value = 'custom';
            calculate();
        });
        applyPreset('penny');
        calculate();
    }
    return { DEFAULT_PLAN, PRESETS, normalize, amountOnDay, totalByDay, schedule, dayReachingTarget, summary, curvePoints, marker, targetY };
}();
if (typeof module !== 'undefined') module.exports = PennyPerDaySavings;
