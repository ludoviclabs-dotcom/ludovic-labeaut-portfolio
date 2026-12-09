# Lignes de force · gabarit de montage

Projet Remotion de la série vidéo « Lignes de force ». Il monte un épisode à partir de son
storyboard JSON, dans trois formats tirés du même code : **16:9** (format maître), **1:1** et
**9:16**. La charte est celle de la page publications du site (`public/assets/css/publications.css`) :
fond `#0b0c0e`, filets de 1 px, Cormorant Garamond et Inter, grands chiffres ocre `#e2c27d`,
source affichée sous chaque chiffre avec la référence de sa fiche preuve.

## Démarrer

```bash
cd lignes-de-force
npm install
npm run dev                       # Remotion Studio : aperçu image par image
npm run render                    # les trois formats dans out/
node scripts/render.mjs LF-001 16x9   # un seul format
```

Sans voix off, le rendu reste possible : chaque séquence garde la durée estimée du storyboard
(`estimated_sec`, 152 s pour LF-001) et le fichier sort avec le suffixe `_muet`.

## Déposer la voix off

1. Copier les fichiers ElevenLabs dans `public/episodes/LF-001/voix/`, un par séquence. Le numéro
   de séquence est lu dans le nom : `LF-001_01_intro.mp3`, `S01.mp3` ou `01.wav` conviennent.
2. Lancer `npm run calage` (fait aussi par `dev` et `render`). Le script mesure chaque fichier avec
   ffprobe et cale la séquence sur la voix : 0,25 s d'amorce, la voix, puis 0,55 s de respiration
   (réglables dans `src/reglages.json`). Les séquences sans fichier gardent leur estimation : on peut
   donc monter au fil des prises.
3. Le calage écrit `src/episodes/LF-001/calage.json` (à ne pas éditer) et `out/LF-001.srt`, des
   sous-titres calés sur la même timeline, à joindre sur YouTube.

Les fichiers audio et les photos ne sont pas versionnés (voir `.gitignore`).

Musique d'ambiance facultative : `public/episodes/LF-001/musique.mp3`, jouée sous la voix au volume
`musique.volume` de `src/reglages.json`.

## Photos

S08 attend `public/episodes/LF-001/medias/EXT_ROBO_pexels_34207359.jpg` (registre ROBO-01, crédit
affiché à l'écran). Tant qu'elle manque, un cadre indique le fichier attendu.

## Mastering

`npm run master -- out/<fichier>.mp4` normalise le son à −14 LUFS (crête −1 dBTP) avec FFmpeg, sans
réencoder l'image, et écrit `<fichier>_master.mp4`.

## Nommage

`LF-<num>_<sujet>_v<version>_<langue>_<format>.mp4`, par exemple
`LF-001_robotique-humanoide_v3_FR_16x9.mp4`, tiré du storyboard.

## Ce qui vient d'où

| Élément | Fichier |
| --- | --- |
| Textes, chiffres, sources, durées estimées | `src/episodes/LF-001/storyboard.json` (copie du storyboard v3) |
| Choix de la scène de chaque séquence, données des graphiques | `src/episodes/LF-001/index.ts` (valeurs recopiées des fiches P-LF001-xx) |
| Couches de la chaîne de valeur | `src/episodes/LF-001/couches.json` (copie de `public/dossiers/robotique-humanoide/donnees/couches.json`) ; seuls les noms des couches sont affichés |
| Réglages communs (fps, amorce, respiration, volumes, fondus) | `src/reglages.json` |

Scènes disponibles (`src/scenes/`) : `kpi` (chiffre plein écran), `trajectoire` (points sourcés sur
échelle logarithmique, sans valeur intermédiaire), `barres`, `part` (part mondiale), `chaine`
(schéma des couches, avec couches allumées), `silhouette`, `photo`, `carton` (fin et sources).

## Nouvel épisode

Copier `src/episodes/LF-001/` sous le nouveau code, remplacer `storyboard.json`, adapter `index.ts`
(une scène par séquence), l'ajouter dans `src/episodes/index.ts`, et créer
`public/episodes/<code>/voix/`. Les compositions `<code>-16x9`, `-1x1` et `-9x16` apparaissent
d'elles-mêmes.

## Rendu dans un conteneur sans Chrome téléchargeable

Indiquer un navigateur déjà installé : `REMOTION_BROWSER=/chemin/vers/chrome-headless-shell npm run render`.
