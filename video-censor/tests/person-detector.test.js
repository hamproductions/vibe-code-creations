import assert from 'node:assert/strict';
import test from 'node:test';
import { createDetector } from '../person-detector.js';

const POINTS = 16;
const answering = (values, more = {}) => ({
  close() {},
  segmentForVideo: (picture, time, answer) => answer({ confidenceMasks: values && [{ width: 4, height: 4, getAsFloat32Array: () => Float32Array.from(values), ...more }] })
});
const graphics = ({ lost = false, silent = false } = {}) => {
  const gl = {
    FRAMEBUFFER_BINDING: 1, COLOR_CLEAR_VALUE: 2, COLOR_WRITEMASK: 3,
    getParameter: (name) => (name === 2 ? [0, 0, 0, 0] : name === 3 ? [true, true, true, true] : null),
    isEnabled: () => false, isContextLost: () => lost,
    readPixels: (...all) => { if (!silent) all.at(-1).fill(255); }
  };
  for (const name of ['bindFramebuffer', 'disable', 'enable', 'colorMask', 'clearColor', 'clear']) gl[name] = () => {};
  return { getContext: (kind) => (kind === 'webgl2' ? gl : null) };
};
const some = Array.from({ length: POINTS }, (_, i) => i / POINTS);
const none = Array(POINTS).fill(0);
const people = { background: false };

test('the answer of both kinds of model means "person"', () => {
  assert.equal(createDetector(answering(some), people, graphics()).detect().person[8], 0.5);
  assert.equal(createDetector(answering(some), { background: true }, graphics()).detect().person[4], 0.75);
});

test('a picture without people is a good answer', () => {
  assert.ok(createDetector(answering(none), people, graphics()).detect().person.every((value) => value === 0));
});

test('zeros from a lost graphics memory are not "nobody here"', () => {
  assert.throws(() => createDetector(answering(some), people, graphics({ lost: true })).detect(), /lost its graphics memory/);
  assert.throws(() => createDetector(answering(none), people, graphics({ silent: true })).detect(), /lost its graphics memory/);
});

test('no answer, half an answer and numbers that are none are refused', () => {
  assert.throws(() => createDetector(answering(null), people).detect(), /no answer/);
  assert.throws(() => createDetector(answering(some, { width: 5 }), people).detect(), /no answer/);
  assert.throws(() => createDetector(answering([...some.slice(1), NaN]), people).detect(), /unusable/);
});
