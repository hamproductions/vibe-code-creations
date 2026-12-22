const SOURCE = 'https://x.com/oyatsu_jaku/status/2134676060818313629';
const app = document.getElementById('app');
const stored = (() => { try { return localStorage.getItem('hasu-lang'); } catch { return null; } })();
let lang = UI[stored] ? stored : (navigator.language || '').startsWith('ja') ? 'ja' : 'en';
const openTypes = new Set();
const view = { picked: null, family: null, step: null };

function readAnswers() {
  const m = location.hash.match(/^#b=(\d*)$/);
  if (!m) return null;
  const out = [];
  for (const [i, ch] of [...m[1]].entries()) {
    if (!QUESTIONS[i] || !optionAt(i, +ch)) break;
    out.push(+ch);
  }
  return out;
}

const resetView = () => Object.assign(view, { picked: null, family: null, step: null });
const isFinished = answers => answers?.length === QUESTIONS.length;
const isResult = answers => isFinished(answers) && score(answers).enough;

function go(answers) {
  history.pushState({ app: true }, '', answers ? `#b=${answers.join('')}` : location.pathname + location.search);
  resetView();
  render(true);
}

function goBack(answers) {
  if (history.state?.app) return history.back();
  history.replaceState(null, '', `#b=${answers.slice(0, -1).join('')}`);
  resetView();
  render(true);
}

function stepText(answers) {
  const u = UI[lang];
  const step = view.step ?? answers.length;
  if (!step) return u.stepStart;
  return `Q${step} ${QUESTIONS[step - 1][lang]} ${u.quote(optionAt(step - 1, answers[step - 1])[lang])}`;
}

function panel(answers) {
  const u = UI[lang];
  if (view.picked == null) return `<p class="note">${view.family ? FAMILIES[view.family][lang][1] : u.mapHint}</p>`;
  const t = TYPES[view.picked];
  const rank = isResult(answers) ? `<p class="note">${u.rank(score(answers).order.indexOf(view.picked) + 1)}</p>` : '';
  return `<div class="${t.f}"><h3 class="family"><span class="dot">${view.picked + 1}</span>${t[lang][0]}</h3><p>${t[lang][2]}</p>${rank}</div>`;
}

function figure(answers) {
  const u = UI[lang];
  const quiz = answers && !isFinished(answers);
  const mine = isResult(answers) ? score(answers).best : undefined;
  const svg = mapSvg({ lang, answers, mine, interactive: !quiz, ...view });
  if (quiz) return `<figure class="map">${svg}<figcaption>${u.caption}</figcaption></figure>`;
  const filters = Object.entries(FAMILIES).map(([key, fam]) =>
    `<button type="button" class="chip ${key}" data-family="${key}" aria-pressed="${view.family === key}">${fam[lang][0]}</button>`).join('');
  const scrub = answers ? `<div class="scrub"><label for="step">${u.scrub}</label><input type="range" id="step" min="0" max="${QUESTIONS.length}" value="${view.step ?? QUESTIONS.length}"><p id="step-text" class="note">${stepText(answers)}</p></div>` : '';
  const key = TYPES.map((t, i) => `<li class="${t.f}"${mine === i ? ' data-mine' : ''}><span class="dot">${i + 1}</span>${t[lang][0]}</li>`).join('');
  return `<figure class="map"><div id="map-svg">${svg}</div><ol class="key narrow" aria-hidden="true">${key}</ol><figcaption>${u.caption}</figcaption>
    <div class="panel" id="panel" aria-live="polite">${panel(answers)}</div>${scrub}
    <div class="chips" role="group" aria-label="${u.filter}">${filters}</div></figure>`;
}

function refreshMap(focusNode) {
  const answers = readAnswers();
  const mine = isResult(answers) ? score(answers).best : undefined;
  const from = app.querySelector('.you')?.style.transform;
  document.getElementById('map-svg').innerHTML = mapSvg({ lang, answers, mine, interactive: true, ...view });
  document.getElementById('panel').innerHTML = panel(answers);
  app.querySelectorAll('[data-family]').forEach(b => b.setAttribute('aria-pressed', b.dataset.family === view.family));
  const text = document.getElementById('step-text');
  if (text) {
    text.textContent = stepText(answers);
    document.getElementById('step').setAttribute('aria-valuetext', text.textContent);
  }
  animatePoint(from);
  if (focusNode != null) app.querySelector(`[data-node="${focusNode}"]`).focus({ preventScroll: true });
}

function pick(i, keepFocus) {
  view.picked = view.picked === i ? null : i;
  view.family = null;
  refreshMap(keepFocus ? i : null);
}

function browse(mine) {
  const u = UI[lang];
  const groups = Object.entries(FAMILIES).map(([key, fam]) => {
    const items = TYPES.map((t, i) => [t, i]).filter(([t]) => t.f === key).map(([t, i]) => `
      <details data-type="${t.id}"${openTypes.has(t.id) ? ' open' : ''}>
        <summary><span class="dot">${i + 1}</span>${t[lang][0]}${mine === i ? `<span class="tag">${u.mine}</span>` : ''}</summary>
        <div><p>${t[lang][2]}</p><p>${t[lang][3]}</p></div>
      </details>`).join('');
    return `<section class="group ${key}"><h3 class="family">${fam[lang][0]}</h3><p>${fam[lang][1]}</p>${items}</section>`;
  }).join('');
  return `<section class="browse"><h2>${u.all}</h2><div class="groups">${groups}</div></section>`;
}

function startView() {
  const u = UI[lang];
  return `<div class="split">
    <div class="stack">
      <h1 tabindex="-1">${u.headline}</h1>
      <p class="lead">${u.lead}</p>
      <button type="button" class="btn primary" data-act="start">${u.start}</button>
      <p class="note">${u.unofficial}</p>
    </div>
    ${figure()}
  </div>${browse()}`;
}

function quizView(answers) {
  const u = UI[lang];
  const n = answers.length;
  const q = QUESTIONS[n];
  return `<div class="quiz">
    ${figure(answers)}
    <div class="stack">
      <div class="progress"><span>${u.progress(n + 1)}</span><progress max="${QUESTIONS.length}" value="${n}" aria-label="${u.progress(n + 1)}"></progress></div>
      <h1 class="question" tabindex="-1">${q[lang]}</h1>
      <div class="options">${q.options.map((a, i) => `<button type="button" class="btn" data-choice="${i}">${a[lang]}</button>`).join('')}<button type="button" class="btn skip" data-choice="${SKIP}">${SKIPPED[lang]}</button></div>
      <button type="button" class="btn" data-act="${n ? 'back' : 'home'}">${n ? u.back : u.quit}</button>
    </div>
  </div>`;
}

function shareText(r) {
  const url = location.protocol.startsWith('http') ? location.href : '';
  return { text: UI[lang].resultText(TYPES[r.best], TYPES[r.next]), url };
}

function resultView(answers) {
  const u = UI[lang];
  const r = score(answers);
  const t = TYPES[r.best];
  const next = TYPES[r.next];
  const { text, url } = shareText(r);
  const intent = `https://x.com/intent/post?text=${encodeURIComponent(text)}${url ? `&url=${encodeURIComponent(url)}` : ''}`;
  const reasons = r.reasons.map(({ q, a }) => `<li><span>${QUESTIONS[q][lang]}</span><strong>${a[lang]}</strong></li>`).join('');
  return `<div class="split result">
    <div class="stack ${t.f}">
      <p class="family">${u.your}${u.colon}${FAMILIES[t.f][lang][0]}</p>
      <h1 class="typename" tabindex="-1">${lang === 'ja' ? t.ja[1].map(line => `<span>${line}</span>`).join('') : t.en[0]}</h1>
      <p class="typedesc">${t[lang][2]}</p>
      <p class="reading">${t[lang][3]}</p>
      ${reasons ? `<section class="reasons"><h2>${u.reasons}</h2><ul>${reasons}</ul></section>` : ''}
      <div class="runner ${next.f}">
        <h2 class="family">${u.runner}${u.colon}${next[lang][0]}</h2>
        <p>${next[lang][2]}</p>
        <p class="note">${u.runnerNote}</p>
      </div>
      <div class="actions">
        <button type="button" class="btn primary" data-act="save">${u.save}</button>
        <a class="btn" href="${esc(intent)}" target="_blank" rel="noopener">${u.share}</a>
        <button type="button" class="btn" data-act="copy">${u.copy}</button>
        <button type="button" class="btn" data-act="back">${u.back}</button>
        <button type="button" class="btn" data-act="retake">${u.retake}</button>
      </div>
      <p class="status" role="status"></p>
    </div>
    ${figure(answers)}
  </div>${browse(r.best)}`;
}

function offMapView(answers) {
  const u = UI[lang];
  return `<div class="split result">
    <div class="stack">
      <h1 class="typename" tabindex="-1">${u.offMap}</h1>
      <p class="typedesc">${u.offMapText}</p>
      <p class="reading">${u.offMapHint}</p>
      <div class="actions">
        <button type="button" class="btn primary" data-act="retake">${u.retake}</button>
        <button type="button" class="btn" data-act="back">${u.back}</button>
      </div>
    </div>
    ${figure(answers)}
  </div>${browse()}`;
}

function render(moveFocus) {
  const u = UI[lang];
  const answers = readAnswers();
  document.documentElement.lang = lang;
  document.title = u.title;
  document.getElementById('brand').textContent = u.title;
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === lang));
  app.innerHTML = !answers ? startView() : !isFinished(answers) ? quizView(answers) : isResult(answers) ? resultView(answers) : offMapView(answers);
  document.getElementById('foot').innerHTML = `<p><a href="${SOURCE}" target="_blank" rel="noopener">${u.source}</a></p><p>${u.unofficial}</p><ul>${u.caveats.map(c => `<li>${c}</li>`).join('')}</ul>`;
  if (moveFocus) {
    window.scrollTo(0, 0);
    app.querySelector('h1').focus({ preventScroll: true });
  }
}

function animatePoint(from) {
  const dot = app.querySelector('.you');
  if (!dot || !from) return;
  const to = dot.style.transform;
  dot.style.transition = 'none';
  dot.style.transform = from;
  dot.getBoundingClientRect();
  dot.style.transition = '';
  dot.style.transform = to;
}

async function copyResult() {
  const { text, url } = shareText(score(readAnswers()));
  const full = url ? `${text}\n${url}` : text;
  const status = app.querySelector('.status');
  try {
    await navigator.clipboard.writeText(full);
    status.textContent = UI[lang].copied;
  } catch {
    status.textContent = UI[lang].copyFail;
    let box = app.querySelector('textarea');
    if (!box) {
      box = document.createElement('textarea');
      box.readOnly = true;
      box.setAttribute('aria-label', UI[lang].copy);
      status.after(box);
    }
    box.value = full;
    box.select();
  }
}

async function saveResult() {
  const status = app.querySelector('.status');
  try {
    await saveCard(readAnswers());
    status.textContent = UI[lang].saved;
  } catch {
    status.textContent = UI[lang].saveFail;
  }
}

const ACTIONS = {
  start: () => go([]),
  retake: () => { openTypes.clear(); go([]); },
  home: () => go(null),
  back: () => goBack(readAnswers()),
  copy: copyResult,
  save: saveResult
};

document.addEventListener('click', e => {
  const node = e.target.closest('.type[role="button"]');
  if (node) return pick(+node.dataset.node, true);
  const button = e.target.closest('button');
  if (!button) return;
  const { lang: nextLang, choice, family, act } = button.dataset;
  if (nextLang) {
    lang = nextLang;
    try { localStorage.setItem('hasu-lang', lang); } catch {}
    render(false);
  } else if (family) {
    view.family = view.family === family ? null : family;
    view.picked = null;
    refreshMap();
  } else if (choice != null) {
    if (e.detail > 1) return;
    const from = app.querySelector('.you')?.style.transform;
    go([...readAnswers(), +choice]);
    animatePoint(from);
  } else ACTIONS[act]?.();
});

app.addEventListener('keydown', e => {
  const node = e.target.closest('.type[role="button"]');
  if (!node) return;
  const i = +node.dataset.node;
  const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (move) {
    e.preventDefault();
    view.picked = (i + move + TYPES.length) % TYPES.length;
    view.family = null;
    refreshMap(view.picked);
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    pick(i, true);
  } else if (e.key === 'Escape' && view.picked != null) pick(view.picked, true);
});

app.addEventListener('input', e => {
  if (e.target.id !== 'step') return;
  view.step = +e.target.value;
  refreshMap();
});

app.addEventListener('toggle', e => {
  const id = e.target.dataset?.type;
  if (id) openTypes[e.target.open ? 'add' : 'delete'](id);
}, true);

addEventListener('popstate', () => {
  const from = app.querySelector('.you')?.style.transform;
  resetView();
  render(true);
  animatePoint(from);
});

render(false);
