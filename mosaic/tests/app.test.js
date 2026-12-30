import assert from 'node:assert/strict';
import test from 'node:test';
import { FACE, hidden, openPage, photo, PLATE, readable, soon, visible } from './fake-page.js';

console.log = () => {};
console.error = () => {};

const withTool = async (tool) => {
  const page = await openPage();
  await page.press(`${tool}ToolBtn`);
  return page;
};
const mark = (page, tool, place) => (tool === 'brush' ? page.brush(place) : page.cover(place));

for (const tool of ['rectangle', 'brush']) {
  const other = tool === 'brush' ? 'rectangle' : 'brush';

  test(`${tool}: what is covered is hidden in the saved picture, the rest is not`, async () => {
    const page = await withTool(tool);
    await mark(page, tool, PLATE);
    const saved = await page.save();
    hidden(saved, PLATE);
    visible(saved, FACE);
  });

  test(`${tool}: the cover stays when the other tool is chosen and used`, async () => {
    const page = await withTool(tool);
    await mark(page, tool, PLATE);
    await page.press(`${other}ToolBtn`);
    hidden(await page.save(), PLATE);
    await mark(page, other, FACE);
    const saved = await page.save();
    hidden(saved, PLATE);
    hidden(saved, FACE);
  });

  test(`${tool}: after turning the phone Undo takes back only the last cover, and the first stays in its place`, async () => {
    const page = await withTool(tool);
    await mark(page, tool, PLATE);
    await page.turn(80);
    await mark(page, tool, FACE);
    hidden(await page.save(), FACE);
    await page.press('undoBtn');
    const saved = await page.save();
    hidden(saved, PLATE);
    visible(saved, FACE);
  });

  test(`${tool}: many changes of size neither wear out the cover nor use up Undo`, async () => {
    const page = await withTool(tool);
    await mark(page, tool, PLATE);
    await mark(page, tool, FACE);
    for (let i = 0; i < 25; i++) await page.turn(i % 2 ? 160 : 71);
    const saved = await page.save();
    hidden(saved, PLATE);
    hidden(saved, FACE);
    assert.equal(readable(saved, { x: 0, y: 0, width: 160, height: 18 }), 1);
    await page.press('undoBtn');
    hidden(await page.save(), PLATE);
    visible(await page.save(), FACE);
  });
}

for (const tool of ['rectangle', 'brush'])
  test(`${tool}: Undo reaches back behind the turn of the phone`, async () => {
    const page = await withTool(tool);
    await mark(page, tool, PLATE);
    await mark(page, tool, FACE);
    await page.turn(80);
    for (let i = 0; i < 3 && readable(await page.save(), FACE) < 0.1; i++) await page.press('undoBtn');
    const saved = await page.save();
    visible(saved, FACE);
    hidden(saved, PLATE);
  });

test('Undo brings back what "Clear" removed', async () => {
  const page = await withTool('brush');
  await page.brush(PLATE);
  await page.press('clearSelectionBtn');
  visible(await page.save(), PLATE);
  await page.press('undoBtn');
  hidden(await page.save(), PLATE);
});

test('Undo brings back what was erased', async () => {
  const page = await withTool('brush');
  await page.brush(PLATE);
  await page.press('brushModeToggleBtn');
  await page.brush(PLATE);
  visible(await page.save(), { x: 44, y: 34, width: 30, height: 12 });
  await page.press('undoBtn');
  hidden(await page.save(), PLATE);
});

test('a cover lands where the finger is when the page has moved without a change of size', async () => {
  const page = await withTool('rectangle');
  page.moved = { left: 10, top: 90 };
  await page.cover(PLATE);
  hidden(await page.save(), PLATE);
});

test('a cover lands where the finger is when the phone was turned while the page was away', async () => {
  const page = await withTool('brush');
  await page.turn(80, { silent: true });
  await page.brush(PLATE);
  const saved = await page.save();
  hidden(saved, PLATE);
  visible(saved, FACE);
});

test('a second rectangle that starts inside the first does not remove it', async () => {
  const page = await withTool('rectangle');
  await page.cover(PLATE);
  await page.drag([70, 40], [120, 90], [145, 105]);
  const saved = await page.save();
  hidden(saved, PLATE);
  hidden(saved, FACE);
});

test('a tap on a rectangle removes it, and Undo brings it back', async () => {
  const page = await withTool('rectangle');
  await page.cover(PLATE);
  await page.drag([60, 40], [60, 40]);
  visible(await page.save(), PLATE);
  await page.press('undoBtn');
  hidden(await page.save(), PLATE);
});

test('a rectangle pulled over the edge of the photo counts', async () => {
  const page = await withTool('rectangle');
  page.fire('selectionCanvas', 'mousedown', page.at(98, 68));
  page.fire('selectionCanvas', 'mousemove', page.at(159, 119));
  page.fire('selectionCanvas', 'mouseleave', page.at(170, 125));
  await soon();
  hidden(await page.save(), FACE);
});

test('a rectangle pulled quickly over the edge reaches the edge', async () => {
  const page = await withTool('rectangle');
  page.fire('selectionCanvas', 'mousedown', page.at(98, 68));
  page.fire('selectionCanvas', 'mousemove', page.at(112, 80));
  page.fire('selectionCanvas', 'mouseleave', page.at(175, 130));
  await soon();
  hidden(await page.save(), FACE);
});

test('faces found in the photo before do not land on the next one', async () => {
  const page = await withTool('rectangle');
  await page.cover(PLATE);
  let answer;
  page.findFaces = () => new Promise((resolve) => { answer = resolve; });
  await page.press('detectFacesBtn');
  page.pictures.two = photo;
  await page.open('two');
  answer([{ box: FACE }]);
  await soon(30);
  const saved = await page.save();
  visible(saved, PLATE);
  visible(saved, FACE);
});

test('one Undo takes back all faces of one search and nothing else', async () => {
  const page = await withTool('rectangle');
  await page.cover(PLATE);
  page.faces = [FACE, { x: 5, y: 95, width: 10, height: 10 }];
  await page.press('detectFacesBtn');
  hidden(await page.save(), FACE);
  await page.press('undoBtn');
  const saved = await page.save();
  hidden(saved, PLATE);
  visible(saved, FACE);
});

// A very soft photo: no two neighbours differ much, but the writing is readable from afar.
const soft = { ...photo, read: (x, y) => { const value = 128 + 70 * Math.sin(x / 13) * Math.sin(y / 9); return [value, value, value, 255]; } };
const sky = { ...photo, read: (x, y) => [100 + x / 8, 140 + y / 8, 220, 255] };

test('a cover that does nothing on a very soft photo is noticed', async () => {
  const page = await openPage(soft);
  await page.press('rectangleToolBtn');
  const ctx = page.elements.pixelatedCanvas.getContext('2d');
  const put = ctx.putImageData;
  await page.cover(PLATE);
  assert.ok(await page.save(), 'a good cover on a soft photo is saved');
  ctx.putImageData = () => {};
  await page.choose('censorType', 'blur');
  assert.ok((await page.save()) === null, 'a picture was saved');
  assert.match(page.message(), /was not obscured/);
  ctx.putImageData = put;
  await page.press('closeMessageBtn');
  assert.ok(await page.save());
});

test('a cover too weak for a very soft photo is noticed', async () => {
  const page = await openPage(soft);
  await page.press('rectangleToolBtn');
  await page.cover(PLATE);
  await page.choose('effectLevelRange', '1');
  assert.ok((await page.save()) === null, 'a picture was saved');
});

test('a cover over plain sky is saved with every effect', async () => {
  const page = await openPage(sky);
  await page.press('rectangleToolBtn');
  await page.cover(PLATE);
  for (const type of ['pixelate', 'blur', 'pixelate-blur']) {
    await page.choose('censorType', type);
    assert.ok(await page.save(), type);
  }
});

test('sharing that is refused after a long preparation works with the second tap, at once', async () => {
  const page = await withTool('rectangle');
  await page.cover(PLATE);
  let refuse = true;
  page.onShare = () => { if (refuse) throw Object.assign(new Error('not allowed'), { name: 'NotAllowedError' }); };
  await page.press('shareBtn');
  assert.equal(page.shares.length, 0);
  assert.match(page.elements['toast-message'].textContent, /once more/);
  refuse = false;
  let prepared = 0;
  page.elements.pixelatedCanvas.toBlob = () => { prepared++; };
  page.fire('shareBtn', 'click');
  await soon(0);
  assert.deepEqual([prepared, page.shares.length], [0, 1]);
  hidden(page.shares[0], PLATE);
});

test('a prepared picture is not shared after something was changed', async () => {
  const page = await withTool('rectangle');
  await page.cover(PLATE);
  let refuse = true;
  page.onShare = () => { if (refuse) throw Object.assign(new Error('not allowed'), { name: 'NotAllowedError' }); };
  await page.press('shareBtn');
  await page.cover(FACE);
  refuse = false;
  await page.press('shareBtn');
  assert.equal(page.shares.length, 1);
  hidden(page.shares[0], PLATE);
  hidden(page.shares[0], FACE);
});

test('a photo too large for the canvas of the phone is saved smaller, with its covers in place', async () => {
  const page = await openPage(photo, { largest: 160 * 60 });
  await page.press('rectangleToolBtn');
  await page.cover(PLATE);
  await page.press('brushToolBtn');
  await page.brush(FACE);
  const saved = await page.save();
  assert.ok(saved.width < 160 && saved.data.some((value, i) => i % 4 < 3 && value), 'the saved picture is not empty');
  assert.ok(Math.abs(saved.width / saved.height - 160 / 120) < 0.05);
  hidden(saved, PLATE);
  hidden(saved, FACE);
});

test('a stroke that is still being drawn counts when somebody saves', async () => {
  const page = await withTool('brush');
  page.elements.brushSizeRange.value = '34';
  page.fire('brushSizeRange', 'input');
  page.fire('selectionCanvas', 'mousedown', page.at(40, 40));
  page.fire('selectionCanvas', 'mousemove', page.at(80, 40));
  hidden(await page.save(), PLATE);
});

test('a very small photo works like any other', async () => {
  const page = await openPage({ width: 24, height: 24, read: (x, y) => ((x + y) % 2 ? [0, 0, 0, 255] : [255, 255, 255, 255]) });
  await page.press('rectangleToolBtn');
  await page.drag([2, 2], [12, 12], [20, 20]);
  const saved = await page.save();
  assert.deepEqual([saved.width, saved.height], [24, 24]);
  assert.ok(Math.abs(saved.data[(10 * 24 + 10) * 4] - 127) < 40);
});

test('an eraser without anything to erase changes nothing', async () => {
  const page = await withTool('brush');
  await page.press('brushModeToggleBtn');
  await page.brush(PLATE);
  assert.ok(page.elements.undoBtn.classList.contains('hidden'));
  assert.ok(page.elements.clearSelectionBtn.classList.contains('hidden'));
  visible(await page.save(), PLATE);
});

test('after any order of tools, Undo, turning and saving, exactly the marked places are hidden', async () => {
  let seed = 7;
  const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let round = 0; round < 6; round++) {
    const page = await openPage();
    const steps = [[]];
    let tool = 'brush';
    const done = [];
    for (let i = 0; i < 14; i++) {
      const action = ['mark', 'mark', 'mark', 'tool', 'undo', 'turn', 'clear', 'save'][random(8)];
      const place = random(2) ? PLATE : FACE;
      done.push(action === 'mark' ? `${tool} ${place === PLATE ? 'plate' : 'face'}` : action);
      if (action === 'mark') {
        await mark(page, tool, place);
        steps.push([...steps.at(-1), place]);
      } else if (action === 'tool') {
        tool = tool === 'brush' ? 'rectangle' : 'brush';
        await page.press(`${tool}ToolBtn`);
      } else if (action === 'undo') {
        if (steps.length > 1) steps.pop();
        await page.press('undoBtn');
      } else if (action === 'turn') await page.turn([160, 80, 110][random(3)]);
      else if (action === 'clear' && steps.at(-1).length) {
        await page.press('clearSelectionBtn');
        steps.push([]);
      }
      const saved = await page.save();
      for (const [name, area] of [['plate', PLATE], ['face', FACE]]) {
        const share = readable(saved, area);
        assert.ok(steps.at(-1).includes(area) ? share < 0.1 : share === 1, `${name} ${Math.round(share * 100)}% readable after: ${done.join(', ')}`);
      }
    }
  }
});

// From the middle of the photo to the middle of FACE, then large enough for it.
const coverFaceByKey = async (page) => {
  await page.key('Enter');
  await page.key('ArrowRight', { times: 5, shiftKey: true });
  await page.key('ArrowDown', { times: 3, shiftKey: true });
  await page.key('+', { times: 6 });
};

for (const tool of ['rectangle', 'brush'])
  test(`${tool}: a place is covered by key alone, and Delete uncovers it`, async () => {
    const page = await withTool(tool);
    await coverFaceByKey(page);
    const saved = await page.save();
    hidden(saved, FACE);
    visible(saved, PLATE);
    assert.equal(page.elements.pixelatedCanvas.attributes['aria-label'], 'Result with 1 covered area');
    await page.key('Delete');
    visible(await page.save(), FACE);
    await page.press('undoBtn');
    hidden(await page.save(), FACE);
  });

test('Undo takes back a held key in one step, and a cover never leaves the photo', async () => {
  const page = await withTool('rectangle');
  await coverFaceByKey(page);
  await page.key('ArrowLeft', { times: 200, held: true });
  visible(await page.save(), FACE);
  await page.key('ArrowLeft', { times: 5 });
  await page.press('undoBtn');
  hidden(await page.save(), FACE);
});

test('N chooses another cover, and only that one moves', async () => {
  const page = await withTool('rectangle');
  await page.cover(PLATE);
  await coverFaceByKey(page);
  await page.key('n');
  await page.key('Delete');
  const saved = await page.save();
  visible(saved, PLATE);
  hidden(saved, FACE);
});

// A round cover leaves the corners of the box open.
const middle = ({ x, y, width, height }) => ({ x: x + width / 4, y: y + height / 4, width: width / 2, height: height / 2 });

test('N reaches every face found with the brush, and only that one moves, grows or goes', async () => {
  const page = await withTool('brush');
  page.faces = [FACE, PLATE];
  await page.press('detectFacesBtn');
  await page.key('n');
  await soon(330);
  assert.match(page.elements.coverStatus.textContent, /^Cover 1 of 2: /);
  await page.key('n');
  await page.key('ArrowUp', { times: 200, held: true });
  let saved = await page.save();
  hidden(saved, middle(FACE));
  visible(saved, middle(PLATE));
  await page.press('undoBtn');
  await page.key('n');
  await page.key('Delete');
  saved = await page.save();
  visible(saved, middle(FACE));
  hidden(saved, middle(PLATE));
  await page.press('undoBtn');
  await page.press('undoBtn');
  saved = await page.save();
  visible(saved, middle(FACE));
  visible(saved, middle(PLATE));
});

test('the place of a cover is told once the key rests', async () => {
  const page = await withTool('rectangle');
  await page.key('Enter');
  await page.key('ArrowRight', { times: 5 });
  assert.equal(page.elements.coverStatus.textContent, '');
  await soon(330);
  assert.equal(page.elements.coverStatus.textContent, 'Cover 1 of 1: 46% from the left, 38% from the top, 19% wide, 25% high.');
});

test('a picture made ready for sharing is thrown away when a key moves a cover', async () => {
  const page = await withTool('rectangle');
  await coverFaceByKey(page);
  page.onShare = () => { throw Object.assign(new Error('not allowed'), { name: 'NotAllowedError' }); };
  await page.press('shareBtn');
  page.onShare = undefined;
  await page.key('ArrowLeft', { times: 200, held: true });
  await page.press('shareBtn');
  visible(page.shares[0], FACE);
});

test('with nothing to move, the arrow keys still scroll the page and Tab leaves the photo', async () => {
  const page = await withTool('rectangle');
  let kept = 0;
  page.fire('selectionCanvas', 'keydown', { key: 'ArrowDown', preventDefault: () => { kept++; } });
  page.fire('selectionCanvas', 'keydown', { key: 'Tab', preventDefault: () => { kept++; } });
  assert.equal(kept, 0);
});

test('a button that works says so, keeps the focus and takes no second press', async () => {
  const page = await withTool('rectangle');
  await page.cover(PLATE);
  const { downloadBtn } = page.elements;
  page.fire('downloadBtn', 'click');
  assert.deepEqual([downloadBtn.disabled, downloadBtn.attributes['aria-disabled']], [false, 'true']);
  page.fire('downloadBtn', 'click');
  await soon(40);
  assert.equal(page.downloads.length, 1);
  assert.equal(downloadBtn.attributes['aria-disabled'], undefined);
});
