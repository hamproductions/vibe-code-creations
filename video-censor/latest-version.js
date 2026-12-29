const TRIED = 'video-censor-version';
const SETTINGS = 'video-censor-settings';

const addresses = (page) => [...page.querySelectorAll('script[src*="?v="], link[href*="?v="]')]
  .map((element) => element.getAttribute('src') ?? element.getAttribute('href')).sort().join(' ');

// Compares the program addresses of this page with those of the published one. Answers the newer ones, or null.
export async function newerVersion() {
  try {
    const response = await fetch(location.pathname, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    if (!response.ok) return null;
    const published = addresses(new DOMParser().parseFromString(await response.text(), 'text/html'));
    return published.includes('app.js?v=') && published !== addresses(document) ? published : null;
  } catch {
    return null;
  }
}

const tried = () => (sessionStorage.getItem(TRIED) ?? '').split('\n');

// One automatic try per version: a server that still hands out the old page, or old and new in turn, must not cause a loop.
export function wasTried(version) {
  try {
    return tried().includes(version);
  } catch {
    return true;
  }
}

export function loadVersion(version, settings) {
  try {
    sessionStorage.setItem(TRIED, [...tried(), version].join('\n'));
    sessionStorage.setItem(SETTINGS, JSON.stringify(settings));
  } catch (error) {
    console.warn('The settings could not be kept:', error);
  }
  location.reload();
}

export function keptSettings(defaults) {
  try {
    const kept = JSON.parse(sessionStorage.getItem(SETTINGS)) ?? {};
    sessionStorage.removeItem(SETTINGS);
    return Object.fromEntries(Object.entries(defaults).map(([name, value]) => [name, typeof kept[name] === typeof value ? kept[name] : value]));
  } catch {
    return defaults;
  }
}
