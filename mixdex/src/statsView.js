import { loadReviews } from './db.js';
import { store } from './state.js';
import { STATUS, STATUS_ORDER } from './srs.js';
import { getLang, t } from './i18n.js';
import { $, esc, mixName, pct } from './ui.js';

export async function renderStats() {
  const st = store.get(), reviews = await loadReviews();
  if (store.get().tab !== 'stats') return;
  const day = ts => { const d = new Date(ts); return d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate(); };
  const today = new Date();
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(today); d.setDate(d.getDate() - (13 - i)); return d; });
  const counts = days.map(d => reviews.filter(r => day(r.ts) === day(d.getTime())).length);
  const max = Math.max(1, ...counts);
  let streak = 0;
  for (let i = 13; i >= 0; i--) { if (counts[i]) streak++; else if (i === 13) continue; else break; }
  const avg = reviews.length ? (reviews.reduce((a, r) => a + r.grade, 0) / reviews.length).toFixed(1) : '';
  const learning = st.mixes.filter(m => !m.excerptOf && !m.sourcePending), learningIds = new Set(learning.map(m => m.id));
  const byStatus = STATUS_ORDER.map(s => [s, [...st.progress.values()].filter(p => learningIds.has(p.mixId) && p.status === s).length]);
  const weak = learning.map(m => ({ m, p: st.progress.get(m.id) })).filter(x => x.p.status !== STATUS.NOT_LEARNED && (x.p.lapses > 0 || x.p.lastGrade <= 2))
    .sort((a, b) => (b.p.lapses - a.p.lapses) || (a.p.easeFactor - b.p.easeFactor)).slice(0, 6);
  $('#view').innerHTML = `<div class="fadein">
    <h1 class="page-title">${t('stats')}</h1>
    <div class="panel"><div class="stats4"><div class="stat"><b>${reviews.length}</b><span>${t('totalReviews')}</span></div><div class="stat"><b>${avg}</b><span>${t('avgAcc')}</span></div><div class="stat"><b>${streak}</b><span>${t('streakDays')}</span></div><div class="stat"><b>${byStatus[3][1]}</b><span>${t('mastered')}</span></div></div></div>
    <div class="panel"><div class="small muted" style="margin-bottom:8px">${t('reviewsLast14')}</div>
      <div class="bars" role="list">${counts.map((c, i) => `<div role="listitem" style="height:${(c / max) * 100}%" title="${days[i].toLocaleDateString(getLang())}: ${c}" aria-label="${days[i].toLocaleDateString(getLang())}: ${t('reviewCount', { n: c })}">${c ? `<span>${c}</span>` : ''}</div>`).join('')}</div>
      <div class="bars-l">${days.map((d, i) => `<span>${!i || d.getDate() === 1 ? `${d.getMonth() + 1}/${d.getDate()}` : d.getDate()}</span>`).join('')}</div></div>
    <div class="panel"><div class="meter" style="height:12px">${byStatus.slice(1).reverse().map(([s, n]) => `<i class="${s === 'MASTERED' ? 'm-mas' : s === 'REMEMBERED' ? 'm-rem' : 'm-learn'}" style="width:${pct(n, learning.length)}%"></i>`).join('')}</div>
      <div class="row wrap small muted" style="margin-top:8px;gap:14px">${byStatus.map(([s, n]) => `<span>${t(s)}: <b style="color:var(--text)">${n}</b></span>`).join('')}</div></div>
    <h2 style="margin:16px 0 4px">${t('weakest')}</h2>
    ${weak.length ? weak.map(({ m, p }) => `<div class="weak"><div><b>${esc(mixName(m))}</b><div class="small muted">${t(p.status)} · ${p.lapses ? t('lapseCount', { n: p.lapses }) : t('recentLowScore')}</div></div><button class="chip" data-act="d-practice" data-id="${m.id}">${t('studyNow')}</button></div>`).join('') : `<div class="empty">${t(reviews.length ? 'nothingWeak' : 'noReviews')}</div>`}</div>`;
}
