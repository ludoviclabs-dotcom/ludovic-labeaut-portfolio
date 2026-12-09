import React from "react";
import { useCurrentFrame } from "remotion";
import { montee, prog } from "../anim";
import { useLayout } from "../layout";
import { C, KICKER, NUM, SANS } from "../theme";
import type { ReglageScene, Sequence } from "../types";
import { Kpi } from "../ui/Kpi";
import { insecable } from "../ui/texte";
import { Partage } from "../ui/Zone";

type R = Extract<ReglageScene, { scene: "barres" }>;

// Barres horizontales : les valeurs viennent de la fiche preuve, recopiées dans le réglage de l'épisode.
export const ScBarres: React.FC<{ seq: Sequence; r: R }> = ({ seq, r }) => {
  const frame = useCurrentFrame();
  const { u, format } = useLayout();
  const max = Math.max(...r.barres.map((b) => b.valeur));
  const hBarre = (format === "carre" ? 30 : 40) * u;
  return (
    <Partage
      chiffre={<Kpi kpi={seq.kpi_display} source={seq.source_citation} echelle={0.62} />}
      visuel={
        <div>
          <div
            style={{
              ...KICKER,
              fontSize: 15 * u,
              color: C.inkSoft,
              marginBottom: 26 * u,
              opacity: prog(frame, 4, 16),
            }}
          >
            {r.titre}
          </div>
          {r.barres.map((b, i) => {
            const p = prog(frame, 14 + i * 9, 28);
            return (
              <div
                key={b.nom}
                style={{
                  ...montee(prog(frame, 10 + i * 9, 16), 10 * u),
                  display: "grid",
                  gridTemplateColumns: `${190 * u}px 1fr`,
                  alignItems: "center",
                  gap: 20 * u,
                  padding: `${(format === "carre" ? 10 : 16) * u}px 0`,
                  borderTop: `1px solid ${C.line}`,
                }}
              >
                <span
                  style={{
                    fontFamily: SANS,
                    fontSize: 22 * u,
                    color: b.accent ? C.ink : C.inkSoft,
                  }}
                >
                  {b.nom}
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 16 * u }}>
                  <div
                    style={{
                      height: hBarre,
                      width: `${(b.valeur / max) * 78 * p}%`,
                      background: b.accent ? C.ocre : C.lineStrong,
                    }}
                  />
                  <span
                    style={{
                      ...NUM,
                      fontFamily: SANS,
                      fontSize: 21 * u,
                      color: b.accent ? C.ocre : C.inkSoft,
                      opacity: p,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {insecable(b.affichage)}
                  </span>
                </div>
              </div>
            );
          })}
          <div style={{ borderTop: `1px solid ${C.line}` }} />
          {r.note ? (
            <div style={{ fontFamily: SANS, fontSize: 16 * u, color: C.inkFaint, marginTop: 14 * u, opacity: prog(frame, 60, 20) }}>
              {r.note}
            </div>
          ) : null}
        </div>
      }
    />
  );
};
