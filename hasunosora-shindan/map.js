const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const textWidth = (text, size) => [...text].reduce((w, c) => w + (c.charCodeAt(0) > 255 ? 1 : .6), 0) * size;

function axisBox(x, y, text, size) {
  const width = textWidth(text, size) + 26;
  const left = Math.max(4, Math.min(1195 - width, x - width / 2));
  return `<rect x="${left}" y="${y - size * .8}" width="${width}" height="${size * 1.6}" rx="12" fill="#000" stroke="#fff" stroke-width="4"/><text x="${left + width / 2}" y="${y}" dy=".36em" font-size="${size}">${text}</text>`;
}

const splits = words => words.length < 2 ? [[words.join('')]] : words.flatMap((_, i) =>
  i + 1 === words.length ? [[words.join('').trim()]] : splits(words.slice(i + 1)).map(rest => [words.slice(0, i + 1).join('').trim(), ...rest]));

function fits(lines, size, rx, ry) {
  return lines.every((line, n) => {
    const edge = (Math.abs(n - (lines.length - 1) / 2) + .4) * size * 1.15;
    return edge < ry && textWidth(line, size) / 2 < rx * Math.sqrt(1 - (edge / ry) ** 2) * .97;
  });
}

function narrowLabel(lines, lang, [cx, cy, rx, ry]) {
  const layouts = lang === 'ja' ? [lines] : splits(lines.join(' ').split(/(?<=[ -])/)).filter(l => l.length < 4);
  let size = lang === 'ja' ? 34 : 32;
  let best;
  while (!(best = layouts.find(l => fits(l, size, rx, ry))) && size > 20) size--;
  return labelLines(best || lines, cx, cy, size, 1.15);
}

const labelLines = (lines, cx, cy, size, leading) => lines.map((line, n) =>
  `<text x="${cx}" y="${cy + (n - (lines.length - 1) / 2) * size * leading}" dy=".36em" font-size="${size}">${line}</text>`).join('');

const rawPoint = r => [PLOT.x + r.x * PLOT.rx, PLOT.y - r.y * PLOT.ry];

function finalPoint(r) {
  const [cx, cy, rx, ry] = TYPES[r.best].c;
  const [x, y] = rawPoint(r);
  const dx = (x - cx) / rx, dy = (y - cy) / ry;
  const length = Math.hypot(dx, dy) || 1;
  return [cx + dx / length * rx * .86, cy + dy / length * ry * .86];
}

function journey(answers) {
  return answers.reduce((points, _, i) => {
    const r = score(answers.slice(0, i + 1));
    return [...points, i + 1 === QUESTIONS.length && r.enough ? finalPoint(r) : rawPoint(r)];
  }, [[PLOT.x, PLOT.y]]);
}

const isDimmed = (i, { picked, family }) =>
  picked != null ? picked !== i : family ? TYPES[i].f !== family : false;

function mapSvg({ lang, answers, mine, interactive, picked, family, step, fixed }) {
  const u = UI[lang];
  const only = (kind, content) => !fixed ? `<g class="${kind}">${content}</g>` : kind === fixed ? content : '';
  const defs = Object.entries(FAMILIES).map(([k, { color }]) => `<radialGradient id="g-${k}"><stop offset="0" stop-color="${color}" stop-opacity=".2"/><stop offset=".65" stop-color="${color}" stop-opacity=".32"/><stop offset="1" stop-color="${color}" stop-opacity=".75"/></radialGradient>`).join('');
  const size = lang === 'ja' ? 26 : 21;
  const circles = TYPES.map((t, i) => {
    const [cx, cy, rx, ry] = t.c;
    const strong = mine === i || picked === i;
    const control = interactive
      ? ` role="button" tabindex="${(picked ?? mine ?? 0) === i ? 0 : -1}" aria-pressed="${picked === i}" aria-label="${esc(`${t[lang][0]}${mine === i ? ` (${u.mine})` : ''}`)}"`
      : '';
    return `<g class="type" data-node="${i}"${control}${isDimmed(i, { picked, family }) ? ' opacity=".28"' : ''}>
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#g-${t.f})" stroke="${strong ? '#fff' : FAMILIES[t.f].color}" stroke-width="${strong ? 9 : 3}"/></g>`;
  }).join('');
  const labels = TYPES.map((t, i) => {
    const lines = t[lang][1];
    const [cx, cy] = t.c;
    return `<g data-label="${i}"${isDimmed(i, { picked, family }) ? ' opacity=".45"' : ''}>${only('wide', labelLines(lines, cx, cy, size, 1.25))}${only('narrow', narrowLabel(lines, lang, t.c))}</g>`;
  }).join('');
  const axes = (names, s) => axisBox(PLOT.x, 36, names[0], s) + axisBox(PLOT.x, 866, names[1], s) + axisBox(0, PLOT.y, names[2], s) + axisBox(1199, PLOT.y, names[3], s);
  let you = '';
  if (answers) {
    const points = journey(answers).slice(0, (step ?? answers.length) + 1);
    const [px, py] = points.at(-1);
    you = `<polyline class="trail" points="${points.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round" opacity=".8"/>
      ${points.slice(0, -1).map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="#fff"/>`).join('')}
      <g class="you" style="transform: translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)"${fixed ? ` transform="translate(${px.toFixed(1)} ${py.toFixed(1)})"` : ''}>
      <circle r="24" fill="none" stroke="#000" stroke-width="14"/><circle r="24" fill="none" stroke="#fff" stroke-width="7"/><circle r="10" fill="#fff" stroke="#000" stroke-width="4"/></g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1199 902" ${interactive ? 'role="group"' : 'role="img"'} aria-label="${esc(u.mapLabel + (mine != null ? ` ${u.mapYou(TYPES[mine][lang][0])}` : ''))}">
    <defs>${defs}</defs>
    <rect x="94" y="57" width="1010" height="802" fill="#000" stroke="#fff" stroke-width="3"/>
    <path d="M598 74V838M218 450H986" stroke="#fff" stroke-width="3" fill="none"/>
    <path d="M598 70l-12 24h24zM598 842l-12-24h24zM208 450l24-12v24zM996 450l-24-12v24z" fill="#fff"/>
    ${circles}
    <g pointer-events="none" fill="#fff" text-anchor="middle">
      <path d="M362 290C300 370 225 470 210 575S215 735 252 772M925 425C962 505 965 580 940 642" stroke="#fff" stroke-width="3" stroke-dasharray="12 10" fill="none"/>
      ${you}
      <g paint-order="stroke" stroke="#000" stroke-width="5" stroke-linejoin="round">${labels}</g>
      ${only('wide', axes(u.axes, 30))}${only('narrow', axes(u.short, lang === 'ja' ? 40 : 38))}
    </g>
  </svg>`;
}
