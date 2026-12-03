export const escapeText = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character]);

export async function loadGraph(key) {
    const response = await fetch(`data/${key}.json`);
    if (!response.ok) throw new Error('Hobby data could not load.');
    const data = await response.json();
    const ids = new Set();
    for (const item of data.items) {
        if (!/^[a-z0-9-]+$/.test(item.id) || ids.has(item.id) || !item.ja || !item.en || !Number.isFinite(item.x) || !Number.isFinite(item.y) || item.x < 0 || item.x > data.width || item.y < 0 || item.y > data.height || item.labelBox.length !== 4 || item.labelBox.some(value => !Number.isFinite(value))) throw new Error('Invalid hobby mapping.');
        ids.add(item.id);
    }
    return data;
}

export function costAt(data, x) {
    const ticks = data.axis.costTicks;
    let index = ticks.findIndex(tick => tick.x >= x);
    if (index === 0) index = 1;
    if (index === -1) index = ticks.length - 1;
    const left = ticks[index - 1];
    const right = ticks[index];
    return Math.exp(Math.log(left.value) + (x - left.x) / (right.x - left.x) * Math.log(right.value / left.value));
}

export function annualCost(data, x) {
    const cost = Number(costAt(data, x).toPrecision(2));
    return `≈¥${cost.toLocaleString('en-US')}/year`;
}

export function statusAt(data, y) {
    const neutral = data.axis.status.neutral;
    if (neutral !== null) return y < neutral ? 'Higher-status side' : 'Lower-status side';
    return data.axis.plot.top === 323 ? 'Lower-status detail map' : 'Higher-status detail map';
}

export function hobbyTargets(data, selectedHobbyId, marks, focusedHobbyId) {
    return data.items.map(item => {
        const [x, y, width, height] = item.labelBox;
        const label = `${item.ja} · ${item.en}`;
        return `<g class="hobby${item.id === selectedHobbyId ? ' active' : ''}" data-hobby="${item.id}" tabindex="${item.id === (focusedHobbyId || data.items[0].id) ? '0' : '-1'}" role="button" aria-pressed="${marks.some(mark => mark.hobbyId === item.id)}" aria-label="${escapeText(label)}"><title>${escapeText(label)} · ${annualCost(data, item.x)}</title><rect class="hobby-label-hit" x="${x - 2}" y="${y - 2}" width="${width + 4}" height="${height + 4}" fill="transparent"/><circle class="hobby-icon-hit" cx="${item.x}" cy="${item.y}" r="20" fill="transparent"/></g>`;
    }).join('');
}
