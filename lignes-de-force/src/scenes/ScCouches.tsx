import React from "react";
import { Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { montee, prog } from "../anim";
import { useLayout } from "../layout";
import { C, KICKER, SANS } from "../theme";
import type { BlocSousTitre, ReglageScene, Sequence } from "../types";
import { Kpi } from "../ui/Kpi";
import { debutLigne } from "../ui/lignes";
import { Partage, useVisuel } from "../ui/Zone";

type R = Extract<ReglageScene, { scene: "couches" }>;

// Quatre couches de cuivre d'une carte réelle (démonstration « video » de KiCad), empilées en vue
// éclatée. Dessin produit par script (scripts/visuels-e2/pcb.mjs) à partir du fichier source : ce
// n'est pas la carte d'Anthropic ni de Diode, et ce n'est pas une capture d'écran de KiCad.
export const ScCouches: React.FC<{ seq: Sequence; r: R; blocs: BlocSousTitre[]; episode: string; medias: string[] }> = ({
  seq,
  r,
  blocs,
  episode,
  medias,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, format } = useLayout();
  const { w } = useVisuel();
  const h = (format === "paysage" ? 560 : format === "vertical" ? 520 : 330) * u;
  const L = Math.min(w * 0.7, (h * 1.25) * r.ratio * 0.62);
  const H = L / r.ratio;
  const ecart = (format === "carre" ? 54 : 78) * u;
  const n = r.couches.length;
  const rot = Math.min(1, prog(frame, 4, 40));
  return (
    <Partage
      chiffre={<Kpi kpi={seq.kpi_display} source={seq.source_citation} echelle={0.62} />}
      visuel={
        <div style={{ ...montee(prog(frame, 2, 20), 12 * u) }}>
          <div style={{ position: "relative", width: w, height: h, perspective: 1900 * u }}>
            <div
              style={{
                position: "absolute",
                left: w * 0.5 - L / 2 - w * 0.08,
                top: h * 0.5 - H / 2,
                width: L,
                height: H,
                transformStyle: "preserve-3d",
                transform: `rotateX(${60 * rot}deg) rotateZ(${-34 * rot}deg)`,
              }}
            >
              {r.couches.map((c, i) => {
                const d = debutLigne(blocs, fps, c.ligne);
                const on = prog(frame, Math.max(10 + i * 8, d), 18);
                const z = (i - (n - 1) / 2) * -ecart * rot;
                return (
                  <div
                    key={c.fichier}
                    style={{
                      position: "absolute",
                      inset: 0,
                      transform: `translateZ(${z}px)`,
                      opacity: 0.3 + 0.7 * on,
                      border: `1px solid ${C.lineStrong}`,
                      background: "rgba(11, 12, 14, 0.55)",
                    }}
                  >
                    {medias.includes(c.fichier) ? (
                      <Img src={staticFile(`episodes/${episode}/medias/${c.fichier}`)} style={{ width: "100%", height: "100%" }} />
                    ) : null}
                  </div>
                );
              })}
            </div>
            <div style={{ position: "absolute", right: 0, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 * u }}>
              {r.couches.map((c, i) => {
                const d = debutLigne(blocs, fps, c.ligne);
                const on = prog(frame, Math.max(10 + i * 8, d), 18);
                return (
                  <div
                    key={c.fichier}
                    style={{
                      ...KICKER,
                      fontSize: 14 * u,
                      color: on > 0.5 ? C.ocre : C.inkFaint,
                      borderLeft: `2px solid ${on > 0.5 ? C.ocre : C.line}`,
                      paddingLeft: 12 * u,
                    }}
                  >
                    {i + 1} · {c.nom}
                  </div>
                );
              })}
            </div>
          </div>
          <div style={{ fontFamily: SANS, fontSize: 16 * u, lineHeight: 1.45, color: C.inkFaint, marginTop: 12 * u }}>
            {r.legende}
          </div>
          {r.mention ? (
            <div
              style={{
                ...montee(prog(frame, debutLigne(blocs, fps, r.mention.ligne), 18), 10 * u),
                fontFamily: SANS,
                fontSize: 20 * u,
                color: C.inkSoft,
                marginTop: 16 * u,
                paddingLeft: 18 * u,
                borderLeft: `2px solid ${C.ocre}`,
              }}
            >
              {r.mention.texte}
            </div>
          ) : null}
        </div>
      }
    />
  );
};
