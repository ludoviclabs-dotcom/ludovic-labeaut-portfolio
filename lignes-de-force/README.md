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

## Où sont les fichiers (Dropbox = source de vérité)

Le projet ne duplique rien dans Dropbox. Il lit les originaux là où ils sont rangés :

| Quoi | Dossier Dropbox (sous « 100 - projet vidéo ») |
| --- | --- |
| Voix off (.mp3), lue seulement | `03 - Épisodes/LF-001_robotique-humanoide/02 - Voix off` |
| Photos, lues seulement | `02 - Banque de médias/01 - Photos/ROBO - Robotique` |
| Sous-titres (.srt) déposés au rendu final | `03 - Épisodes/LF-001_robotique-humanoide/05 - Sous-titres` |
| Vidéos (.mp4) déposées au rendu final | `03 - Épisodes/LF-001_robotique-humanoide/06 - Exports` |

Mise en place, une fois par machine : copier `sources.exemple.json` en `sources.local.json` (non
versionné) et ajuster `racine` au chemin local du Dropbox.

À chaque `npm run dev` ou `npm run render`, `scripts/calage.mjs` :

1. lit la voix off dans `02 - Voix off`. Le numéro de séquence est pris dans le nom du fichier :
   `LF-001_01_intro.mp3`, `LF-001_02_….mp3`, etc. Un fichier sans numéro (par exemple
   « New tts node.mp3 ») est ignoré avec un avertissement ;
2. mesure chaque prise avec ffprobe et cale la séquence sur sa durée réelle : 0,25 s d'amorce, la
   voix, 0,55 s de respiration (`src/reglages.json`). Une séquence sans prise garde sa durée estimée ;
3. assemble le dossier public temporaire de Remotion (`<dossier temporaire du système>/lignes-de-force/public`,
   hors Dropbox et hors repo, vidé à chaque fois) avec les polices et les seuls fichiers utiles. C'est
   la seule copie, et elle est jetable ;
4. écrit `src/episodes/LF-001/calage.json` (à ne pas éditer) et `out/LF-001.srt`.

`npm run render` rend les formats dans `out/`. Quand les 12 prises sont là, il copie les `.mp4`
dans `06 - Exports` et le `.srt` dans `05 - Sous-titres` ; un aperçu incomplet (suffixe `_muet`)
reste dans `out/`.

Sans `sources.local.json`, le projet lit `public/episodes/LF-001/voix/` et `medias/` du repo.

Les photos attendues par l'épisode sont listées dans `src/episodes/LF-001/medias.json`. S08 attend
`EXT_ROBO_pexels_34207359.jpg` (registre ROBO-01, crédit affiché à l'écran) ; tant qu'elle manque,
un cadre indique le fichier attendu.

Musique d'ambiance facultative : `public/episodes/LF-001/musique.mp3`, jouée sous la voix au volume
`musique.volume` de `src/reglages.json`.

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

## Épisodes V2 : La matière, Le cerveau, L'équation

`LF-001-E1`, `LF-001-E2` et `LF-001-E3` sont les trois épisodes de la V2 (storyboards du 11 décembre 2026,
voix « Ludo », une prise par séquence). Le gabarit est le même ; seules changent ces étapes :

```bash
node scripts/declarer-sources.mjs            # sources.local.json + copie des storyboards depuis « 01 - Script et découpage »
node scripts/calage.mjs LF-001-E1            # calage.json + out/LF-001-E1_la-matiere_V2_FR.srt
node scripts/deposer-srt.mjs LF-001-E1 LF-001-E2 LF-001-E3   # .srt dans « 05 - Sous-titres »
node scripts/render.mjs LF-001-E1 16x9       # brouillon 16:9, son à −14 LUFS / −1 dBTP, reste dans out/
```

- **Sous-titres** : si le storyboard porte `subtitle_lines`, chaque ligne devient un bloc, sans recoupe
  (`scripts/soustitres.mjs`). Le minutage suit la voix mesurée : poids des mots d'après le `tts_text` (donc « 13 318 »
  pèse comme sa forme parlée), silences des balises `<break>` retirés du temps de parole. Sans `subtitle_lines`,
  l'ancien découpage automatique de `subtitle_text` s'applique.
- **Exports** : `declarer-sources.mjs` ne déclare aucun dossier d'exports, donc `render.mjs` laisse les `.mp4` dans
  `out/` ; il faut ajouter `exports` à la main dans `sources.local.json` pour les livrer dans « 06 - Exports ».
- **Planches de brevet** (scène `brevet`, `src/scenes/ScBrevet.tsx`) : S07 et S08 de LF-001-E1 montrent des planches de
  brevet US (documents publics, via Google Patents), passées en négatif au rendu (fond #0b0c0e, trait blanc cassé)
  avec des repères ocre qui s'allument au bloc de sous-titres indiqué (`ligne`). Les fichiers d'origine, non
  retouchés, vont dans la banque de médias ROBO ; `declarer-sources.mjs` les ajoute à `medias.json`.
- Seul LF-001-E1 est monté (`src/episodes/LF-001-E1/index.ts`) ; E2 et E3 n'ont que leur storyboard, pour le calage
  et les sous-titres.

## Rendu dans un conteneur sans Chrome téléchargeable

Indiquer un navigateur déjà installé : `REMOTION_BROWSER=/chemin/vers/chrome-headless-shell npm run render`.
