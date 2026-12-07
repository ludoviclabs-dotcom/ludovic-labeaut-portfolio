/** Lecteur CSV strict (RFC 4180). */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CsvError, parseCsv } from "../csv.ts";

describe("parseCsv", () => {
  it("lit en-tête et lignes, avec le numéro de ligne physique", () => {
    const t = parseCsv("a,b\n1,2\n3,4\n");
    assert.deepEqual(t.entetes, ["a", "b"]);
    assert.deepEqual(t.lignes, [
      { numero: 2, valeurs: { a: "1", b: "2" } },
      { numero: 3, valeurs: { a: "3", b: "4" } },
    ]);
  });

  it("accepte virgules, guillemets doublés et retours à la ligne dans un champ cité", () => {
    const t = parseCsv('id,texte\n1,"un, deux"\n2,"il dit ""oui"""\n3,"ligne 1\nligne 2"\n4,fin\n');
    assert.deepEqual(
      t.lignes.map((l) => l.valeurs.texte),
      ["un, deux", 'il dit "oui"', "ligne 1\nligne 2", "fin"],
    );
    assert.deepEqual(
      t.lignes.map((l) => l.numero),
      [2, 3, 4, 6],
    );
  });

  it("accepte CRLF, un BOM et l'absence de retour final", () => {
    const t = parseCsv("﻿a,b\r\n1,2\r\n3,4");
    assert.deepEqual(t.entetes, ["a", "b"]);
    assert.deepEqual(
      t.lignes.map((l) => l.valeurs),
      [
        { a: "1", b: "2" },
        { a: "3", b: "4" },
      ],
    );
  });

  it("garde les champs vides", () => {
    assert.deepEqual(parseCsv("a,b,c\n,,\n").lignes[0]?.valeurs, { a: "", b: "", c: "" });
  });

  it("refuse une ligne qui n'a pas le nombre de colonnes de l'en-tête", () => {
    assert.throws(() => parseCsv("a,b\n1,2,3\n", "essai.csv"), (e: unknown) => {
      assert.ok(e instanceof CsvError);
      assert.match(e.message, /essai\.csv, ligne 2 : 3 colonnes au lieu de 2/);
      return true;
    });
  });

  it("refuse un guillemet non fermé, un guillemet au milieu d'un champ, un caractère après un champ cité", () => {
    assert.throws(() => parseCsv('a\n"ouvert\n'), CsvError);
    assert.throws(() => parseCsv('a\nab"c\n'), CsvError);
    assert.throws(() => parseCsv('a,b\n"x"y,2\n'), CsvError);
  });

  it("refuse un fichier vide et une colonne en double", () => {
    assert.throws(() => parseCsv(""), CsvError);
    assert.throws(() => parseCsv("a,a\n1,2\n"), CsvError);
  });
});
