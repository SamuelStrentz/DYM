import { Mp3Encoder } from '@breezystack/lamejs';

const BLOCK = 1152 * 20;

function toInt16(f32) {
  const out = new Int16Array(f32.length);
  for (let i = 0; i < f32.length; i++) {
    const s = Math.max(-1, Math.min(1, f32[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

self.onmessage = ({ data }) => {
  try {
    const { pcm, sampleRate, kbps } = data;
    const left = toInt16(pcm[0]);
    const right = pcm[1] ? toInt16(pcm[1]) : null;
    const encoder = new Mp3Encoder(right ? 2 : 1, sampleRate, kbps);
    const chunks = [];
    let lastReport = 0;
    for (let i = 0; i < left.length; i += BLOCK) {
      const l = left.subarray(i, i + BLOCK);
      const buf = right ? encoder.encodeBuffer(l, right.subarray(i, i + BLOCK)) : encoder.encodeBuffer(l);
      if (buf.length) chunks.push(new Uint8Array(buf));
      const p = i / left.length;
      if (p - lastReport > 0.02) {
        lastReport = p;
        self.postMessage({ type: 'progress', value: p });
      }
    }
    const end = encoder.flush();
    if (end.length) chunks.push(new Uint8Array(end));
    self.postMessage({ type: 'done', chunks });
  } catch (err) {
    self.postMessage({ type: 'error', message: err.message });
  }
};
