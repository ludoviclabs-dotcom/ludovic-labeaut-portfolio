/** Le contrôle d'intégrité détecte chaque défaut injecté dans une copie du corpus réel. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { verifierIntegrite, type TypeAnomalie } from "../citation_resolver.ts";
import type { Corpus } from "../types.ts";
import { copie, type Modifiable } from "./aide.ts";

function anomalies(c: Modifiable<Corpus>, type: TypeAnomalie) {
  return verifierIntegrite(c as Corpus).anomalies.filter((a) => a.type === type);
}

function premierChapitre(c: Modifiable<Corpus>) {
  const ch = c.editorial.chapters[0];
  assert.ok(ch);
  return ch;
}

function premierParagraphe(c: Modifiable<Corpus>) {
  const s = premierChapitre(c).sections[0];
  assert.ok(s && s.paragraphes.length > 0);
  return s;
}

describe("contrôle d'intégrité", () => {
  it("signale une source orpheline dans une note de marge", () => {
    const c = copie();
    const note = premierChapitre(c).margin_notes.find((n) => n.source_ids.length > 0);
    assert.ok(note);
    note.source_ids.push("SRC_ORPHELINE");
    const a = anomalies(c, "source_orpheline");
    assert.equal(a.length, 1);
    assert.equal(a[0]?.ref, "SRC_ORPHELINE");
  });

  it("signale une source orpheline dans le glossaire et dans un tableau", () => {
    const c = copie();
    c.glossaire[0]?.entrees[0]?.source_ids.push("SRC_GLOSSAIRE");
    c.economy[0]?.source_ids.push("SRC_TABLEAU");
    assert.deepEqual(
      anomalies(c, "source_orpheline").map((a) => a.ref).sort(),
      ["SRC_GLOSSAIRE", "SRC_TABLEAU"],
    );
  });

  it("signale un terme absent du glossaire", () => {
    const c = copie();
    const s = premierParagraphe(c);
    s.paragraphes[0] += " {{term:terme-inexistant|terme inexistant}}";
    assert.deepEqual(anomalies(c, "terme_orphelin").map((a) => a.ref), ["terme-inexistant"]);
  });

  it("signale un appel de note sans note, et une note jamais appelée", () => {
    const c = copie();
    const s = premierParagraphe(c);
    s.paragraphes[0] += "{{note:999}}";
    assert.deepEqual(anomalies(c, "note_orpheline").map((a) => a.ref), ["999"]);

    const ch = premierChapitre(c);
    const derniere = ch.margin_notes.at(-1);
    assert.ok(derniere);
    ch.margin_notes.push({ ...derniere, id: 998 });
    assert.deepEqual(anomalies(c, "note_jamais_appelee").map((a) => a.ref), ["998"]);
  });

  it("signale une balise invalide", () => {
    const c = copie();
    premierParagraphe(c).paragraphes[0] += " {{chart:1.1}}";
    assert.equal(anomalies(c, "balise_invalide").length, 1);
  });

  it("signale une figure inconnue, une figure placée deux fois et une figure hors de son paragraphe", () => {
    const c = copie();
    const s = premierParagraphe(c);
    s.paragraphes.push("{{fig:9.9}}");
    s.paragraphes.push("{{fig:1.1}}");
    s.paragraphes[0] += " {{fig:2.1}}";
    assert.deepEqual(anomalies(c, "figure_inconnue").map((a) => a.ref), ["9.9"]);
    assert.deepEqual(anomalies(c, "figure_placee_plusieurs_fois").map((a) => a.ref).sort(), ["1.1", "2.1"]);
    assert.deepEqual(anomalies(c, "figure_hors_paragraphe").map((a) => a.ref), ["2.1"]);
  });

  it("signale une figure du manifeste qui n'est pas placée", () => {
    const c = copie();
    const f = c.manifeste.figures[0];
    assert.ok(f);
    c.manifeste.figures.push({ ...f, id: "7.1" });
    assert.deepEqual(anomalies(c, "figure_non_placee").map((a) => a.ref), ["7.1"]);
  });

  it("signale un code de divergence cité mais absent de divergences.csv", () => {
    const c = copie();
    const note = premierChapitre(c).margin_notes[0];
    assert.ok(note);
    note.texte += " Voir l'arbitrage D99.";
    assert.deepEqual(anomalies(c, "divergence_orpheline").map((a) => a.ref), ["D99"]);
  });

  it("signale un acteur publié en V1 sans être vérifié", () => {
    const c = copie();
    const acteur = c.actors.find((a) => a.publier_v1);
    assert.ok(acteur);
    acteur.statut_verification = "to_verify";
    assert.deepEqual(anomalies(c, "acteur_publie_non_verifie").map((a) => a.ref), [acteur.nom_acteur]);
  });

  it("signale une note vérifiée qui s'appuie sur une source à vérifier", () => {
    const c = copie();
    const aVerifier = c.registre.sources.find((s) => s.statut === "to_verify");
    const note = c.editorial.chapters.flatMap((ch) => ch.margin_notes).find((n) => n.statut === "verified");
    assert.ok(aVerifier && note);
    note.source_ids.push(aVerifier.source_id);
    assert.equal(anomalies(c, "statut_incoherent").length, 1);
  });

  it("signale une source en double au registre", () => {
    const c = copie();
    const s = c.registre.sources[0];
    assert.ok(s);
    c.registre.sources.push({ ...s });
    assert.deepEqual(anomalies(c, "doublon").map((a) => a.ref), [s.source_id]);
  });

  it("signale un pays hors du périmètre des cinq puissances", () => {
    const c = copie();
    const acteur = c.actors[0];
    assert.ok(acteur);
    acteur.pays = "Japon";
    assert.ok(anomalies(c, "perimetre").some((a) => a.ref === "Japon"));
  });
});
