import assert from 'node:assert/strict';
import test from 'node:test';
import { fakeCanvas, FakeRecorder, fakeVideo, settings } from './fake-browser.js';
import { createExport } from '../export-video.js';

const soon = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

const recordable = () => Object.assign(fakeCanvas(), { captureStream: () => ({ getVideoTracks: () => [{ kind: 'video', stop() {} }] }) });

async function exporting({ draw = () => null, canvas = recordable(), ...changes } = {}) {
  const video = fakeVideo();
  const sound = { log: [], tracks: [{ kind: 'audio' }], mute() {}, setLag() {}, pause: () => sound.log.push('pause'), start: async () => Boolean(sound.log.push('start')) };
  const reports = [];
  const chosen = { ...settings, ...changes };
  const job = createExport({ video, canvas, sound, settings: chosen, draw: () => draw({ job, video }), report: (state) => reports.push(state) });
  video.addEventListener('pause', () => job.paused());
  await job.start();
  return { video, canvas, sound, reports, chosen, job, recorder: FakeRecorder.last, last: () => reports.at(-1) };
}
const finish = async ({ video, job, last }) => {
  Object.assign(video, { ended: true, paused: true });
  job.ended();
  while (last().phase !== 'over') await soon();
};

test('a good video is saved, without a word about black frames', async () => {
  const run = await exporting();
  assert.equal(run.video.paused, false);
  await finish(run);
  const { result, blob, black, broken } = run.last();
  assert.deepEqual([result, blob.size > 0, black.frames, broken], ['saved', true, 0, '']);
});

test('settings changed during the export do not reach it', async () => {
  const run = await exporting();
  run.chosen.target = 'background';
  assert.equal(run.job.settings.target, 'human');
  assert.throws(() => { run.job.settings.target = 'full'; });
  run.job.cancel();
});

test('in the background video, sound and recording stand still together and go on together', async () => {
  const { job, video, sound, recorder, last } = await exporting();
  sound.log.length = 0;
  job.hold('hidden');
  assert.deepEqual([video.paused, recorder.state, sound.log.join(), last().holds.join()], [true, 'paused', 'pause', 'hidden']);
  job.release('hidden');
  await soon();
  assert.deepEqual([video.paused, recorder.state, sound.log.join(), last().holds.length], [false, 'recording', 'pause,start', 0]);
  job.cancel();
});

test('going on: first the picture, then the sound, then the recording, then the video', async () => {
  const order = [];
  const { job, video, sound, recorder } = await exporting({ draw: () => { order.push('picture'); return null; } });
  const { play } = video;
  const { resume } = recorder;
  sound.start = async () => Boolean(order.push('sound'));
  recorder.resume = () => { order.push('recording'); resume.call(recorder); };
  video.play = () => { order.push('video'); return play(); };
  job.hold('hidden');
  order.length = 0;
  job.release('hidden');
  await soon();
  assert.deepEqual(order, ['picture', 'sound', 'recording', 'video']);
  job.cancel();
});

test('the recording gets a picture the moment it starts', async () => {
  const canvas = recordable();
  const context = canvas.getContext('2d');
  const states = [];
  context.drawImage = () => states.push(FakeRecorder.last.state);
  const { job } = await exporting({ canvas });
  assert.deepEqual(states, ['recording']);
  job.cancel();
});

test('a recorder that says "started" only after moving pictures gives no standing picture at the beginning', async () => {
  const { start } = FakeRecorder.prototype;
  FakeRecorder.prototype.start = function () { this.state = 'recording'; };
  const from = performance.now();
  const { job, video } = await exporting();
  FakeRecorder.prototype.start = start;
  assert.equal(video.paused, false);
  assert.ok(performance.now() - from < 500, `the video began ${Math.round(performance.now() - from)} ms after the recording`);
  job.cancel();
});

test('it waits for every reason to be gone', async () => {
  const { job, recorder } = await exporting();
  job.hold('hidden');
  job.hold('detector');
  job.release('hidden');
  await soon();
  assert.equal(recorder.state, 'paused');
  job.release('detector');
  await soon();
  assert.equal(recorder.state, 'recording');
  job.cancel();
});

test('a reason that comes while the export is just going on again does not ask for "Continue"', async () => {
  const { job, sound, recorder, last } = await exporting();
  let answer;
  sound.start = () => new Promise((resolve) => { answer = resolve; });
  job.hold('hidden');
  job.release('hidden');
  job.hold('detector');
  answer(false);
  await soon();
  assert.deepEqual([recorder.state, last().holds.join()], ['paused', 'detector']);
  sound.start = async () => true;
  job.release('detector');
  await soon();
  assert.equal(recorder.state, 'recording');
  job.cancel();
});

test('a video that is stopped from outside waits for "Continue"', async () => {
  const { job, video, recorder, last } = await exporting();
  video.pause();
  assert.deepEqual([recorder.state, last().holds.join()], ['paused', 'stopped']);
  job.release('stopped');
  await soon();
  assert.deepEqual([video.paused, recorder.state], [false, 'recording']);
  job.cancel();
});

test('a video started by a media key while the export stands still goes back to where it stood', async () => {
  const { job, video, recorder } = await exporting();
  video.currentTime = 5;
  job.hold('hidden');
  video.paused = false;
  video.currentTime = 9;
  job.played();
  assert.deepEqual([video.paused, video.currentTime, recorder.state], [true, 5, 'paused']);
  job.cancel();
});

test('a recording that ends by itself is not passed off as the whole video', async () => {
  const run = await exporting();
  run.video.currentTime = 42;
  run.recorder.stop();
  await soon();
  assert.equal(run.last().result, 'saved');
  assert.match(run.last().broken, /stopped at 42 seconds/);
});

test('when the browser announces no frames the picture is drawn all the same', async () => {
  let drawn = 0;
  const { job, video } = await exporting({ draw: () => { drawn++; return null; } });
  const before = drawn;
  video.currentTime = 1;
  await soon(300);
  assert.equal(drawn, before + 1);
  job.cancel();
});

test('a browser that refuses to play waits for a click and loses nothing', async () => {
  const run = await exporting();
  const { play } = run.video;
  run.video.play = async () => { throw new Error('not allowed'); };
  run.job.hold('hidden');
  run.job.release('hidden');
  await soon();
  assert.deepEqual([run.recorder.state, run.last().holds.join()], ['paused', 'stopped']);
  run.video.play = play;
  run.job.release('stopped');
  await soon();
  await finish(run);
  assert.equal(run.last().result, 'saved');
});

test('frames that could not be checked are counted with their time', async () => {
  let failing = false;
  const run = await exporting({ draw: () => (failing ? { kind: 'detection', message: 'lost' } : null) });
  failing = true;
  for (const at of [3, 4]) {
    run.video.currentTime = at;
    run.job.draw();
  }
  failing = false;
  await finish(run);
  assert.deepEqual([run.last().result, run.last().black], ['saved', { frames: 2, from: 3, to: 4 }]);
});

test('a video that breaks off in the middle keeps what was recorded, and says where it ends', async () => {
  const run = await exporting();
  run.video.currentTime = 42;
  run.job.breakOff('The video could not be read any further');
  await soon();
  assert.equal(run.last().result, 'saved');
  assert.match(run.last().broken, /at 42 seconds/);
});

test('a cancelled export gives no file, also when its recorder answers late', async () => {
  const run = await exporting();
  run.job.cancel();
  await soon();
  assert.deepEqual(run.reports.filter(({ phase }) => phase === 'over').map(({ result }) => result), ['cancelled']);
});

test('frames the device skipped are counted', async () => {
  const run = await exporting();
  run.job.count(Infinity, 10);
  run.job.count(10, 11);
  run.job.count(11, 14);
  await finish(run);
  assert.equal(run.last().missed, 0.5);
});
