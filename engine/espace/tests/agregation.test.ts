/** Garde-fou d'agrégation de economy_metrics.csv : une famille_agregation ne se somme ni ne se moyenne. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  agreger,
  AggregationRefusedError,
  assertAggregable,
  famillesAgregation,
  peutAgreger,
  type MotifRefus,
} from "../citation_resolver.ts";
import { corpusReel, ligneEco } from "./aide.ts";

const refus = (motif: MotifRefus, famille: string | null = null) => (e: unknown) => {
  assert.ok(e instanceof AggregationRefusedError, `AggregationRefusedError attendue, reçu ${String(e)}`);
  assert.equal(e.motif, motif);
  assert.equal(e.famille, famille);
  return true;
};

describe("agrégation sur le corpus réel", () => {
  const familles = famillesAgregation(corpusReel().economy);

  it("trouve des familles d'agrégation dans economy_metrics.csv", () => {
    assert.ok(familles.size > 0);
  });

  it("refuse de sommer ou de moyenner les lignes de chaque famille de plusieurs lignes", () => {
    let eprouvees = 0;
    for (const [famille, lignes] of familles) {
      if (lignes.length < 2) continue;
      eprouvees += 1;
      assert.throws(() => assertAggregable(lignes), refus("famille_agregation", famille));
      assert.throws(() => agreger(lignes, "somme"), refus("famille_agregation", famille));
      assert.throws(() => agreger(lignes, "moyenne"), refus("famille_agregation", famille));
      assert.equal(peutAgreger(lignes), false);
    }
    assert.ok(eprouvees > 0, "aucune famille de plusieurs lignes à éprouver");
  });

  it("refuse aussi deux lignes d'une même famille noyées parmi d'autres", () => {
    const [famille, lignes] = [...familles].find(([, l]) => l.length >= 2) ?? [];
    assert.ok(famille && lignes);
    const melange = [ligneEco({ ligne_source: 9001 }), ...lignes.slice(0, 2), ligneEco({ ligne_source: 9002 })];
    assert.throws(() => assertAggregable(melange), (e: unknown) => {
      assert.ok(e instanceof AggregationRefusedError);
      assert.equal(e.motif, "famille_agregation");
      assert.equal(e.famille, famille);
      assert.deepEqual(e.lignes, lignes.slice(0, 2).map((l) => l.ligne_source));
      return true;
    });
  });
});

describe("agrégation sur des lignes synthétiques", () => {
  it("additionne et moyenne des lignes de familles distinctes, même devise, en milliards", () => {
    const lignes = [
      ligneEco({ ligne_source: 1, famille_agregation: "A", valeur_md: 2.5 }),
      ligneEco({ ligne_source: 2, famille_agregation: "B", valeur_md: 1.5 }),
      ligneEco({ ligne_source: 3, famille_agregation: null, valeur_md: 0.4 }),
    ];
    assert.equal(peutAgreger(lignes), true);
    assert.deepEqual(agreger(lignes, "somme"), { valeur_md: 4.4, devise: "USD", n: 3 });
    assert.deepEqual(agreger(lignes, "moyenne"), { valeur_md: 1.466667, devise: "USD", n: 3 });
  });

  it("refuse deux lignes de la même famille, quelle que soit leur valeur", () => {
    const lignes = [
      ligneEco({ ligne_source: 10, famille_agregation: "budget_spatial_us_2025", valeur_md: 25 }),
      ligneEco({ ligne_source: 11, famille_agregation: "budget_spatial_us_2025", valeur_md: 73 }),
    ];
    assert.throws(() => agreger(lignes, "somme"), (e: unknown) => {
      refus("famille_agregation", "budget_spatial_us_2025")(e);
      assert.deepEqual((e as AggregationRefusedError).lignes, [10, 11]);
      return true;
    });
  });

  it("refuse une liste vide", () => {
    assert.throws(() => agreger([], "somme"), refus("vide"));
  });

  it("refuse un pourcentage", () => {
    const lignes = [ligneEco({ ligne_source: 1 }), ligneEco({ ligne_source: 2, unite: "%", devise: null, valeur_md: null })];
    assert.throws(() => assertAggregable(lignes), refus("pourcentage"));
  });

  it("refuse des devises mêlées, sans conversion", () => {
    const lignes = [ligneEco({ ligne_source: 1, devise: "USD" }), ligneEco({ ligne_source: 2, devise: "EUR" })];
    assert.throws(() => assertAggregable(lignes), refus("devises_heterogenes"));
  });

  it("refuse une valeur sans équivalent en milliards", () => {
    const lignes = [ligneEco({ ligne_source: 1 }), ligneEco({ ligne_source: 2, valeur_md: null })];
    assert.throws(() => assertAggregable(lignes), refus("valeur_non_normalisee"));
  });

  it("donne la priorité au motif famille_agregation", () => {
    const lignes = [
      ligneEco({ ligne_source: 1, famille_agregation: "F", devise: "USD" }),
      ligneEco({ ligne_source: 2, famille_agregation: "F", devise: "EUR", unite: "%", valeur_md: null }),
    ];
    assert.throws(() => assertAggregable(lignes), refus("famille_agregation", "F"));
  });
});
