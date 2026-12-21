import test from "node:test";
import assert from "node:assert/strict";
import {
  parseMaritimeCsv,
  parseMaritimeNumber,
  validateMaritimeDossier,
} from "../validate.ts";

test("le dossier Commerce maritime est structurellement valide", () => {
  const result = validateMaritimeDossier("data");
  assert.equal(
    result.ok,
    true,
    `Erreurs de validation :\n${result.errors.join("\n")}`,
  );
});

test("les champs cités ne décalent pas les colonnes", () => {
  const { rows } = parseMaritimeCsv(
    "\uFEFFlibelle,source_id,statut\r\n" +
      '"Port, secteur ""Nord""\r\nTerminal 2",SRC,to_verify\r\n',
  );
  assert.deepEqual(rows, [
    {
      libelle: 'Port, secteur "Nord"\r\nTerminal 2',
      source_id: "SRC",
      statut: "to_verify",
    },
  ]);
});

test("les lignes de largeur incorrecte sont rejetées", () => {
  assert.throws(() => parseMaritimeCsv("a,b\n1\n"), /2 attendues/);
  assert.throws(() => parseMaritimeCsv("a,b\n1,2,3\n"), /2 attendues/);
});

test("un champ cité non fermé est rejeté", () => {
  assert.throws(() => parseMaritimeCsv('a,b\n"1,2'), /non fermé/);
});

test("une donnée manquante reste distincte d'un zéro mesuré", () => {
  const { rows } = parseMaritimeCsv(
    "valeur,statut\nA_VERIFIER,to_verify\n0,to_verify\n",
  );
  assert.deepEqual(
    rows.map((row) => parseMaritimeNumber(row.valeur ?? "")),
    [null, 0],
  );
  assert.equal(parseMaritimeNumber(""), null);
  assert.throws(() => parseMaritimeNumber("12-15"), /invalide/);
});
