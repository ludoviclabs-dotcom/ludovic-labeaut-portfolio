import React from "react";
import { Composition } from "remotion";
import { dureeImages, Episode } from "./Episode";
import { EPISODES } from "./episodes";
import reglages from "./reglages.json";
import "./theme";

// Trois formats tirés du même code. Sous-titres incrustés par défaut en 1:1 et 9:16 (lecture sans
// le son sur LinkedIn et en vertical) ; en 16:9 le fichier .srt suffit (YouTube, site).
const FORMATS = [
  { suffixe: "16x9", width: 1920, height: 1080, sousTitres: false },
  { suffixe: "1x1", width: 1080, height: 1080, sousTitres: true },
  { suffixe: "9x16", width: 1080, height: 1920, sousTitres: true },
];

export const RemotionRoot: React.FC = () => (
  <>
    {Object.values(EPISODES).map((ep) =>
      FORMATS.map((f) => (
        <Composition
          key={`${ep.id}-${f.suffixe}`}
          id={`${ep.id}-${f.suffixe}`}
          component={Episode}
          durationInFrames={dureeImages(ep, reglages.fps)}
          fps={reglages.fps}
          width={f.width}
          height={f.height}
          defaultProps={{ episode: ep.id, sousTitres: f.sousTitres }}
        />
      )),
    )}
  </>
);
