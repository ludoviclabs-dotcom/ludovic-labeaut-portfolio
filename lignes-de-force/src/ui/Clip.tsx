import React from "react";
import { Img, Loop, OffthreadVideo, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { prog } from "../anim";
import { useLayout } from "../layout";
import { C, SANS } from "../theme";
import type { Media } from "../types";

// Image ou clip encadré (filet fin, assombri et désaturé pour rester dans la charte), légende et
// crédit dessous. Sans fichier, un cadre à remplir indique le nom attendu.
export const Clip: React.FC<{
  media: Media;
  episode: string;
  disponible: boolean;
  w: number;
  h: number;
}> = ({ media, episode, disponible, w, h }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u } = useLayout();
  const src = staticFile(`episodes/${episode}/medias/${media.fichier}`);
  const style: React.CSSProperties = {
    width: "100%",
    height: "100%",
    objectFit: media.type === "video" || media.ratio ? "cover" : "contain",
    // Les clips de simulation sont ramenés à la charte ; les dessins vectoriels gardent leurs couleurs.
    filter: media.type === "video" ? "grayscale(0.55) sepia(0.28) brightness(0.82) contrast(1.08)" : undefined,
  };
  return (
    <div style={{ width: w, opacity: prog(frame, 2, 20) }}>
      <div
        style={{
          position: "relative",
          width: w,
          height: h,
          overflow: "hidden",
          border: `1px solid ${C.lineStrong}`,
          background: "rgba(244, 241, 234, 0.03)",
        }}
      >
        {disponible ? (
          media.grille ? (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", width: "100%", height: "100%" }}>
              {media.grille.map((f) => (
                <Img key={f} src={staticFile(`episodes/${episode}/medias/${f}`)} style={{ width: "100%", height: "100%", objectFit: "cover", filter: "brightness(0.9)" }} />
              ))}
            </div>
          ) : media.type === "video" ? (
            <Loop durationInFrames={Math.round((media.dureeSec ?? 9) * fps)}>
              <OffthreadVideo src={src} muted style={style} />
            </Loop>
          ) : (
            <Img src={src} style={style} />
          )
        ) : (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: SANS,
              fontSize: 18 * u,
              color: C.inkFaint,
            }}
          >
            À déposer : medias/{media.fichier}
          </div>
        )}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "radial-gradient(ellipse at center, rgba(11,12,14,0) 55%, rgba(11,12,14,0.55) 100%)",
          }}
        />
      </div>
      <div style={{ fontFamily: SANS, fontSize: 16 * u, lineHeight: 1.45, color: C.inkFaint, marginTop: 12 * u }}>
        <div style={{ color: C.inkSoft }}>{media.legende}</div>
        <div>{media.credit}</div>
      </div>
    </div>
  );
};
