import './style.css';
import { parseVideoId, fetchAudio, fetchFallback } from './youtube.js';
import { toMp3 } from './mp3.js';
import { isNative } from './transport.js';
import { saveMp3, openOutputFolder, applySystemBars, notify, notifyPermission, requestNotifyPermission, keepAlive } from './native.js';

const $ = (sel) => document.querySelector(sel);
const fieldsEl = $('#fields');
const tpl = $('#tpl-field');
const btnAdd = $('#btn-add');
const btnConvert = $('#btn-convert');
const dlgResult = $('#dlg-result');
const dlgSettings = $('#dlg-settings');
const resultList = $('#result-list');
const btnDlAll = $('#btn-dl-all');
const optNotify = $('#opt-notify');
const saveHint = $('#save-hint');
const notifyHint = $('#notify-hint');

const DL_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4h2v9.2l3.3-3.3 1.4 1.4L12 17l-5.7-5.7 1.4-1.4 3.3 3.3zM5 18h14v2H5z"/></svg>';
const SETTINGS_KEY = 'dym.settings';

let results = []; // { title, blob, url, error }

$('#app-version').textContent = __APP_VERSION__;

/* ---------- Champs ---------- */

function addField(focus = false) {
  const node = tpl.content.firstElementChild.cloneNode(true);
  node.querySelector('.remove').addEventListener('click', () => node.remove());
  fieldsEl.append(node);
  if (focus) node.querySelector('input').focus();
  return node;
}

function resetHome() {
  results = [];
  fieldsEl.replaceChildren();
  addField();
}

function setStatus(field, text, { progress = null, state = '' } = {}) {
  const box = field.querySelector('.status');
  box.hidden = false;
  box.className = 'status ' + state;
  box.querySelector('.status-text').textContent = text;
  if (progress !== null) box.querySelector('.bar-fill').style.width = Math.round(progress * 100) + '%';
}

function setBusy(busy) {
  document.body.classList.toggle('busy', busy);
  btnAdd.disabled = busy;
  btnConvert.disabled = busy;
  fieldsEl.querySelectorAll('input').forEach((i) => (i.disabled = busy));
}

btnAdd.addEventListener('click', () => addField(true));

/* ---------- File d'attente ---------- */

const safeName = (s) => s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120) || 'audio';

async function convertOne(field, url) {
  const id = parseVideoId(url);
  if (!id) throw new Error('URL YouTube non reconnue');

  const ctx = await fetchAudio(id, {
    onStatus: (t) => setStatus(field, t, { progress: 0 }),
    onProgress: (p) => setStatus(field, 'Téléchargement…', { progress: p * 0.6 }),
  });
  field.querySelector('input').value = ctx.title;

  let source = ctx.candidates[0];
  for (;;) {
    try {
      setStatus(field, 'Conversion en MP3…', { progress: 0.6 });
      const blob = await toMp3(source.data, (p) => setStatus(field, 'Conversion en MP3…', { progress: 0.6 + p * 0.4 }));
      return { title: ctx.title, blob };
    } catch (err) {
      if (err.code !== 'decode') throw err;
      setStatus(field, 'Autre format audio…', { progress: 0 });
      source = await fetchFallback(ctx, (p) => setStatus(field, 'Téléchargement…', { progress: p * 0.6 }));
      if (!source) throw err;
    }
  }
}

btnConvert.addEventListener('click', async () => {
  const jobs = [...fieldsEl.querySelectorAll('.field')]
    .map((field) => ({ field, url: field.querySelector('input').value.trim() }))
    .filter((j) => j.url);
  if (!jobs.length) {
    fieldsEl.querySelector('input')?.focus();
    return;
  }

  setBusy(true);
  jobs.forEach((j) => setStatus(j.field, 'En attente', { progress: 0 }));
  results = [];
  await keepAlive.start(jobs.length);

  // Une vidéo après l'autre : moins de mémoire, moins de risque de blocage par YouTube.
  for (const [i, { field, url }] of jobs.entries()) {
    keepAlive.update(i + 1, jobs.length);
    try {
      const r = await convertOne(field, url);
      results.push(r);
      setStatus(field, 'Prêt', { state: 'ok' });
    } catch (err) {
      console.error(err);
      results.push({ title: url, error: err.message || 'Échec' });
      setStatus(field, err.message || 'Échec', { state: 'error' });
    }
  }

  await keepAlive.stop();
  setBusy(false);
  notifyDone();
  showResults();
});

/* ---------- Pop-up de résultats ---------- */

async function download(r, btn) {
  try {
    const where = await saveMp3(r.blob, safeName(r.title) + '.mp3');
    btn?.classList.add('done');
    saveHint.textContent = 'Enregistré dans ' + where + (isNative ? ' — toucher pour ouvrir' : '');
  } catch (err) {
    saveHint.textContent = 'Échec de l\'enregistrement : ' + err.message;
  }
}

function refreshDlAll() {
  const n = resultList.querySelectorAll('input[type="checkbox"]:checked').length;
  btnDlAll.textContent = n ? `Tout télécharger (${n})` : 'Tout télécharger';
  btnDlAll.disabled = n === 0;
}

function showResults() {
  resultList.replaceChildren();
  saveHint.textContent = '';
  results.forEach((r, i) => {
    const li = document.createElement('li');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !r.error;
    cb.disabled = !!r.error;
    cb.dataset.index = i;
    cb.addEventListener('change', refreshDlAll);

    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = r.title;
    name.title = r.title;
    if (r.error) {
      const err = document.createElement('span');
      err.className = 'err';
      err.textContent = r.error;
      name.append(err);
    }

    li.append(cb, name);
    if (!r.error) {
      const btn = document.createElement('button');
      btn.className = 'icon-btn';
      btn.setAttribute('aria-label', 'Télécharger ' + r.title);
      btn.innerHTML = DL_ICON;
      btn.addEventListener('click', () => download(r, btn));
      li.append(btn);
    }
    resultList.append(li);
  });
  refreshDlAll();
  dlgResult.showModal();
}

btnDlAll.addEventListener('click', async () => {
  const checked = [...resultList.querySelectorAll('input[type="checkbox"]:checked')];
  btnDlAll.disabled = true;
  for (const cb of checked) {
    await download(results[cb.dataset.index], cb.closest('li').querySelector('.icon-btn'));
  }
  refreshDlAll();
});

$('#btn-done').addEventListener('click', () => {
  dlgResult.close();
  resetHome();
});
dlgResult.addEventListener('cancel', (e) => e.preventDefault()); // on sort uniquement par « Terminé »

/* ---------- Paramètres et notifications ---------- */

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
  } catch {
    return {};
  }
}
function saveSettings(s) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch { /* stockage indisponible : réglage gardé pour la session */ }
}

const settings = loadSettings();

/* Thème : clair, sombre ou automatique (suit le réglage d'Android) */
const darkQuery = matchMedia('(prefers-color-scheme: dark)');
const themeButtons = [...document.querySelectorAll('#theme-choice button')];

function applyTheme() {
  const choice = settings.theme || 'system';
  const resolved = choice === 'system' ? (darkQuery.matches ? 'dark' : 'light') : choice;
  document.documentElement.dataset.theme = resolved;
  document.querySelector('meta[name="theme-color"]').content = resolved === 'dark' ? '#121013' : '#f6f1ea';
  themeButtons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.theme === choice)));
  applySystemBars(resolved);
}

themeButtons.forEach((b) =>
  b.addEventListener('click', () => {
    settings.theme = b.dataset.theme;
    saveSettings(settings);
    applyTheme();
  }),
);
darkQuery.addEventListener('change', () => (settings.theme || 'system') === 'system' && applyTheme());
applyTheme();

async function updateHint() {
  const p = await notifyPermission();
  if (p === 'unsupported') notifyHint.textContent = 'Notifications disponibles uniquement dans l\'appli Android.';
  else if (p === 'denied') notifyHint.textContent = 'Notifications bloquées : autorise-les dans les réglages Android de DYM.';
  else notifyHint.textContent = '';
  return p;
}

(async () => {
  optNotify.checked = !!settings.notify && (await notifyPermission()) === 'granted';
})();

optNotify.addEventListener('change', async () => {
  if (optNotify.checked) optNotify.checked = (await requestNotifyPermission()) === 'granted';
  settings.notify = optNotify.checked;
  saveSettings(settings);
  updateHint();
});

$('#btn-settings').addEventListener('click', () => {
  updateHint();
  dlgSettings.showModal();
});
$('#btn-settings-close').addEventListener('click', () => dlgSettings.close());

function notifyDone() {
  if (!settings.notify) return;
  const ok = results.filter((r) => !r.error).length;
  const ko = results.length - ok;
  const body = `${ok} MP3 prêt${ok > 1 ? 's' : ''}` + (ko ? ` · ${ko} échec${ko > 1 ? 's' : ''}` : '');
  notify('DYM — conversions terminées', body).catch((err) => console.warn('Notification impossible', err));
}

/* ---------- Dossier de sortie ---------- */

const openFolder = () => openOutputFolder().catch((err) => alert('Impossible d\'ouvrir le dossier : ' + err.message));
$('#btn-folder').addEventListener('click', openFolder);
saveHint.addEventListener('click', () => saveHint.textContent.startsWith('Enregistré') && openFolder());

/* ---------- Démarrage ---------- */

if (!isNative) document.body.classList.add('web');

resetHome();
