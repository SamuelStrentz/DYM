// Conversion audio → MP3, entièrement sur l'appareil.
// 1. Le navigateur décode le flux YouTube (Opus/WebM ou AAC/M4A) en PCM.
// 2. Un Web Worker encode le PCM en MP3 avec LAME (lamejs), sans bloquer l'interface.

export const MP3_KBPS = 192;
const SAMPLE_RATE = 44100;

async function decode(bytes) {
  const ctx = new OfflineAudioContext(2, 1, SAMPLE_RATE);
  // decodeAudioData détache le buffer : on lui passe une copie.
  return ctx.decodeAudioData(bytes.slice().buffer);
}

function encode(audioBuffer, onProgress) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./mp3-worker.js', import.meta.url), { type: 'module' });
    const channels = Math.min(audioBuffer.numberOfChannels, 2);
    const pcm = [];
    for (let c = 0; c < channels; c++) pcm.push(audioBuffer.getChannelData(c).slice());
    worker.onmessage = ({ data }) => {
      if (data.type === 'progress') onProgress?.(data.value);
      else if (data.type === 'done') {
        worker.terminate();
        resolve(new Blob(data.chunks, { type: 'audio/mpeg' }));
      } else if (data.type === 'error') {
        worker.terminate();
        reject(new Error(data.message));
      }
    };
    worker.onerror = (e) => {
      worker.terminate();
      reject(new Error(e.message || 'Erreur d\'encodage'));
    };
    worker.postMessage(
      { pcm, sampleRate: audioBuffer.sampleRate, kbps: MP3_KBPS },
      pcm.map((a) => a.buffer),
    );
  });
}

/** Décode puis encode. Lève une erreur « decode » si le format source n'est pas lisible. */
export async function toMp3(bytes, onProgress) {
  let audio;
  try {
    audio = await decode(bytes);
  } catch {
    const err = new Error('Format audio non décodable par ce navigateur');
    err.code = 'decode';
    throw err;
  }
  return encode(audio, onProgress);
}
