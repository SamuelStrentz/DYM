// Contrôle anti-robot de YouTube (BotGuard), exécuté dans le WebView de l'appli.
// Il produit des « PO tokens » : sans eux, YouTube refuse les flux audio (HTTP 403).
// Librairie gratuite bgutils-js : https://github.com/LuanRT/BgUtils
import { BotGuardClient, getChallenge } from 'bgutils-js/botguard';
import { WebPoMinter } from 'bgutils-js/webpo';
import { buildURL, getHeaders } from 'bgutils-js/utils';
import { ytFetch } from './transport.js';

// Clé de requête utilisée par le lecteur web de YouTube.
const REQUEST_KEY = 'O43z0dpjhgX20SCx4KAo';

const withUserAgent = (headers) => ({ ...headers, 'user-agent': navigator.userAgent });

/** Lance BotGuard et renvoie un « minter » capable de fabriquer des jetons. */
export async function createPoMinter() {
  const challenge = await getChallenge({
    requestKey: REQUEST_KEY,
    fetchFunction: (url, init) => ytFetch(url, { ...init, headers: withUserAgent(init.headers) }),
  });
  const script = challenge.interpreterJavascript?.privateDoNotAccessOrElseSafeScriptWrappedValue;
  if (!script) throw new Error('script BotGuard introuvable');
  new Function(script)();

  const botguard = await BotGuardClient.create({
    program: challenge.program,
    globalName: challenge.globalName,
    globalObject: globalThis,
  });
  const webPoSignalOutput = [];
  const botguardResponse = await botguard.snapshot({ webPoSignalOutput });

  const res = await ytFetch(buildURL('GenerateIT'), {
    method: 'POST',
    headers: withUserAgent(getHeaders()),
    body: JSON.stringify([REQUEST_KEY, botguardResponse]),
  });
  const data = await res.json();
  if (typeof data?.[0] !== 'string') throw new Error(`jeton d'intégrité refusé (HTTP ${res.status})`);

  return WebPoMinter.create({ integrityToken: data[0] }, webPoSignalOutput);
}
