---
name: video-motion-design
description: "Créer une vidéo courte en motion design (TikTok, Reels, story, écran en magasin) à partir de code : annonce d'horaires, publicité produit, explication animée. Rendu MP4 avec musique synthétique, sur PC comme en session Claude Code cloud. Utiliser quand l'utilisateur demande une vidéo animée, une pub vidéo, une vidéo TikTok sans se filmer, ou « du motion design » pour un commerce ou une chaîne."
metadata:
  version: 1.0.0
---

# Vidéo motion design

Une page HTML dessine chaque image sur un canvas, `rendu.mjs` la filme dans Chrome sans écran et ffmpeg assemble le MP4.

## 1. Préparer

```bash
bash "${CLAUDE_SKILL_DIR}/installer.sh"
```

Il installe ffmpeg et yt-dlp sous Linux, et signale ce qui manque ailleurs.

## 2. Écrire la page

Copier `modeles/commerce.html` **et** le dossier `polices/` dans le dossier de travail, en gardant la même disposition (`modeles/` à côté de `polices/`). Ne jamais modifier les originaux du skill.

La page doit définir :

| Nom | Rôle |
|---|---|
| `<canvas id="c">` | taille finale : 1080×1920 (vertical) ou 1920×1080 |
| `DUREE` | durée en secondes |
| `draw(t)` | dessine l'image à l'instant `t`, sans dépendre de l'image précédente |
| `COUPES` | (facultatif) instants des changements de plan, pour les bruitages |

`?rendu` est ajouté à l'adresse pendant le rendu : ne pas lancer de boucle d'animation dans ce cas.

## 3. Vérifier puis rendre

```bash
node "${CLAUDE_SKILL_DIR}/rendu.mjs" modeles/commerce.html essai.jpg --images 1,4,8,12
node "${CLAUDE_SKILL_DIR}/rendu.mjs" modeles/commerce.html video.mp4
node "${CLAUDE_SKILL_DIR}/rendu.mjs" "modeles/commerce.html?16x9" horizontal.mp4
```

Toujours **regarder** les images avant de rendre la vidéo : texte coupé, chevauchements.

## Style

- Une idée par plan, 1 à 3 secondes ; le fond change à chaque coupe.
- Gros texte, courbes d'accélération franches, coupes calées sur 120 BPM.
- En vertical, garder le texte entre y=200 et y=1500 et loin du bord droit.

## Règles

- N'inventer ni adresse, ni téléphone, ni service, ni prix, ni promesse produit.
- Santé : sources officielles et relecture par un pharmacien avant publication. Aucune marque de médicament.
- Photo de produit : utiliser une photo dont l'utilisateur a les droits.
- Aucune clé d'API dans le dépôt : `GEMINI_API_KEY` se définit dans les variables de l'environnement cloud.
- Police fournie : Geist, licence libre OFL (`polices/LICENCE-Geist-OFL.txt`). Ne pas copier de polices Windows.
- Envoi à l'utilisateur : au-delà de 30 Mo, ré-encoder avec `-crf 24`.
