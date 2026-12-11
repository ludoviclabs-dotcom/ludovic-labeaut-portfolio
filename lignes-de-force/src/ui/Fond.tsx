import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { prog } from "../anim";
import { useLayout } from "../layout";
import { C, SANS } from "../theme";
import type { Fond as FondT } from "../types";

// Photo d'ambiance plein cadre, très assombrie, sous le contenu. Ne sert jamais de preuve :
// le crédit est toujours affiché, avec la mention « illustration ». Sans fichier, rien n'est affiché.
export const Fond: React.FC<{ fond: FondT; episode: string; disponible: boolean }> = ({
  fond,
  episode,
  disponible,
}) => {
  const frame = useCurrentFrame();
  const { u, marge, format } = useLayout();
  if (!disponible) return null;
  const zoom = 1.04 + 0.07 * prog(frame, 0, 420);
  const degrade =
    format === "paysage"
      ? "linear-gradient(90deg, rgba(11,12,14,0.97) 0%, rgba(11,12,14,0.86) 45%, rgba(11,12,14,0.74) 100%)"
      : "linear-gradient(180deg, rgba(11,12,14,0.95) 0%, rgba(11,12,14,0.80) 55%, rgba(11,12,14,0.75) 100%)";
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ opacity: prog(frame, 0, 20), overflow: "hidden" }}>
        <Img
          src={staticFile(`episodes/${episode}/medias/${fond.fichier}`)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: `scale(${zoom})`,
            filter: "grayscale(0.55) contrast(1.05)",
          }}
        />
        <AbsoluteFill style={{ background: degrade }} />
        {fond.assombrir ? <AbsoluteFill style={{ background: `rgba(11, 12, 14, ${fond.assombrir})` }} /> : null}
      </AbsoluteFill>
      <div
        style={{
          position: "absolute",
          right: marge,
          bottom: (format === "vertical" ? 190 : 108) * u,
          fontFamily: SANS,
          fontSize: 14 * u,
          color: C.inkFaint,
          opacity: prog(frame, 10, 20),
        }}
      >
        {fond.credit} · illustration
      </div>
    </AbsoluteFill>
  );
};
