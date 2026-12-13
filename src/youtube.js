import { Innertube, Platform, Constants } from 'youtubei.js/web';
import { ytFetch, fetchBinary } from './transport.js';

// youtubei.js exige un évaluateur JS pour déchiffrer les URL de flux (signature + paramètre n).
// Le script à évaluer vient du lecteur officiel de YouTube et se termine déjà par « return process(...) ».
Platform.shim.eval = (data) => new Function(data.output)();

// Clients InnerTube essayés dans l'ordre : le premier qui fournit un flux téléchargeable gagne.
const CLIENTS = ['ANDROID_VR', 'TV', 'IOS', 'WEB_EMBEDDED', 'MWEB'];
const CHUNK = 10 * 1024 * 1024; // 10 Mo par requête : évite le bridage de googlevideo

let ytPromise = null;
function getClient() {
  ytPromise ??= Innertube.create({ fetch: ytFetch, generate_session_locally: true, retrieve_player: true }).catch((err) => {
    ytPromise = null; // on retentera à la prochaine vidéo
    throw new Error('YouTube injoignable (' + err.message + ')');
  });
  return ytPromise;
}

/** Extrait l'identifiant d'une URL YouTube (watch, youtu.be, shorts, music, embed, live). */
export function parseVideoId(input) {
  const s = (input || '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  let u;
  try {
    u = new URL(s.startsWith('http') ? s : 'https://' + s);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  const valid = (id) => (/^[\w-]{11}$/.test(id || '') ? id : null);
  if (host === 'youtu.be') return valid(u.pathname.slice(1, 12));
  if (host !== 'youtube.com' && host !== 'youtube-nocookie.com') return null;
  const v = u.searchParams.get('v');
  if (v) return valid(v.slice(0, 11));
  const m = u.pathname.match(/^\/(shorts|embed|live|v)\/([\w-]{11})/);
  return m ? m[2] : null;
}

function audioFormats(info) {
  const all = info.streaming_data?.adaptive_formats ?? [];
  return all
    .filter((f) => f.has_audio && !f.has_video)
    .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
}

async function downloadFormat(yt, format, userAgent, onProgress, signal) {
  const base = await format.decipher(yt.session.player);
  const total = format.content_length || 0;
  if (!total) return fetchBinary(base, { userAgent, signal });

  const out = new Uint8Array(total);
  let pos = 0;
  while (pos < total) {
    const end = Math.min(pos + CHUNK, total) - 1;
    const part = await fetchBinary(`${base}&range=${pos}-${end}`, { userAgent, signal });
    out.set(part.subarray(0, total - pos), pos);
    pos += part.length;
    if (!part.length) throw new Error('Flux interrompu');
    onProgress?.(pos / total);
  }
  return out;
}

/**
 * Récupère le titre et le meilleur flux audio d'une vidéo.
 * Retourne { title, data: Uint8Array, mime } ; data peut contenir plusieurs candidats si le décodage échoue.
 */
export async function fetchAudio(videoId, { onStatus, onProgress, signal } = {}) {
  const yt = await getClient();
  let lastError = null;
  let title = null;

  for (const client of CLIENTS) {
    try {
      onStatus?.('Analyse…');
      const info = await yt.getBasicInfo(videoId, { client });
      title ??= info.basic_info?.title;
      const status = info.playability_status?.status;
      if (status && status !== 'OK') {
        lastError = new Error(info.playability_status?.reason || 'Vidéo indisponible');
        continue;
      }
      const formats = audioFormats(info);
      if (!formats.length) continue;
      const userAgent = Constants.CLIENTS[client]?.USER_AGENT;
      onStatus?.('Téléchargement…');
      const candidates = [];
      for (const f of formats) {
        try {
          const data = await downloadFormat(yt, f, userAgent, onProgress, signal);
          candidates.push({ data, mime: f.mime_type });
          // Un seul flux suffit ; on garde la liste au cas où le décodage échoue sur ce format.
          return { title: title || videoId, candidates, more: formats.slice(formats.indexOf(f) + 1), yt, userAgent };
        } catch (err) {
          if (signal?.aborted) throw err;
          lastError = err;
          if (err.status === 403) break; // ce client est refusé : on passe au suivant
        }
      }
    } catch (err) {
      if (signal?.aborted) throw err;
      lastError = err;
    }
  }
  throw lastError || new Error('Aucun flux audio trouvé');
}

/** Télécharge un format de secours (utilisé si le navigateur ne sait pas décoder le premier). */
export async function fetchFallback(ctx, onProgress, signal) {
  const f = ctx.more.shift();
  if (!f) return null;
  const data = await downloadFormat(ctx.yt, f, ctx.userAgent, onProgress, signal);
  return { data, mime: f.mime_type };
}
