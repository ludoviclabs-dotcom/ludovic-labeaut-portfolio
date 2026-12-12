#!/usr/bin/env node
/**
 * Tests des séries vidéo (npm run test:videos).
 *
 * 1. Fichiers : page de série à jour (npm run videos), page anglaise générée sans lien mort, MP4 / poster / .vtt
 *    présents, MP4 à démarrage immédiat (moov avant mdat), sous-titres .vtt identiques aux .srt validés,
 *    chapitres et chiffres « à l'écran » dans la durée de l'épisode, carte et onglet sur /publications.
 * 2. Navigateur (si Playwright est disponible) : aucun octet de vidéo avant la lecture, un seul épisode
 *    affiché, saut de chapitre, changement d'épisode (pause et adresse), sans JavaScript, débordements,
 *    erreurs dans la console.
 *
 * Code de sortie 1 si un contrôle échoue.
 */
import { readFileSync, existsSync, openSync, readSync, closeSync, statSync, createReadStream } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadSeries, seriesPage, toVtt } from "./videos.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(ROOT, "public");
/** Texte d'un fichier en fins de ligne LF, comme le produisent les générateurs (Git extrait en CRLF sous Windows). */
const lire = (file) => readFileSync(file, "utf8").replace(/\r\n/g, "\n");

let failures = 0;
let passes = 0;
function check(ok, label, detail = "") {
  if (ok) passes += 1;
  else failures += 1;
  console.log(`${ok ? "  ok  " : "  ÉCHEC"} ${label}${!ok && detail ? ` — ${detail}` : ""}`);
}

/** Ordre des boîtes MP4 de premier niveau. */
function atoms(file) {
  const fd = openSync(file, "r");
  const size = statSync(file).size;
  const found = [];
  let pos = 0;
  const head = Buffer.alloc(16);
  while (pos < size && found.length < 12) {
    readSync(fd, head, 0, 16, pos);
    let len = head.readUInt32BE(0);
    const type = head.toString("latin1", 4, 8);
    if (len === 1) len = Number(head.readBigUInt64BE(8));
    if (len < 8) break;
    found.push(type);
    pos += len;
  }
  closeSync(fd);
  return found;
}

console.log("Fichiers");
const all = loadSeries();
check(all.length > 0, "au moins une série dans data/videos/");
for (const serie of all) {
  const page = path.join(PUBLIC, "publications", `${serie.slug}.html`);
  check(existsSync(page) && lire(page) === seriesPage(serie), `${serie.code} : page à jour (npm run videos)`);
  const enPage = path.join(PUBLIC, "en", "publications", `${serie.slug}.html`);
  check(existsSync(enPage), `${serie.code} : page anglaise générée (npm run en)`);
  if (existsSync(enPage)) {
    const missing = [...readFileSync(enPage, "utf8").matchAll(/href="(\/[^"#?]*)/g)]
      .map((m) => m[1])
      .filter((h) => !h.startsWith("//") && ![h, `${h}.html`, path.join(h, "index.html")].some((c) => existsSync(path.join(PUBLIC, c))));
    check(missing.length === 0, `${serie.code} : liens internes de la page anglaise tous servis`, [...new Set(missing)].join(", "));
  }
  const index = readFileSync(path.join(PUBLIC, "publications", "index.html"), "utf8");
  check(index.includes(`href="${serie.href}"`) && index.includes('data-filter-format="videos"'), `${serie.code} : carte et onglet « Vidéos » sur /publications`);
  for (const ep of serie.episodes) {
    const f = (p) => path.join(PUBLIC, p);
    if (ep.media.type === "file") {
      const ok = existsSync(f(ep.files.mp4));
      check(ok, `${ep.code} : MP4 présent`);
      if (ok) {
        const order = atoms(f(ep.files.mp4));
        check(order.indexOf("moov") > -1 && order.indexOf("moov") < order.indexOf("mdat"), `${ep.code} : démarrage immédiat (faststart)`, order.join(" "));
        const mo = statSync(f(ep.files.mp4)).size / 1e6;
        check(mo < 25, `${ep.code} : poids raisonnable (${mo.toFixed(1)} Mo)`);
      }
    }
    check(existsSync(f(ep.files.poster)), `${ep.code} : poster présent`);
    check(existsSync(f(ep.files.vtt)) && lire(f(ep.files.vtt)) === toVtt(ep.cues), `${ep.code} : sous-titres .vtt identiques aux .srt validés`);
    check(ep.chapters.every((c) => c.start >= 0 && c.start < ep.duration), `${ep.code} : chapitres dans la durée`);
    check((ep.ecran ?? []).every((e) => e.at >= 0 && e.at < ep.duration && e.source), `${ep.code} : chiffres à l'écran datés et sourcés`);
  }
}

/* ---------- 2. Navigateur ---------- */

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)("playwright"));
} catch {
  console.log("\nNavigateur : Playwright absent, contrôles ignorés.");
}

if (chromium) {
  console.log("\nNavigateur");
  const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".webp": "image/webp", ".mp4": "video/mp4", ".vtt": "text/vtt", ".svg": "image/svg+xml", ".json": "application/json" };
  const server = createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let file = path.join(PUBLIC, p);
    if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, "index.html");
    else if (!existsSync(file) && existsSync(`${file}.html`)) file = `${file}.html`;
    if (!file.startsWith(PUBLIC) || !existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    const size = statSync(file).size;
    const type = types[path.extname(file)] ?? "application/octet-stream";
    const range = req.headers.range?.match(/bytes=(\d+)-(\d*)/);
    if (range) {
      const start = Number(range[1]);
      const end = range[2] ? Number(range[2]) : size - 1;
      res.writeHead(206, { "Content-Type": type, "Content-Range": `bytes ${start}-${end}/${size}`, "Accept-Ranges": "bytes", "Content-Length": end - start + 1 });
      createReadStream(file, { start, end }).pipe(res);
    } else {
      res.writeHead(200, { "Content-Type": type, "Content-Length": size, "Accept-Ranges": "bytes" });
      createReadStream(file).pipe(res);
    }
  });
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {});
  try {
    for (const serie of all) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
      const errors = [];
      const media = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && !/fonts\.(googleapis|gstatic)/.test(m.text()) && errors.push(m.text()));
      page.on("request", (r) => /\.mp4($|\?)/.test(r.url()) && media.push(r.url()));
      await page.goto(`${base}${serie.href}`, { waitUntil: "load" });
      await page.waitForTimeout(400);
      check(media.length === 0, `${serie.code} : aucune vidéo chargée avant la lecture`, media.join(", "));
      const shown = await page.$$eval(".vs-episode", (a) => a.filter((x) => !x.hidden).map((x) => x.id));
      check(shown.length === 1 && shown[0] === serie.episodes[0].id, `${serie.code} : un seul épisode affiché, le premier`, shown.join(","));
      const first = serie.episodes[0];
      if (first.media.type === "file" && first.chapters.length > 2) {
        await page.click(`#${first.id} .pj-chapter >> nth=2`);
        await page.waitForFunction((id) => document.querySelector(`#${id} video`).currentTime > 0, first.id, { timeout: 8000 }).catch(() => {});
        const t = await page.$eval(`#${first.id} video`, (v) => v.currentTime);
        check(t >= first.chapters[2].start - 0.5, `${first.code} : le chapitre 3 lance la lecture à ${first.chapters[2].start} s`, `temps ${t}`);
        const tracks = await page.$eval(`#${first.id} video`, (v) => [...v.textTracks].map((t) => `${t.kind}:${t.language}`));
        check(tracks.includes("captions:fr"), `${first.code} : piste de sous-titres français`);
      }
      if (serie.episodes.length > 1) {
        const second = serie.episodes[1];
        await page.click(`.vs-picker__item[data-goto="${second.id}"]`);
        await page.waitForTimeout(300);
        const state = await page.evaluate(
          ([a, b]) => [location.hash, document.getElementById(a).hidden, document.getElementById(b).hidden, document.querySelector(`#${a} video`)?.paused ?? true],
          [first.id, second.id],
        );
        check(state[0] === `#${second.id}` && state[1] && !state[2] && state[3], `${serie.code} : changement d'épisode (adresse, affichage, pause)`, JSON.stringify(state));
        await page.goto(`${base}${serie.href}#${second.id}`, { waitUntil: "load" });
        const direct = await page.$$eval(".vs-episode", (a) => a.filter((x) => !x.hidden).map((x) => x.id));
        check(direct.join() === second.id, `${serie.code} : lien direct vers l'épisode ${second.num}`);
      }
      for (const width of [390, 768]) {
        await page.setViewportSize({ width, height: 860 });
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        check(over <= 0, `${serie.code} : pas de débordement horizontal à ${width} px`, `${over} px`);
      }
      check(errors.length === 0, `${serie.code} : aucune erreur dans la console`, errors.join(" | "));
      await page.close();

      const nojs = await browser.newPage({ javaScriptEnabled: false });
      await nojs.goto(`${base}${serie.href}`, { waitUntil: "load" });
      const visible = await nojs.$$eval(".vs-episode", (a) => a.filter((x) => x.offsetParent !== null).length);
      check(visible === serie.episodes.length, `${serie.code} : sans JavaScript, tous les épisodes restent affichés`);
      await nojs.close();

      const pub = await browser.newPage({ viewport: { width: 1280, height: 860 } });
      await pub.goto(`${base}/publications?format=videos`, { waitUntil: "load" });
      await pub.waitForTimeout(300);
      const strates = await pub.$$eval(".strate", (s) => s.filter((x) => !x.hidden).map((x) => x.id));
      check(strates.join() === "videos", "/publications?format=videos : seule la strate des séries vidéo", strates.join(","));
      await pub.setViewportSize({ width: 375, height: 800 });
      const over = await pub.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check(over <= 0, "/publications : barre des formats sans débordement à 375 px", `${over} px`);
      await pub.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
}

console.log(`\n${passes} contrôle(s) réussi(s), ${failures} échec(s).`);
process.exit(failures ? 1 : 0);
