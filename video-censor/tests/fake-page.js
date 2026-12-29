// Runs the real app.jsx without a browser: a few lines that behave like React, and a model that is answered by the test.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Babel from '../../tools/apps/node_modules/@babel/standalone/babel.js';
import { fakeCanvas, FakeRecorder, fakeVideo } from './fake-browser.js';

const VISION = `export const FilesetResolver = { forVisionTasks: async () => ({}) };
export const ImageSegmenter = { createFromOptions: (files, options) => globalThis.loadModel(options) };`;
registerHooks({
  resolve: (name, context, next) => (name.startsWith('https:') ? { url: `data:text/javascript,${encodeURIComponent(VISION)}`, shortCircuit: true } : next(name, context)),
  load: (url, context, next) => (url.split('?')[0].endsWith('.jsx')
    ? { format: 'module', shortCircuit: true, source: Babel.transform(readFileSync(fileURLToPath(url.split('?')[0]), 'utf8'), { presets: ['react'] }).code }
    : next(url, context))
});

export const soon = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
export async function until(done) {
  for (let i = 0; i < 400 && !done(); i++) await soon();
  assert.ok(done(), `never happened: ${done}`);
}

const store = new Map();
let pages = 0;

export async function openPage() {
  const video = fakeVideo();
  const canvas = Object.assign(fakeCanvas(), { captureStream: () => ({ getVideoTracks: () => [{ kind: 'video', stop() {} }] }) });
  Object.assign(video, { src: '', duration: 10, load() {}, requestVideoFrameCallback: (tick) => { video.tick = tick; } });
  const page = { video, canvas, downloads: [], listeners: {}, tree: null, reloads: 0, models: [], modelFails: false };

  // ---------- React ----------
  const cells = [];
  let at = 0;
  let App;
  let waiting = false;
  let effects = [];
  const same = (a, b) => a && b && a.length === b.length && a.every((value, i) => Object.is(value, b[i]));
  const render = () => {
    waiting = false;
    at = 0;
    effects = [];
    page.tree = App();
    find('source-video').props.ref.current ??= video;
    find('output-canvas').props.ref.current ??= canvas;
    for (const cell of effects) cell.undo?.();
    for (const cell of effects) cell.undo = cell.run() ?? undefined;
  };
  const later = () => {
    if (!waiting) queueMicrotask(render);
    waiting = true;
  };
  globalThis.React = {
    Fragment: 'fragment',
    createElement: (type, props, ...children) => (typeof type === 'function' ? type({ ...props, children }) : { type, props: props ?? {}, children: children.flat(9) }),
    useRef: (value) => (cells[at++] ??= { current: value }),
    useState: (value) => {
      const cell = (cells[at++] ??= { value: typeof value === 'function' ? value() : value });
      cell.set ??= (next) => {
        const result = typeof next === 'function' ? next(cell.value) : next;
        if (Object.is(result, cell.value)) return;
        cell.value = result;
        later();
      };
      return [cell.value, cell.set];
    },
    useEffect: (run, deps) => {
      const cell = (cells[at++] ??= {});
      if (same(cell.deps, deps)) return;
      Object.assign(cell, { run, deps });
      effects.push(cell);
    }
  };
  globalThis.ReactDOM = { createRoot: () => ({ render: () => {} }) };

  // ---------- browser ----------
  const node = () => ({ connect() {}, gain: {}, delayTime: {}, stream: { getAudioTracks: () => [{ kind: 'audio' }] } });
  globalThis.AudioContext = class {
    state = 'running';
    createMediaElementSource = node;
    createGain = node;
    createDelay = node;
    createMediaStreamDestination = node;
    suspend = async () => { this.state = 'suspended'; };
    resume = async () => { this.state = 'running'; };
  };
  const listen = (name, run) => { page.listeners[name] = run; };
  Object.assign(globalThis, {
    addEventListener: listen, removeEventListener() {},
    location: { pathname: '/', reload: () => { page.reloads++; } },
    sessionStorage: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: (key) => store.delete(key) },
    DOMParser: class { parseFromString = (version) => ({ querySelectorAll: () => [{ getAttribute: () => `app.js?v=${version}` }] }); },
    fetch: async () => ({ ok: true, text: async () => page.published }),
    loadModel: async ({ baseOptions: { delegate } }) => {
      if (page.modelFails) throw new Error('no model');
      page.models.push(delegate);
      return {
        close() {},
        segmentForVideo(picture, _, answer) {
          if (page.frameFails) throw new Error('context lost');
          const { width: w, height: h } = picture;
          const background = Float32Array.from({ length: w * h }, (_, i) => (video.isPerson(i % w, Math.floor(i / w)) ? 0.05 : 0.98));
          answer({ confidenceMasks: [{ width: w, height: h, getAsFloat32Array: () => background }] });
        }
      };
    },
    document: {
      hidden: false,
      getElementById: () => null,
      createElement: (type) => (type === 'a' ? { click() { page.downloads.push(this.download); } } : fakeCanvas()),
      querySelectorAll: () => [{ getAttribute: () => 'app.js?v=1' }],
      addEventListener: listen, removeEventListener() {}
    }
  });
  page.published = '1';

  // ---------- what a visitor does ----------
  const all = (element) => (element?.children ? [element, ...element.children.flatMap(all)] : []);
  const find = (id) => all(page.tree).find(({ props }) => props.id === id);
  const text = (element) => (element?.children ? element.children.map(text).join('') : [null, undefined, false].includes(element) ? '' : String(element));
  Object.assign(page, {
    find, text,
    status: () => text(find('model-status')),
    selects: () => all(page.tree).filter(({ type }) => type === 'select'),
    async press(id) { find(id).props.onClick(); await soon(); },
    async render() {
      await page.press('render-button');
      await until(() => page.recorder()?.state === 'recording' && !video.paused);
      await soon();
    },
    async choose(index, value) { page.selects()[index].props.onChange({ target: { value } }); await soon(); },
    async pick() {
      find('video-input').props.onChange({ target: { files: [new Blob(['x'])] } });
      await find('source-video').props.onLoadedData();
      await soon();
    },
    async frame() { video.currentTime += 0.1; video.tick?.(0, { presentedFrames: ++page.shown || (page.shown = 1) }); await soon(1); },
    async hide(hidden) { document.hidden = hidden; page.listeners.visibilitychange(); await soon(); },
    async end() {
      Object.assign(video, { ended: true, paused: true });
      find('source-video').props.onEnded();
      await until(() => !find('cancel-button'));
    },
    red: () => Math.max(...Array.from({ length: 24 }, (_, i) => canvas.pixel(video.personX + i, 24)[0])),
    recorder: () => FakeRecorder.last
  });
  video.play = async () => {
    if (!video.paused) return;
    Object.assign(video, { paused: false, ended: false });
    find('source-video').props.onPlay();
  };
  video.addEventListener('pause', () => find('source-video').props.onPause());

  FakeRecorder.last = null;
  const source = globalThis.ReactDOM;
  source.createRoot = () => ({ render: (element) => { page.root = element; } });
  const create = React.createElement;
  React.createElement = (type, ...rest) => {
    if (typeof type === 'function' && type.name === 'App') { App = type; return null; }
    return create(type, ...rest);
  };
  await import(`../app.jsx?page=${pages++}`);
  render();
  await soon();
  return page;
}
