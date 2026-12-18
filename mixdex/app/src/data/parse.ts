export const CLAP_TOKEN = '👏';

const norm = (s: string): string =>
  s
    .replace(/[（]/g, '(')
    .replace(/[）]/g, ')')
    .replace(/[［]/g, '[')
    .replace(/[］]/g, ']')
    .replace(/\r/g, '')
    .replace(/-\s*\n\s*-/g, '')
    .replace(/◯|〇/g, '○');

export interface ParsedChantBody {
  sequence: string[];
  extension: string[];
  layout: number[];
  extLayout: number[];
  initiator: string | null;
  notes: string[];
  baisoku: number;
  readingsHint: Record<number, string>;
  extHint: Record<number, string>;
}

export function parseBody(text: string): ParsedChantBody {
  let s = norm(text);
  const notes: string[] = [];
  let initiator: string | null = null;
  let baisoku = 0;

  s = s.replace(/【発動】([^\n]*)/g, (_, w: string) => {
    initiator = [initiator, w.trim()].filter(Boolean).join('\n');
    return '';
  });
  s = s.replace(/【([^】]*)】([^\n]*)/g, (_, tag: string, w: string) => {
    notes.push(`${tag} ${w.trim()}`);
    return '';
  });
  s = s.replace(/\((?:⇒|←)([^)]*)\)/g, (m: string) => {
    notes.push(m.slice(1, -1));
    if (/倍/.test(m)) baisoku = Math.max(baisoku, /倍倍/.test(m) ? 4 : 2);
    return '';
  });
  s = s.replace(/\[倍速\]/g, () => {
    baisoku = Math.max(baisoku, 2);
    return '';
  });
  s = s.replace(/\((?:クラップ|パン|👏)\)/g, ` ${CLAP_TOKEN} `);
  s = s.replace(/△/g, ' ');

  const rows: (({ w: string; ext: boolean }[]) | null)[] = [];
  let cur: { w: string; ext: boolean }[] = [];
  let inExt = false;
  const flush = () => {
    if (cur.length) rows.push(cur);
    cur = [];
  };

  const lines = s.split('\n');
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flush();
      rows.push(null);
      continue;
    }
    let buf = '';
    const chunks: { text?: string; ext?: boolean; close?: boolean }[] = [];
    for (const ch of line) {
      if (ch === '[') {
        if (buf.trim()) chunks.push({ text: buf, ext: inExt });
        buf = '';
        inExt = true;
      } else if (ch === ']') {
        if (buf.trim()) chunks.push({ text: buf, ext: true });
        buf = '';
        inExt = false;
        chunks.push({ close: true });
      } else {
        buf += ch;
      }
    }
    if (buf.trim()) chunks.push({ text: buf, ext: inExt });

    for (const c of chunks) {
      if (c.close || !c.text) continue;
      for (const w of c.text.trim().split(/\s+/)) {
        if (!w) continue;
        cur.push({ w, ext: !!c.ext });
      }
    }
    flush();
  }
  flush();

  type OutItem =
    | { brk: true }
    | { rowEnd: true }
    | { t: string; r?: string; ext: boolean; row: number };

  const out: OutItem[] = [];
  let rowNo = 0;
  let lastRowWasBreak = true;

  for (const row of rows) {
    if (row === null) {
      if (!lastRowWasBreak) {
        out.push({ brk: true });
        lastRowWasBreak = true;
      }
      continue;
    }
    lastRowWasBreak = false;
    for (const { w, ext } of row) {
      let t = w;
      let reading: string | undefined;
      const rm = t.match(/^(.+?)\(([ぁ-ゟァ-ヿー]+)\)$/);
      if (rm) {
        t = rm[1];
        reading = rm[2];
      }
      let n = 1;
      const xm = t.match(/^(.+?)×(\d+)$/);
      if (xm) {
        t = xm[1];
        n = +xm[2];
      }
      t = t.replace(/[()]/g, '');
      if (!t) continue;
      for (let i = 0; i < n; i++) {
        out.push({ t, r: reading, ext, row: rowNo });
      }
    }
    out.push({ rowEnd: true });
    rowNo++;
  }

  const toks = out.filter((o): o is { t: string; r?: string; ext: boolean; row: number } => 't' in o);
  let lastBody = -1;
  toks.forEach((t, i) => {
    if (!t.ext) lastBody = i;
  });
  toks.forEach((t, i) => {
    if (i < lastBody) t.ext = false;
  });

  const sequence: string[] = [];
  const extension: string[] = [];
  const readingsHint: Record<number, string> = {};
  const extHint: Record<number, string> = {};
  const layout: number[] = [];
  const extLayout: number[] = [];

  let curLayout = layout;
  let curCount = 0;
  let curExt = false;

  const closeRow = () => {
    if (curCount) {
      curLayout.push(curCount);
      curCount = 0;
    }
  };

  for (const o of out) {
    if ('brk' in o) {
      closeRow();
      if (!curExt && layout.length && layout[layout.length - 1] !== 0) {
        layout.push(0);
      }
      continue;
    }
    if ('rowEnd' in o) {
      closeRow();
      continue;
    }
    if (o.ext !== curExt) {
      closeRow();
      curExt = o.ext;
      curLayout = curExt ? extLayout : layout;
    }
    if (o.ext) {
      extension.push(o.t);
      if (o.r) extHint[extension.length - 1] = o.r;
    } else {
      sequence.push(o.t);
      if (o.r) readingsHint[sequence.length - 1] = o.r;
    }
    curCount++;
  }
  closeRow();
  while (layout.length && layout[layout.length - 1] === 0) layout.pop();

  return { sequence, extension, layout, extLayout, initiator, notes, baisoku, readingsHint, extHint };
}

export interface RawSeedEntry {
  name: string;
  jp: string;
  category: string;
  timing: number;
  trigger: string;
  flags: string;
  comments: string[];
  body: string;
}

export function parseSeedFile(raw: string): RawSeedEntry[] {
  const entries: { head: string; body: string[] }[] = [];
  let cur: { head: string; body: string[] } | null = null;
  for (const line of raw.split('\n')) {
    if (line.startsWith('# ')) {
      if (cur) entries.push(cur);
      cur = { head: line.slice(2), body: [] };
    } else if (cur) {
      cur.body.push(line);
    }
  }
  if (cur) entries.push(cur);

  return entries.map((e) => {
    const f = e.head.split('|').map((x) => x.trim());
    const [nm, category, timing, trigger, ...rest] = f;
    const flags = rest.join(' ');
    const split = nm.lastIndexOf(' / ');
    const en = split < 0 ? nm : nm.slice(0, split);
    const jp = split < 0 ? '' : nm.slice(split + 3);
    const body = e.body.filter((l) => !l.startsWith('>')).join('\n').trim();
    const comments = e.body
      .filter((l) => l.startsWith('>'))
      .map((l) => l.slice(1).trim());
    return {
      name: en.trim(),
      jp: jp.trim(),
      category: category || 'Theme',
      timing: Number(timing) || 0,
      trigger: trigger || '',
      flags,
      comments,
      body,
    };
  });
}

/** Group token indices into stanzas of rows from a layout array (0 = stanza break). */
export function rowsOf(n: number, layout?: number[]): number[][][] {
  const sum = (layout || []).reduce((a, b) => a + b, 0);
  const lay =
    sum === n && layout?.length
      ? layout
      : Array.from({ length: Math.ceil(n / 4) }, (_, i) => Math.min(4, n - i * 4));
  const stanzas: number[][][] = [[]];
  let idx = 0;
  for (const c of lay) {
    if (c === 0) {
      if (stanzas[stanzas.length - 1].length) stanzas.push([]);
      continue;
    }
    stanzas[stanzas.length - 1].push(Array.from({ length: c }, () => idx++));
  }
  return stanzas.filter((s) => s.length > 0);
}
