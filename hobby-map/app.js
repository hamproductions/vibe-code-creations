import { markerShape, centerOf, centerShape, makePng } from './drawing.js';
import { loadGraph, hobbyTargets, escapeText, annualCost, statusAt } from './graph.js';

const $ = id => document.getElementById(id);
const charts = {
    overview: { width: 2000, height: 1791 },
    value: { width: 2000, height: 1566 },
    expensive: { width: 2000, height: 1566 }
};
const storageKey = 'hobby-map-v1';
const shapes = ['circle', 'filled-circle', 'triangle', 'filled-triangle', 'double-circle', 'star', 'cross'];
const histories = Object.fromEntries(Object.keys(charts).map(key => [key, { undo: [], redo: [] }]));
let saved = {};
let storageAvailable = true;
try {
    saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
} catch {
    storageAvailable = false;
}
try {
    const opacity = Number(localStorage.getItem('hobby-map-opacity'));
    if (opacity >= 10 && opacity <= 100) $('opacity').value = opacity;
} catch {
    storageAvailable = false;
}
const validMark = mark => mark && Number.isFinite(mark.x) && Number.isFinite(mark.y) && Number.isFinite(mark.size) && mark.size >= 24 && mark.size <= 120 && /^#[0-9a-f]{6}$/i.test(mark.color) && [...shapes, 'square', 'diamond'].includes(mark.shape);
const marksByChart = Object.fromEntries(Object.entries(charts).map(([key, chart]) => [key, (Array.isArray(saved?.[key]) ? saved[key] : []).filter(mark => validMark(mark) && mark.x >= 0 && mark.x <= chart.width && mark.y >= 0 && mark.y <= chart.height).map(mark => ({ ...mark, id: crypto.randomUUID() }))]));
let chartKey = 'overview';
let ready = false;
let drag = null;
let selectedId = null;
let viewedHobbyId = null;
let focusedHobbyId = null;
let graph = null;
let loadingVersion = 0;
let exportUrl = null;
let exportFile = null;
const image = $('chart-image');
const overlay = $('overlay');
const marks = () => marksByChart[chartKey];
const message = text => { $('message').textContent = text; };
const round = value => Math.round(value * 10) / 10;

function persist() {
    try {
        localStorage.setItem(storageKey, JSON.stringify(marksByChart));
    } catch {
        storageAvailable = false;
        message('Browser storage is unavailable. Export your image before leaving.');
    }
}

function remember() {
    const history = histories[chartKey];
    history.undo.push(structuredClone(marks()));
    if (history.undo.length > 100) history.undo.shift();
    history.redo = [];
}

function render() {
    overlay.dataset.custom = String($('custom-mode').checked);
    if (!marks().some(mark => mark.id === selectedId)) selectedId = null;
    const selected = marks().find(mark => mark.id === selectedId);
    if (selected) {
        $('shape').value = selected.shape;
        $('color').value = selected.color;
        $('size').value = selected.size;
        for (const preset of document.querySelectorAll('[data-preset]')) preset.setAttribute('aria-pressed', String(preset.dataset.preset === selected.shape));
    }
    const activeId = document.activeElement?.dataset.id;
    const activeHobby = document.activeElement?.dataset.hobby;
    const hitRadius = 23 * charts[chartKey].width / Math.max(1, overlay.getBoundingClientRect().width);
    const hobbyId = selected?.hobbyId;
    const targets = graph ? hobbyTargets(graph, hobbyId, marks(), focusedHobbyId) : '';
    overlay.innerHTML = targets + marks().map((mark, index) => {
        const item = graph?.items.find(item => item.id === mark.hobbyId);
        const name = item ? `${item.ja} · ${item.en}` : `${index + 1} at X ${round(mark.x)}, Y ${round(mark.y)}`;
        return `<g class="mark${mark.id === selectedId ? ' selected' : ''}" data-id="${mark.id}" data-bound="${Boolean(item)}" tabindex="0" role="button" aria-pressed="${mark.id === selectedId}" aria-label="Select mark ${escapeText(name)}" transform="translate(${mark.x} ${mark.y})">${markerShape(mark, Number($('opacity').value) / 100)}<circle class="hit" r="${mark.hobbyId ? Math.max(20, mark.size / 2) : Math.max(hitRadius, mark.size / 2 + 8)}" fill="transparent"/></g>`;
    }).join('') + ($('center').checked ? centerShape(centerOf(marks())) : '');
    if (activeId) overlay.querySelector(`[data-id="${activeId}"]`)?.focus({ preventScroll: true });
    else if (activeHobby) overlay.querySelector(`[data-hobby="${activeHobby}"]`)?.focus({ preventScroll: true });
    $('opacity-value').textContent = `${$('opacity').value}%`;
    $('count').textContent = `${marks().length} marked${graph ? ` / ${graph.items.length} hobbies` : ''}`;
    const center = centerOf(marks());
    $('center-position').textContent = center && graph ? `Center: ${annualCost(graph, center.x)} · ${statusAt(graph, center.y)} (X ${round(center.x)}, Y ${round(center.y)})` : 'Center: choose a hobby';
    const item = graph?.items.find(item => item.id === (hobbyId || viewedHobbyId));
    $('selected-name').textContent = item ? `${item.ja} · ${item.en}` : selected ? 'Custom position' : 'Choose a hobby on the chart';
    $('selected-value').textContent = item ? `${annualCost(graph, item.x)} · ${statusAt(graph, item.y)}` : 'Original hobby positions are fixed. Choose a mark, then a hobby.';
    $('undo').disabled = !histories[chartKey].undo.length;
    $('redo').disabled = !histories[chartKey].redo.length;
    $('clear').disabled = !marks().length;
    $('new-mark').disabled = !selectedId;
    $('delete-mark').disabled = !selectedId;
}

function fillHobbyPicker() {
    const query = $('hobby-search').value.trim().toLocaleLowerCase();
    const items = graph?.items.filter(item => `${item.ja} ${item.en}`.toLocaleLowerCase().includes(query)) || [];
    $('hobby-picker').replaceChildren(new Option(items.length ? 'Select a hobby…' : 'No matching hobbies', ''));
    for (const item of items) $('hobby-picker').add(new Option(`${item.ja} · ${item.en}`, item.id));
    $('hobby-picker').disabled = !ready || !items.length;
}

function markHobby(id) {
    if (!ready) return;
    const item = graph.items.find(item => item.id === id);
    if (!item) return;
    viewedHobbyId = id;
    const existing = marks().find(mark => mark.hobbyId === id);
    if (existing) {
        selectMark(existing.id);
        return;
    }
    addMark({ x: item.x, y: item.y, hobbyId: id });
    $('selected-name').textContent = `${item.ja} · ${item.en}`;
    $('selected-value').textContent = `${annualCost(graph, item.x)} · ${statusAt(graph, item.y)}`;
}

function selectMark(id) {
    selectedId = id;
    const mark = marks().find(mark => mark.id === id);
    viewedHobbyId = mark?.hobbyId || null;
    if (mark) {
        $('shape').value = mark.shape;
        $('color').value = mark.color;
        $('size').value = mark.size;
        setPosition(mark);
    }
    for (const preset of document.querySelectorAll('[data-preset]')) preset.setAttribute('aria-pressed', String(preset.dataset.preset === $('shape').value));
    render();
    message(mark ? 'Mark selected. Choose a symbol, color or size to change it.' : $('custom-mode').checked ? 'New mark mode. Tap the chart to add a mark.' : 'Tap a hobby to mark it.');
}

function updateSelected() {
    const mark = marks().find(mark => mark.id === selectedId);
    if (!mark) return;
    remember();
    Object.assign(mark, { shape: $('shape').value || mark.shape, color: $('color').value, size: Number($('size').value) });
    persist();
    render();
    message('Selected mark updated.');
}

function point(event) {
    const rect = overlay.getBoundingClientRect();
    return {
        x: Math.max(0, Math.min(charts[chartKey].width, (event.clientX - rect.left) / rect.width * charts[chartKey].width)),
        y: Math.max(0, Math.min(charts[chartKey].height, (event.clientY - rect.top) / rect.height * charts[chartKey].height))
    };
}

function setPosition(position) {
    $('x').value = round(position.x);
    $('y').value = round(position.y);
}

function addMark(position) {
    if (!ready) return;
    remember();
    selectedId = null;
    const shape = shapes.includes($('shape').value) ? $('shape').value : 'circle';
    $('shape').value = shape;
    for (const preset of document.querySelectorAll('[data-preset]')) preset.setAttribute('aria-pressed', String(preset.dataset.preset === shape));
    marks().push({ ...position, id: crypto.randomUUID(), shape, color: $('color').value, size: Number($('size').value) });
    setPosition(position);
    persist();
    render();
    message(storageAvailable ? 'Mark added. Saved in this browser.' : 'Mark added. Export before leaving; browser storage unavailable.');
}

function removeMark(id) {
    remember();
    marksByChart[chartKey] = marks().filter(mark => mark.id !== id);
    persist();
    render();
    message('Mark removed. Undo to restore it.');
}

function setReady(value) {
    ready = value;
    $('add').disabled = !value;
    $('generate').disabled = !value;
    $('hobby-picker').disabled = !value;
}

async function loadChart() {
    const key = chartKey;
    const version = ++loadingVersion;
    setReady(false);
    graph = null;
    render();
    message('Loading original chart and mapped hobbies…');
    try {
        const [data] = await Promise.all([loadGraph(key), image.decode()]);
        if (version !== loadingVersion) return;
        graph = data;
        for (const mark of marks()) {
            const item = graph.items.find(item => item.id === mark.hobbyId);
            if (item) Object.assign(mark, { x: item.x, y: item.y });
        }
        setReady(true);
        fillHobbyPicker();
        render();
        message(storageAvailable ? 'Ready. Choose a symbol, then tap a hobby or find it by name.' : 'Ready. Browser storage unavailable; export before leaving.');
    } catch {
        if (version === loadingVersion) message('Chart or hobby mapping could not load. Reload this page to try again.');
    }
}

overlay.addEventListener('pointerdown', event => {
    if (!ready || event.button !== 0) return;
    const target = event.target.closest('.mark');
    const position = point(event);
    drag = { id: target?.dataset.id, hobbyId: event.target.closest('.hobby')?.dataset.hobby, start: position, clientX: event.clientX, clientY: event.clientY, moved: false, before: structuredClone(marks()), pointerId: event.pointerId };
    if (target) {
        const mark = marks().find(mark => mark.id === drag.id);
        drag.fixed = Boolean(mark.hobbyId) || !$('custom-mode').checked;
        drag.offset = { x: mark.x - position.x, y: mark.y - position.y };
        if (!drag.fixed) {
            overlay.setPointerCapture(event.pointerId);
            event.preventDefault();
        }
    }
});

overlay.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const position = point(event);
    if (Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY) > 4) drag.moved = true;
    if (!drag.id || !drag.moved) return;
    const mark = marks().find(mark => mark.id === drag.id);
    if (drag.fixed) return;
    mark.x = Math.max(0, Math.min(charts[chartKey].width, position.x + drag.offset.x));
    mark.y = Math.max(0, Math.min(charts[chartKey].height, position.y + drag.offset.y));
    setPosition(mark);
    render();
});

overlay.addEventListener('pointerup', event => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const gesture = drag;
    drag = null;
    if (overlay.hasPointerCapture(event.pointerId)) overlay.releasePointerCapture(event.pointerId);
    if (gesture.id && gesture.moved && !gesture.fixed) {
        histories[chartKey].undo.push(gesture.before);
        histories[chartKey].redo = [];
        persist();
        render();
        message('Mark moved. Position saved.');
    } else if (!gesture.moved) {
        if (gesture.id) selectMark(gesture.id);
        else if (gesture.hobbyId) markHobby(gesture.hobbyId);
        else if ($('custom-mode').checked) addMark(point(event));
        else message('Tap a named hobby, or use Find hobby. Custom positions are available in Tools.');
    }
});

overlay.addEventListener('pointercancel', () => {
    if (drag?.id) marksByChart[chartKey] = drag.before;
    drag = null;
    render();
});

overlay.addEventListener('focusin', event => {
    const id = event.target.closest('.hobby')?.dataset.hobby;
    if (id) focusedHobbyId = id;
});
overlay.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const hobbyId = event.target.closest('.hobby')?.dataset.hobby;
    if (hobbyId && ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const index = graph.items.findIndex(item => item.id === hobbyId);
        const step = ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1;
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? graph.items.length - 1 : (index + step + graph.items.length) % graph.items.length;
        focusedHobbyId = graph.items[next].id;
        for (const target of overlay.querySelectorAll('.hobby')) target.setAttribute('tabindex', target.dataset.hobby === focusedHobbyId ? '0' : '-1');
        const target = overlay.querySelector(`[data-hobby="${focusedHobbyId}"]`);
        target.focus();
        target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        return;
    }
    if (hobbyId && ['Enter', ' '].includes(event.key)) {
        event.preventDefault();
        markHobby(hobbyId);
        return;
    }
    const id = event.target.closest('.mark')?.dataset.id;
    if (id && ['Enter', ' ', 'Delete', 'Backspace'].includes(event.key)) {
        event.preventDefault();
        if (event.key === 'Delete' || event.key === 'Backspace') {
            removeMark(id);
            (overlay.querySelector('.hobby[tabindex="0"]') || overlay).focus();
        } else selectMark(id);
        return;
    }
    if (id) return;
    if (!$('custom-mode').checked) return;
    if (event.key.startsWith('Arrow')) {
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        const x = Number($('x').value) + (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0);
        const y = Number($('y').value) + (event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0);
        setPosition({ x: Math.max(0, Math.min(charts[chartKey].width, x)), y: Math.max(0, Math.min(charts[chartKey].height, y)) });
        message(`Pointer: X ${$('x').value}, Y ${$('y').value}. Enter to mark.`);
    } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if ($('custom-mode').checked) addMark({ x: Number($('x').value), y: Number($('y').value) });
        else message('Tab to a hobby and press Enter, or choose it in Find hobby.');
    }
});

$('position').addEventListener('submit', event => {
    event.preventDefault();
    addMark({ x: Number($('x').value), y: Number($('y').value) });
});
$('center').addEventListener('change', render);
$('hobby-search').addEventListener('input', fillHobbyPicker);
$('hobby-picker').addEventListener('change', () => {
    markHobby($('hobby-picker').value);
    $('hobby-picker').value = '';
});
$('custom-mode').addEventListener('change', render);
for (const button of document.querySelectorAll('[data-preset]')) {
    button.addEventListener('click', () => {
        $('shape').value = button.dataset.preset;
        $('color').value = button.dataset.preset.includes('triangle') ? '#e0ab00' : '#d32945';
        for (const preset of document.querySelectorAll('[data-preset]')) preset.setAttribute('aria-pressed', String(preset === button));
        updateSelected();
    });
}
for (const id of ['shape', 'color']) {
    $(id).addEventListener('input', () => {
        for (const preset of document.querySelectorAll('[data-preset]')) preset.setAttribute('aria-pressed', String(preset.dataset.preset === $('shape').value));
    });
}
for (const id of ['shape', 'color', 'size']) $(id).addEventListener('change', updateSelected);
$('opacity').addEventListener('input', () => {
    try {
        localStorage.setItem('hobby-map-opacity', $('opacity').value);
    } catch {
        message('Opacity changed. Browser storage unavailable.');
    }
    render();
});
$('new-mark').addEventListener('click', () => selectMark(null));
$('delete-mark').addEventListener('click', () => {
    if (selectedId) removeMark(selectedId);
});
$('clear').addEventListener('click', () => {
    remember();
    marksByChart[chartKey] = [];
    persist();
    render();
    message('Marks cleared on this chart. Undo to restore.');
});
for (const action of ['undo', 'redo']) {
    $(action).addEventListener('click', () => {
        const history = histories[chartKey];
        const other = action === 'undo' ? 'redo' : 'undo';
        history[other].push(structuredClone(marks()));
        marksByChart[chartKey] = history[action].pop();
        persist();
        render();
        message(action === 'undo' ? 'Last change undone.' : 'Change restored.');
    });
}
$('zoom').addEventListener('change', () => {
    $('sheet').style.width = $('zoom').value === 'fit' ? '100%' : `${charts[chartKey].width * Number($('zoom').value)}px`;
});
$('chart').addEventListener('change', () => {
    selectedId = null;
    viewedHobbyId = null;
    focusedHobbyId = null;
    graph = null;
    chartKey = $('chart').value;
    const chart = charts[chartKey];
    image.width = chart.width;
    image.height = chart.height;
    image.src = `${chartKey}.jpg`;
    image.alt = `${$('chart').selectedOptions[0].textContent}. Original supplied Japanese hobby chart.`;
    overlay.setAttribute('viewBox', `0 0 ${chart.width} ${chart.height}`);
    $('y').max = chart.height;
    setPosition({ x: chart.width / 2, y: chart.height / 2 });
    render();
    loadChart();
});

$('generate').addEventListener('click', async () => {
    $('generate').disabled = true;
    message('Generating full-resolution PNG…');
    try {
        const blob = await makePng(image, structuredClone(marks()), $('center').checked, Number($('opacity').value) / 100);
        if (exportUrl) URL.revokeObjectURL(exportUrl);
        exportUrl = URL.createObjectURL(blob);
        exportFile = new File([blob], `hobby-map-${chartKey}.png`, { type: 'image/png' });
        $('export-preview').src = exportUrl;
        $('export-preview').width = charts[chartKey].width;
        $('export-preview').height = charts[chartKey].height;
        $('download').href = exportUrl;
        $('download').download = exportFile.name;
        const canShare = typeof navigator.canShare === 'function' && navigator.canShare({ files: [exportFile] });
        $('share').disabled = !canShare;
        $('share-help').textContent = canShare ? 'Share opens your device’s share sheet. Nothing is sent until you choose a destination.' : 'File sharing is unavailable in this browser. Download the PNG and share it from your device.';
        $('export-dialog').showModal();
        message(`PNG ready: ${image.naturalWidth} × ${image.naturalHeight} pixels.`);
    } catch (error) {
        message(`Image generation failed: ${error.message}. Try again.`);
    } finally {
        $('generate').disabled = !ready;
    }
});
$('share').addEventListener('click', async () => {
    try {
        await navigator.share({ files: [exportFile], title: 'My hobby map' });
        $('share-help').textContent = 'Image shared.';
    } catch (error) {
        $('share-help').textContent = error.name === 'AbortError' ? 'Sharing canceled. Your image is still ready to download.' : 'Could not share. Download the PNG instead.';
    }
});
$('close').addEventListener('click', () => $('export-dialog').close());
new ResizeObserver(render).observe(overlay);
render();
loadChart();
