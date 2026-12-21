import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

interface Manifest {
  figures: Array<{ id: string; fichier: string }>;
  jeux_de_donnees: Record<string, string>;
}

interface ChaptersDoc {
  chapters: Array<{
    chapter_id: string;
    sections: Array<{ section_id: string; paragraphes: string[] }>;
    margin_notes: Array<{ id: number; source_ids: string[]; statut: string }>;
    a_retenir: string[];
  }>;
}

interface GlossaryDoc {
  termes: Array<{ id: string; definition_courte: string; source_ids: string[] }>;
}

interface SourcesRegistry {
  sources: Array<{ source_id: string; statut: string }>;
}

const VALID_STATUTS = new Set(["verified", "to_verify", "editorial"]);

const NUMERIC_COLUMNS = new Set([
  "valeur",
  "volume_mt",
  "part_mondiale_pct",
  "lat",
  "lon",
  "capacite_evp_ou_transit",
  "flotte_navires",
  "capacite_m_evp",
  "part_marche_pct",
  "ca_mrd_usd",
  "montant_m_usd",
]);

function readJson<T>(filePath: string): T {
  return JSON.parse(readFileSync(filePath, "utf-8")) as T;
}

export function parseMaritimeCsv(text: string): {
  headers: string[];
  rows: Record<string, string>[];
} {
  const input = text.replace(/^\uFEFF/, "");
  const records: { fields: string[]; line: number }[] = [];
  let fields: string[] = [];
  let field = "";
  let state: "start" | "plain" | "quoted" | "closed" = "start";
  let line = 1;
  let recordLine = 1;

  function endField() {
    fields.push(field);
    field = "";
    state = "start";
  }

  function endRecord() {
    endField();
    records.push({ fields, line: recordLine });
    fields = [];
  }

  for (let i = 0; i < input.length; i++) {
    const ch = input.charAt(i);
    if (state === "quoted") {
      if (ch === '"' && input.charAt(i + 1) === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        state = "closed";
      } else {
        field += ch;
        if (ch === "\n" || (ch === "\r" && input.charAt(i + 1) !== "\n")) {
          line++;
        }
      }
    } else if (ch === ",") {
      endField();
    } else if (ch === "\n" || ch === "\r") {
      endRecord();
      if (ch === "\r" && input.charAt(i + 1) === "\n") i++;
      recordLine = ++line;
    } else if (ch === '"' && state === "start") {
      state = "quoted";
    } else if (ch === '"' || state === "closed") {
      throw new Error(`Ligne ${line} : guillemet CSV mal placé`);
    } else {
      field += ch;
      state = "plain";
    }
  }

  if (state === "quoted") {
    throw new Error(`Ligne ${recordLine} : champ CSV entre guillemets non fermé`);
  }
  if (fields.length || state !== "start") endRecord();

  const nonBlank = records.filter(
    ({ fields }) => fields.length !== 1 || fields[0]?.trim() !== "",
  );
  const first = nonBlank.shift();
  if (!first) return { headers: [], rows: [] };

  const headers = first.fields.map((h) => h.trim());
  if (headers.includes("") || new Set(headers).size !== headers.length) {
    throw new Error(`Ligne ${first.line} : en-tête vide ou dupliqué`);
  }

  const rows = nonBlank.map(({ fields, line }) => {
    if (fields.length !== headers.length) {
      throw new Error(
        `Ligne ${line} : ${fields.length} colonnes, ${headers.length} attendues`,
      );
    }
    return Object.fromEntries(headers.map((h, i) => [h, fields[i] ?? ""]));
  });
  return { headers, rows };
}

export function parseMaritimeNumber(raw: string): number | null {
  const value = raw.trim();
  if (value === "" || value === "A_VERIFIER") return null;
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)) {
    throw new Error(`Nombre décimal invalide : ${raw}`);
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error(`Nombre non fini : ${raw}`);
  return parsed;
}

export function validateMaritimeDossier(dataDir = "data"): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const manifest = readJson<Manifest>(join(dataDir, "maritime_dossier.json"));
  const chaptersDoc = readJson<ChaptersDoc>(join(dataDir, "maritime_chapters.json"));
  const glossary = readJson<GlossaryDoc>(join(dataDir, "maritime_glossary.json"));
  const registry = readJson<SourcesRegistry>(join(dataDir, "maritime_sources_registry.json"));

  const figureIds = new Set(manifest.figures.map((f) => f.id));
  const termIds = new Set(glossary.termes.map((t) => t.id));
  const sourceIds = new Set(registry.sources.map((s) => s.source_id));

  // 1. Vérifier les fichiers CSV déclarés dans les figures
  for (const fig of manifest.figures) {
    const csvPath = join(dataDir, fig.fichier);
    if (!existsSync(csvPath)) {
      errors.push(`CSV manquant pour la figure ${fig.id} : ${fig.fichier}`);
      continue;
    }
    let parsed: ReturnType<typeof parseMaritimeCsv>;
    try {
      parsed = parseMaritimeCsv(readFileSync(csvPath, "utf-8"));
    } catch (error) {
      errors.push(`${fig.fichier} : ${String(error)}`);
      continue;
    }
    const { headers, rows } = parsed;
    if (rows.length === 0) {
      errors.push(`CSV vide : ${fig.fichier}`);
    }
    for (const required of ["source_id", "statut"]) {
      if (!headers.includes(required)) {
        errors.push(`Colonne obligatoire '${required}' absente dans ${fig.fichier}`);
      }
    }
    rows.forEach((row, idx) => {
      for (const column of headers) {
        if (!NUMERIC_COLUMNS.has(column)) continue;
        try {
          parseMaritimeNumber(row[column] ?? "");
        } catch (error) {
          errors.push(
            `${fig.fichier}, enregistrement ${idx + 1}, ${column} : ${String(error)}`,
          );
        }
      }
      if (row.statut && !VALID_STATUTS.has(row.statut)) {
        errors.push(`${fig.fichier} ligne ${idx + 2} : statut invalide '${row.statut}'`);
      }
      if (row.source_id && !sourceIds.has(row.source_id)) {
        warnings.push(`${fig.fichier} ligne ${idx + 2} : source_id absent du registre '${row.source_id}'`);
      }
      const caSource = row.source_id_ca?.trim();
      if (caSource && caSource !== "A_VERIFIER" && !sourceIds.has(caSource)) {
        errors.push(`${fig.fichier}, enregistrement ${idx + 1} : source_id_ca absent du registre '${caSource}'`);
      }
    });
  }

  // 2. Vérifier les balises {{term}}, {{note}} et {{fig}} dans les chapitres
  const termRe = /\{\{term:([a-z0-9-]+)\|[^}]+\}\}/g;
  const noteRe = /\{\{note:(\d+)\}\}/g;
  const figRe = /\{\{fig:([0-9]+\.[0-9]+)\}\}/g;

  for (const ch of chaptersDoc.chapters) {
    const chapterNoteIds = new Set(ch.margin_notes.map((n) => n.id));

    for (const note of ch.margin_notes) {
      if (!VALID_STATUTS.has(note.statut)) {
        errors.push(`Chapitre ${ch.chapter_id} note ${note.id} : statut invalide '${note.statut}'`);
      }
      for (const sid of note.source_ids) {
        if (!sourceIds.has(sid)) {
          warnings.push(`Chapitre ${ch.chapter_id} note ${note.id} : source_id absent du registre '${sid}'`);
        }
      }
    }

    const texts = [
      ...ch.sections.flatMap((s) => s.paragraphes),
      ...ch.a_retenir,
    ];

    for (const text of texts) {
      for (const m of text.matchAll(termRe)) {
        if (!termIds.has(m[1])) {
          errors.push(`Chapitre ${ch.chapter_id} : terme inconnu '{{term:${m[1]}}}'`);
        }
      }
      for (const m of text.matchAll(noteRe)) {
        if (!chapterNoteIds.has(Number(m[1]))) {
          errors.push(`Chapitre ${ch.chapter_id} : note inconnue '{{note:${m[1]}}}'`);
        }
      }
      for (const m of text.matchAll(figRe)) {
        if (!figureIds.has(m[1])) {
          errors.push(`Chapitre ${ch.chapter_id} : figure inconnue '{{fig:${m[1]}}}'`);
        }
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}
