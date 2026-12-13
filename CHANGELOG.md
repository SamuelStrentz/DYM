# Changelog

## 1.0.0 — 2026-12-13 — Appli Android compilée par GitHub

### Nouveautés
- DYM devient une appli Android (APK, Capacitor) : plus rien à lancer sur un PC
- Compilation automatique par GitHub Actions à chaque push sur main : APK rangé dans livrables/ et publié en Release
- Requêtes YouTube envoyées en natif depuis le téléphone, sans proxy
- MP3 enregistrés dans Documents/DYM sur le téléphone
- Service Android en arrière-plan pendant la file d'attente, avec progression dans la notification
- Notification de fin via les notifications Android
- Icône d'appli, écran de démarrage et icône de notification aux couleurs de DYM
- Signature fixe : chaque nouvel APK s'installe par-dessus le précédent

### Correctifs
- Erreur 400 sur la requête player : le corps et les en-têtes envoyés par youtubei.js étaient perdus
- URL avec identifiant de vidéo invalide correctement refusée
- Nouvelle tentative de connexion à YouTube après un échec, au lieu de rester bloqué

## 0.1.0 — 2026-12-13 — Première version

### Nouveautés
- Écran d'accueil sobre : logo et nom DYM centrés en haut, un champ pour coller une URL YouTube
- Bouton + pour ajouter autant de champs d'URL que nécessaire (chaque champ ajouté peut être retiré)
- Bouton Convertir : file d'attente qui traite les vidéos une par une, avec état et progression sous chaque champ
- Extraction du meilleur flux audio directement dans l'appli (youtubei.js), sans service payant
- Encodage MP3 à 192 kbps sur l'appareil (LAME), dans un Web Worker pour ne pas figer l'interface
- Pop-up de fin : liste des titres avec case à cocher (cochée par défaut) et bouton de téléchargement individuel
- Bouton « Tout télécharger » basé sur les cases cochées, bouton « Terminé » qui remet l'accueil à blanc
- Paramètres (roue crantée) : activation d'une notification quand toutes les conversions sont terminées
- PWA installable (manifeste, icônes, service worker)
- Proxy local intégré à Vite pour contourner le CORS pendant la phase navigateur

## À venir
- Piste : choix du débit MP3 (128 / 192 / 320 kbps) dans les paramètres
- Piste : bouton « Coller » et prise en charge des playlists
