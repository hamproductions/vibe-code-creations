import { QrCode } from '../vendor/qrcodegen.mjs';
import { store } from './state.js';
import { STATUS } from './srs.js';
import { getLang, t, trCatalog } from './i18n.js';
import { esc, openSheet, rowsOf, tokHtml, mixName, mixSub, trig, learningNotes, statusBadge } from './ui.js';

export function detailMarkup(id) {
  const st = store.get(), m = st.mixes.find(x => x.id === id);
  if (!m) return '';
  const p = st.progress.get(id), settings = st.settings, fresh = p.status === STATUS.NOT_LEARNED;
  const body = (tokens, readings, layout, cls = 'chant-word') => rowsOf(tokens.length, layout).map(stanza => `<div class="stanza">${stanza.map(row => `<div class="line">${row.map(i => tokHtml(tokens[i], readings[i], settings, cls)).join('')}</div>`).join('')}</div>`).join('');
  const due = fresh ? '' : p.due <= Date.now() ? t('dueNow') : new Date(p.due).toLocaleDateString(getLang());
  const variants = st.mixes.filter(x => x.id !== id && x.family && x.family === m.family);
  const parent = m.excerptOf ? st.mixes.find(x => x.slug === m.excerptOf) : null;
  const quizMix = m.excerptOf ? parent : m;
  const canQuiz = !!quizMix && !m.sourcePending && !quizMix.sourcePending;
  const tags = `<div class="tags"><span class="tag t1">${t('tier' + m.tier)}</span><span class="tag pink">${t(m.category)}</span>${m.timing ? `<span class="tag">${t('bars', { n: m.timing })}</span>` : ''}${m.source === 'custom' ? `<span class="tag">${t('custom')}</span>` : ''}</div>`;
  const context = m.trigger_context || m.initiator || m.initiatorJp ? `<dl class="kv">${m.trigger_context ? `<dt>${t('trigger')}</dt><dd>${esc(trig(m))}</dd>` : ''}${m.initiator || m.initiatorJp ? `<dt>${t('initiator')}</dt><dd>${tokHtml(m.initiatorJp || m.initiator, m.initiator, settings, 'chant-word')}</dd>` : ''}</dl>` : '';
  const progress = parent ? `<section class="detail-block"><p class="small muted">${t('excerptHelp')}</p><button class="btn block" data-act="open" data-id="${parent.id}">${t('viewCompleteMix')}</button></section>` : `<section class="detail-block"><h3>${t('yourProgress')}</h3><div class="status-controls">${[['new', STATUS.NOT_LEARNED], ['learning', STATUS.LEARNING], ['known', STATUS.REMEMBERED], ['mastered', STATUS.MASTERED]].map(([kind, status]) => `<button class="chip ${p.status === status ? 'on' : ''}" data-act="d-mark" data-id="${id}" data-v="${kind}" aria-pressed="${p.status === status}">${t(status)}</button>`).join('')}</div><p class="small muted">${t('manualProgressHelp')}</p>${fresh ? '' : `<p class="small muted">${t('nextReview')}: ${due}</p>`}</section>`;
  const sources = m.source === 'seed' ? `<section class="detail-block source-links"><h3>${t('references')}</h3>${m.references?.length ? m.references.map(r => `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(trCatalog(r.title))}</a>`).join('') : `<p class="small muted">${t('sourcesPending')}</p>`}</section>` : '';
  const related = variants.length ? `<section class="detail-block"><h3>${t(variants.some(x => x.excerptOf) || parent ? 'relatedSections' : 'relatedVariants')}</h3>${parent ? '' : `<p class="small muted">${t(variants.some(x => x.excerptOf) ? 'excerptHelp' : 'variantProgressHelp')}</p>`}<div class="variant-links">${variants.map(x => `<button class="suggestion" data-act="open" data-id="${x.id}"><b>${esc(mixName(x))}</b>${statusBadge(x.excerptOf ? 'excerpt' : st.progress.get(x.id).status)}</button>`).join('')}</div></section>` : '';
  const sourceNotes = m.source === 'seed' && m.notes?.length ? `<details class="source-notes"><summary>${t('sourceNotes')}</summary><p class="notes">${m.notes.map(n => esc(trCatalog(n))).join('<br>')}</p></details>` : '';
  const practice = quizMix && !m.sourcePending && !quizMix.sourcePending ? `<button class="btn block" data-act="d-practice" data-id="${id}">${t('practiceOptions')}</button>` : '';
  const edit = m.source === 'custom' ? `<button class="btn block" data-act="d-edit" data-id="${id}">${t('editMix')}</button>` : '';
  return `<div class="sheet-h"><div><h2>${esc(mixName(m))}</h2><div class="muted">${esc(mixSub(m))}</div></div><button class="x" data-act="sheet-close" aria-label="${t('close')}">×</button></div>
    <div class="detail-layout"><div class="detail-main"><div class="detail-overview">${tags}${context}${m.timingOptions?.length ? `<p class="small muted">${t('timingVaries')}: ${m.timingOptions.join(' / ')} ${t('bars', { n: '' }).trim()}</p>` : ''}</div>
      <div class="detail-actions ${canQuiz ? '' : 'no-quiz'}">${canQuiz ? `<button class="btn primary block" data-act="quiz-mix" data-id="${quizMix.id}">${t(parent ? 'quizCompleteMix' : 'quizThisMix')}</button>` : ''}<button class="btn block" data-act="share-mix" data-id="${id}">${t('shareMix')}</button></div>
      <section class="detail-chant" aria-label="${t('fullChant')}">${body(m.sequence, m.reading, m.layout)}</section>
      ${m.extension?.length ? `<section class="detail-extension"><h3 class="small muted">${t('extension')}</h3>${body(m.extension, m.extReading, m.extLayout)}</section>` : ''}
      ${learningNotes(m).length ? `<p class="notes">${learningNotes(m).map(esc).join('<br>')}</p>` : ''}
      <details class="detail-secondary"><summary>${t('mixDetails')}</summary><div class="detail-secondary-content">${progress}${sources}${sourceNotes}${related}${practice}${edit}</div></details>
    </div></div>`;
}

export function shareMix(id, onClose) {
  const m = store.get().mixes.find(m => m.id === id);
  if (!m) return;
  const url = new URL(location.href); url.hash = new URLSearchParams({ mix: m.slug, lang: getLang() }).toString();
  const qr = QrCode.encodeText(url.href, QrCode.Ecc.MEDIUM), size = qr.size + 8;
  let path = '';
  for (let y = 0; y < qr.size; y++) for (let x = 0; x < qr.size; x++) if (qr.getModule(x, y)) path += `M${x + 4},${y + 4}h1v1h-1z `;
  openSheet(`<div class="sheet-h"><h2>${t('shareTitle')}</h2><button class="x" data-act="sheet-close" aria-label="${t('close')}">×</button></div><h3>${esc(mixName(m))}</h3><svg class="share-qr" role="img" aria-label="${t('shareTitle')}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="white"/><path d="${path}" fill="black"/></svg><p class="small muted">${t(m.source === 'custom' ? 'customShareHelp' : 'qrHelp')}</p><label for="share-url">${t('shareLink')}</label><input class="input" id="share-url" readonly value="${esc(url.href)}"><div class="btns sheet-actions"><button class="btn primary" data-act="copy-link">${t('copyLink')}</button><button class="btn" data-act="open" data-id="${id}">${t('back')}</button></div>`, { onClose });
}
