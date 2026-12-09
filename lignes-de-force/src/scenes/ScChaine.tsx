import React from "react";
import { useCurrentFrame } from "remotion";
import { montee, prog } from "../anim";
import { useLayout } from "../layout";
import { C, KICKER, NUM, SANS, SERIF } from "../theme";
import type { Couche, ReglageScene, Sequence } from "../types";
import { Kpi } from "../ui/Kpi";
import { Partage } from "../ui/Zone";

type R = Extract<ReglageScene, { scene: "chaine" }>;

// Schéma des couches de la chaîne de valeur (grille d'analyse L-Labs, couches.json du dossier).
// Seuls les noms des couches sont affichés : les parts de marché du fichier ne sont pas toutes sourcées.
export const Chaine: React.FC<{ couches: Couche[]; allumees: number[]; ordreApparition?: boolean; compact?: boolean }> = ({
  couches,
  allumees,
  ordreApparition = true,
  compact = false,
}) => {
  const frame = useCurrentFrame();
  const { u, format } = useLayout();
  const segments: { nom: string; couches: Couche[] }[] = [];
  for (const c of [...couches].sort((a, b) => a.ordre - b.ordre)) {
    const nom = c.segment.split(" · ")[0];
    const s = segments.find((x) => x.nom === nom);
    if (s) s.couches.push(c);
    else segments.push({ nom, couches: [c] });
  }
  const colonnes = format === "paysage" && !compact ? 4 : 2;
  const focus = allumees.length > 0;
  const pFocus = prog(frame, ordreApparition ? 70 : 18, 24);
  const taille = (compact ? 17 : format === "carre" ? 17 : 20) * u;
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${colonnes}, 1fr)`,
        gap: `${(format === "carre" || compact ? 18 : 28) * u}px ${24 * u}px`,
        width: "100%",
      }}
    >
      {segments.map((s, si) => (
        <div key={s.nom}>
          <div
            style={{
              ...KICKER,
              fontSize: 14 * u,
              color: C.inkSoft,
              paddingBottom: 10 * u,
              borderBottom: `1px solid ${C.lineStrong}`,
              opacity: prog(frame, 4 + si * 6, 16),
            }}
          >
            {s.nom}
          </div>
          {s.couches.map((c) => {
            const p = ordreApparition ? prog(frame, 8 + c.ordre * 4, 18) : prog(frame, 4, 14);
            const on = allumees.includes(c.couche);
            const attenue = focus && !on ? 1 - 0.65 * pFocus : 1;
            const couleur = on ? C.ocre : C.ink;
            return (
              <div
                key={c.couche}
                style={{
                  ...montee(p, 8 * u),
                  opacity: p * attenue,
                  display: "flex",
                  gap: 14 * u,
                  alignItems: "baseline",
                  padding: `${(format === "carre" || compact ? 7 : 12) * u}px 0`,
                  borderBottom: `1px solid ${on ? C.ocreSoft : C.line}`,
                }}
              >
                <span
                  style={{
                    ...NUM,
                    fontFamily: SERIF,
                    fontWeight: 600,
                    fontSize: taille * 1.35,
                    color: on ? C.ocre : C.inkFaint,
                    minWidth: 34 * u,
                  }}
                >
                  {String(c.couche).padStart(2, "0")}
                </span>
                <span style={{ fontFamily: SANS, fontSize: taille, lineHeight: 1.3, color: couleur }}>
                  {c.nom}
                </span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};

export const ScChaine: React.FC<{ seq: Sequence; r: R; couches: Couche[] }> = ({ seq, r, couches }) => {
  const { format } = useLayout();
  if (r.avecKpi && seq.kpi_display) {
    return (
      <Partage
        chiffre={<Kpi kpi={seq.kpi_display} source={seq.source_citation} echelle={0.62} />}
        visuel={
          <Chaine
            couches={couches}
            allumees={r.allumees}
            ordreApparition={r.ordreApparition}
            compact
          />
        }
      />
    );
  }
  return (
    <Chaine
      couches={couches}
      allumees={r.allumees}
      ordreApparition={r.ordreApparition}
      compact={format === "carre"}
    />
  );
};
