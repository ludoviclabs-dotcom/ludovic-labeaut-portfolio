import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { montee, prog } from "../anim";
import { useLayout } from "../layout";
import { C, KICKER, SANS, SERIF } from "../theme";
import type { BlocSousTitre, ReglageScene, Sequence } from "../types";
import { Clip } from "../ui/Clip";
import { Kpi } from "../ui/Kpi";
import { debutLigne } from "../ui/lignes";
import { Partage } from "../ui/Zone";

type R = Extract<ReglageScene, { scene: "schema" }>;

const Fleche: React.FC<{ p: number; vertical: boolean }> = ({ p, vertical }) => {
  const { u } = useLayout();
  const L = 70 * u;
  return (
    <svg
      width={vertical ? 24 * u : L}
      height={vertical ? L : 24 * u}
      viewBox={vertical ? "0 0 24 70" : "0 0 70 24"}
      style={{ flex: "0 0 auto", opacity: p }}
    >
      {vertical ? (
        <path d="M12 0V62M5 54L12 66L19 54" fill="none" stroke={C.ocre} strokeWidth={1.6} />
      ) : (
        <path d="M0 12H62M54 5L66 12L54 19" fill="none" stroke={C.ocre} strokeWidth={1.6} />
      )}
    </svg>
  );
};

// Schéma de blocs sobre : colonnes de noeuds reliées par des flèches, éventuelle flèche de retour.
// Rien n'est chiffré : c'est une lecture éditoriale, sans valeur de preuve.
export const ScSchema: React.FC<{ seq: Sequence; r: R; blocs: BlocSousTitre[]; episode: string; medias: string[] }> = ({
  seq,
  r,
  blocs,
  episode,
  medias,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, format, width, marge } = useLayout();
  const paysage = format === "paysage";
  const avecKpi = Boolean(seq.kpi_display);
  const wClip = paysage ? (width - 2 * marge) * 0.4 : width - 2 * marge;
  const schema = (
    <div style={{ width: "100%" }}>
      <div
        style={{
          display: "flex",
          flexDirection: paysage ? "row" : "column",
          alignItems: paysage ? "center" : "stretch",
          gap: 16 * u,
        }}
      >
        {r.colonnes.map((c, ci) => {
          const d = debutLigne(blocs, fps, c.ligne);
          const on = prog(frame, Math.max(8 + ci * 10, d), 16);
          return (
            <React.Fragment key={ci}>
              {ci > 0 ? <Fleche p={on} vertical={!paysage} /> : null}
              <div style={{ display: "flex", flexDirection: "column", gap: 14 * u, flex: 1, minWidth: 0 }}>
                {c.noeuds.map((n) => (
                  <div
                    key={n.nom}
                    style={{
                      ...montee(on, 12 * u),
                      border: `1px solid ${c.accent ? C.ocre : C.lineStrong}`,
                      background: c.accent ? C.ocreFaint : "rgba(244, 241, 234, 0.03)",
                      padding: `${22 * u}px ${(r.colonnes.length >= 3 ? 16 : 24) * u}px`,
                    }}
                  >
                    <div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: (r.colonnes.length >= 3 ? 32 : 38) * u, lineHeight: 1.1, color: c.accent ? C.ocre : C.ink }}>
                      {n.nom}
                    </div>
                    {n.detail ? (
                      <div style={{ fontFamily: SANS, fontSize: 18 * u, lineHeight: 1.4, color: C.inkSoft, marginTop: 8 * u }}>
                        {n.detail}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </React.Fragment>
          );
        })}
      </div>
      {r.retour ? (
        <div
          style={{
            opacity: prog(frame, Math.max(30, debutLigne(blocs, fps, r.retour.ligne)), 18),
            marginTop: 16 * u,
            marginLeft: paysage ? "6%" : 0,
            marginRight: paysage ? "6%" : 0,
            borderLeft: `1px dashed ${C.ocreSoft}`,
            borderRight: `1px dashed ${C.ocreSoft}`,
            borderBottom: `1px dashed ${C.ocreSoft}`,
            height: 44 * u,
            position: "relative",
          }}
        >
          <span
            style={{
              ...KICKER,
              position: "absolute",
              left: "50%",
              bottom: -9 * u,
              transform: "translateX(-50%)",
              background: C.bg,
              padding: `0 ${14 * u}px`,
              fontSize: 14 * u,
              color: C.ocre,
              whiteSpace: "nowrap",
            }}
          >
            {r.retour.libelle}
          </span>
        </div>
      ) : null}
      {r.mention ? (
        <div
          style={{
            ...montee(prog(frame, debutLigne(blocs, fps, r.mention.ligne), 18), 10 * u),
            fontFamily: SANS,
            fontSize: 20 * u,
            color: C.inkSoft,
            marginTop: 30 * u,
            paddingLeft: 18 * u,
            borderLeft: `2px solid ${C.ocre}`,
          }}
        >
          {r.mention.texte}
        </div>
      ) : null}
    </div>
  );
  const clip = r.clip ? (
    <Clip media={r.clip} episode={episode} disponible={medias.includes(r.clip.fichier)} w={wClip} h={wClip * 0.5625} />
  ) : null;
  if (avecKpi) {
    return (
      <Partage chiffre={<Kpi kpi={seq.kpi_display} source={seq.source_citation} echelle={0.62} />} visuel={schema} />
    );
  }
  return (
    <div style={{ width: "100%", display: "flex", flexDirection: paysage ? "row" : "column", gap: 70 * u, alignItems: "center" }}>
      <div style={{ flex: paysage && clip ? "0 0 50%" : 1 }}>{schema}</div>
      {clip ? <div style={{ flex: 1 }}>{clip}</div> : null}
    </div>
  );
};
