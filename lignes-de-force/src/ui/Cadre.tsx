import React from "react";
import { AbsoluteFill } from "remotion";
import { useLayout } from "../layout";
import { C, KICKER, NUM, SANS } from "../theme";

// Habillage permanent : surtitre de la série, pilier, compteur de séquence, filets de 1 px.
export const Cadre: React.FC<{
  serie: string;
  pilier: string;
  episode: string;
  seqIndex: number;
  seqTotal: number;
  titre: string;
  progression: number;
}> = ({ serie, pilier, episode, seqIndex, seqTotal, titre, progression }) => {
  const { u, marge, format } = useLayout();
  const haut = (format === "vertical" ? 120 : 64) * u;
  const taille = 17 * u;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          top: haut,
          left: marge,
          right: marge,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          paddingBottom: 18 * u,
          borderBottom: `1px solid ${C.line}`,
          fontSize: taille,
        }}
      >
        <span style={{ ...KICKER, color: C.ocre }}>{serie}</span>
        {format !== "vertical" ? (
          <span style={{ ...KICKER, color: C.inkSoft, fontWeight: 500 }}>{pilier}</span>
        ) : null}
        <span style={{ ...KICKER, ...NUM, color: C.inkSoft, fontWeight: 500 }}>
          {episode} · {String(seqIndex + 1).padStart(2, "0")}/{String(seqTotal).padStart(2, "0")}
        </span>
      </div>
      <div
        style={{
          position: "absolute",
          bottom: haut,
          left: marge,
          right: marge,
          borderTop: `1px solid ${C.line}`,
          paddingTop: 16 * u,
          display: "flex",
          justifyContent: "space-between",
          fontFamily: SANS,
          fontSize: 15 * u,
          color: C.inkFaint,
        }}
      >
        {/* Avancement de l'épisode : un filet ocre qui s'étire sur le filet du bas. */}
        <div
          style={{
            position: "absolute",
            top: -1,
            left: 0,
            height: 1,
            width: `${progression * 100}%`,
            background: C.ocreSoft,
          }}
        />
        <span>{titre}</span>
        <span style={{ ...KICKER, fontWeight: 500 }}>L-Labs</span>
      </div>
    </AbsoluteFill>
  );
};
