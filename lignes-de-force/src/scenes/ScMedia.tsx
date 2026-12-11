import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { montee, prog } from "../anim";
import { useLayout } from "../layout";
import { C, KICKER, SANS } from "../theme";
import type { BlocSousTitre, ReglageScene, Sequence } from "../types";
import { Clip } from "../ui/Clip";
import { Kpi } from "../ui/Kpi";
import { debutLigne } from "../ui/lignes";
import { Partage, useVisuel } from "../ui/Zone";

type R = Extract<ReglageScene, { scene: "media" }>;

// Image ou clip encadré, avec en option une colonne de lignes qui s'allument au fil de la voix.
export const ScMedia: React.FC<{ seq: Sequence; r: R; blocs: BlocSousTitre[]; episode: string; medias: string[] }> = ({
  seq,
  r,
  blocs,
  episode,
  medias,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, format, width, marge } = useLayout();
  const { w: wVisuel } = useVisuel();
  const w = seq.kpi_display ? wVisuel : width - 2 * marge;
  const paysage = format === "paysage";
  // Avec un chiffre à gauche, la colonne passe sous l'image pour lui laisser toute la largeur.
  const cote = paysage && !seq.kpi_display;
  const wClip = r.colonne && cote ? w * (r.media.ratio && r.media.ratio < 2 ? 0.58 : 0.5) : w;
  const ratio = r.media.ratio ?? (r.media.type === "video" || r.media.grille ? 16 / 9 : 2.85);
  const hClip = (wClip / ratio) * (format === "carre" ? 0.7 : 1);
  const colonne = r.colonne ? (
    <div style={{ flex: 1, minWidth: 0, width: cote ? undefined : "100%" }}>
      <div style={{ ...KICKER, fontSize: 15 * u, color: C.ocre, paddingBottom: 12 * u, borderBottom: `1px solid ${C.ocreSoft}`, opacity: prog(frame, 6, 16) }}>
        {r.colonne.titre}
      </div>
      {r.colonne.lignes.map((l, i) => {
        const d = l.ligne === undefined ? 10 + i * 8 : debutLigne(blocs, fps, l.ligne);
        const on = prog(frame, d, 16);
        return (
          <div
            key={i}
            style={{
              ...montee(on, 10 * u),
              fontFamily: SANS,
              fontSize: (paysage ? 25 : 22) * u,
              lineHeight: 1.3,
              color: C.ink,
              padding: `${16 * u}px 0`,
              borderBottom: `1px solid ${C.line}`,
            }}
          >
            {l.texte}
          </div>
        );
      })}
    </div>
  ) : null;
  const visuel = (
    <div style={{ display: "flex", flexDirection: cote ? "row" : "column", gap: (cote ? 40 : 22) * u, alignItems: "flex-start" }}>
      <Clip media={r.media} episode={episode} disponible={medias.includes(r.media.fichier)} w={wClip} h={hClip} />
      {colonne}
    </div>
  );
  const mention = r.mention ? (
    <div
      style={{
        ...montee(prog(frame, debutLigne(blocs, fps, r.mention.ligne), 18), 10 * u),
        fontFamily: SANS,
        fontSize: 20 * u,
        color: C.inkSoft,
        marginTop: 20 * u,
        paddingLeft: 18 * u,
        borderLeft: `2px solid ${C.ocre}`,
      }}
    >
      {r.mention.texte}
    </div>
  ) : null;
  const visuelEtMention = (
    <div>
      {visuel}
      {mention}
    </div>
  );
  if (!seq.kpi_display) return visuelEtMention;
  return <Partage chiffre={<Kpi kpi={seq.kpi_display} source={seq.source_citation} echelle={0.62} />} visuel={visuelEtMention} />;
};
