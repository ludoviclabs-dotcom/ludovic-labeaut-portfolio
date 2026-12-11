import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { prog } from "../anim";
import { useLayout } from "../layout";
import { C, KICKER, SANS, SERIF } from "../theme";
import type { BlocSousTitre, ReglageScene, Sequence } from "../types";
import { Kpi } from "../ui/Kpi";
import { debutLigne } from "../ui/lignes";
import { Partage } from "../ui/Zone";

type R = Extract<ReglageScene, { scene: "matrice" }>;

// Tableau à filets fins : une ligne s'allume (ocre) au bloc de sous-titres indiqué, les lignes
// déjà citées restent lisibles. Lecture éditoriale : aucun chiffre qui ne soit dans le storyboard.
export const ScMatrice: React.FC<{ seq: Sequence; r: R; blocs: BlocSousTitre[] }> = ({ seq, r, blocs }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, format } = useLayout();
  const debuts = r.lignes.map((l) => (l.ligne === undefined ? 0 : debutLigne(blocs, fps, l.ligne)));
  const courante = debuts.reduce((acc, d, i) => (frame >= d && d >= (debuts[acc] ?? 0) ? i : acc), 0);
  const n = r.colonnes.length;
  const grille = n === 1 ? "1fr" : n > 3 ? "0.95fr 0.62fr 0.95fr 1.5fr" : `${n > 2 ? "1.1fr" : "0.9fr"} repeat(${n - 1}, 1fr)`;
  const taille = (n > 3 ? 21 : 25) * u * (format === "carre" ? 0.9 : 1);
  const table = (
    <div
      style={{
        width: "100%",
        boxSizing: "border-box",
        ...(r.panneau ? { background: "rgba(11, 12, 14, 0.76)", padding: `${26 * u}px ${30 * u}px`, border: `1px solid ${C.line}` } : {}),
      }}
    >
      {r.titre ? (
        <div style={{ ...KICKER, fontSize: 15 * u, color: C.inkSoft, marginBottom: 20 * u, opacity: prog(frame, 4, 16) }}>
          {r.titre}
        </div>
      ) : null}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: grille,
          columnGap: 28 * u,
          paddingBottom: 12 * u,
          borderBottom: `1px solid ${C.lineStrong}`,
          opacity: prog(frame, 6, 16),
        }}
      >
        {r.colonnes.map((c) => (
          <div key={c} style={{ ...KICKER, fontSize: 14 * u, color: C.inkSoft }}>
            {c}
          </div>
        ))}
      </div>
      {r.lignes.map((l, i) => {
        const vue = prog(frame, 10 + i * 6, 16);
        const allumee = l.ligne === undefined ? true : frame >= debuts[i];
        const active = l.ligne !== undefined && i === courante && frame >= debuts[i];
        const a = prog(frame, debuts[i], 14);
        return (
          <div
            key={i}
            style={{
              display: "grid",
              gridTemplateColumns: grille,
              columnGap: 28 * u,
              alignItems: "baseline",
              padding: `${(format === "carre" ? 13 : 19) * u}px 0 ${(format === "carre" ? 13 : 19) * u}px ${18 * u}px`,
              borderBottom: `1px solid ${C.line}`,
              borderLeft: `3px solid ${active ? C.ocre : "transparent"}`,
              background: active ? C.ocreFaint : "transparent",
              opacity: vue * (allumee ? (active ? 1 : 0.78) : 0.34 + 0.44 * a),
            }}
          >
            {l.cellules.map((c, ci) => (
              <div
                key={ci}
                style={{
                  fontFamily: ci === 0 ? SERIF : SANS,
                  fontWeight: ci === 0 ? 600 : 400,
                  fontSize: ci === 0 ? taille * 1.35 : taille,
                  lineHeight: 1.25,
                  color: active && ci === 0 ? C.ocre : ci === 0 ? C.ink : C.inkDim,
                }}
              >
                {c}
              </div>
            ))}
          </div>
        );
      })}
      {r.mention ? (
        <div style={{ fontFamily: SANS, fontSize: 16 * u, color: C.inkFaint, marginTop: 16 * u, opacity: prog(frame, 40, 18) }}>
          {r.mention}
        </div>
      ) : null}
    </div>
  );
  if (!seq.kpi_display) return table;
  return <Partage chiffre={<Kpi kpi={seq.kpi_display} source={seq.source_citation} echelle={0.62} />} visuel={table} />;
};
