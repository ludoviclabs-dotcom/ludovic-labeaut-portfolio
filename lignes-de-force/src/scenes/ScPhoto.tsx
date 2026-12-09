import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import { montee, prog } from "../anim";
import { useLayout } from "../layout";
import { C, SANS } from "../theme";
import type { ReglageScene, Sequence } from "../types";
import { Kpi } from "../ui/Kpi";
import { Partage, useVisuel } from "../ui/Zone";

type R = Extract<ReglageScene, { scene: "photo" }>;

// Chiffre + photo de la banque de médias (crédit toujours affiché). Tant que la photo n'est pas
// déposée dans public/episodes/<EP>/medias/, un cadre indique le fichier attendu.
export const ScPhoto: React.FC<{ seq: Sequence; r: R; episode: string; disponible: boolean }> = ({
  seq,
  r,
  episode,
  disponible,
}) => {
  const frame = useCurrentFrame();
  const { u, format } = useLayout();
  const { w } = useVisuel();
  const h = (format === "carre" ? 200 : 520) * u;
  const p = prog(frame, 2, 30);
  const zoom = 1.06 - 0.06 * prog(frame, 0, 600);
  return (
    <Partage
      chiffre={<Kpi kpi={seq.kpi_display} source={seq.source_citation} echelle={0.62} />}
      visuel={
        <div style={{ ...montee(p, 16 * u) }}>
          <div
            style={{
              width: w,
              height: h,
              overflow: "hidden",
              border: `1px solid ${C.line}`,
              position: "relative",
            }}
          >
            {disponible ? (
              <Img
                src={staticFile(`episodes/${episode}/medias/${r.fichier}`)}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  transform: `scale(${zoom})`,
                  filter: "grayscale(0.35) brightness(0.8)",
                }}
              />
            ) : (
              <div
                style={{
                  width: "100%",
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                  alignItems: "center",
                  gap: 10 * u,
                  fontFamily: SANS,
                  fontSize: 18 * u,
                  color: C.inkFaint,
                  background: "rgba(244, 241, 234, 0.03)",
                }}
              >
                <span>Photo à déposer : {r.description}</span>
                <span style={{ color: C.inkSoft }}>medias/{r.fichier}</span>
              </div>
            )}
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 20 * u,
              marginTop: 14 * u,
              fontFamily: SANS,
              fontSize: 15 * u,
              color: C.inkFaint,
            }}
          >
            <span>{r.credit}</span>
          </div>
          {/* En 1:1 la place manque : les noms passent par la voix et les sous-titres. */}
          <div style={{ display: format === "carre" ? "none" : "flex", flexWrap: "wrap", gap: 10 * u, marginTop: 26 * u }}>
            {r.acteurs.map((a, i) => (
              <span
                key={a}
                style={{
                  ...montee(prog(frame, 150 + i * 10, 16), 8 * u),
                  fontFamily: SANS,
                  fontSize: 19 * u,
                  color: C.ink,
                  border: `1px solid ${C.lineStrong}`,
                  padding: `${6 * u}px ${14 * u}px`,
                }}
              >
                {a}
              </span>
            ))}
          </div>
        </div>
      }
    />
  );
};
