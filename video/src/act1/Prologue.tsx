import React from "react";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { POWER_ON, PROLOGUE_SEC } from "../timeline";
import { TV_H, TV_W } from "./CRTWrapper";

// Prologue : un plan serré sur la main qui allume le poste. La télécommande est tenue doigts dessous,
// pouce sur le bouton ; le téléviseur, derrière, est hors de la zone de netteté. Le pouce appuie au
// déclic (POWER_ON.buttonSec), le poste s'allume et sa lumière froide se reflète sur la manche ; puis
// la mise au point passe au téléviseur, la main sort du champ et la caméra avance vers l'écran.
//
// Anonymat : de la personne, on ne voit que la main, la manche et une épaule en amorce, sans visage.
// Éclairage en clair-obscur : une faible lumière d'ambiance froide venue du haut à gauche, puis la
// lueur de l'écran, côté droit, qui vacille avec la neige. Le reste de la pièce reste noir.
//
// Temps t : celui du téléviseur (négatif avant le début du poste ; −PROLOGUE_SEC à l'image 0).

/** Début du travelling avant vers le poste (temps du téléviseur). */
export const PUSH_IN_FROM = 1.6;

/** Plan d'ouverture : le poste, petit, en retrait à droite ; la main occupe le premier plan. */
export const prologueFraming = (width: number, height: number, base: number) => {
  const portrait = height > width;
  const s = base * (portrait ? 0.5 : 0.42);
  const at = portrait ? { x: 0.64 * width, y: 0.245 * height } : { x: 0.765 * width, y: 0.39 * height };
  return { s, cx: TV_W / 2 - (at.x - width / 2) / s, cy: TV_H / 2 - (at.y - height / 2) / s };
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hash = (n: number) => {
  let h = Math.imul(n ^ 0x2f6b1d3a, 0x9e3779b1);
  h ^= h >>> 15;
  return ((Math.imul(h, 0x85ebca6b) ^ (h >>> 13)) >>> 0) / 4294967296;
};

/** Flou du téléviseur (pixels d'image, pour 1080 px de petit côté) : net quand la caméra y arrive. */
export const prologueBlur = (push: number, width: number, height: number) =>
  4.5 * (Math.min(width, height) / 1080) * (1 - smooth(0.03, 0.42, push));

// Contours, en unités de la main : la télécommande est horizontale, pointée vers la droite, l'origine
// au creux de la prise.
const SLEEVE =
  "M -470 4 C -500 6, -522 30, -546 34 C -566 26, -586 46, -606 60 C -650 76, -668 112, -720 128 " +
  "C -860 180, -1060 290, -1330 420 L -1080 830 C -860 610, -640 424, -548 362 C -524 352, -524 334, -502 332 " +
  "C -476 326, -464 284, -430 272 C -402 264, -378 250, -366 226 C -392 160, -430 70, -470 4 Z";
const CUFF =
  "M -434 -6 C -412 -20, -392 -16, -378 0 C -340 50, -312 114, -296 166 C -290 188, -296 204, -316 216 " +
  "L -362 240 C -384 250, -398 244, -408 224 C -434 156, -462 84, -488 46 C -496 30, -490 18, -474 12 Z";
const PALM =
  "M -418 16 C -372 -6, -318 -12, -262 -6 C -228 -2, -206 20, -180 46 C -130 60, -84 106, -86 158 " +
  "C -88 210, -150 234, -228 228 C -278 224, -322 212, -352 204 C -376 142, -394 76, -418 16 Z";
const FINGERS = [
  // auriculaire, annulaire, majeur, index : du plus loin au plus près ; leur base passe sous la paume
  "M -240 182 C -200 186, -170 188, -132 185 C -104 182, -86 183, -74 184 C -40 181, -13 196, -18 218 C -22 240, -48 249, -76 246 C -100 243, -116 240, -140 242 C -180 240, -210 228, -240 216 Z",
  "M -300 148 C -210 148, -150 142, -100 135 C -70 130, -44 132, -10 128 C 8 126, 28 121, 46 124 C 70 123, 85 141, 85 157 C 86 176, 70 192, 46 194 C 26 196, 12 193, -12 196 C -50 203, -70 199, -100 204 C -160 214, -230 206, -300 200 Z",
  "M -300 104 C -200 102, -120 93, -60 86 C -30 82, -8 83, 22 77 C 44 72, 60 65, 90 68 C 116 62, 146 66, 155 83 C 166 106, 150 130, 122 136 C 100 139, 84 135, 60 137 C 28 144, 4 141, -34 146 C -120 160, -210 166, -300 160 Z",
  "M -300 52 C -200 50, -100 46, -24 37 C 10 31, 34 32, 72 26 C 96 22, 112 14, 142 15 C 170 14, 200 4, 228 20 C 250 34, 244 64, 214 78 C 188 89, 162 86, 134 92 C 100 102, 74 99, 36 104 C -80 118, -190 118, -300 112 Z",
];
const REMOTE_TOP =
  "M -252 -6 C -266 -28, -256 -58, -228 -62 C -80 -68, 120 -76, 266 -80 C 300 -81, 322 -64, 322 -48 " +
  "C 322 -34, 310 -24, 292 -23 C 120 -17, -90 -10, -252 -6 Z";
const REMOTE_SIDE =
  "M -252 -6 C -90 -10, 120 -17, 292 -23 C 310 -24, 322 -34, 322 -48 L 322 -22 C 322 -2, 308 14, 286 16 " +
  "C 120 24, -80 36, -222 42 C -246 42, -256 20, -252 -6 Z";
const THUMB =
  "M -332 12 C -266 -18, -188 -52, -128 -62 C -92 -68, -66 -76, -36 -92 C -4 -110, 30 -116, 60 -108 " +
  "C 92 -101, 130 -104, 164 -100 C 200 -96, 226 -80, 222 -63 C 218 -45, 196 -40, 168 -42 " +
  "C 134 -44, 104 -46, 78 -40 C 52 -32, 36 -20, 12 -6 C -30 20, -62 44, -88 68 C -126 104, -176 132, -226 132 C -262 112, -304 66, -332 12 Z";
const NAIL = "M 158 -96 C 182 -98, 210 -88, 214 -74 C 204 -68, 180 -72, 160 -80 C 148 -86, 148 -94, 158 -96 Z";

/** Les trois plis de la manche au poignet, fuselés : deux partent du dessus, un du dessous. */
const FOLDS = [
  "M -548 32 C -522 92, -484 150, -418 196 C -500 176, -552 112, -582 46 Z",
  "M -500 340 C -504 276, -540 212, -624 158 C -566 226, -556 282, -560 360 Z",
  "M -652 82 C -620 134, -618 206, -668 268 C -654 200, -672 138, -700 104 Z",
];

export const Prologue: React.FC<{ t: number; frame: number; push: number }> = ({ t, frame, push }) => {
  const { width, height } = useVideoConfig();
  const portrait = height > width;
  const a = t + PROLOGUE_SEC; // temps depuis le début de la vidéo
  const P = POWER_ON;

  // Lueur de l'écran (0 → 1) : elle naît avec le trait blanc et vacille avec la neige.
  const snow = t >= P.openSec && t < P.snowEndSec;
  const cold = smooth(P.lineSec, P.openSec + 0.2, t) * (snow ? 0.8 + 0.2 * hash(frame) : 1);
  const blue = (k: number) => `rgba(188, 222, 255, ${k * cold})`;

  // Geste : la main monte et vise (0 → 1,3 s), le pouce se lève, appuie au déclic, se relâche.
  const lift = ease((a - 0.05) / 1.3);
  const press = t - P.buttonSec;
  const armed = smooth(-0.6, -0.22, press) * (1 - smooth(-0.14, -0.02, press));
  const down = smooth(-0.14, -0.01, press) * (1 - smooth(0.16, 0.42, press));
  const thumbTurn = -4.2 * armed + 2.6 * down; // degrés, autour de la base du pouce
  const recoil = 1.3 * down;
  const ir = press >= -0.02 && press < 0.15;

  // Placement de la main dans l'image, et sa sortie pendant le travelling (premier plan).
  const view = portrait
    ? { x: 0.57 * width, y: 0.585 * height, k: width / 1040, angle: -34 }
    : { x: 0.43 * width, y: 0.545 * height, k: width / 1560, angle: -15 };
  const out = smooth(0, 0.62, push);
  const handX = view.x - 0.8 * width * out;
  const handY = view.y + (1 - lift) * 0.13 * height + 0.72 * height * out;
  const angle = view.angle + (1 - lift) * 13 + recoil;
  const scale = view.k * (1 + 0.45 * push + 0.015 * smooth(1.3, 3.4, a));
  const soft = 22 * smooth(0.02, 0.5, push);
  const opacity = 1 - smooth(0.75, 1, out);

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Sol de la pièce : un reflet discret de l'écran */}
      <AbsoluteFill
        style={{
          top: portrait ? "52%" : "70%",
          background: `linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(70, 40, 110, ${0.08 + 0.14 * cold}) 40%, rgba(3, 2, 5, 0.85) 100%)`,
          opacity: 1 - push,
        }}
      />
      {opacity > 0 ? (
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ position: "absolute", opacity, filter: soft > 0.05 ? `blur(${soft}px)` : undefined }}
        >
          <defs>
            {[3, 7, 16, 34].map((r) => (
              <filter key={r} id={`ins-b${r}`} filterUnits="userSpaceOnUse" x={-1600} y={-900} width={3600} height={2400}>
                <feGaussianBlur stdDeviation={r} />
              </filter>
            ))}
            <clipPath id="ins-sleeve">
              <path d={SLEEVE} />
            </clipPath>
            <clipPath id="ins-cuff">
              <path d={CUFF} />
            </clipPath>
            <clipPath id="ins-palm">
              <path d={PALM} />
            </clipPath>
            {FINGERS.map((d, i) => (
              <clipPath key={i} id={`ins-finger${i}`}>
                <path d={d} />
              </clipPath>
            ))}
            <clipPath id="ins-top">
              <path d={REMOTE_TOP} />
            </clipPath>
            <clipPath id="ins-thumb">
              <path d={THUMB} />
            </clipPath>
            {/* Raccord : les ombrages du pouce s'effacent vers la paume */}
            <linearGradient id="ins-fade-thumb" gradientUnits="userSpaceOnUse" x1={-232} y1={104} x2={-138} y2={24}>
              <stop offset="0" stopColor="#000" />
              <stop offset="1" stopColor="#fff" />
            </linearGradient>
            <mask id="ins-mask-thumb" maskUnits="userSpaceOnUse" x={-500} y={-200} width={800} height={520}>
              <rect x={-500} y={-200} width={800} height={520} fill="url(#ins-fade-thumb)" />
            </mask>
            <linearGradient id="ins-cloth" gradientUnits="userSpaceOnUse" x1={-760} y1={90} x2={-600} y2={400}>
              <stop offset="0" stopColor="#333d5e" />
              <stop offset="0.5" stopColor="#1d2339" />
              <stop offset="1" stopColor="#0b0d18" />
            </linearGradient>
            <linearGradient id="ins-shirt" gradientUnits="userSpaceOnUse" x1={-450} y1={0} x2={-320} y2={220}>
              <stop offset="0" stopColor="#a4abc2" />
              <stop offset="0.55" stopColor="#6d738a" />
              <stop offset="1" stopColor="#343848" />
            </linearGradient>
            <linearGradient id="ins-skin" gradientUnits="userSpaceOnUse" x1={-190} y1={-90} x2={-20} y2={240}>
              <stop offset="0" stopColor="#9d7466" />
              <stop offset="0.45" stopColor="#76534d" />
              <stop offset="1" stopColor="#35232a" />
            </linearGradient>
            <linearGradient id="ins-deep" gradientUnits="userSpaceOnUse" x1={-60} y1={30} x2={-20} y2={250}>
              <stop offset="0" stopColor="#6e4c46" />
              <stop offset="1" stopColor="#2e1e26" />
            </linearGradient>
            <linearGradient id="ins-plastic" gradientUnits="userSpaceOnUse" x1={-220} y1={-70} x2={240} y2={0}>
              <stop offset="0" stopColor="#1d1c23" />
              <stop offset="0.6" stopColor="#34333d" />
              <stop offset="1" stopColor="#24232c" />
            </linearGradient>
          </defs>

          <g transform={`translate(${handX} ${handY}) rotate(${angle}) scale(${scale})`}>
            {/* La manche part de l'épaule, hors champ à gauche : c'est l'amorce de la silhouette */}
            <g transform="rotate(11 -370 120)">
              {/* Manche : volume, trois plis au poignet, puis le reflet froid de l'écran */}
              <path d={SLEEVE} fill="url(#ins-cloth)" />
              <g clipPath="url(#ins-sleeve)">
                <path d="M -400 270 C -600 380, -860 590, -1090 850" stroke="#05060c" strokeWidth={120} fill="none" filter="url(#ins-b34)" />
                <path d="M -520 44 C -720 110, -920 210, -1250 390" stroke="rgba(120, 140, 200, 0.3)" strokeWidth={60} fill="none" filter="url(#ins-b34)" />
                {FOLDS.map((d) => (
                  <g key={d}>
                    <path d={d} fill="rgba(2, 3, 9, 0.92)" filter="url(#ins-b7)" />
                    <path d={d} transform="translate(22 -9)" fill="rgba(116, 134, 190, 0.34)" filter="url(#ins-b7)" />
                    <path d={d} transform="translate(24 -11)" fill={blue(0.3)} filter="url(#ins-b7)" />
                  </g>
                ))}
                <path d="M -462 0 C -600 44, -700 124, -860 196 C -980 250, -1100 320, -1320 428" stroke={blue(0.78)} strokeWidth={58} fill="none" filter="url(#ins-b16)" />
                <path d="M -470 8 C -540 30, -640 70, -720 130" stroke={blue(0.6)} strokeWidth={16} fill="none" filter="url(#ins-b7)" />
              </g>

            </g>

            {/* Doigts sous le boîtier */}
            {FINGERS.map((d, i) => (
              <g key={i}>
                <path d={d} fill={i < 2 ? "url(#ins-deep)" : "url(#ins-skin)"} />
                <g clipPath={`url(#ins-finger${i})`}>
                  {/* ombre portée par le doigt du dessus, puis le dessous arrondi et l'arête éclairée */}
                  <path d={d} transform="translate(0 -44)" fill="none" stroke="rgba(16, 8, 14, 0.75)" strokeWidth={22} filter="url(#ins-b7)" />
                  <path d={d} transform="translate(-4 -9)" fill="none" stroke="rgba(206, 164, 150, 0.3)" strokeWidth={9} filter="url(#ins-b3)" />
                  <path d={d} transform="translate(-9 6)" fill="none" stroke={blue(0.45)} strokeWidth={12} filter="url(#ins-b7)" />
                </g>
              </g>
            ))}
            {/* plis des phalanges */}
            <path d="M 136 24 C 130 44, 132 70, 142 92 M 70 76 C 64 96, 66 118, 76 138 M 6 130 C 2 148, 4 170, 12 190" stroke="rgba(38, 18, 24, 0.36)" strokeWidth={4} fill="none" strokeLinecap="round" />
            {/* ombre du boîtier sur les doigts */}
            <path d="M -200 52 C -60 46, 110 30, 280 22" stroke="rgba(6, 3, 8, 0.85)" strokeWidth={24} fill="none" strokeLinecap="round" filter="url(#ins-b7)" />

            {/* Télécommande */}
            <path d={REMOTE_SIDE} fill="#0e0d13" />
            <path d="M -240 28 C -80 22, 120 12, 306 0" stroke="rgba(150, 165, 210, 0.22)" strokeWidth={4} fill="none" />
            <path d={REMOTE_TOP} fill="url(#ins-plastic)" />
            <path d="M -250 -7 C -90 -11, 120 -18, 294 -24 C 310 -25, 320 -34, 322 -46" stroke="rgba(185, 200, 240, 0.45)" strokeWidth={3} fill="none" />
            <path d="M -252 -30 C -252 -48, -244 -58, -228 -60 C -80 -66, 120 -74, 266 -78 C 296 -79, 318 -66, 321 -50" stroke="rgba(150, 160, 205, 0.3)" strokeWidth={4} fill="none" />
            <path d="M -252 -30 C -252 -48, -244 -58, -228 -60 C -80 -66, 120 -74, 266 -78 C 296 -79, 318 -66, 321 -50" stroke={blue(0.5)} strokeWidth={4} fill="none" />
            {/* boutons */}
            {[
              [-196, -34],
              [-160, -35],
              [262, -62],
              [266, -40],
              [112, -28],
              [150, -26],
              [74, -26],
            ].map(([x, y]) => (
              <g key={`${x} ${y}`}>
                <ellipse cx={x} cy={y} rx={13} ry={6.5} fill="#08070c" />
                <ellipse cx={x} cy={y - 2} rx={11} ry={5} fill="#4a4956" />
              </g>
            ))}
            {/* bouton de mise en marche, sous le pouce */}
            <ellipse cx={212} cy={-52} rx={33} ry={18} fill="#08070c" />
            <ellipse cx={212} cy={-55 + 3 * down} rx={28} ry={14} fill="#a3293a" />
            <ellipse cx={212} cy={-58 + 3 * down} rx={20} ry={7} fill="rgba(255, 150, 160, 0.3)" />
            {/* fenêtre infrarouge */}
            <path d="M 312 -66 C 326 -58, 328 -40, 318 -28 C 312 -40, 310 -54, 312 -66 Z" fill={ir ? "#ff5a6a" : "#3a0d14"} />
            {ir ? (
              <>
                <circle cx={326} cy={-48} r={46} fill="rgba(255, 48, 72, 0.45)" filter="url(#ins-b16)" />
                <circle cx={322} cy={-48} r={11} fill="#ffd0d6" filter="url(#ins-b3)" />
              </>
            ) : null}

            {/* Ombre du pouce sur le boîtier */}
            <g clipPath="url(#ins-top)">
              <path d={THUMB} transform={`translate(14 ${20 - 9 * down}) rotate(${thumbTurn} -230 70)`} fill="rgba(3, 2, 6, 0.7)" filter="url(#ins-b7)" />
            </g>

            {/* Paume et éminence du pouce */}
            <path d={PALM} fill="none" stroke="rgba(14, 6, 12, 0.7)" strokeWidth={24} filter="url(#ins-b7)" />
            <path d={PALM} fill="url(#ins-skin)" />
            <g clipPath="url(#ins-palm)">
              <path d="M -404 -6 C -362 62, -338 138, -320 222" stroke="rgba(14, 8, 14, 0.8)" strokeWidth={46} fill="none" filter="url(#ins-b16)" />
              <path d="M -350 218 C -260 232, -150 230, -80 170" stroke="rgba(20, 10, 18, 0.5)" strokeWidth={54} fill="none" filter="url(#ins-b16)" />
            </g>

            <g transform="rotate(11 -370 120)">
              {/* Poignet de chemise, avec son bouton */}
              <path d={CUFF} fill="url(#ins-shirt)" />
              <g clipPath="url(#ins-cuff)">
                <path d="M -488 40 C -450 100, -420 170, -400 240" stroke="rgba(8, 10, 20, 0.75)" strokeWidth={24} fill="none" filter="url(#ins-b7)" />
                <path d="M -392 12 C -356 70, -330 140, -316 214" stroke="rgba(40, 44, 66, 0.5)" strokeWidth={5} fill="none" />
                <path d="M -400 -6 C -360 40, -318 110, -298 178" stroke={blue(0.72)} strokeWidth={24} fill="none" filter="url(#ins-b7)" />
              </g>
              <ellipse cx={-361} cy={180} rx={12} ry={15} transform="rotate(-24 -361 180)" fill="#161926" />
              <ellipse cx={-363} cy={177} rx={10} ry={12.5} transform="rotate(-24 -363 177)" fill="#7c8299" />
            </g>

            {/* Pouce sur le bouton */}
            <g transform={`rotate(${thumbTurn} -230 70)`}>
              <path d={THUMB} fill="url(#ins-skin)" />
              <g mask="url(#ins-mask-thumb)">
              <g clipPath="url(#ins-thumb)">
                <path d="M -236 140 C -160 134, -70 70, 16 4 C 60 -30, 110 -38, 220 -40" stroke="rgba(30, 14, 22, 0.75)" strokeWidth={30} fill="none" filter="url(#ins-b7)" />
                <path d="M -250 26 C -180 -34, -90 -60, -34 -84 C 10 -108, 70 -96, 190 -94" stroke="rgba(214, 170, 152, 0.34)" strokeWidth={20} fill="none" filter="url(#ins-b7)" />
                <path d="M -210 110 C -150 80, -96 40, -60 6" stroke="rgba(190, 140, 128, 0.22)" strokeWidth={46} fill="none" filter="url(#ins-b16)" />
                <path d="M -128 -64 C -80 -76, -30 -112, 30 -115 C 80 -112, 190 -110, 224 -66" stroke={blue(0.55)} strokeWidth={17} fill="none" filter="url(#ins-b7)" />
                {/* plis de l'articulation */}
                <path d="M 34 -102 C 46 -84, 48 -58, 40 -32 M 50 -100 C 60 -86, 62 -68, 58 -50" stroke="rgba(46, 22, 28, 0.55)" strokeWidth={3.5} fill="none" strokeLinecap="round" />
                {ir ? <circle cx={224} cy={-50} r={40} fill="rgba(255, 60, 80, 0.35)" filter="url(#ins-b16)" /> : null}
              </g>
              </g>
              <path d={NAIL} fill="#96706a" />
              <path d="M 162 -92 C 180 -94, 198 -88, 208 -80" stroke="rgba(240, 214, 208, 0.24)" strokeWidth={3} fill="none" strokeLinecap="round" />
              <path d="M 162 -92 C 180 -94, 198 -88, 208 -80" stroke={blue(0.55)} strokeWidth={3.5} fill="none" strokeLinecap="round" />
            </g>
            {/* Deux plis de flexion au poignet */}
            <path d="M -308 34 C -288 78, -276 128, -268 188" stroke="rgba(44, 24, 28, 0.55)" strokeWidth={4} strokeLinecap="round" fill="none" />
            <path d="M -279 54 C -265 90, -255 124, -249 164" stroke="rgba(44, 24, 28, 0.36)" strokeWidth={3} strokeLinecap="round" fill="none" />
          </g>
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};
