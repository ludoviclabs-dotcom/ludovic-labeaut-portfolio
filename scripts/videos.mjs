#!/usr/bin/env node
/**
 * Séries vidéo « Lignes de force » : une page par série, à partir de data/videos/<série>.json.
 *
 *   npm run videos        écrit public/publications/<slug>.html et les sous-titres .vtt
 *
 * - data/videos/<série>.json est la source unique : titres, durées, chapitres, chiffres et sources
 *   affichés à l'écran, sources, crédits, lien YouTube (laissé vide tant que l'épisode n'est pas en ligne).
 * - data/videos/<série>/<épisode>.fr.srt : sous-titres validés. Ils donnent la piste WebVTT du lecteur
 *   (public/videos/…/<épisode>.fr.vtt) et la transcription de la page, rangée par chapitre.
 * - Les MP4 et les posters ne sont pas produits ici : voir scripts/encode-videos.mjs (npm run videos:encode).
 * - La carte de la série sur /publications est écrite par scripts/import-articles.mjs, qui lit les
 *   mêmes fichiers (loadSeries) ; npm run articles reconstruit aussi ces pages (buildVideos).
 *
 * Source d'un épisode (champ media) :
 *   { "type": "file" }                   MP4 + poster + .vtt servis par le site (rien n'est chargé avant le clic)
 *   { "type": "youtube", "id": "…" }     lecteur youtube-nocookie chargé seulement au clic, sur le poster du site
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SITE_URL } from "./site.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "data", "videos");
const PUBLIC = path.join(ROOT, "public");

const escapeHtml = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** Typographie française du texte affiché : apostrophe courbe, espaces insécables. */
export const typo = (s) =>
  String(s)
    .replace(/'/g, "’")
    .replace(/ ([;:?!%»])/g, " $1")
    .replace(/« /g, "« ")
    .replace(/(\d) (?=\d{3}(?!\d))/g, "$1 ");

const text = (s) => escapeHtml(typo(s));

/** Texte avec ses adresses web rendues cliquables (crédits). */
const linked = (s) =>
  text(s).replace(/https?:\/\/[^\s<]+?(?=[.,;)]*(?:\s|$))/g, (url) => `<a href="${url}" rel="noopener">${url.replace(/^https?:\/\//, "")}</a>`);

/** « 2 min 26 », « 8 min 14 ». */
export const duree = (sec) => {
  const s = Math.round(sec);
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")}`;
};
/** Horodatage de chapitre : « 1:26 ». */
const stamp = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
/** Durée ISO 8601 pour les données structurées : « PT2M26S ». */
const iso = (sec) => `PT${Math.floor(sec / 60)}M${Math.round(sec % 60)}S`;

/** Lit un .srt : [{ start, end, text }]. */
export function readSrt(file) {
  const raw = readFileSync(file, "utf8").replace(/^﻿/, "").replace(/\r/g, "");
  const time = (t) => {
    const [h, m, s] = t.trim().replace(",", ".").split(":");
    return Number(h) * 3600 + Number(m) * 60 + Number(s);
  };
  return raw
    .trim()
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block.split("\n");
      const i = lines.findIndex((l) => l.includes("-->"));
      if (i < 0) throw new Error(`Bloc de sous-titres sans horodatage dans ${file} :\n${block}`);
      const [a, b] = lines[i].split("-->");
      return { start: time(a), end: time(b), text: lines.slice(i + 1).join(" ").trim() };
    });
}

/** Convertit des sous-titres lus par readSrt en WebVTT (texte inchangé). */
export function toVtt(cues) {
  const t = (sec) => {
    const ms = Math.round(sec * 1000);
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(ms % 1000).padStart(3, "0")}`;
  };
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `WEBVTT\n\n${cues.map((c, i) => `${i + 1}\n${t(c.start)} --> ${t(c.end)}\n${esc(c.text)}`).join("\n\n")}\n`;
}

/** Toutes les séries de data/videos/, avec leurs sous-titres. */
export function loadSeries() {
  if (!existsSync(DATA)) return [];
  return readdirSync(DATA)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => {
      const serie = JSON.parse(readFileSync(path.join(DATA, f), "utf8"));
      const dir = path.join(DATA, f.replace(/\.json$/, ""));
      for (const ep of serie.episodes) {
        const srt = path.join(dir, `${ep.code}.fr.srt`);
        if (!existsSync(srt)) throw new Error(`Sous-titres introuvables : ${path.relative(ROOT, srt)}`);
        ep.cues = readSrt(srt);
        const last = ep.cues.at(-1).end;
        if (last > ep.duration + 0.5) throw new Error(`${ep.code} : les sous-titres (${last} s) dépassent la durée déclarée (${ep.duration} s).`);
        ep.chapters.forEach((c, i) => {
          if (i && c.start <= ep.chapters[i - 1].start) throw new Error(`${ep.code} : chapitres dans le désordre (${c.label}).`);
        });
        const base = `${serie.mediaDir}/${ep.code}`;
        ep.files = { mp4: `${base}.mp4`, poster: `${base}-poster.webp`, vtt: `${base}.fr.vtt` };
        if (!ep.media || !["file", "youtube"].includes(ep.media.type)) throw new Error(`${ep.code} : media.type doit valoir « file » ou « youtube ».`);
        if (ep.media.type === "youtube" && !/^[\w-]{11}$/.test(ep.media.id ?? "")) throw new Error(`${ep.code} : identifiant YouTube invalide.`);
      }
      serie.total = serie.episodes.reduce((sum, ep) => sum + ep.duration, 0);
      serie.href = `/publications/${serie.slug}`;
      return serie;
    });
}

/** Transcription d'un épisode, rangée par chapitre, avec les chiffres et sources affichés à l'écran. */
function transcript(ep) {
  return ep.chapters
    .map((c, i) => {
      const end = ep.chapters[i + 1]?.start ?? Infinity;
      // Un sous-titre appartient au chapitre où il commence (petite marge pour les arrondis du calage).
      const inside = (t) => t >= c.start - 0.05 && t < end - 0.05;
      const words = ep.cues.filter((q) => inside(q.start)).map((q) => q.text).join(" ");
      const screen = (ep.ecran ?? []).filter((e) => inside(e.at));
      return `            <section class="vs-tr__part" aria-labelledby="${ep.id}-tr-${i + 1}">
              <h3 class="vs-tr__head" id="${ep.id}-tr-${i + 1}"><button class="vs-seek" type="button" data-start="${c.start}"><span class="vs-seek__time">${stamp(c.start)}</span><span class="visually-hidden"> : lire à partir de ce passage, </span></button><span>${text(c.desc)}</span></h3>
              <p class="vs-tr__text" lang="fr" translate="no">${text(words)}</p>${
                screen.length
                  ? `
              <ul class="vs-tr__screen" lang="fr" aria-label="À l'écran">
${screen
  .map(
    (e) =>
      `                <li><span class="vs-tr__label">À l'écran</span>${e.texte ? `<span class="vs-tr__fig" translate="no">${text(e.texte)}</span>` : ""}<span class="vs-tr__src" translate="no">Source : ${text(e.source)}</span></li>`,
  )
  .join("\n")}
              </ul>`
                  : ""
              }
            </section>`;
    })
    .join("\n");
}

function player(serie, ep) {
  const label = `${serie.title}, épisode ${ep.num} : ${ep.title} (${duree(ep.duration)}, en français)`;
  if (ep.media.type === "youtube") {
    const watch = `https://www.youtube.com/watch?v=${ep.media.id}`;
    return `          <div class="pj-player vs-player vs-player--yt" data-youtube="${ep.media.id}" data-title="${text(label)}">
            <img class="vs-poster" src="${ep.files.poster}" alt="" width="1280" height="720" loading="lazy" decoding="async">
            <a class="vs-yt" href="${watch}" rel="noopener">
              <span class="pj-play__icon" aria-hidden="true"></span>
              <span class="vs-yt__label">Lire sur YouTube<span class="visually-hidden"> : ${text(label)}</span></span>
            </a>
            <p class="vs-yt__note">La lecture charge le lecteur de YouTube (youtube-nocookie.com).</p>
          </div>`;
  }
  return `          <div class="pj-player vs-player">
            <video class="vs-video" controls playsinline preload="none" width="1920" height="1080"
              poster="${ep.files.poster}" aria-label="${text(label)}">
              <source src="${ep.files.mp4}" type="video/mp4">
              <track kind="captions" srclang="fr" label="Français" src="${ep.files.vtt}">
              <a href="${ep.files.mp4}">Télécharger l'épisode (MP4)</a>
            </video>
          </div>`;
}

function chapters(ep) {
  return `          <nav class="pj-chapters" aria-labelledby="${ep.id}-chapitres">
            <p id="${ep.id}-chapitres" class="pj-chapters__title">Chapitres</p>
            <ol class="pj-chapters__list">
${ep.chapters
  .map(
    (c, i) => `              <li>
                <button class="pj-chapter" type="button" data-start="${c.start}">
                  <span class="pj-chapter__num">${String(i + 1).padStart(2, "0")}</span>
                  <span class="pj-chapter__text">
                    <span class="pj-chapter__label">${text(c.label)}</span>
                    <span class="pj-chapter__desc">${text(c.desc)}</span>
                  </span>
                  <span class="pj-chapter__time">${stamp(c.start)}</span>
                  <span class="pj-chapter__bar" aria-hidden="true"></span>
                </button>
              </li>`,
  )
  .join("\n")}
            </ol>
          </nav>`;
}

function episode(serie, ep, i) {
  const next = serie.episodes[i + 1];
  const prev = serie.episodes[i - 1];
  const fiches = (s) => text(s).replace(/\[([^\]]+)\]/g, `<span class="vs-fiche" translate="no">$1</span>`);
  return `      <article class="vs-episode" id="${ep.id}" data-episode="${ep.id}" aria-labelledby="${ep.id}-titre">
        <header class="vs-episode__head">
          <p class="vs-episode__eyebrow">Épisode ${ep.num} sur ${serie.episodes.length} · ${duree(ep.duration)}</p>
          <h2 class="vs-episode__title" id="${ep.id}-titre">${text(ep.title)}</h2>
          <p class="vs-episode__standfirst">${text(ep.standfirst)}</p>
        </header>
        <div class="pj-demo vs-demo">
${player(serie, ep)}
${chapters(ep)}
        </div>
        <div class="vs-tools">
          <p class="vs-tools__note">Sous-titres en français : bouton <abbr title="sous-titres">CC</abbr> du lecteur. ${text(serie.voice)}</p>${
            ep.youtube
              ? `
          <a class="vs-tools__link" href="${escapeHtml(ep.youtube)}" rel="noopener">Voir sur YouTube<span class="visually-hidden"> : épisode ${ep.num}, ${text(ep.title)}</span></a>`
              : ""
          }
        </div>
        <div class="vs-blocks">
          <details class="vs-block vs-tr">
            <summary><span>Transcription</span><b>${ep.chapters.length} chapitres</b></summary>
            <p class="vs-block__intro">Texte de la voix off, identique aux sous-titres, avec les chiffres et les sources affichés à l'écran. Un horodatage lance la lecture à ce passage.</p>
${transcript(ep)}
          </details>
          <details class="vs-block">
            <summary><span>Sources</span><b>${ep.sources.length}</b></summary>
            <p class="vs-block__intro">Chaque chiffre renvoie à une fiche de preuve (P-LF001-…). Les chiffres détaillés sont dans <a href="${serie.dossier.href}" hreflang="fr">le dossier interactif</a>.</p>
            <ul class="vs-list">
${ep.sources.map((s) => `              <li>${fiches(s)}</li>`).join("\n")}
            </ul>${ep.sourcesNote ? `\n            <p class="vs-block__note">${text(ep.sourcesNote)}</p>` : ""}
          </details>
          <details class="vs-block">
            <summary><span>Crédits et licences</span><b>${ep.credits.length}</b></summary>
            <ul class="vs-list">
${ep.credits.map((c) => `              <li>${linked(c)}</li>`).join("\n")}
            </ul>${(ep.licences ?? [])
              .map(
                (l) => `
            <p class="vs-block__note"><b>${text(l.title)}</b></p>
            <p class="vs-licence" lang="en" translate="no">${escapeHtml(l.text)}</p>`,
              )
              .join("")}
          </details>
        </div>
        <nav class="vs-pager" aria-label="Épisodes voisins">
          ${prev ? `<a class="vs-pager__link vs-pager__link--prev" href="#${prev.id}" data-goto="${prev.id}"><span>Épisode précédent</span><b>${text(prev.title)}</b></a>` : "<span></span>"}
          ${next ? `<a class="vs-pager__link vs-pager__link--next" href="#${next.id}" data-goto="${next.id}"><span>Épisode suivant</span><b>${text(next.title)}</b></a>` : `<a class="vs-pager__link vs-pager__link--next" href="${serie.dossier.href}" hreflang="fr"><span>Aller plus loin</span><b>Le dossier interactif</b></a>`}
        </nav>
      </article>`;
}

/** Données structurées (schema.org) : une VideoObject par épisode servi par le site. */
function jsonLd(serie) {
  const items = serie.episodes.map((ep) => ({
    "@type": "VideoObject",
    name: `${serie.title} · Épisode ${ep.num} : ${ep.title}`,
    description: ep.standfirst,
    thumbnailUrl: `${SITE_URL}${ep.files.poster}`,
    duration: iso(ep.duration),
    inLanguage: "fr",
    ...(ep.media.type === "file" ? { contentUrl: `${SITE_URL}${ep.files.mp4}` } : { embedUrl: `https://www.youtube-nocookie.com/embed/${ep.media.id}` }),
    url: `${SITE_URL}${serie.href}#${ep.id}`,
  }));
  return JSON.stringify({ "@context": "https://schema.org", "@graph": items }).replace(/</g, "\\u003c");
}

export function seriesPage(serie) {
  const first = serie.episodes[0];
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${text(serie.title)} · Série vidéo — Ludovic Labeaut</title>
  <meta name="description" content="${text(serie.standfirst)}">
  <meta name="theme-color" content="#0b0c0e">
  <meta property="og:type" content="video.other">
  <meta property="og:locale" content="fr_FR">
  <meta property="og:title" content="${text(serie.title)} · Lignes de force">
  <meta property="og:description" content="${text(serie.standfirst)}">
  <meta property="og:image" content="${first.files.poster}">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="alternate" hreflang="fr" href="${SITE_URL}${serie.href}">
  <link rel="alternate" hreflang="en" href="${SITE_URL}/en${serie.href}">
  <link rel="alternate" hreflang="x-default" href="${SITE_URL}${serie.href}">
  <script src="/assets/js/lang.js"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Inter:wght@400;500;600&display=swap">
  <link rel="stylesheet" href="/assets/css/project.css">
  <link rel="stylesheet" href="/assets/css/video.css">
  <script>document.documentElement.classList.add("js");</script>
  <script type="application/ld+json">${jsonLd(serie)}</script>
</head>
<body class="project vs" data-project="video"${serie.hero ? ` style="--hero-image: url(&quot;${serie.hero}&quot;)"` : ""}>
  <header class="pj-top">
    <a class="pj-back" href="/publications">← Publications</a>
    <div class="pj-top__right">
      <nav class="lang-switch" aria-label="Langue">
        <a href="${serie.href}" hreflang="fr" lang="fr" translate="no" aria-label="Français" aria-current="page">FR</a>
        <span class="lang-switch__sep" aria-hidden="true">/</span>
        <a href="/en${serie.href}" hreflang="en" lang="en" translate="no" aria-label="English">EN</a>
      </nav>
      <span class="pj-brand">Ludovic Labeaut</span>
    </div>
  </header>

  <main>
    <section class="pj-hero vs-hero">
      <div class="pj-hero__inner">
        <div class="pj-hero__heading">
          <p class="pj-hero__eyebrow">Série vidéo · ${text(serie.block)}</p>
          <h1 class="pj-hero__title vs-hero__title"><span class="vs-hero__serie">${text(serie.serie)}</span> ${text(serie.title)}</h1>
        </div>
        <div class="pj-hero__summary">
          <p class="pj-hero__lede">${text(serie.standfirst)}</p>
          <ul class="pj-hero__axes" aria-label="La série en bref">
            <li>${serie.episodes.length} épisodes</li>
            <li>${duree(serie.total)} au total</li>
            <li>Sous-titres et transcription</li>
          </ul>
        </div>
      </div>
    </section>

    <nav class="vs-picker" aria-label="Épisodes de la série">
      <ol class="vs-picker__list">
${serie.episodes
  .map(
    (ep) => `        <li>
          <a class="vs-picker__item" href="#${ep.id}" data-goto="${ep.id}">
            <span class="vs-picker__thumb"><img src="${ep.files.poster}" alt="" width="1280" height="720" loading="lazy" decoding="async"><span class="vs-picker__time">${duree(ep.duration)}</span></span>
            <span class="vs-picker__num">Épisode ${ep.num}</span>
            <span class="vs-picker__title">${text(ep.title)}</span>
          </a>
        </li>`,
  )
  .join("\n")}
      </ol>
    </nav>

    <div class="vs-episodes">
${serie.episodes.map((ep, i) => episode(serie, ep, i)).join("\n")}
    </div>

    <section class="pj-cta-row vs-foot">
      <p class="pj-note">${text(serie.code)} · ${text(serie.date)}. ${text(serie.voice)}</p>
      <a class="pj-cta" href="${serie.dossier.href}" hreflang="fr">
        Explorer le dossier interactif<span class="visually-hidden"> : ${text(serie.dossier.label)}</span>
        <svg class="pj-cta__arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12 12 4M6 4h6v6"/></svg>
      </a>
    </section>
  </main>

  <script src="/assets/js/video.js" defer></script>
</body>
</html>
`;
}

/** Écrit les pages de série et les pistes .vtt. Renvoie les séries écrites. */
export async function buildVideos() {
  const all = loadSeries();
  for (const serie of all) {
    const missing = serie.episodes
      .flatMap((ep) => (ep.media.type === "file" ? [ep.files.mp4, ep.files.poster] : [ep.files.poster]))
      .filter((f) => !existsSync(path.join(PUBLIC, f)));
    if (missing.length) throw new Error(`Fichiers médias absents (npm run videos:encode) :\n  ${missing.join("\n  ")}`);
    for (const ep of serie.episodes) {
      await mkdir(path.dirname(path.join(PUBLIC, ep.files.vtt)), { recursive: true });
      await writeFile(path.join(PUBLIC, ep.files.vtt), toVtt(ep.cues), "utf8");
    }
    await mkdir(path.join(PUBLIC, "publications"), { recursive: true });
    await writeFile(path.join(PUBLIC, "publications", `${serie.slug}.html`), seriesPage(serie), "utf8");
  }
  return all;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildVideos()
    .then((all) => {
      for (const s of all) console.log(`  ${s.code}  ${s.episodes.length} épisodes, ${duree(s.total)}  ${s.href}`);
      console.log(`\n${all.length} série(s) vidéo écrite(s).`);
    })
    .catch((err) => {
      console.error(err.message ?? err);
      process.exit(1);
    });
}
