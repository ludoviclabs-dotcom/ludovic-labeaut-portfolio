import React from "react";
import { useCurrentFrame } from "remotion";
import { prog } from "../anim";
import { useLayout } from "../layout";
import { C, SANS } from "../theme";
import type { ReglageScene, Sequence } from "../types";
import { Kpi } from "../ui/Kpi";
import { Partage, useVisuel } from "../ui/Zone";

type R = Extract<ReglageScene, { scene: "silhouette" }>;

// Silhouette d'humanoïde au trait : les articulations s'allument (actionneurs principaux),
// puis les mains. Schéma indicatif : le nombre de points n'est pas un chiffre affiché.
const TRAITS = [
  "M150 94 L150 112",
  "M108 118 L192 118 L186 290 L114 290 Z",
  "M108 124 L78 212 L66 296",
  "M192 124 L222 212 L234 296",
  "M128 292 L122 428 L118 556 L96 566",
  "M172 292 L178 428 L182 556 L204 566",
];
const ARTICULATIONS: [number, number][] = [
  [150, 104], [108 , 124], [192, 124], [78, 212], [222, 212], [66, 296], [234, 296],
  [150, 200], [150, 262], [128, 292], [172, 292], [122, 428], [178, 428], [118, 556], [182, 556],
];
const doigts = (x: number, y: number, sens: number) =>
  [-2, -1, 0, 1, 2].map((k) => ({
    d: `M${x} ${y} l${k * 7 * sens} 26`,
    points: [1, 2].map((j) => [x + k * 7 * sens * (j / 2), y + 26 * (j / 2)] as [number, number]),
  }));

export const ScSilhouette: React.FC<{ seq: Sequence; r: R }> = ({ seq, r }) => {
  const frame = useCurrentFrame();
  const { u } = useLayout();
  const { w, h } = useVisuel();
  const pTrait = prog(frame, 4, 40);
  const mains = [...doigts(66, 300, -1), ...doigts(234, 300, 1)];
  return (
    <Partage
      chiffre={<Kpi kpi={seq.kpi_display} source={seq.source_citation} echelle={0.62} />}
      visuel={
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <svg width={w} height={h} viewBox="0 0 300 620" preserveAspectRatio="xMidYMid meet">
            <circle cx={150} cy={60} r={32} fill="none" stroke={C.lineStrong} strokeWidth={1.5}
              strokeDasharray={202} strokeDashoffset={202 * (1 - pTrait)} />
            {TRAITS.map((d) => (
              <path key={d} d={d} fill="none" stroke={C.lineStrong} strokeWidth={1.5}
                pathLength={1} strokeDasharray={1} strokeDashoffset={1 - pTrait} />
            ))}
            {ARTICULATIONS.map(([x, y], i) => {
              const p = prog(frame, 40 + i * 4, 10);
              return <circle key={`${x}-${y}`} cx={x} cy={y} r={6.5} fill={C.ocre} opacity={p} />;
            })}
            {mains.map((m, i) => {
              const p = prog(frame, 115 + i * 3, 10);
              return (
                <g key={m.d} opacity={p}>
                  <path d={m.d} stroke={C.ocreSoft} strokeWidth={1} />
                  {m.points.map(([x, y]) => (
                    <circle key={`${x}-${y}`} cx={x} cy={y} r={2.6} fill={C.ocre} />
                  ))}
                </g>
              );
            })}
          </svg>
          <div style={{ fontFamily: SANS, fontSize: 16 * u, color: C.inkFaint, opacity: pTrait }}>
            {r.mention}
          </div>
        </div>
      }
    />
  );
};
