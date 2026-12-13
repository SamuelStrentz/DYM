/**
 * Couche réseau unique de l'appli.
 * Dans l'APK, les requêtes partent en natif depuis le téléphone (CapacitorHttp) :
 * pas de CORS, pas de proxy, et c'est l'adresse IP du téléphone que YouTube voit.
 */
import { Capacitor, CapacitorHttp } from '@capacitor/core';

export const isNative = Capacitor.isNativePlatform();

function notNative() {
  throw new Error('DYM fonctionne uniquement dans l\'appli Android (APK)');
}

const toBase64 = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

export function fromBase64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * fetch compatible youtubei.js, qui renvoie une vraie Response.
 * Attention : youtubei.js appelle fetch(request, { body, headers }) — le corps et les en-têtes
 * sont dans le second argument, pas dans l'objet Request.
 */
export async function ytFetch(input, init = {}) {
  if (!isNative) notNative();
  const isReq = input instanceof Request;
  const url = isReq ? input.url : String(input);
  const method = (init.method || (isReq ? input.method : 'GET')).toUpperCase();
  const headers = {};
  new Headers(init.headers || (isReq ? input.headers : undefined)).forEach((v, k) => (headers[k] = v));

  let body = init.body;
  if (body == null && isReq && !['GET', 'HEAD'].includes(method)) body = await input.arrayBuffer();

  const options = { url, method, headers, responseType: 'text' };
  if (body != null && !['GET', 'HEAD'].includes(method)) {
    const type = headers['content-type'] || '';
    const bytes = typeof body === 'string' ? null
      : ArrayBuffer.isView(body) ? new Uint8Array(body.buffer, body.byteOffset, body.byteLength)
      : new Uint8Array(body);
    if (type.includes('json') || type.startsWith('text') || typeof body === 'string') {
      options.data = typeof body === 'string' ? body : new TextDecoder().decode(bytes);
    } else {
      options.data = toBase64(bytes);
      options.dataType = 'file';
    }
  }

  const res = await CapacitorHttp.request(options);
  // Le natif convertit déjà le JSON en objet : on le remet en texte pour youtubei.js.
  const text = typeof res.data === 'string' ? res.data : JSON.stringify(res.data ?? '');
  const noBody = res.status === 204 || res.status === 304;
  const response = new Response(noBody ? null : text, { status: res.status, headers: res.headers });
  Object.defineProperty(response, 'url', { value: res.url || url });
  return response;
}

/** Télécharge un binaire (flux audio). Lève une erreur avec .status si HTTP != 2xx. */
export async function fetchBinary(url, { userAgent } = {}) {
  if (!isNative) notNative();
  const res = await CapacitorHttp.request({
    url,
    method: 'GET',
    headers: userAgent ? { 'user-agent': userAgent } : {},
    responseType: 'arraybuffer',
  });
  if (res.status < 200 || res.status >= 300) {
    const err = new Error(`HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return fromBase64(res.data);
}
