import React from "react";
import { useCurrentFrame } from "remotion";
import { montee, prog } from "../anim";
import { useLayout } from "../layout";
import { C, KICKER, NUM, SANS, SERIF } from "../theme";
import type { Couche, ReglageScene, Sequence } from "../types";
import { Kpi } from "../ui/Kpi";
import { Partage } from "../ui/Zone";

type R = Extract<ReglageScene, { scene: "part" }>;

// Une part mondiale (barre 100 %), avec en option le rappel de la couche concernée.
export const ScPart: React.FC<{ seq: Sequence; r: R; couches: Couche[] }> = ({ seq, r, couches }) => {
  const frame = useCurrentFrame();
  const { u } = useLayout();
  const couche = r.couche ? couches.find((c) => c.couche === r.couche) : null;
  const p = prog(frame, 50, 40);
  return (
    <Partage
      chiffre={<Kpi kpi={seq.kpi_display} source={seq.source_citation} echelle={0.62} />}
      visuel={
        <div>
          {couche ? (
            <div style={{ marginBottom: 56 * u, ...montee(prog(frame, 6, 18), 10 * u) }}>
              <div style={{ display: "flex", gap: 6 * u, marginBottom: 16 * u }}>
                {[...couches]
                  .sort((a, b) => a.ordre - b.ordre)
                  .map((c) => (
                    <div
                      key={c.couche}
                      style={{
                        flex: 1,
                        height: 14 * u,
                        border: `1px solid ${c.couche === couche.couche ? C.ocre : C.lineStrong}`,
                        background: c.couche === couche.couche ? C.ocre : "transparent",
                      }}
                    />
                  ))}
              </div>
              <div style={{ fontFamily: SANS, fontSize: 20 * u, color: C.inkSoft }}>
                <span style={{ ...NUM, color: C.ocre }}>Couche {couche.couche}</span> · {couche.nom}
              </div>
            </div>
          ) : null}
          <div style={{ ...KICKER, fontSize: 15 * u, color: C.inkSoft, marginBottom: 20 * u, opacity: prog(frame, 30, 16) }}>
            {r.titre}
          </div>
          <div style={{ display: "flex", height: 64 * u, border: `1px solid ${C.lineStrong}` }}>
            <div style={{ width: `${r.part * p}%`, background: C.ocre }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16 * u, opacity: p }}>
            <span style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 34 * u, color: C.ocre, ...NUM }}>
              {r.etiquette}
            </span>
            <span style={{ fontFamily: SANS, fontSize: 19 * u, color: C.inkSoft, alignSelf: "flex-end" }}>
              {r.reste}
            </span>
          </div>
        </div>
      }
    />
  );
};
