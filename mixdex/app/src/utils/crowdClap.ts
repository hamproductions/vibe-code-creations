const PEOPLE = 14;
const REFLECTIONS = 7;
const SPREAD = 0.024;
const ROOM = 0.2;
const LENGTH = 0.34;
const VARIANTS = 3;
const LEVEL = 0.44;

/** Seconds from the start of the sound to the moment most hands meet. */
export const CLAP_CENTRE = SPREAD / 2;

const between = (low: number, high: number) => low + Math.random() * (high - low);

function addHands(
  channels: Float32Array[],
  rate: number,
  time: number,
  pitch: number,
  decay: number,
  level: number,
  pan: number
): void {
  const from = Math.floor(time * rate);
  const count = Math.min(Math.floor(decay * 7 * rate), channels[0].length - from);
  const angle = (2 * Math.PI * pitch) / rate;
  const radius = Math.exp((-Math.PI * pitch) / (2.2 * rate));
  let last = 0;
  let before = 0;
  for (let i = 0; i < count; i++) {
    const noise = (Math.random() * 2 - 1) * Math.exp(-i / (decay * rate));
    const sample = (1 - radius) * noise + 2 * radius * Math.cos(angle) * last - radius * radius * before;
    before = last;
    last = sample;
    channels[0][from + i] += sample * level * (1 - pan);
    channels[1][from + i] += sample * level * pan;
  }
}

/** A small crowd: every pair of hands meets a little apart, and the room answers for a fifth of a second. */
export function crowdClap(rate: number): Float32Array<ArrayBuffer>[] {
  const channels = [0, 1].map(() => new Float32Array(Math.floor(LENGTH * rate)));
  for (let person = 0; person < PEOPLE; person++) {
    const time = ((Math.random() + Math.random()) / 2) * SPREAD;
    const pitch = between(1000, 2700);
    const decay = between(0.004, 0.009);
    const level = between(0.5, 1);
    addHands(channels, rate, time, pitch, decay, level, between(0.25, 0.75));
    for (let k = 0; k < REFLECTIONS; k++) {
      const delay = between(0.01, ROOM);
      const faded = level * 0.4 * Math.exp(-delay / 0.055);
      addHands(channels, rate, time + delay, pitch * 0.75, decay * 1.6, faded, Math.random());
    }
  }
  const peak = Math.max(...channels.map((c) => c.reduce((top, v) => Math.max(top, Math.abs(v)), 0)));
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) channel[i] *= LEVEL / peak;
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
