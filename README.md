# DYM — Download YouTube Music

Appli Android sobre qui convertit des vidéos YouTube en MP3. Gratuite : aucun serveur, aucune API payante.
L'APK est compilé automatiquement par GitHub : rien à installer sur ton PC.

## Mise en place (une seule fois)

1. Crée un dépôt GitHub (privé ou public), par exemple `dym`.
2. Envoie tout le contenu de ce dossier à la racine du dépôt, **y compris le dossier caché `.github`** :
   ```bash
   git init && git add . && git commit -m "DYM 1.0.0"
   git branch -M main
   git remote add origin https://github.com/<ton-compte>/dym.git
   git push -u origin main
   ```
   (Avec l'upload web de GitHub, les dossiers cachés comme `.github` peuvent être oubliés : préfère git ou GitHub Desktop.)
3. Onglet **Actions** du dépôt : le workflow « APK Android » démarre tout seul (environ 5 à 8 minutes).
   - Si GitHub demande d'activer les workflows, clique sur le bouton vert.
   - Le droit d'écriture est déjà déclaré dans le workflow. Si le commit du livrable échoue : Settings > Actions > General > Workflow permissions > « Read and write permissions ».
4. À la fin, l'APK est disponible à deux endroits :
   - **Releases** (colonne de droite du dépôt) : `DYM-1.0.0.apk`
   - le dossier `livrables/` du dépôt

## Installation sur le téléphone

1. Depuis le téléphone, ouvre la page Releases du dépôt et télécharge `DYM-x.y.z.apk`
   (dépôt privé : connecte-toi à GitHub dans le navigateur du téléphone).
2. Ouvre le fichier : Android demande d'autoriser l'installation depuis ce navigateur, accepte.
3. Les versions suivantes s'installent par-dessus, sans désinstaller (même signature).

## Paramétrage

- **Roue crantée > Notification de fin** : Android demande l'autorisation d'afficher des notifications, accepte.
- **Conseillé** : Paramètres Android > Applis > DYM > Batterie > « Sans restriction ». Sans ça, certains téléphones (Samsung, Xiaomi…) coupent les longues files d'attente en arrière-plan.
- Les MP3 sont enregistrés dans **Documents/DYM**.

## Publier une nouvelle version

1. Modifier le code.
2. Changer `version` dans `package.json` (c'est le seul endroit : l'appli et l'APK le lisent).
3. Ajouter la section correspondante en haut de `CHANGELOG.md`.
4. Pousser sur `main` : GitHub compile, remplace l'ancien APK dans `livrables/` et crée la Release.

## Comment ça marche

1. **Extraction** : `youtubei.js` interroge YouTube comme une appli officielle et récupère le meilleur flux audio (Opus ou AAC). Les requêtes partent du téléphone en natif (`CapacitorHttp`).
2. **Conversion** : Android décode le flux, puis LAME (`@breezystack/lamejs`) l'encode en MP3 192 kbps dans un Web Worker.
3. **File d'attente** : une vidéo après l'autre, avec un service Android au premier plan qui garde l'appli active en arrière-plan.

## Limites connues

- YouTube modifie régulièrement ses protections. Si les conversions échouent (erreur 403, « Aucun flux audio »), il faut mettre à jour `youtubei.js` dans `package.json` et pousser : l'APK sera recompilé.
- La conversion se fait en mémoire : une vidéo de plusieurs heures peut saturer un téléphone modeste.
- Le MP3 ne peut pas être meilleur que la source YouTube (environ 128 à 160 kbps). Le 192 kbps évite d'ajouter une perte au réencodage.
- La clé de signature (`android/app/dym.keystore`) est dans le dépôt pour que tout fonctionne sans configuration. Elle ne protège rien de sensible : appli perso, hors Play Store.

## Structure

```
index.html                    écran unique + fenêtres (résultats, paramètres)
src/main.js                   interface, file d'attente, résultats, réglages
src/youtube.js                extraction YouTube (youtubei.js), choix du flux, téléchargement par blocs
src/transport.js              requêtes natives (CapacitorHttp)
src/native.js                 enregistrement des fichiers, notifications, service d'arrière-plan
src/mp3.js, src/mp3-worker.js décodage + encodeur MP3 (LAME)
src/style.css                 thème sombre
public/icons/icon.svg         logo
android/                      projet Android (Capacitor)
.github/workflows/apk.yml     compilation automatique de l'APK
livrables/                    dernier APK compilé
```

## Usage

Outil destiné à un usage personnel. Les conditions d'utilisation de YouTube interdisent le téléchargement en dehors de leurs fonctions officielles : à réserver à tes propres contenus ou à des contenus sous licence libre.
