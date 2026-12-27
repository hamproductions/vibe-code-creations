const CARD = { width: 1200, height: 1500, margin: 70 };

function wrapText(text, size, width) {
  const units = lang === 'ja' ? [...text] : text.split(/(?<= )/);
  return units.reduce((lines, unit) => {
    const last = lines.at(-1);
    const overflow = textWidth(last + unit.trimEnd(), size) > width;
    return overflow && !'、。」）'.includes(unit) ? [...lines, unit] : [...lines.slice(0, -1), last + unit];
  }, ['']).map(line => line.trim());
}

function cardSvg(answers) {
  const u = UI[lang];
  const { best, next } = score(answers);
  const type = TYPES[best];
  const [name, , description] = type[lang];
  const room = CARD.width - CARD.margin * 2;
  const nameSize = Math.min(86, room * .96 / textWidth(name, 1));
  const lines = (text, size, y, attrs) => {
    const rows = wrapText(text, size, room);
    return { end: y + rows.length * size * 1.5, svg: rows.map((row, i) => `<text x="${CARD.margin}" y="${y + i * size * 1.5}" font-size="${size}" ${attrs}>${esc(row)}</text>`).join('') };
  };
  const body = lines(description, 36, 300, 'fill="#fff" font-weight="700"');
  const map = mapSvg({ lang, answers, mine: best, fixed: 'wide' }).replace('<svg ', `<svg x="${CARD.margin}" y="${body.end + 70 + (640 - body.end) * .2}" width="${room}" height="${room * 902 / 1199}" `);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD.width}" height="${CARD.height}" viewBox="0 0 ${CARD.width} ${CARD.height}" font-family="${getComputedStyle(document.body).fontFamily.replace(/"/g, "'")}" font-weight="800">
    <rect width="100%" height="100%" fill="#000"/>
    <text x="${CARD.margin}" y="100" font-size="32" fill="#fff">${esc(u.title)}</text>
    <text x="${CARD.margin}" y="215" font-size="${nameSize}" fill="${FAMILIES[type.f].color}">${esc(name)}</text>
    ${body.svg}
    <text x="${CARD.margin}" y="${body.end + 6}" font-size="28" fill="${FAMILIES[TYPES[next].f].color}">${esc(`${u.runner}${u.colon}${TYPES[next][lang][0]}`)}</text>
    ${map}
    <text x="${CARD.margin}" y="1440" font-size="24" fill="#c3c3cc">${esc(u.cardCredit)}</text>
  </svg>`;
}

async function cardBlob(answers) {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cardSvg(answers))}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = CARD.width;
  canvas.height = CARD.height;
  canvas.getContext('2d').drawImage(image, 0, 0);
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Empty image')), 'image/png'));
}

const isAppleTouch = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

async function saveCard(answers) {
  const blob = await cardBlob(answers);
  const name = `hasunosora-${TYPES[score(answers).best].id}.png`;
  const file = new File([blob], name, { type: blob.type });
  if (isAppleTouch && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] });
    return false;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}
