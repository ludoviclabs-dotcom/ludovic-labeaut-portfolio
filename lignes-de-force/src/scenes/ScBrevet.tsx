import React from "react";
import { Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { EASE, montee, prog } from "../anim";
import { useLayout } from "../layout";
import { C, SANS } from "../theme";
import type { BlocSousTitre, Planche, ReglageScene, Sequence } from "../types";
import { Kpi } from "../ui/Kpi";
import { Partage, useVisuel } from "../ui/Zone";

type R = Extract<ReglageScene, { scene: "brevet" }>;

// Planche(s) de brevet en négatif à côté du chiffre. L'image d'origine n'est pas retouchée : le
// négatif (fond #0b0c0e, trait #f4f1ea) et les repères ocre sont posés au rendu. Les repères
// s'allument au bloc de sous-titres indiqué, pour suivre la voix.

// Négatif teinté : sortie = fond + (1 − luminance) × (encre − fond), par canal.
const FOND = [11, 12, 14];
const ENCRE = [244, 241, 234];
const matrice = FOND.map((f, i) => {
  const k = (ENCRE[i] - f) / 255;
  return [-0.2126 * k, -0.7152 * k, -0.0722 * k, 0, k + f / 255].join(" ");
})
  .concat(["0 0 0 1 0"])
  .join(" ");

// Image (relative à la séquence) où commence le bloc de sous-titres n ; 0 sans bloc.
const debutLigne = (blocs: BlocSousTitre[], fps: number, n?: number) =>
  n === undefined ? 0 : Math.round((blocs[Math.min(n, blocs.length - 1)]?.debutSec ?? 0) * fps);

const Vue: React.FC<{
  p: Planche;
  idx: number;
  debut: number;
  fin: number;
  blocs: BlocSousTitre[];
  episode: string;
  disponible: boolean;
  w: number;
  h: number;
}> = ({ p, idx, debut, fin, blocs, episode, disponible, w: wZone, h }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u } = useLayout();
  const z = p.zoom ?? p.vue;
  // Une planche en hauteur n'occupe que la largeur utile : pas de figure voisine coupée à droite.
  const w = Math.min(wZone, (h * p.vue[2]) / p.vue[3]);
  const t = interpolate(frame, [debut + 10, Math.max(debut + 11, fin)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASE,
  });
  const [vx, vy, vw, vh] = p.vue.map((v, i) => v + (z[i] - v) * t);
  const s = Math.min(w / vw, h / vh);
  const opacite = Math.min(prog(frame, debut, 18), 1 - prog(frame, fin - 8, 8));
  const filtre = `negatif-${idx}`;
  return (
    <div style={{ position: "absolute", inset: 0, opacity: opacite }}>
      {disponible ? (
        <div style={{ position: "relative", width: w, height: h, overflow: "hidden" }}>
          {/* Filtre de négatif, appliqué à l'<Img> HTML (qui retarde le rendu jusqu'au chargement). */}
          <svg width={0} height={0} style={{ position: "absolute" }}>
            <filter id={filtre} colorInterpolationFilters="sRGB">
              <feColorMatrix type="matrix" values={matrice} />
            </filter>
          </svg>
          <Img
            src={staticFile(`episodes/${episode}/medias/${p.fichier}`)}
            style={{
              position: "absolute",
              left: (w - vw * s) / 2 - vx * s,
              top: (h - vh * s) / 2 - vy * s,
              width: p.largeur * s,
              height: p.hauteur * s,
              maxWidth: "none",
              filter: `url(#${filtre})`,
            }}
          />
          <svg
            width={w}
            height={h}
            viewBox={`${vx} ${vy} ${vw} ${vh}`}
            preserveAspectRatio="xMidYMid meet"
            style={{ position: "absolute", inset: 0 }}
          >
            {p.reperes.map((r) => {
              const d = debutLigne(blocs, fps, r.ligne);
              const a = prog(frame, Math.max(debut + 14, d), 14);
              return (
                <g key={`${r.x}-${r.y}`} opacity={a}>
                  <circle cx={r.x} cy={r.y} r={r.r} fill={C.ocreFaint} stroke={C.ocre} strokeWidth={r.r * 0.09} />
                  <circle cx={r.x} cy={r.y} r={r.r * 0.14} fill={C.ocre} />
                </g>
              );
            })}
          </svg>
        </div>
      ) : (
        <div
          style={{
            width: w,
            height: h,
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
          <span>Planche à déposer : {p.reference}</span>
          <span style={{ color: C.inkSoft }}>medias/{p.fichier}</span>
        </div>
      )}
      <div
        style={{
          position: "absolute",
          top: h + 14 * u,
          left: 0,
          right: 0,
          fontFamily: SANS,
          fontSize: 15 * u,
          lineHeight: 1.45,
          color: C.inkFaint,
        }}
      >
        <div style={{ color: C.inkSoft }}>{p.reference}</div>
        <div>{p.credit}</div>
      </div>
    </div>
  );
};

export const ScBrevet: React.FC<{
  seq: Sequence;
  r: R;
  blocs: BlocSousTitre[];
  episode: string;
  medias: string[];
}> = ({ seq, r, blocs, episode, medias }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const { u, format } = useLayout();
  const { w } = useVisuel();
  const h = (format === "carre" ? 300 : format === "vertical" ? 560 : 560) * u;
  const debuts = r.planches.map((p) => debutLigne(blocs, fps, p.depuisLigne));
  const pActeurs = r.acteurs ? debutLigne(blocs, fps, r.acteurs.ligne) : 0;
  return (
    <Partage
      chiffre={<Kpi kpi={seq.kpi_display} source={seq.source_citation} echelle={0.62} />}
      visuel={
        <div style={{ ...montee(prog(frame, 2, 24), 14 * u) }}>
          <div style={{ position: "relative", width: w, height: h + 64 * u }}>
            {r.planches.map((p, i) => (
              <Vue
                key={p.fichier}
                p={p}
                idx={i}
                debut={debuts[i]}
                fin={i + 1 < debuts.length ? debuts[i + 1] + 8 : durationInFrames + 8}
                blocs={blocs}
                episode={episode}
                disponible={medias.includes(p.fichier)}
                w={w}
                h={h}
              />
            ))}
          </div>
          {r.mention ? (
            <div style={{ fontFamily: SANS, fontSize: 15 * u, color: C.inkFaint, marginTop: 6 * u }}>{r.mention}</div>
          ) : null}
          {r.acteurs && format !== "carre" ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 * u, marginTop: 18 * u }}>
              {r.acteurs.noms.map((a, i) => (
                <span
                  key={a}
                  style={{
                    ...montee(prog(frame, pActeurs + i * 6, 14), 8 * u),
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
          ) : null}
        </div>
      }
    />
  );
};
