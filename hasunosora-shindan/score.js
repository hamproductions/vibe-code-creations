const WEIGHTS = { axis: 1.1, family: 1.6, type: 3.6 };
const SPAN = { x: 19, y: 14 };
const SPREAD = .75;
const BIAS = { fresh: .15, orig: .1 };
const PLOT = { x: 598, y: 450, rx: 470, ry: 380 };
const MIN_ANSWERED = 5;
const maxPoints = (id, skipped) => QUESTIONS.reduce((sum, q, i) =>
  skipped.has(i) ? sum : sum + Math.max(0, ...q.options.map(a => a.t[id] || 0)), 0) || 1;

const spread = v => Math.sign(v) * Math.min(1, Math.abs(v)) ** SPREAD;

function score(answers) {
  let x = 0, y = 0;
  const f = {}, t = {};
  const picked = answers.map((choice, i) => optionAt(i, choice));
  const skipped = new Set(answers.flatMap((choice, i) => choice === SKIP ? [i] : []));
  const share = Math.max(1, QUESTIONS.length - skipped.size) / QUESTIONS.length;
  picked.forEach(a => {
    x += a.x;
    y += a.y;
    for (const k in a.f) f[k] = (f[k] || 0) + a.f[k];
    for (const k in a.t) t[k] = (t[k] || 0) + a.t[k];
  });
  x = spread(x / (SPAN.x * share));
  y = spread(y / (SPAN.y * share));
  const total = Object.values(f).reduce((s, v) => s + v, 0) || 1;
  const ranked = TYPES.map((type, i) => {
    const dx = x - (type.c[0] - PLOT.x) / PLOT.rx;
    const dy = y - (PLOT.y - type.c[1]) / PLOT.ry;
    return { i, s: WEIGHTS.family * (f[type.f] || 0) / total + WEIGHTS.type * (t[type.id] || 0) / maxPoints(type.id, skipped) - WEIGHTS.axis * (dx * dx + dy * dy) + (BIAS[type.id] || 0) };
  }).sort((a, b) => b.s - a.s);
  const best = TYPES[ranked[0].i];
  const reasons = picked
    .map((a, q) => ({ q, a, weight: (a.t[best.id] || 0) + .25 * (a.f[best.f] || 0) }))
    .filter(r => r.a.t[best.id] > 0)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 3);
  return { x, y, enough: answers.length - skipped.size >= MIN_ANSWERED, best: ranked[0].i, next: ranked[1].i, order: ranked.map(r => r.i), reasons };
}
