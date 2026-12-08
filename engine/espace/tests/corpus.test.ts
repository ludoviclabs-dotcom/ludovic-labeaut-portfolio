/** Le corpus réel : structure attendue, aucune clé orpheline, acteurs publiés. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { acteursPublies, CitationResolver, OrphanSourceError, verifierIntegrite } from "../citation_resolver.ts";
import { parseMarkup } from "../markup.ts";
import { corpusReel } from "./aide.ts";

describe("corpus réel", () => {
  const c = corpusReel();
  const resolver = new CitationResolver(c.registre);

  it("a la structure du texte v0.3 : 6 chapitres, 24 sections, 159 notes de marge", () => {
    assert.equal(c.editorial.chapters.length, 6);
    assert.equal(
      c.editorial.chapters.reduce((n, ch) => n + ch.sections.length, 0),
      24,
    );
    assert.equal(
      c.editorial.chapters.reduce((n, ch) => n + ch.margin_notes.length, 0),
      159,
    );
    assert.equal(c.editorial.meta.date_coupure_dossier, "2026-12-06");
  });

  it("a 158 sources au registre, sans doublon", () => {
    assert.equal(c.registre.sources.length, 158);
    assert.equal(resolver.taille, 158);
    assert.deepEqual(resolver.doublons, []);
  });

  it("a un glossaire de 4 thèmes et 49 termes", () => {
    assert.equal(c.glossaire.length, 4);
    assert.equal(
      c.glossaire.reduce((n, t) => n + t.entrees.length, 0),
      49,
    );
  });

  it("déclare 6 figures, chacune placée une fois dans le texte, dans l'ordre du manifeste", () => {
    const manifeste = c.manifeste.figures.map((f) => f.id);
    assert.equal(manifeste.length, 6);
    assert.equal(manifeste[0], "1.1");
    assert.equal(manifeste.at(-1), "6.1");
    const rapport = verifierIntegrite(c, resolver);
    assert.deepEqual(
      rapport.figuresPlacees.map((f) => f.id),
      manifeste,
    );
  });

  it("ramène la valeur sentinelle A_VERIFIER du registre à null, en gardant la trace du champ", () => {
    const champs = ["date_publication", "date_coupure_donnees", "identifiant_perenne", "url_canonique"] as const;
    for (const s of c.registre.sources) {
      for (const k of champs) assert.notEqual(s[k], "A_VERIFIER", `${s.source_id}.${k}`);
      for (const k of s.champs_a_verifier) assert.equal(s[k], null, `${s.source_id}.${k}`);
      if (s.url_canonique) assert.match(s.url_canonique, /^https?:\/\//, s.source_id);
    }
    assert.ok(c.registre.sources.some((s) => s.champs_a_verifier.length > 0));
  });

  it("a un périmètre de cinq puissances", () => {
    assert.deepEqual(
      c.manifeste.perimetre.map((p) => p.code).sort(),
      ["Allemagne", "Chine", "Etats-Unis", "France", "Russie"],
    );
  });

  it("passe le contrôle d'intégrité sans aucune anomalie", () => {
    const { anomalies } = verifierIntegrite(c, resolver);
    assert.deepEqual(anomalies, []);
  });

  it("n'a aucun source_id orphelin (notes, glossaire, tableaux, divergences)", () => {
    const ids = [
      ...c.editorial.chapters.flatMap((ch) => ch.margin_notes.flatMap((n) => n.source_ids)),
      ...c.glossaire.flatMap((t) => t.entrees.flatMap((e) => e.source_ids)),
      ...c.layers.flatMap((r) => [...r.source_ids, ...r.repere_source_ids]),
      ...c.timeline.flatMap((r) => r.source_ids),
      ...c.economy.flatMap((r) => r.source_ids),
      ...c.dependencies.flatMap((r) => r.source_ids),
      ...c.actors.flatMap((r) => r.source_ids),
      ...c.counterspace.flatMap((r) => r.source_ids),
      ...c.counterspaceContexte.flatMap((r) => r.source_ids),
      ...c.divergences.flatMap((r) => r.source_ids),
    ];
    assert.ok(ids.length > 0);
    const orphelins = [...new Set(ids)].filter((id) => !resolver.has(id));
    assert.deepEqual(orphelins, []);
  });

  it("n'a aucun {{term:…}} orphelin", () => {
    const glossaire = new Set(c.glossaire.flatMap((t) => t.entrees.map((e) => e.id)));
    const termes = c.editorial.chapters.flatMap((ch) =>
      [...ch.sections.flatMap((s) => s.paragraphes), ...ch.a_retenir].flatMap((p) =>
        parseMarkup(p).flatMap((j) => (j.type === "terme" ? [j.id] : [])),
      ),
    );
    assert.ok(termes.length > 0);
    assert.deepEqual(
      termes.filter((t) => !glossaire.has(t)),
      [],
    );
  });

  it("appelle chaque note de marge au moins une fois, et n'appelle que des notes existantes", () => {
    for (const ch of c.editorial.chapters) {
      const appels = new Set(
        [...ch.sections.flatMap((s) => s.paragraphes), ...ch.a_retenir].flatMap((p) =>
          parseMarkup(p).flatMap((j) => (j.type === "note" ? [j.numero] : [])),
        ),
      );
      const notes = new Set(ch.margin_notes.map((n) => n.id));
      assert.deepEqual([...notes].filter((n) => !appels.has(n)), [], `chapitre ${ch.numero} : note jamais appelée`);
      assert.deepEqual([...appels].filter((n) => !notes.has(n)), [], `chapitre ${ch.numero} : appel sans note`);
    }
  });

  it("publie 24 acteurs en V1, tous vérifiés", () => {
    const publies = acteursPublies(c);
    assert.equal(publies.length, 24);
    assert.ok(publies.every((a) => a.statut_verification === "verified"));
    assert.ok(publies.every((a) => a.publier_v1));
  });

  it("résout une citation connue et refuse un identifiant inconnu", () => {
    const premiere = c.registre.sources[0];
    assert.ok(premiere);
    assert.equal(resolver.resolve(premiere.source_id), premiere);
    assert.throws(() => resolver.resolve("SRC_INEXISTANTE", "essai"), (e: unknown) => {
      assert.ok(e instanceof OrphanSourceError);
      assert.equal(e.sourceId, "SRC_INEXISTANTE");
      return true;
    });
    assert.throws(() => resolver.resolveAll([premiere.source_id, "SRC_INEXISTANTE"]), OrphanSourceError);
  });

  it("donne le statut le plus faible d'une liste de sources", () => {
    const verifiee = c.registre.sources.find((s) => s.statut === "verified");
    const aVerifier = c.registre.sources.find((s) => s.statut === "to_verify");
    assert.ok(verifiee && aVerifier);
    assert.equal(resolver.statutDe([verifiee.source_id]), "verified");
    assert.equal(resolver.statutDe([verifiee.source_id, aVerifier.source_id]), "to_verify");
  });
});
