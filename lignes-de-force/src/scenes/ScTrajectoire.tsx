import React from "react";
import { useCurrentFrame } from "remotion";
import { prog } from "../anim";
import { useLayout } from "../layout";
import { C, NUM, SANS, SERIF } from "../theme";
import type { ReglageScene, Sequence } from "../types";
import { Kpi } from "../ui/Kpi";
import { Partage, useVisuel } from "../ui/Zone";

type R = Extract<ReglageScene, { scene: "trajectoire" }>;

// Deux points sourcés sur une échelle logarithmique, sans aucune valeur intermédiaire inventée :
// le tireté indique l'écart, pas une courbe.
export const ScTrajectoire: React.FC<{ seq: Sequence; r: R }> = ({ seq, r }) => {
  const frame = useCurrentFrame();
  const { u } = useLayout();
  const { w, h } = useVisuel();
  const { anneeMin, anneeMax, valeurMin, valeurMax } = r.bornes;
  const pad = { l: 90 * u, r: 30 * u, t: 30 * u, b: 60 * u };
  const x = (a: number) => pad.l + ((a - anneeMin) / (anneeMax - anneeMin)) * (w - pad.l - pad.r);
  const y = (v: number) =>
    pad.t +
    (1 - (Math.log10(v) - Math.log10(valeurMin)) / (Math.log10(valeurMax) - Math.log10(valeurMin))) *
      (h - pad.t - pad.b);
  const graduations: number[] = [];
  for (let v = valeurMin; v <= valeurMax * 1.0001; v *= 10) graduations.push(v);
  const pAxes = prog(frame, 6, 24);
  const pLien = prog(frame, 60, 40);
  const [a, b] = r.points;
  const fmt = (v: number) => `${v.toLocaleString("fr-FR")} ${r.unite}`;
  return (
    <Partage
      chiffre={<Kpi kpi={seq.kpi_display} source={seq.source_citation} echelle={0.62} />}
      visuel={
        <div>
          <svg width={w} height={h} style={{ overflow: "visible" }}>
            {graduations.map((g) => (
              <g key={g} opacity={pAxes}>
                <line x1={pad.l} x2={w - pad.r} y1={y(g)} y2={y(g)} stroke={C.line} strokeWidth={1} />
                <text
                  x={pad.l - 14 * u}
                  y={y(g) + 6 * u}
                  textAnchor="end"
                  fill={C.inkFaint}
                  fontFamily={SANS}
                  fontSize={16 * u}
                  style={NUM}
                >
                  {fmt(g)}
                </text>
              </g>
            ))}
            {[...r.points.map((p) => p.annee), anneeMin, anneeMax]
              .filter((v, i, arr) => arr.indexOf(v) === i)
              // Pas d'année de bord trop proche d'un point (chevauchement des libellés).
              .filter((v, i) => i < r.points.length || r.points.every((p) => Math.abs(p.annee - v) > 3))
              .map((an) => (
                <text
                  key={an}
                  x={x(an)}
                  y={h - pad.b + 36 * u}
                  textAnchor="middle"
                  fill={C.inkSoft}
                  fontFamily={SANS}
                  fontSize={17 * u}
                  opacity={pAxes}
                  style={NUM}
                >
                  {an}
                </text>
              ))}
            <line
              x1={x(a.annee)}
              y1={y(a.valeur)}
              x2={x(a.annee) + (x(b.annee) - x(a.annee)) * pLien}
              y2={y(a.valeur) + (y(b.valeur) - y(a.valeur)) * pLien}
              stroke={C.ocreSoft}
              strokeWidth={1.5 * u}
              strokeDasharray={`${6 * u} ${8 * u}`}
            />
            {r.points.map((p, i) => {
              const pp = prog(frame, i === 0 ? 30 : 95, 20);
              const droite = x(p.annee) > w * 0.6;
              return (
                <g key={p.annee} opacity={pp}>
                  <circle cx={x(p.annee)} cy={y(p.valeur)} r={9 * u} fill={C.ocre} />
                  <text
                    x={x(p.annee) + (droite ? -18 : 18) * u}
                    y={y(p.valeur) + (droite ? 44 : -40) * u}
                    textAnchor={droite ? "end" : "start"}
                    fill={C.ocre}
                    fontFamily={SERIF}
                    fontWeight={600}
                    fontSize={40 * u}
                    style={NUM}
                  >
                    {p.etiquette}
                  </text>
                  <text
                    x={x(p.annee) + (droite ? -18 : 18) * u}
                    y={y(p.valeur) + (droite ? 72 : -14) * u}
                    textAnchor={droite ? "end" : "start"}
                    fill={C.inkSoft}
                    fontFamily={SANS}
                    fontSize={16 * u}
                  >
                    {p.perimetre}
                  </text>
                </g>
              );
            })}
          </svg>
          <div
            style={{
              fontFamily: SANS,
              fontSize: 17 * u,
              color: C.inkFaint,
              marginTop: 18 * u,
              opacity: pLien,
            }}
          >
            {r.avertissement}
          </div>
        </div>
      }
    />
  );
};
