// Fonctions propres à Android : enregistrement des MP3, notifications, service d'arrière-plan.
import { Filesystem, Directory } from '@capacitor/filesystem';
import { LocalNotifications } from '@capacitor/local-notifications';
import { ForegroundService } from '@capawesome-team/capacitor-android-foreground-service';
import { registerPlugin, SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core';
import { isNative } from './transport.js';

// Plugin maison (android/app/src/main/java/fr/dym/app/FolderOpenerPlugin.java).
const FolderOpener = registerPlugin('FolderOpener');

const FOLDER = 'DYM';
const ICON = 'ic_stat_dym';

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// Android 9 et moins : autorisation de stockage nécessaire.
async function ensureStoragePermission() {
  try {
    const perm = await Filesystem.checkPermissions();
    if (perm.publicStorage !== 'granted') await Filesystem.requestPermissions();
  } catch { /* Android 10+ : pas d'autorisation requise */ }
}

/** Enregistre le MP3 dans Documents/DYM (Android) ou le télécharge (navigateur). Retourne l'emplacement. */
export async function saveMp3(blob, fileName) {
  if (!isNative) {
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: fileName });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return 'Téléchargements';
  }
  await ensureStoragePermission();

  await Filesystem.writeFile({
    path: `${FOLDER}/${fileName}`,
    data: await blobToBase64(blob),
    directory: Directory.Documents,
    recursive: true,
  });
  return `Documents/${FOLDER}`;
}

/** Ouvre Documents/DYM dans le gestionnaire de fichiers (le crée s'il n'existe pas encore). */
export async function openOutputFolder() {
  if (!isNative) return;
  await ensureStoragePermission();
  try {
    await Filesystem.mkdir({ path: FOLDER, directory: Directory.Documents, recursive: true });
  } catch { /* déjà existant */ }
  await FolderOpener.open({ path: `Documents/${FOLDER}` });
}

/* ---------- Barres système ---------- */

/** Icônes claires sur le bandeau bordeaux ; barre du bas accordée au thème. */
export function applySystemBars(theme) {
  if (!isNative) return;
  SystemBars.setStyle({ style: SystemBarsStyle.Dark, bar: SystemBarType.StatusBar }).catch(() => {});
  SystemBars.setStyle({
    style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
    bar: SystemBarType.NavigationBar,
  }).catch(() => {});
}

/* ---------- Notifications ---------- */

export async function notifyPermission() {
  if (!isNative) return 'unsupported';
  const { display } = await LocalNotifications.checkPermissions();
  return display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'prompt';
}

export async function requestNotifyPermission() {
  if (!isNative) return 'unsupported';
  const { display } = await LocalNotifications.requestPermissions();
  return display;
}

export async function notify(title, body) {
  if (!isNative) return;
  await LocalNotifications.schedule({
    notifications: [{ id: Date.now() % 2147483647, title, body, smallIcon: ICON, iconColor: '#8E2438' }],
  });
}

/* ---------- Arrière-plan ---------- */

// Un service Android « au premier plan » garde l'appli active écran éteint ou en arrière-plan
// pendant la file d'attente. Il affiche une notification discrète qui disparaît à la fin.
const SERVICE_ID = 1;
let running = false;

export const keepAlive = {
  async start(total) {
    if (!isNative) return;
    try {
      await ForegroundService.startForegroundService({
        id: SERVICE_ID,
        title: 'DYM',
        body: `Conversion 1/${total}…`,
        smallIcon: ICON,
        silent: true,
      });
      running = true;
    } catch (err) {
      console.warn('Service d\'arrière-plan indisponible', err);
    }
  },
  update(current, total) {
    if (!running) return;
    ForegroundService.updateForegroundService({
      id: SERVICE_ID,
      title: 'DYM',
      body: `Conversion ${current}/${total}…`,
      smallIcon: ICON,
      silent: true,
    }).catch(() => {});
  },
  async stop() {
    if (!running) return;
    running = false;
    await ForegroundService.stopForegroundService().catch(() => {});
  },
};
