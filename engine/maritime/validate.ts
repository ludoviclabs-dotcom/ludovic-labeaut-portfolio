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

function readJson<T>(filePath: string): T {
  return JSON.parse(readFileSync(filePath, "utf-8")) as T;
}

function parseCsvHeadersAndRows(filePath: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines = readFileSync(filePath, "utf-8")
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = lines[0].split(",").map((h) => h.trim());
  const rows = lines.slice(1).map((line) => {
    const values = line.split(",").map((v) => v.trim());
    const row: Record<string, string> = {};
    headers.forEach((h, i) => {
      row[h] = values[i] ?? "";
    });
    return row;
  });
  return { headers, rows };
}

export function validateMaritimeDossier(dataDir = "data"): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const manifest = readJson<Manifest>(join(dataDir, "maritime_dossier.json"));
  const chaptersDoc = readJson<ChaptersDoc>(join(dataDir, "maritime_chapters.json"));
  const glossary = readJson<GlossaryDoc>(join(dataDir, "maritime_glossary.json"));
  const registry = readJson<SourcesRegistry>(join(dataDir, "sources_registry.json"));

  const figureIds = new Set(manifest.figures.map((f) => f.id));
  const termIds = new Set(glossary.termes.map((t) => t.id));
  const sourceIds = new Set(registry.sources.map((s) => s.source_id));

  for (const fig of manifest.figures) {
    const csvPath = join(dataDir, fig.fichier);
    if (!existsSync(csvPath)) {
      errors.push(`CSV manquant pour la figure ${fig.id} : ${fig.fichier}`);
      continue;
    }
    const { headers, rows } = parseCsvHeadersAndRows(csvPath);
    if (rows.length === 0) {
      errors.push(`CSV vide : ${fig.fichier}`);
    }
    for (const required of ["source_id", "statut"]) {
      if (!headers.includes(required)) {
        errors.push(`Colonne obligatoire '${required}' absente dans ${fig.fichier}`);
      }
    }
    rows.forEach((row, idx) => {
      if (row.statut && !VALID_STATUTS.has(row.statut)) {
        errors.push(`${fig.fichier} ligne ${idx + 2} : statut invalide '${row.statut}'`);
      }
      if (row.source_id && !sourceIds.has(row.source_id)) {
        warnings.push(`${fig.fichier} ligne ${idx + 2} : source_id absent du registre '${row.source_id}'`);
      }
    });
  }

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
