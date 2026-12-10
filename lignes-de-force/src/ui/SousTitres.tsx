import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { useBandeau, useLayout } from "../layout";
import { C, SANS } from "../theme";
import type { BlocSousTitre } from "../types";

// Sous-titres incrustés (utiles en 1:1 et 9:16, lus sans le son). Les blocs viennent du calage.
export const SousTitres: React.FC<{ blocs: BlocSousTitre[] }> = ({ blocs }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, marge, format } = useLayout();
  const bandeau = useBandeau();
  const t = frame / fps;
  const bloc = blocs.find((b) => t >= b.debutSec && t < b.finSec);
  if (!bloc) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: marge,
        right: marge,
        bottom: bandeau.bas,
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          fontFamily: SANS,
          fontWeight: 500,
          fontSize: bandeau.taille,
          lineHeight: bandeau.interligne,
          color: C.ink,
          background: "rgba(11, 12, 14, 0.82)",
          padding: `${bandeau.padding}px ${20 * u}px`,
          textAlign: "center",
          maxWidth: format === "paysage" ? 1300 * u : undefined,
        }}
      >
        {bloc.texte}
      </div>
    </div>
  );
};
