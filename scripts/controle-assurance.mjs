#!/usr/bin/env node
/**
 * Dossier « L'assurance » : contrôle final de cohérence, avant publication.
 *
 *   npm run controle:assurance
 *
 * Vérifie, sans navigateur :
 * 1. que chaque chiffre appelé par un article, une figure ou le glossaire existe dans le référentiel,
 *    n'est pas nul et porte le statut « vérifié » (les paramètres pédagogiques du simulateur sont à part) ;
 * 2. que chaque source citée par ces chiffres existe et a une adresse ;
 * 3. que chaque terme [[id|…]] des articles et chaque renvoi « voir aussi » existe dans le glossaire ;
 * 4. que chaque figure enregistrée est placée une fois et une seule dans les articles, et réciproquement ;
 * 5. qu'aucune mention de travail (« à vérifier », « à sourcer », « à confirmer »…) ne subsiste dans ce que
 *    le lecteur peut voir : page assemblée, code des figures, glossaire, et libellés, notes et périmètres
 *    des chiffres affichés.
 * Le texte réellement affiché après exécution des figures est contrôlé par le test de navigateur
 * (même liste de mentions interdites, exportée ici).
 * Sort avec le code 1 à la première catégorie en erreur.
 */
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DOS = path.join(ROOT, "public", "dossiers", "assurance");
const SRC = path.join(ROOT, "contenu", "assurance", "articles");

/** Mentions de travail qui ne doivent jamais atteindre le lecteur. */
export const INTERDITS = /à vérifier|a verifier|à sourcer|à confirmer|à compléter|à extraire|à recouper|à documenter|à préciser|à définir|à rédiger|TODO|TBD|non sourcé|pas encore sourcé|lu dans un résumé|lue dans un résumé|URL à confirmer|AVerifier/i;

const REF = JSON.parse(await readFile(path.join(DOS, "donnees", "referentiel-assurance-2025.json"), "utf8"));
const GLO = JSON.parse(await readFile(path.join(DOS, "donnees", "glossaire.json"), "utf8"));
const TERMES = Object.fromEntries(GLO.termes.map((t) => [t.id, t]));
const KEY = /^(fr|eu|us|de|nl|monde)\.[a-z0-9_.]+(@[0-9A-Za-zÀ-ÿ' .-]+)?$/;

const erreurs = {};
const err = (cat, m) => (erreurs[cat] ||= []).push(m);

function ind(cle) {
  if (cle.includes("@")) {
    const [sk, pt] = cle.split("@");
    const s = REF.series[sk];
    if (!s || !(pt in s.points)) return null;
    const sp = s.sources_points?.[pt];
    return { ...s, valeur: s.points[pt], ...(sp ? { source: sp[0], localisation: sp[1] } : {}) };
  }
  return REF.indicateurs[cle] ?? REF.series[cle] ?? null;
}

const utilisees = new Map(); // clé -> provenance
function controleCle(cle, ou) {
  const i = ind(cle);
  if (!i) return err("clés", `${ou} : clé inconnue ${cle}`);
  if (!utilisees.has(cle)) utilisees.set(cle, ou);
  if (i.points === undefined || cle.includes("@")) {
    if (i.valeur === null || i.valeur === undefined) err("clés", `${ou} : valeur nulle ${cle}`);
  }
  if (i.statut !== "vérifié") err("clés", `${ou} : ${cle} a le statut « ${i.statut} »`);
  if (i.points) {
    // série entière tracée : chaque point publié a une source
    for (const [pt, v] of Object.entries(i.points)) {
      if (v === null) continue;
      const sid = i.sources_points ? i.sources_points[pt]?.[0] : i.source;
      if (!sid) err("sources", `${cle}@${pt} : point sans source`);
      else if (!REF.sources[sid]) err("sources", `${cle}@${pt} : source inconnue ${sid}`);
    }
  }
  const sid = i.source;
  if (!sid || !REF.sources[sid]) err("sources", `${cle} : source inconnue ${sid}`);
  else if (!REF.sources[sid].url) err("sources", `${cle} : source sans adresse ${sid}`);
  for (const champ of ["libelle", "note", "perimetre", "localisation", "formule"]) {
    if (i[champ] && INTERDITS.test(String(i[champ]))) err("mentions", `${cle} (${champ}) : « ${String(i[champ]).match(INTERDITS)[0]} »`);
  }
  if (sid && REF.sources[sid]) for (const champ of ["titre", "note"]) {
    const v = REF.sources[sid][champ];
    if (v && INTERDITS.test(v)) err("mentions", `source ${sid} (${champ}) : « ${v.match(INTERDITS)[0]} »`);
  }
}

// 1. Articles
const places = [];
for (const f of (await readdir(SRC)).filter((x) => /^\d{2}-.+\.md$/.test(x)).sort()) {
  const md = await readFile(path.join(SRC, f), "utf8");
  for (const m of md.matchAll(/\{\{([^}]+)\}\}/g)) controleCle(m[1].trim(), f);
  for (const m of md.matchAll(/\[\[([^|\]]+)\|/g)) if (!TERMES[m[1].trim()]) err("glossaire", `${f} : terme inconnu ${m[1]}`);
  for (const m of md.matchAll(/<Visuel\s+id="([^"]+)"/g)) places.push(m[1]);
  if (INTERDITS.test(md)) err("mentions", `${f} : « ${md.match(INTERDITS)[0]} »`);
}

// 2. Figures : chaînes littérales qui ont la forme d'une clé
const enregistres = [];
const VIS = path.join(DOS, "moteur", "visuels");
for (const f of (await readdir(VIS)).filter((x) => x.endsWith(".js")).sort()) {
  const js = await readFile(path.join(VIS, f), "utf8");
  for (const m of js.matchAll(/AS\.enregistrer\("([^"]+)"/g)) enregistres.push(m[1]);
  for (const m of js.matchAll(/["'`]((?:fr|eu|us|de|nl|monde)\.[a-z0-9_.]+(?:@[^"'`$]+)?)["'`]/g)) {
    const k = m[1];
    if (/[._]$/.test(k)) {
      // préfixe complété à l'exécution (ex. "fr.menages.detention_av_" + axe) : toutes les clés qui le prolongent
      const toutes = [...Object.keys(REF.indicateurs), ...Object.keys(REF.series)].filter((x) => x.startsWith(k));
      if (!toutes.length) err("clés", `${f} : aucun chiffre ne prolonge le préfixe ${k}`);
      toutes.forEach((x) => controleCle(x, f));
    } else if (KEY.test(k) && ind(k)) controleCle(k, f);
    else if (KEY.test(k)) err("clés", `${f} : clé inconnue ${k}`);
  }
  if (INTERDITS.test(js)) err("mentions", `${f} : « ${js.match(INTERDITS)[0]} »`);
}
// Clé de départ du simulateur, lue dans le référentiel
const sim = REF.simulateur_solvabilite_ii;
if (sim?.point_de_depart?.scr_ratio_cle) controleCle(sim.point_de_depart.scr_ratio_cle, "simulateur");
// Régimes historiques affichés par la frise
for (const r of REF.regimes_historiques_fr || []) {
  if (r.statut !== "vérifié") err("clés", `régime ${r.periode} : statut « ${r.statut} »`);
  for (const t of [r.nom, r.note, ...(r.faits || [])]) if (t && INTERDITS.test(t)) err("mentions", `régime ${r.periode} : « ${t.match(INTERDITS)[0]} »`);
}

// 3. Glossaire
for (const t of GLO.termes) {
  const textes = [t.definition, t.reference_juridique, ...Object.values(t.fiche_decryptage || {})].filter(Boolean);
  for (const x of textes) {
    for (const m of String(x).matchAll(/\{\{([^}]+)\}\}/g)) controleCle(m[1].trim(), `glossaire ${t.id}`);
    if (INTERDITS.test(x)) err("mentions", `glossaire ${t.id} : « ${String(x).match(INTERDITS)[0]} »`);
  }
  for (const v of t.voir_aussi || []) if (!TERMES[v]) err("glossaire", `${t.id} : renvoi inconnu ${v}`);
}
if (GLO.meta && INTERDITS.test(JSON.stringify(GLO.meta))) err("mentions", "glossaire (meta)");

// 4. Figures placées et enregistrées
for (const id of places) if (!enregistres.includes(id)) err("figures", `placée mais non enregistrée : ${id}`);
for (const id of enregistres) {
  const n = places.filter((x) => x === id).length;
  if (n !== 1) err("figures", `${id} placée ${n} fois`);
}
if (new Set(enregistres).size !== enregistres.length) err("figures", "identifiant de figure en double");

// 5. Page assemblée
let page = "";
try { page = await readFile(path.join(DOS, "index.html"), "utf8"); } catch { err("page", "index.html absent : lancer npm run assurance"); }
if (page && INTERDITS.test(page)) err("mentions", `index.html : « ${page.match(INTERDITS)[0]} »`);
if (page) for (const m of page.matchAll(/data-cle="([^"]+)"/g)) controleCle(m[1], "index.html");

const nb = Object.values(erreurs).reduce((a, l) => a + l.length, 0);
console.log(`Contrôle de cohérence : ${utilisees.size} chiffres distincts appelés, ${enregistres.length} figures, ${places.length} emplacements, ${GLO.termes.length} termes.`);
if (nb) {
  for (const [cat, l] of Object.entries(erreurs)) console.error(`\n${cat} (${l.length})\n- ` + [...new Set(l)].join("\n- "));
  process.exit(1);
}
console.log("Aucune erreur : tous les chiffres affichés sont vérifiés et sourcés, aucune mention de travail ne subsiste.");
