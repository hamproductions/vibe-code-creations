export function centerOf(marks) {
    if (!marks.length) return null;
    return marks.reduce((center, mark) => ({ x: center.x + mark.x / marks.length, y: center.y + mark.y / marks.length }), { x: 0, y: 0 });
}

function shapePath(mark) {
    const r = mark.size / 2;
    const attributes = `fill="${mark.shape.startsWith('filled-') ? mark.color : 'none'}" stroke="${mark.color}" stroke-width="5" stroke-linejoin="round"`;
    if (mark.shape === 'triangle' || mark.shape === 'filled-triangle') return `<path d="M 0 ${-r} L ${r} ${r} L ${-r} ${r} Z" ${attributes}/>`;
    if (mark.shape === 'star') {
        const points = Array.from({ length: 10 }, (_, index) => {
            const angle = index * Math.PI / 5 - Math.PI / 2;
            const radius = index % 2 ? r * .4 : r;
            return `${Math.cos(angle) * radius},${Math.sin(angle) * radius}`;
        }).join(' ');
        return `<polygon points="${points}" ${attributes}/>`;
    }
    if (mark.shape === 'double-circle') return `<circle r="${r}" ${attributes}/><circle r="${r * .65}" ${attributes}/>`;
    if (mark.shape === 'square') return `<rect x="${-r}" y="${-r}" width="${mark.size}" height="${mark.size}" ${attributes}/>`;
    if (mark.shape === 'diamond') return `<path d="M 0 ${-r} L ${r} 0 L 0 ${r} L ${-r} 0 Z" ${attributes}/>`;
    if (mark.shape === 'cross') return `<path d="M ${-r} ${-r} L ${r} ${r} M ${r} ${-r} L ${-r} ${r}" ${attributes} fill-opacity="0"/>`;
    return `<circle r="${r}" ${attributes}/>`;
}

export function markerShape(mark, opacity = .45) {
    return `<g opacity="${opacity}">${shapePath(mark)}</g>`;
}

export function centerShape(center) {
    if (!center) return '';
    return `<g transform="translate(${center.x} ${center.y})" pointer-events="none" aria-hidden="true"><circle r="16" fill="white" stroke="#111" stroke-width="3"/><path d="M -25 0 H 25 M 0 -25 V 25" fill="none" stroke="white" stroke-width="8"/><path d="M -25 0 H 25 M 0 -25 V 25" fill="none" stroke="#111" stroke-width="3"/></g>`;
}

export function artwork(marks, showCenter, opacity = .45) {
    return marks.map(mark => `<g transform="translate(${mark.x} ${mark.y})">${markerShape(mark, opacity)}</g>`).join('') + (showCenter ? centerShape(centerOf(marks)) : '');
}

export async function makePng(image, marks, showCenter, opacity = .45) {
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}">${artwork(marks, showCenter, opacity)}</svg>`;
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    try {
        const overlay = new Image();
        overlay.src = url;
        await overlay.decode();
        context.drawImage(overlay, 0, 0);
        return await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not encode image.')), 'image/png'));
    } finally {
        URL.revokeObjectURL(url);
    }
}
