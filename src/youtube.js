import { Innertube, Platform, Constants } from 'youtubei.js/web';
import { ytFetch, fetchBinary } from './transport.js';

// youtubei.js exige un évaluateur JS pour déchiffrer les URL de flux (signature + paramètre n).
// Le script à évaluer vient du lecteur officiel de YouTube et se termine déjà par « return process(...) ».
Platform.shim.eval = (data) => new Function(data.output)();

// Clients InnerTube essayés dans l'ordre : le premier qui fournit un flux téléchargeable gagne.
// Certains clients ne reçoivent plus que des flux sans URL directe (« SABR ») : on passe alors au suivant.
const CLIENTS = ['ANDROID_VR', 'TV_SIMPLY', 'TV', 'IOS', 'WEB_EMBEDDED', 'MWEB'];
const CHUNK = 10 * 1024 * 1024; // 10 Mo par requête : évite le bridage de googlevideo

let ytPromise = null;
function getClient() {
  ytPromise ??= Innertube.create({ fetch: ytFetch, generate_session_locally: false, retrieve_player: true }).catch((err) => {
    ytPromise = null; // on retentera à la prochaine vidéo
    throw new Error('YouTube injoignable (' + err.message + ')');
  });
  return ytPromise;
}

/** Extrait l'identifiant d'une URL YouTube (watch, youtu.be, shorts, music, embed, live). */
export function parseVideoId(input) {
  // Le bouton « Partager » colle parfois du texte autour du lien : on ne garde que l'URL.
  const raw = (input || '').trim();
  const s = raw.match(/https?:\/\/\S+/)?.[0] ?? raw;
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
    .filter((f) => f.has_audio && !f.has_video && (f.url || f.signature_cipher || f.cipher))
    .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
}

// Clients « applis » : leurs URL sont déjà valides telles quelles, sans passer par le lecteur web.
const RAW_URL_CLIENTS = new Set(['ANDROID_VR', 'IOS', 'ANDROID']);

/** Construit les URL candidates d'un format : brute d'abord (clients applis), puis déchiffrée. */
async function candidateUrls(yt, format, client) {
  const urls = [];
  if (RAW_URL_CLIENTS.has(client) && format.url) urls.push({ label: 'brute', url: format.url });
  try {
    const url = await format.decipher(yt.session.player);
    const n = new URL(url).searchParams.get('n') || '';
    const label = n.startsWith('enhanced_except_') ? 'déchiffrement n raté' : 'déchiffrée';
    if (!urls.some((u) => u.url === url)) urls.push({ label, url });
  } catch (err) {
    if (!urls.length) throw err;
  }
  return urls;
}

async function downloadFrom(base, total, userAgent, onProgress, signal) {
  if (!total) return fetchBinary(base, { userAgent, signal });
  const out = new Uint8Array(total);
  let pos = 0;
  while (pos < total) {
    const end = Math.min(pos + CHUNK, total) - 1;
    const part = await fetchBinary(`${base}&range=${pos}-${end}`, { userAgent, signal });
    if (!part.length) throw new Error('Flux interrompu');
    out.set(part.subarray(0, total - pos), pos);
    pos += part.length;
    onProgress?.(pos / total);
  }
  return out;
}

async function downloadFormat(yt, format, client, userAgent, onProgress, signal) {
  const tries = [];
  for (const { label, url } of await candidateUrls(yt, format, client)) {
    try {
      return await downloadFrom(url, format.content_length || 0, userAgent, onProgress, signal);
    } catch (err) {
      if (signal?.aborted || err.status !== 403) throw err;
      tries.push(`403 ${label}`);
    }
  }
  const err = new Error(tries.join(', '));
  err.status = 403;
  throw err;
}

/**
 * Récupère le titre et le meilleur flux audio d'une vidéo.
 * Retourne { title, data: Uint8Array, mime } ; data peut contenir plusieurs candidats si le décodage échoue.
 */
export async function fetchAudio(videoId, { onStatus, onProgress, signal } = {}) {
  const yt = await getClient();
  const failures = []; // diagnostic : pourquoi chaque client a échoué
  let title = null;

  for (const client of CLIENTS) {
    try {
      onStatus?.('Analyse…');
      const info = await yt.getBasicInfo(videoId, { client });
      title ??= info.basic_info?.title;
      const status = info.playability_status?.status;
      if (status && status !== 'OK') {
        failures.push(`${client} : ${info.playability_status?.reason || status}`);
        continue;
      }
      const formats = audioFormats(info);
      if (!formats.length) {
        failures.push(`${client} : aucun flux audio direct`);
        continue;
      }
      const userAgent = Constants.CLIENTS[client]?.USER_AGENT;
      onStatus?.('Téléchargement…');
      for (const [i, f] of formats.entries()) {
        try {
          const data = await downloadFormat(yt, f, client, userAgent, onProgress, signal);
          // On garde les autres formats au cas où le décodage échoue sur celui-ci.
          return { title: title || videoId, candidates: [{ data, mime: f.mime_type }], more: formats.slice(i + 1), yt, client, userAgent };
        } catch (err) {
          if (signal?.aborted) throw err;
          if (err.status === 403 || i === formats.length - 1) {
            failures.push(`${client} : ${err.message}`);
            break; // ce client est refusé : on passe au suivant
          }
        }
      }
    } catch (err) {
      if (signal?.aborted) throw err;
      failures.push(`${client} : ${err.message}`);
    }
  }
  throw new Error('Aucun flux audio téléchargeable (' + failures.join(' · ') + ')');
}

/** Télécharge un format de secours (utilisé si le navigateur ne sait pas décoder le premier). */
export async function fetchFallback(ctx, onProgress, signal) {
  const f = ctx.more.shift();
  if (!f) return null;
  const data = await downloadFormat(ctx.yt, f, ctx.client, ctx.userAgent, onProgress, signal);
  return { data, mime: f.mime_type };
}
