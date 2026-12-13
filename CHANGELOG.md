# DYM

## À venir
- Piste : version Windows (EXE) avec la même interface

## 1.0.1 — 2026-12-13 — Correctif extraction
### Nouveautés
- Lien collé depuis le bouton Partager de YouTube reconnu, même entouré de texte
- Message d'erreur détaillé indiquant pourquoi chaque méthode d'extraction a échoué
### Correctifs
- Erreur « No valid URL to decipher » : les flux sans URL directe sont ignorés et l'appli essaie d'autres méthodes d'extraction
- Session YouTube récupérée auprès de YouTube au lieu d'être générée sur l'appareil
- Compilation GitHub Actions qui échouait au démarrage : actions mises à jour et SDK Android préinstallé utilisé

## 1.0.0 — 2026-12-13 — Appli Android compilée par GitHub
### Nouveautés
- DYM devient une appli Android (APK) : plus rien à lancer sur un PC
- Compilation automatique de l'APK par GitHub Actions à chaque push sur main, rangé dans livrables/ et publié en Release
- Requêtes YouTube envoyées directement depuis le téléphone, sans proxy
- MP3 enregistrés dans Documents/DYM
- Service Android en arrière-plan pendant la file d'attente, avec la progression dans la notification
- Notification de fin via les notifications Android
- Icône d'appli, écran de démarrage et icône de notification aux couleurs de DYM
- Signature fixe : chaque nouvel APK s'installe par-dessus le précédent
### Correctifs
- Erreur 400 sur la requête vers YouTube : le contenu de la requête était perdu
- URL avec un identifiant de vidéo invalide correctement refusée
- Nouvelle tentative de connexion à YouTube après un échec, au lieu de rester bloqué

## 0.1.0 — 2026-12-13 — Première version
### Nouveautés
- Écran d'accueil sobre : logo et nom DYM centrés en haut, un champ pour coller une URL YouTube
- Bouton + pour ajouter des champs d'URL, chaque champ ajouté pouvant être retiré
- Bouton Convertir : file d'attente qui traite les vidéos une par une, avec état et progression sous chaque champ
- Encodage MP3 à 192 kbps sur l'appareil
- Pop-up de fin : liste des titres avec case cochée par défaut et bouton de téléchargement individuel
- Bouton « Tout télécharger » selon les cases cochées, bouton « Terminé » qui remet l'accueil à blanc
- Paramètres (roue crantée) : notification quand toutes les conversions sont terminées
