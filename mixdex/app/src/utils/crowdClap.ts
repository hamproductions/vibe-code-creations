const PEOPLE = 12;
const SPREAD = 0.03;
const LENGTH = 0.24;
const VARIANTS = 4;
const LEVEL = 0.62;
const BODY = 0.16;
const BODY_FADE = 0.024;

/** Seconds from the start of the sound to the moment most hands meet. */
export const CLAP_CENTRE = SPREAD / 2;

const between = (low: number, high: number) => low + Math.random() * (high - low);

/** White noise through a resonance at `pitch`. A low `q` gives a wide, dull sound, a high one rings. */
function resonance(rate: number, pitch: number, q: number): (input: number) => number {
  const w = (2 * Math.PI * pitch) / rate;
  const alpha = Math.sin(w) / (2 * q);
  const a0 = 1 + alpha;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  return (x) => {
    const y = (alpha * (x - x2) + 2 * Math.cos(w) * y1 - (1 - alpha) * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

interface Layer {
  pitch: number;
  q: number;
  fade: number;
  level: number;
}

/** One pair of hands: the hollow between the palms, the slap of the skin and a short crack on top. */
function hands(): Layer[] {
  const palm = between(850, 1700);
  return [
    { pitch: palm * 0.5, q: 1, fade: between(0.009, 0.013), level: 0.45 },
    { pitch: palm, q: 1.6, fade: between(0.007, 0.011), level: 1.5 },
    { pitch: palm * between(1.7, 2.1), q: 1.3, fade: between(0.006, 0.009), level: 0.9 },
    { pitch: between(4200, 7500), q: 0.7, fade: between(0.003, 0.006), level: 0.36 },
  ];
}

function add(
  channels: Float32Array[],
  rate: number,
  time: number,
  { pitch, q, fade, level }: Layer,
  pan: number
): void {
  const from = Math.floor(time * rate);
  const filter = resonance(rate, pitch, q);
  const [left, right] = [Math.cos((pan * Math.PI) / 2), Math.sin((pan * Math.PI) / 2)];
  for (let i = 0; from + i < channels[0].length; i++) {
    const shape = Math.min(1, i / (0.0004 * rate)) * Math.exp(-i / (fade * rate));
    const sample = filter((Math.random() * 2 - 1) * shape) * level;
    channels[0][from + i] += sample * left;
    channels[1][from + i] += sample * right;
  }
}

/** A small crowd clapping once. The body under the hands fades straight away, so nothing repeats like an echo. */
export function crowdClap(rate: number): Float32Array<ArrayBuffer>[] {
  const channels = [0, 1].map(() => new Float32Array(Math.floor(LENGTH * rate)));
  for (let person = 0; person < PEOPLE; person++) {
    const time = ((Math.random() + Math.random()) / 2) * SPREAD;
    const loud = between(0.45, 1);
    const pan = between(0.2, 0.8);
    for (const layer of hands()) {
      add(channels, rate, time, { ...layer, level: layer.level * loud }, pan);
    }
  }
  for (const pan of [0.1, 0.9]) {
    for (const [pitch, level] of [[1100, 1.6], [2300, 0.8], [5200, 0.42]]) {
      add(channels, rate, CLAP_CENTRE, { pitch, q: 0.8, fade: BODY_FADE, level: level * BODY * Math.sqrt(PEOPLE) }, pan);
    }
  }
  const peak = Math.max(...channels.map((c) => c.reduce((top, v) => Math.max(top, Math.abs(v)), 0)));
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) {
      channel[i] = (Math.tanh((channel[i] / peak) * 1.8) / Math.tanh(1.8)) * LEVEL;
    }
  }
  return channels;
}

export function clapBuffers(ctx: BaseAudioContext): AudioBuffer[] {
  return Array.from({ length: VARIANTS }, () => {
    const channels = crowdClap(ctx.sampleRate);
    const buffer = ctx.createBuffer(2, channels[0].length, ctx.sampleRate);
    channels.forEach((channel, i) => buffer.copyToChannel(channel, i));
    return buffer;
  });
}
