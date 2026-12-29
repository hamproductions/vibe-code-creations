const VISION = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3';
const MODEL_BASE = 'https://storage.googleapis.com/mediapipe-models/image_segmenter';

// `background`: the first mask of this model is everything except people.
export const MODELS = {
  multiclass: {
    label: 'Selfie Multiclass (best accuracy)',
    url: `${MODEL_BASE}/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite`,
    background: true
  },
  selfie: {
    label: 'Selfie (fast, close-up only)',
    url: `${MODEL_BASE}/selfie_segmenter/float16/latest/selfie_segmenter.tflite`,
    background: false
  }
};

// A lost graphics context answers every question with zeros, and zeros can mean "nobody here".
function graphicsAnswer(canvas) {
  const gl = canvas?.getContext('webgl2') ?? canvas?.getContext('webgl');
  if (!gl) return true;
  const framebuffer = gl.getParameter(gl.FRAMEBUFFER_BINDING);
  const color = gl.getParameter(gl.COLOR_CLEAR_VALUE);
  const writable = gl.getParameter(gl.COLOR_WRITEMASK);
  const scissor = gl.isEnabled(gl.SCISSOR_TEST);
  if (gl.isContextLost()) return false;
  const pixel = new Uint8Array(4);
  const pack = gl.PIXEL_PACK_BUFFER ? gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING) : null;
  if (pack) gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.disable(gl.SCISSOR_TEST);
  gl.colorMask(true, true, true, true);
  gl.clearColor(1, 1, 1, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  if (pack) gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
  gl.clearColor(...color);
  gl.colorMask(...writable);
  if (scissor) gl.enable(gl.SCISSOR_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  return pixel[0] === 255;
}

const isLost = (canvas) => Boolean((canvas?.getContext('webgl2') ?? canvas?.getContext('webgl'))?.isContextLost());

export function createDetector(segmenter, { background }, canvas) {
  let time = 0;
  return {
    // Answers how likely each point is a person, or throws. It never answers with a guess.
    detect(picture) {
      let found = null;
      time = Math.max(performance.now(), time + 1);
      segmenter.segmentForVideo(picture, time, ({ confidenceMasks }) => {
        const mask = confidenceMasks?.[0];
        if (!mask) return;
        const values = mask.getAsFloat32Array();
        found = { person: background ? values.map((value) => 1 - value) : values.slice(), w: mask.width, h: mask.height };
      });
      if (!found?.person.length || found.person.length !== found.w * found.h) throw new Error('The person detection gave no answer.');
      let least = Infinity;
      let most = -Infinity;
      for (let i = 0; i < found.person.length; i++) {
        const value = found.person[i];
        if (!(value > -0.01 && value < 1.01)) throw new Error('The person detection gave an unusable answer.');
        if (value < least) least = value;
        if (value > most) most = value;
      }
      if (isLost(canvas) || (least === most && !graphicsAnswer(canvas))) throw new Error('The person detection lost its graphics memory.');
      return found;
    },
    close() {
      try {
        segmenter.close();
      } catch (error) {
        console.warn('Closing the person detection failed:', error);
      }
    }
  };
}

export async function loadDetector(name, delegates) {
  const { ImageSegmenter, FilesetResolver } = await import(`${VISION}/+esm`);
  const files = await FilesetResolver.forVisionTasks(`${VISION}/wasm`);
  let failure;
  for (const delegate of delegates) {
    const canvas = document.createElement('canvas');
    try {
      const segmenter = await ImageSegmenter.createFromOptions(files, {
        canvas,
        baseOptions: { modelAssetPath: MODELS[name].url, delegate },
        runningMode: 'VIDEO',
        outputCategoryMask: false,
        outputConfidenceMasks: true
      });
      return createDetector(segmenter, MODELS[name], canvas);
    } catch (error) {
      failure = error;
    }
  }
  throw failure;
}
