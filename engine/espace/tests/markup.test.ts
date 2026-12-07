/** Balises du texte éditorial : {{term:id|texte}}, {{note:N}}, {{fig:X.Y}}. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { figureSeule, MarkupError, parseMarkup, texteBrut } from "../markup.ts";

describe("parseMarkup", () => {
  it("découpe un paragraphe en texte, terme, note et figure", () => {
    assert.deepEqual(parseMarkup("Le {{term:haps|HAPS}} vole{{note:3}} ; {{fig:1.1}}"), [
      { type: "texte", texte: "Le " },
      { type: "terme", id: "haps", texte: "HAPS" },
      { type: "texte", texte: " vole" },
      { type: "note", numero: 3 },
      { type: "texte", texte: " ; " },
      { type: "figure", id: "1.1" },
    ]);
  });

  it("rend un paragraphe sans balise tel quel, et rien pour une chaîne vide", () => {
    assert.deepEqual(parseMarkup("Texte simple."), [{ type: "texte", texte: "Texte simple." }]);
    assert.deepEqual(parseMarkup(""), []);
  });

  it("garde la ponctuation et les espaces du texte affiché d'un terme", () => {
    assert.deepEqual(parseMarkup("{{term:geo|orbite géostationnaire (GEO)}}"), [
      { type: "terme", id: "geo", texte: "orbite géostationnaire (GEO)" },
    ]);
  });

  for (const invalide of [
    "{{term:haps}}",
    "{{term:HAPS|HAPS}}",
    "{{term:haps|a|b}}",
    "{{note:}}",
    "{{note:a}}",
    "{{fig:1}}",
    "{{fig:1.1.1}}",
    "{{chart:1.1}}",
    "{{}}",
    "texte {{ isolé",
    "texte }} isolé",
  ]) {
    it(`refuse « ${invalide} »`, () => {
      assert.throws(() => parseMarkup(invalide, "essai"), MarkupError);
    });
  }

  it("situe l'erreur dans son message", () => {
    assert.throws(() => parseMarkup("{{oops}}", "chapitre 02, 2.3"), /chapitre 02, 2\.3/);
  });
});

describe("figureSeule et texteBrut", () => {
  it("reconnaît un paragraphe qui n'est qu'un point d'insertion de figure", () => {
    assert.equal(figureSeule("{{fig:3.1}}"), "3.1");
    assert.equal(figureSeule("  {{fig:3.1}}\n"), "3.1");
    assert.equal(figureSeule("Voir {{fig:3.1}}"), null);
  });

  it("retire les balises et garde le texte affiché des termes", () => {
    assert.equal(texteBrut("Le {{term:haps|HAPS}} vole{{note:3}}."), "Le HAPS vole.");
  });
});
