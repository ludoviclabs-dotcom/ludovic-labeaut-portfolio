import React from "react";
import { useCurrentFrame } from "remotion";
import { prog } from "../anim";
import { useLayout } from "../layout";
import { C, KICKER, NUM, SANS } from "../theme";
import type { ReglageScene, Sequence } from "../types";
import { Kpi } from "../ui/Kpi";
import { insecable } from "../ui/texte";
import { Partage, useVisuel } from "../ui/Zone";

type R = Extract<ReglageScene, { scene: "fourchette" }>;

// Deux sources pour une même mesure : une barre par cabinet sur un axe linéaire commun, et la
// fourchette entre les deux hachurée. Valeurs recopiées des fiches preuve, jamais lissées.
export const ScFourchette: React.FC<{ seq: Sequence; r: R }> = ({ seq, r }) => {
  const frame = useCurrentFrame();
  const { u, format } = useLayout();
  const { w } = useVisuel();
  const gauche = 120 * u;
  const droite = 40 * u;
  const largeur = w - gauche - droite;
  const x = (v: number) => gauche + (v / r.axe.max) * largeur;
  const hBarre = (format === "carre" ? 40 : 54) * u;
  const ecart = (format === "carre" ? 64 : 96) * u;
  const haut = 46 * u;
  const hTotal = haut + r.points.length * (hBarre + ecart) + 60 * u;
  const graduations: number[] = [];
  for (let v = 0; v <= r.axe.max; v += r.axe.pas) graduations.push(v);
  const valeurs = r.points.map((p) => p.valeur);
  const lo = Math.min(...valeurs);
  const hi = Math.max(...valeurs);
  const pBandeau = prog(frame, 60, 28);
  return (
    <Partage
      chiffre={<Kpi kpi={seq.kpi_display} source={seq.source_citation} echelle={0.62} />}
      visuel={
        <div>
          <div style={{ ...KICKER, fontSize: 15 * u, color: C.inkSoft, marginBottom: 12 * u, opacity: prog(frame, 4, 16) }}>
            {r.titre}
          </div>
          <svg width={w} height={hTotal} style={{ overflow: "visible" }}>
            <defs>
              <pattern id="hachure" width={8 * u} height={8 * u} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2={8 * u} stroke={C.ocre} strokeWidth={1.4 * u} opacity={0.6} />
              </pattern>
            </defs>
            {graduations.map((g) => (
              <g key={g} opacity={prog(frame, 6, 20)}>
                <line x1={x(g)} x2={x(g)} y1={haut - 10 * u} y2={hTotal - 40 * u} stroke={C.line} strokeWidth={1} />
                <text x={x(g)} y={hTotal - 12 * u} textAnchor="middle" fill={C.inkFaint} fontFamily={SANS} fontSize={15 * u} style={NUM}>
                  {insecable(g.toLocaleString("fr-FR"))}
                </text>
              </g>
            ))}
            <rect
              x={x(lo)}
              y={haut - 10 * u}
              width={(x(hi) - x(lo)) * pBandeau}
              height={hTotal - haut - 30 * u}
              fill="url(#hachure)"
              opacity={0.5}
            />
            {r.points.map((p, i) => {
              const y = haut + i * (hBarre + ecart);
              const prb = prog(frame, 16 + i * 12, 30);
              return (
                <g key={p.label}>
                  <text x={gauche - 18 * u} y={y + hBarre / 2 + 7 * u} textAnchor="end" fill={C.ink} fontFamily={SANS} fontSize={22 * u} fontWeight={600} opacity={prog(frame, 10 + i * 12, 16)}>
                    {p.label}
                  </text>
                  <rect x={gauche} y={y} width={(x(p.valeur) - gauche) * prb} height={hBarre} fill={C.ocre} />
                  <text x={x(p.valeur) + 14 * u} y={y + hBarre / 2 + 8 * u} fill={C.ocre} fontFamily={SANS} fontWeight={600} fontSize={24 * u} style={NUM} opacity={prb}>
                    {insecable(p.affichage)}
                  </text>
                  <text x={gauche} y={y + hBarre + 26 * u} fill={C.inkSoft} fontFamily={SANS} fontSize={16 * u} opacity={prb}>
                    {p.detail}
                  </text>
                </g>
              );
            })}
          </svg>
          <div style={{ fontFamily: SANS, fontSize: 17 * u, color: C.inkFaint, marginTop: 6 * u, opacity: pBandeau }}>
            {r.mention}
          </div>
        </div>
      }
    />
  );
};
