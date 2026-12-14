# DYM

## À venir
- Piste : version Windows (EXE) avec la même interface

## 1.1.0 — 2026-12-14 — Nouvelle interface
### Nouveautés
- Bandeau bordeaux effet velours en haut, avec le logo à gauche et le titre Download YouTube Music
- Boutons dossier et paramètres intégrés au bandeau
- Mode clair et mode sombre, au choix dans les paramètres (Clair, Sombre ou Auto selon le réglage d'Android)
- Liens à convertir regroupés dans un panneau, chaque lien numéroté
- Rappel de la marche à suivre pour copier un lien depuis YouTube
- Boutons, barres de progression et cases à cocher aux couleurs du logo
- Pop-ups présentées en volet qui remonte du bas de l'écran
- Icônes de la barre d'état claires sur le bandeau, barre de navigation accordée au thème

## 1.0.5 — 2026-12-13 — Accès au dossier de sortie
### Nouveautés
- Bouton dossier en haut à gauche : ouvre directement Documents/DYM dans le gestionnaire de fichiers
- Message « Enregistré dans Documents/DYM » de la pop-up cliquable pour ouvrir le dossier
- Dossier Documents/DYM créé automatiquement s'il n'existe pas encore

## 1.0.4 — 2026-12-13 — Nouveau logo
### Nouveautés
- Nouveau logo minimaliste : croche blanche brodée sur fond bordeaux effet velours
- Icône d'appli, écran de démarrage et icône de notification refaits avec ce logo
- Couleur des notifications passée au bordeaux

## 1.0.3 — 2026-12-13 — Contrôle anti-robot
### Nouveautés
- Contrôle anti-robot de YouTube (BotGuard) exécuté dans l'appli pour générer les jetons demandés par YouTube
- Jeton lié à la session ajouté aux URL de téléchargement, jeton lié à la vidéo ajouté à la demande du lecteur
- Méthodes d'extraction « web » essayées en premier, car ce sont elles qui acceptent ces jetons
- Diagnostic complété en cas d'échec du contrôle anti-robot
### Correctifs
- Nouvelle session YouTube et nouveaux jetons après un échec complet, au lieu de réutiliser une session refusée

## 1.0.2 — 2026-12-13 — Correctif téléchargement
### Nouveautés
- Message d'erreur précisant, pour chaque méthode, si l'URL brute ou déchiffrée a été refusée
### Correctifs
- Erreur HTTP 403 au téléchargement : pour les clients applis (Android VR, iOS), l'URL fournie par YouTube est désormais utilisée telle quelle avant toute transformation
- Détection d'un échec de déchiffrement du paramètre de flux, signalé dans le message d'erreur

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
