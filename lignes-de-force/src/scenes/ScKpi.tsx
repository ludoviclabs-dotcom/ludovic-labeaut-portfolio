import React from "react";
import { useCurrentFrame } from "remotion";
import { montee, prog } from "../anim";
import { useLayout } from "../layout";
import { C, NUM, SANS } from "../theme";
import type { ReglageScene, Sequence } from "../types";
import { Kpi } from "../ui/Kpi";

type R = Extract<ReglageScene, { scene: "kpi" }>;

// Chiffre plein écran, avec en option des repères sourcés sous la source (ex. deux sources concordantes).
export const ScKpi: React.FC<{ seq: Sequence; r?: R }> = ({ seq, r }) => {
  const frame = useCurrentFrame();
  const { format, u } = useLayout();
  return (
    <div>
      <Kpi
        kpi={seq.kpi_display}
        source={seq.source_citation}
        aligner={format === "vertical" ? "center" : "left"}
      />
      {r?.reperes?.length ? (
        <div style={{ marginTop: 34 * u, display: "flex", flexDirection: "column", gap: 12 * u }}>
          {r.reperes.map((rep, i) => {
            const p = prog(frame, 60 + i * 14, 20);
            return (
              <div
                key={rep.libelle}
                style={{
                  ...montee(p, 10 * u),
                  display: "flex",
                  gap: 18 * u,
                  alignItems: "baseline",
                  fontFamily: SANS,
                  fontSize: 22 * u,
                  color: C.inkSoft,
                }}
              >
                <span style={{ ...NUM, color: C.ocre, fontWeight: 600, minWidth: 260 * u }}>{rep.valeur}</span>
                <span>{rep.libelle}</span>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};
