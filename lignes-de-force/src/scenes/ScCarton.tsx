import React from "react";
import { useCurrentFrame } from "remotion";
import { montee, prog } from "../anim";
import { useLayout } from "../layout";
import { C, KICKER, SANS, SERIF } from "../theme";
import type { ReglageScene, Storyboard } from "../types";

type R = Extract<ReglageScene, { scene: "carton" }>;

// Carton de fin : titre de la série, promesse « chaque chiffre a sa source », lien et sources.
export const ScCarton: React.FC<{ sb: Storyboard; r: R }> = ({ sb, r }) => {
  const frame = useCurrentFrame();
  const { u, format } = useLayout();
  const centre = format !== "paysage";
  return (
    <div style={{ textAlign: centre ? "center" : "left" }}>
      <div
        style={{
          ...montee(prog(frame, 2, 24), 24 * u),
          fontFamily: SERIF,
          fontWeight: 600,
          fontSize: (format === "paysage" ? 150 : 120) * u,
          lineHeight: 1,
          color: C.ocre,
        }}
      >
        {sb.serie}
      </div>
      <div
        style={{
          ...montee(prog(frame, 14, 20), 12 * u),
          fontFamily: SERIF,
          fontStyle: "italic",
          fontSize: 40 * u,
          color: C.ink,
          marginTop: 20 * u,
        }}
      >
        Chaque chiffre a sa source.
      </div>
      <div style={{ height: 1, background: C.lineStrong, margin: `${40 * u}px 0 ${28 * u}px`, width: `${prog(frame, 20, 30) * 100}%` }} />
      <div style={{ ...KICKER, fontSize: 15 * u, color: C.inkSoft, opacity: prog(frame, 30, 16) }}>
        Sources de l'épisode
      </div>
      <div
        style={{
          fontFamily: SANS,
          fontSize: (format === "paysage" ? 19 : 18) * u,
          lineHeight: 1.6,
          color: C.inkSoft,
          marginTop: 12 * u,
          opacity: prog(frame, 36, 20),
          columnCount: format === "paysage" ? 2 : 1,
          columnGap: 60 * u,
        }}
      >
        {r.sources.map((s) => (
          <div key={s}>{s}</div>
        ))}
      </div>
      <div
        style={{
          ...montee(prog(frame, 50, 20), 8 * u),
          fontFamily: SANS,
          fontSize: 22 * u,
          color: C.ocre,
          marginTop: 30 * u,
        }}
      >
        {r.lien}
      </div>
    </div>
  );
};
