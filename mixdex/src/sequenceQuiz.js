import { esc, mixName, rowsOf, tokHtml, tokText, kanaKey } from './ui.js';
import { t, getLang } from './i18n.js';
import { store } from './state.js';

function phrase(token, reading, settings, cls, choices) {
  const label = tokText(token, reading, settings).a;
  if (getLang() === 'ja' && reading && choices.some(choice => choice.token === token && choice.reading !== reading)) {
    const kana = kanaKey(reading);
    return { label: `${label} (${kana})`, html: `<span class="${cls}"><span class="a"><ruby>${esc(label)}<rt>${esc(kana)}</rt></ruby></span></span>` };
  }
  return { label, html: tokHtml(token, reading, settings, cls) };
}

function chant(mix, count, choices) {
  const settings = store.get().settings;
  return rowsOf(mix.sequence.length, mix.layout).filter(stanza => stanza.some(row => row.some(i => i <= count))).map(stanza => `<div class="stanza">${stanza.filter(row => row.some(i => i <= count)).map(row => `<div class="line">${row.filter(i => i <= count).map(i => i < count ? phrase(mix.sequence[i], mix.reading[i], settings, 'chant-word', choices).html : '<span class="sequence-gap" aria-hidden="true">·</span>').join('')}</div>`).join('')}</div>`).join('');
}

function bank(choices, next, reading, hint, wrong) {
  const settings = store.get().settings;
  return `<div class="sequence-bank" role="group" aria-label="${t('wordBank')}">${choices.map((choice, i) => {
    const { label, html } = phrase(choice.token, choice.reading, settings, 'tok sequence-choice-token', choices);
    return `<button class="sequence-choice ${next === choice.token && (reading || '') === choice.reading && hint ? 'hint' : ''} ${wrong === i ? 'wrong' : ''}" data-act="sequence-pick" data-v="${i}" aria-label="${esc(t('selectChantPhrase', { phrase: label }))}" ${wrong === i ? 'aria-invalid="true"' : ''}>${html}</button>`;
  }).join('')}</div>`;
}

export function sequenceQuizMarkup(session) {
  const { mix, index, choices, hint, wrong, mistakes, phase } = session;
  const done = phase === 'done', finished = done || phase === 'ready';
  return `<div class="sequence-session fadein"><div class="sess-head"><span class="small muted">${finished ? t('sequenceComplete') : t('sequencePosition', { n: index + 1, total: mix.sequence.length })}</span><button class="chip" data-act="quiz-back" data-id="${mix.id}">${t('backToMix')}</button></div>
    ${done ? `<section class="sequence-result"><h1>${t('sequenceComplete')}</h1><p>${t('sequenceMistakes', { n: mistakes })}</p><p class="small muted">${t('sequenceNoProgress')}</p><div class="btns"><button class="btn primary" data-act="sequence-replay" data-id="${mix.id}">${t('sequenceReplay')}</button><button class="btn" data-act="quiz-back" data-id="${mix.id}">${t('backToMix')}</button></div></section>` : `<section class="sequence-card"><div class="sequence-heading"><span class="small muted">${t('sequenceQuiz')}</span><h1>${esc(mixName(mix))}</h1><p>${t('sequenceQuizHelp')}</p></div>
      <div class="sequence-reconstruction" role="group" aria-label="${t('yourSequence')}">${chant(mix, index, choices)}</div>
      ${phase === 'ready' ? `<p class="sequence-feedback" role="status">${t('sequenceReady')}</p><button class="btn primary block" data-act="sequence-finish">${t('finishQuiz')}</button>` : `<div class="sequence-feedback" role="status">${wrong !== null ? t('sequenceWrong') : hint ? t('sequenceHintShown') : t('sequencePosition', { n: index + 1, total: mix.sequence.length })}</div><div class="sequence-controls"><button class="chip" data-act="sequence-hint" aria-pressed="${hint}">${t('hint')}</button><span class="small muted">${t('sequenceMistakes', { n: mistakes })}</span></div>${bank(choices, mix.sequence[index], mix.reading[index], hint, wrong)}`}
    </section>`}</div>`;
}
