import { Audio } from "@remotion/media";
import React from "react";
import { AbsoluteFill, interpolate, Sequence, Series, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { EPISODES } from "./episodes";
import reglages from "./reglages.json";
import { ScBarres } from "./scenes/ScBarres";
import { ScBrevet } from "./scenes/ScBrevet";
import { ScFourchette } from "./scenes/ScFourchette";
import { ScCases } from "./scenes/ScCases";
import { ScCouches } from "./scenes/ScCouches";
import { ScMatrice } from "./scenes/ScMatrice";
import { ScMedia } from "./scenes/ScMedia";
import { ScSchema } from "./scenes/ScSchema";
import { ScCarton } from "./scenes/ScCarton";
import { ScChaine } from "./scenes/ScChaine";
import { ScKpi } from "./scenes/ScKpi";
import { ScPart } from "./scenes/ScPart";
import { ScPhoto } from "./scenes/ScPhoto";
import { ScSilhouette } from "./scenes/ScSilhouette";
import { ScTrajectoire } from "./scenes/ScTrajectoire";
import { C } from "./theme";
import type { Episode as Ep, Sequence as Seq } from "./types";
import { Cadre } from "./ui/Cadre";
import { Fond } from "./ui/Fond";
import { PreuveCtx } from "./ui/preuve";
import { SousTitres } from "./ui/SousTitres";
import { Zone } from "./ui/Zone";

export type EpisodeProps = { episode: string; sousTitres: boolean };

export const dureeImages = (ep: Ep, fps: number) =>
  ep.calage.sequences.reduce((s, c) => s + Math.round(c.dureeSec * fps), 0);

const Scene: React.FC<{ ep: Ep; seq: Seq }> = ({ ep, seq }) => {
  const r = ep.scenes[seq.seq_id] ?? { scene: "kpi" as const };
  switch (r.scene) {
    case "trajectoire":
      return <ScTrajectoire seq={seq} r={r} />;
    case "barres":
      return <ScBarres seq={seq} r={r} />;
    case "chaine":
      return <ScChaine seq={seq} r={r} couches={ep.couches} />;
    case "part":
      return <ScPart seq={seq} r={r} couches={ep.couches} />;
    case "fourchette":
      return <ScFourchette seq={seq} r={r} />;
    case "silhouette":
      return <ScSilhouette seq={seq} r={r} />;
    case "photo":
      return <ScPhoto seq={seq} r={r} episode={ep.id} disponible={ep.calage.medias.includes(r.fichier)} />;
    case "carton":
      return <ScCarton sb={ep.storyboard} r={r} />;
    case "schema":
    case "cases":
    case "matrice":
    case "couches":
    case "media": {
      const c = ep.calage.sequences.find((x) => x.seq_id === seq.seq_id);
      const blocs = c?.sousTitres ?? [];
      if (r.scene === "schema") return <ScSchema seq={seq} r={r} blocs={blocs} episode={ep.id} medias={ep.calage.medias} />;
      if (r.scene === "cases") return <ScCases seq={seq} r={r} blocs={blocs} />;
      if (r.scene === "matrice") return <ScMatrice seq={seq} r={r} blocs={blocs} />;
      if (r.scene === "couches") return <ScCouches seq={seq} r={r} blocs={blocs} episode={ep.id} medias={ep.calage.medias} />;
      return <ScMedia seq={seq} r={r} blocs={blocs} episode={ep.id} medias={ep.calage.medias} />;
    }
    case "brevet": {
      const c = ep.calage.sequences.find((x) => x.seq_id === seq.seq_id);
      return <ScBrevet seq={seq} r={r} blocs={c?.sousTitres ?? []} episode={ep.id} medias={ep.calage.medias} />;
    }
    default:
      return <ScKpi seq={seq} r={r.scene === "kpi" ? r : undefined} />;
  }
};

// Fondu d'entrée et de sortie de chaque plan (le cadre, lui, reste fixe).
const Plan: React.FC<{ children: React.ReactNode; duree: number }> = ({ children, duree }) => {
  const frame = useCurrentFrame();
  const { entreeImages, sortieImages } = reglages.transitions;
  const opacity = interpolate(
    frame,
    [0, entreeImages, duree - sortieImages, duree],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
};

export const Episode: React.FC<EpisodeProps> = ({ episode, sousTitres }) => {
  const ep = EPISODES[episode];
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const sb = ep.storyboard;
  const durees = ep.calage.sequences.map((c) => Math.round(c.dureeSec * fps));
  let cumul = 0;
  const index = Math.max(
    0,
    durees.findIndex((d) => {
      cumul += d;
      return frame < cumul;
    }),
  );
  const amorce = Math.round(reglages.voix.amorceSec * fps);
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <Series>
        {sb.sequences.map((seq, i) => {
          const c = ep.calage.sequences[i];
          const reglage = ep.scenes[seq.seq_id];
          return (
            <Series.Sequence key={seq.seq_id} durationInFrames={durees[i]} name={`${seq.seq_id} · ${seq.visual_type}`}>
              <Plan duree={durees[i]}>
                {reglage?.fond ? (
                  <Fond
                    fond={reglage.fond}
                    episode={ep.id}
                    disponible={ep.calage.medias.includes(reglage.fond.fichier)}
                  />
                ) : null}
                <PreuveCtx.Provider value={reglage?.preuve}>
                  <Zone sousTitres={sousTitres}>
                    <Scene ep={ep} seq={seq} />
                  </Zone>
                </PreuveCtx.Provider>
              </Plan>
              {sousTitres ? <SousTitres blocs={c.sousTitres} /> : null}
              {c.audio ? (
                <Sequence from={amorce} name="voix off">
                  <Audio src={staticFile(c.audio)} volume={reglages.voix.volume} />
                </Sequence>
              ) : null}
            </Series.Sequence>
          );
        })}
      </Series>
      <Cadre
        serie={sb.serie}
        pilier={sb.pilier}
        episode={ep.id}
        seqIndex={index}
        seqTotal={sb.sequences.length}
        titre={sb.titre}
        progression={frame / durationInFrames}
      />
      {ep.calage.musique ? <Audio src={staticFile(ep.calage.musique)} volume={reglages.musique.volume} /> : null}
    </AbsoluteFill>
  );
};
