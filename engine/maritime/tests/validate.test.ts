import test from "node:test";
import assert from "node:assert/strict";
import { validateMaritimeDossier } from "../validate.ts";

test("le dossier Commerce maritime est structurellement valide", () => {
  const result = validateMaritimeDossier("data");
  assert.equal(
    result.ok,
    true,
    `Erreurs de validation :\n${result.errors.join("\n")}`
  );
});
