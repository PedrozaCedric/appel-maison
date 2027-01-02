# Appel Maison

Transforme un événement Home Assistant (sonnette, alarme, fuite d'eau…) en
**appel plein écran** sur les téléphones Android de la famille : caméra en
direct, textes, états, boutons d'action.

Deux parties :

- `custom_components/appel_maison` : l'intégration et son panneau ;
- `android` : l'app Android, écrite pour ce projet.

## Installation

**1. Intégration** (Home Assistant 2026.3 ou plus récent, avec HACS)

[![Ajouter à HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=PedrozaCedric&repository=appel-maison&category=integration)

1. HACS → ⋮ → Dépôts personnalisés → coller
   `https://github.com/PedrozaCedric/appel-maison`, type **Intégration**.
2. Ouvrir **Appel Maison** dans HACS → Télécharger, puis redémarrer Home Assistant.
3. Paramètres → Appareils et services → Ajouter une intégration → **Appel Maison**.

**2. App**

1. Installer l'app sur le téléphone (Android 8 ou plus récent) : par le lien de
   test Google Play, ou en ouvrant le fichier `AppelMaison-….apk`.
2. Dans Home Assistant, sur un autre écran : panneau **Appel Maison** →
   Téléphones → Associer un téléphone.
3. Dans l'app : Scanner le QR code, puis accorder tout ce qui est listé sous
   « À autoriser ». « Batterie sans restriction » est indispensable.
4. Samsung : Paramètres → Batterie → Limites d'utilisation en arrière-plan →
   Applications jamais en veille → ajouter Appel Maison.

**3. Premier appel** : panneau → Appels → Nouvel appel, puis l'icône de
téléphone de la liste pour un appel de test.

## Comment le téléphone est joint

Aucun serveur tiers propre au projet, aucun compte Google à créer :

- **canal direct** : l'app garde une connexion ouverte avec Home Assistant ;
- **canal de secours** : si l'app officielle Home Assistant est installée sur le
  même téléphone, elle réveille Appel Maison. Trouvé tout seul d'après le modèle ;
  sinon, le choisir avec le crayon dans l'onglet Téléphones.

**Batterie** : dans l'app, « Activer l'économie de batterie » coupe la connexion
directe au repos ; l'app officielle réveille alors Appel Maison à chaque appel.
L'app essaie ce réveil avant d'activer l'économie, puis une fois par jour : s'il
échoue, la connexion permanente revient et une notification prévient.

Les messages sont chiffrés (AES-256-GCM) avec une clé propre à chaque téléphone.
Hors de la maison, il faut une adresse externe (Home Assistant Cloud, par exemple).

## Dans une automatisation

```yaml
action: appel_maison.trigger_call
data:
  call_id: sonnette
  variables:
    message: "Un colis est arrivé"
  overrides:
    camera_entity: camera.portail   # facultatif
```

## Messages

Une notification qui reste lisible dans l'app, sans faire sonner le téléphone.
Dans l'éditeur d'automatisation : action **Appel Maison : Envoyer un message**.

```yaml
action: appel_maison.send_message
data:
  title: "🔔 Sonnette"
  message: "On sonne à l'entrée à {{ now().strftime('%H:%M') }}"
  recipients: person.cedric       # facultatif : tous les téléphones sinon
  camera: camera.entree           # ou image: /config/…/photo.png
  importance: high                # low (sans son), normal, high
  tag: sonnette                   # facultatif : remplace le message précédent
  category: Sonnette              # facultatif : pour trier dans l'app
  video: camera.entree            # facultatif : courte vidéo, ajoutée ensuite
  video_seconds: 8                # 2 à 20
  reply: true                     # facultatif : autorise la réponse
  buttons:                        # facultatif, 3 au maximum
    - label: Ouvrir
      action: lock.unlock
      target: {entity_id: lock.entree}
    - label: Voir
      url: https://example.com
```

- L'app s'ouvre sur les messages. En haut : une pastille (verte connecté, rouge
  non connecté) et la roue crantée des réglages.
- La loupe cherche dans les messages, les pastilles les trient par catégorie, la
  croix en supprime un (sur ce téléphone seulement).
- La vidéo est copiée telle que la caméra l'envoie. Il faut une caméra avec un flux
  (RTSP par exemple). Les 20 dernières sont gardées, hors des sauvegardes.
- Un téléphone éteint reçoit ses messages à son retour.
- Toucher une photo l'agrandit ; « Enregistrer dans la galerie » la copie dans
  l'album Appel Maison (Android 10 ou plus récent).
- Gardés 30 jours dans Home Assistant (300 au plus), 100 par téléphone.
- Les boutons d'action demandent le déverrouillage du téléphone et expirent après
  24 h. Ils agissent avec les droits de l'utilisateur du téléphone.
- `image` : le dossier doit figurer dans `allowlist_external_dirs`.
- Événement à chaque bouton : `appel_maison_message_action` (`tag`, `button`,
  `device_name`).

## Parler à la maison

Panneau → Réglages → **Parler à la maison** : enceintes, voix, script d'affichage
et réponses toutes prêtes. Ensuite, dans l'app :

- **Répondre** à un message envoyé avec `reply: true`, aussi depuis la notification ;
- **Écrire** ou **Parler à la maison** à tout moment, et pendant un appel (micro).

Le script d'affichage reçoit `titre`, `texte`, `parler` (vide si l'enceinte lit déjà
le texte), `qui` et `duree`. Chaque envoi déclenche l'événement `appel_maison_reply`
(`text`, `voice`, `name`, `tag`, `message_id`, `device_name`). Le nom dit à la maison
(« Papa ») se choisit avec le crayon de l'onglet Téléphones.

## Boutons rapides

Panneau → Réglages → **Boutons rapides** : jusqu'à 12 actions en haut de l'app, avec
confirmation, empreinte ou code au choix.

## Surveillance

- **Essai de l'alarme** : à l'intervalle choisi, en heures ou en jours, sur tous les
  téléphones ou ceux choisis. Invisible et silencieux. Le téléphone répond par chaque
  canal et signale ce qui l'empêcherait de sonner. Sans réponse, deux nouveaux essais à
  10 minutes d'écart avant l'alerte. « Tester maintenant » donne le résultat tout de suite.
- **Téléphone injoignable** : alerte après la durée choisie, puis au retour du téléphone.
- Événements : `appel_maison_check` (`success`, `phones`),
  `appel_maison_phone_unreachable`, `appel_maison_phone_reachable` (`device_name`).

L'essai ne fait pas sonner : un vrai appel de test reste utile de temps en temps.

## Appels : compléments

`appel_maison.cancel_call` arrête l'appel. Événements : `appel_maison_call_started`,
`_answered`, `_declined`, `_missed`, `_ended`, `_action_executed`.

Sonnerie selon la priorité de l'appel, réglable sur chaque téléphone dans l'app :

- **critique** : son et volume du réveil, même en mode silencieux ;
- **urgente** : sonnerie du téléphone ;
- **normale** : vibreur seul.

**Heures calmes**, dans les réglages de l'app : messages sans son et, au choix, appels
non critiques sans sonnerie. Un appel critique sonne toujours. L'app suit le thème clair
ou sombre du téléphone.

## Compiler

- Panneau : `cd frontend && npm ci && npm run build`
- App (`.aab` et `.apk`) : `android/build.sh` (Ubuntu 24.04, voir le script).
  `android/` s'ouvre aussi dans Android Studio, mais cette voie n'a pas été essayée.
- Tests : `pip install -r requirements_test.txt && pytest`

Une mise à jour de l'app doit être signée avec la **même clé**, avec un
`versionCode` plus grand (`android/app/build.gradle`). Sinon il faut désinstaller puis associer à nouveau.

## Origine et licences

L'intégration et le panneau dérivent de
[CallTrigger for Home Assistant](https://github.com/studiobts/home-assistant-calltrigger)
de studiobts (Apache-2.0, voir `LICENSE`), version 0.16.0. Principaux changements :
nouveau nom, relais et formules Free/Pro retirés, canaux direct et de secours,
panneau en français. L'app Android n'utilise aucun code de l'app CallTrigger.
Ce projet n'est pas lié à studiobts.

Inclus dans l'app : ZXing (Apache-2.0), hls.js (Apache-2.0), Material Design
Icons (Pictogrammers, Apache-2.0).

La clé de signature ne doit jamais être ajoutée à ce dépôt.
