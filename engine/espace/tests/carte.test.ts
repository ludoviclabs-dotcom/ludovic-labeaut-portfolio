/** Carte du dossier sur /publications : tout vient des données, et un chiffre douteux arrête la génération. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { altitudeKm, carteEspace } from "../carte.ts";
import { repertoire } from "../figures.ts";
import { DataError } from "../load.ts";
import type { Corpus } from "../types.ts";
import { copie, corpusReel } from "./aide.ts";

const c = corpusReel();
const carte = carteEspace(c);
const fine = String.fromCharCode(0x202f);
const comme = (x: unknown) => x as Corpus;

describe("carte du dossier Espace", () => {
  it("lit titre, résumé et sommaire dans le manifeste et le texte éditorial", () => {
    assert.equal(carte.titre, c.manifeste.titre);
    assert.equal(carte.standfirst, c.manifeste.chapo);
    assert.deepEqual(carte.chapitres, c.editorial.chapters.map((ch) => ch.titre));
    assert.equal(carte.chapitres.length, 6);
  });

  it("aligne le badge sur le nombre réel de figures du manifeste", () => {
    assert.equal(carte.nbFigures, c.manifeste.figures.length);
    assert.equal(carte.badge, `${c.manifeste.figures.length} figures`);
    assert.match(carte.meta, new RegExp(`${c.manifeste.figures.length} figures`));
    const k = copie();
    k.manifeste.figures.pop();
    assert.equal(carteEspace(comme(k)).badge, "5 figures");
  });

  it("trois chiffres clés tirés des données : 686 Md USD, 24 acteurs vérifiés, 158 sources", () => {
    assert.deepEqual(carte.kpis.map((k) => k.value), [`686${fine}Md${fine}USD`, "24", "158"]);
    assert.equal(carte.kpis[1]?.value, String(repertoire(c).publies.length));
    assert.equal(carte.kpis[2]?.value, String(c.registre.sources.length));
    assert.match(carte.kpis[0]?.label ?? "", /Space Foundation/);
  });

  it("le chiffre de l'économie suit le fichier, et un chiffre non vérifié ou ambigu arrête la génération", () => {
    const k = copie();
    const ligne = k.economy.find((r) => r.code_indicateur === "economie_spatiale_totale" && r.methodologie_source === "Space Foundation" && r.annee === "2025");
    assert.ok(ligne);
    ligne.valeur = 700;
    assert.equal(carteEspace(comme(k)).kpis[0]?.value, `700${fine}Md${fine}USD`);
    ligne.statut_verification = "to_verify";
    assert.throws(() => carteEspace(comme(k)), DataError);
    const k2 = copie();
    k2.economy = k2.economy.filter((r) => r.methodologie_source !== "Space Foundation");
    assert.throws(() => carteEspace(comme(k2)), DataError);
  });

  it("couverture : repères du sol à L2 dans l'ordre, positions strictement croissantes entre 0 et 1", () => {
    const r = carte.couverture.reperes;
    assert.deepEqual(r.map((x) => x.km), [0, 100, 35786, 384400, 1_500_000]);
    assert.equal(r[0]?.position, 0);
    assert.equal(r[r.length - 1]?.position, 1);
    assert.ok(r.every((x, i) => i === 0 || x.position > (r[i - 1] as (typeof r)[number]).position));
    assert.deepEqual(r.map((x) => x.nom).slice(1), ["Ligne de Kármán", "GEO", "Lune", "L2 (Webb)"]);
    assert.equal(carte.couverture.highlight, `35${fine}786${fine}km`);
  });

  it("couverture : régimes LEO, MEO et GEO tracés d'après layers_orbits.csv, du plancher de Kármán vers le haut", () => {
    const b = carte.couverture.barres;
    assert.deepEqual(b.map((x) => [x.nom, x.minKm, x.maxKm]), [
      ["LEO", 100, 2000],
      ["MEO", 2000, 31570],
      ["GEO", 35586, 35986],
    ]);
    assert.ok(b.every((x) => x.fin >= x.debut && x.fin <= 1));
  });

  it("formate les altitudes comme le reste du site", () => {
    assert.equal(altitudeKm(35786), `35${fine}786`);
    assert.equal(altitudeKm(100), "100");
    assert.equal(altitudeKm(1_500_000), `1,5${fine}M`);
  });

  it("un repère absent du manifeste arrête la génération", () => {
    const k = copie();
    const coupe = k.manifeste.figures.find((f) => f.type === "coupe_verticale");
    assert.ok(coupe && coupe.type === "coupe_verticale");
    coupe.reperes = coupe.reperes.filter((r) => r.libelle !== "Lune");
    assert.throws(() => carteEspace(comme(k)), DataError);
  });
});
