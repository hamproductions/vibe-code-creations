import { store } from './state.js';
import { t } from './i18n.js';
import { $ } from './ui.js';

export function renderHome() {
  const total = store.get().mixes.length;
  $('#view').innerHTML = `<div class="home fadein">
    <section class="home-intro">
      <div><h1>${t('homeTitle')}</h1><p class="muted">${t('homeIntro')}</p></div>
      <button class="chip" data-act="onboard">${t('mixGuide')}</button>
    </section>
    <div class="home-paths">
      <article class="home-path home-library">
        <h2>${t('homeBrowse')}</h2><p>${t('homeBrowseText')}</p>
        <div class="home-path-meta">${t('homeEntryCount', { n: total })}</div>
        <button class="btn primary block" data-act="tab" data-v="codex">${t('homeBrowseCta')}</button>
      </article>
      <article class="home-path home-learning">
        <h2>${t('homeLearn')}</h2><p>${t('homeLearnText')}</p>
        <div class="home-path-meta">${t('homeLearningMethod')}</div>
        <button class="btn block" data-act="tab" data-v="practice">${t('homeLearnCta')}</button>
      </article>
    </div>
    <p class="home-shared">${t('homeShared')}</p>
  </div>`;
}
