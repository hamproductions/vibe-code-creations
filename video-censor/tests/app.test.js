import assert from 'node:assert/strict';
import test from 'node:test';
import { openPage, soon, until } from './fake-page.js';

console.error = () => {}; // the app writes every failed detection there
const [CENSOR, STYLE, MODEL, PREVIEW] = [0, 1, 2, 3];

async function withPerson() {
  const page = await openPage();
  await page.pick();
  await page.choose(CENSOR, 'human');
  await page.choose(STYLE, 'black');
  await until(() => page.status() === 'Model ready.');
  return page;
}

test('a debug view in the preview never reaches the export', async () => {
  const page = await withPerson();
  await page.choose(PREVIEW, 'input');
  assert.ok(page.red() > 100, 'the debug view shows the clear video');
  page.find('render-button').props.onClick();
  assert.equal(page.red(), 0, 'nothing clear is left when the recording starts');
  await until(() => page.recorder()?.state === 'recording' && !page.video.paused);
  await page.frame();
  assert.equal(page.red(), 0);
  await page.end();
  assert.deepEqual(page.downloads, ['censored_video.webm']);
  assert.equal(page.status(), 'File saved.');
});

test('menus do nothing during an export', async () => {
  const page = await withPerson();
  await page.render();
  await page.choose(CENSOR, 'background');
  await page.choose(PREVIEW, 'input');
  await page.frame();
  assert.equal(page.red(), 0);
  await page.press('cancel-button');
  assert.equal(page.status(), 'Render cancelled.');
  assert.deepEqual(page.downloads, []);
});

test('when the detection fails during the export the frame is black, the export waits, and goes on with a new one', async () => {
  const page = await withPerson();
  await page.render();
  page.frameFails = true;
  page.video.currentTime = 1;
  page.video.tick(0, { presentedFrames: 1 });
  assert.equal(page.canvas.pixel(80, 60)[1], 0);
  assert.equal(page.recorder().state, 'paused');
  page.frameFails = false;
  await until(() => page.recorder().state === 'recording');
  assert.equal(page.canvas.pixel(80, 60)[1], 160);
  assert.equal(page.red(), 0);
  await page.end();
  assert.match(page.status(), /^File saved\. 1 frame at 0:01 could not be checked and is black\./);
});

test('when the detection never comes back the export ends in black and says so', async () => {
  const page = await withPerson();
  await page.render();
  page.frameFails = true;
  await page.frame();
  await until(() => page.find('retry-button') && page.recorder().state === 'recording');
  assert.ok(page.models.length < 8, `${page.models.length} models loaded`);
  assert.match(page.status(), /the rest is black/);
  await page.end();
  assert.match(page.status(), /could not be checked and are black/);
});

test('in the background the export pauses, and goes on by itself', async () => {
  const page = await withPerson();
  await page.render();
  await page.hide(true);
  assert.deepEqual([page.recorder().state, page.video.paused], ['paused', true]);
  assert.match(page.status(), /background/);
  await page.hide(false);
  await until(() => page.recorder().state === 'recording' && !page.video.paused);
  await page.press('cancel-button');
});

test('another model during playback does not turn the cover around', async () => {
  const page = await withPerson();
  await page.press('play-button');
  await page.choose(MODEL, 'selfie');
  await page.choose(MODEL, 'multiclass');
  await until(() => page.status() === 'Model ready.');
  await page.frame();
  assert.equal(page.red(), 0);
});

test('a detection that cannot be loaded is black, is named, and can be loaded again', async () => {
  const page = await openPage();
  await page.pick();
  await page.choose(STYLE, 'black');
  page.modelFails = true;
  await page.choose(CENSOR, 'human');
  await until(() => /does not work at the moment/.test(page.status()));
  await page.press('render-button');
  assert.equal(page.recorder(), null);
  page.modelFails = false;
  await page.press('retry-button');
  await until(() => page.status() === 'Model ready.');
  assert.equal(page.red(), 0);
});

test('a file the browser cannot show is named', async () => {
  const page = await openPage();
  page.video.videoWidth = 0;
  await page.pick();
  assert.match(page.status(), /cannot show the picture/);
  assert.equal(page.find('render-button').props.disabled, true);
});

test('a video without a length can be exported', async () => {
  const page = await openPage();
  page.video.duration = Infinity;
  const reading = page.pick();
  await soon();
  page.video.duration = 7;
  page.video.ondurationchange();
  await reading;
  await page.render();
  assert.equal(page.recorder().state, 'recording');
  await page.press('cancel-button');
});

test('leaving the page is stopped only during an export', async () => {
  const page = await withPerson();
  const asked = () => { let stopped = false; page.listeners.beforeunload({ preventDefault: () => { stopped = true; } }); return stopped; };
  assert.equal(asked(), false);
  await page.render();
  assert.equal(asked(), true);
  await page.press('cancel-button');
});

test('a tab from before an update does not render with the old program', async () => {
  const page = await withPerson();
  page.published = '2';
  await page.hide(false);
  await page.press('render-button');
  assert.equal(page.recorder(), null);
  assert.match(page.status(), /newer version/);
  await page.press('update-button');
  assert.equal(page.reloads, 1);
});

test('the arrow keys move the timeline by a tenth of a second, never past its ends', async () => {
  const page = await withPerson();
  const video = page.find('source-video').props.ref.current;
  const { max } = page.find('timeline').props;
  let kept = 0;
  const press = (key) => page.find('timeline').props.onKeyDown({ key, preventDefault: () => { kept++; } });
  video.currentTime = 0.55;
  press('ArrowRight');
  assert.ok(Math.abs(video.currentTime - 0.65) < 1e-9);
  video.currentTime = 0.05;
  press('ArrowLeft');
  assert.equal(video.currentTime, 0);
  video.currentTime = max - 0.02;
  press('ArrowUp');
  assert.equal(video.currentTime, max);
  press('PageDown');
  assert.equal(kept, 3, 'the other keys stay with the browser');
});
