/** Pages produites : aucune balise résiduelle, chaque lien interne pointe vers une ancre existante. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { construireEspace } from "../build.ts";
import { RACINE } from "./aide.ts";

const resultat = construireEspace(RACINE);
const route = resultat.corpus.manifeste.route;

const pages = new Map(
  resultat.pages.map((p) => {
    const nom = p.chemin.split("/").pop() as string;
    const url = nom === "index.html" ? `${route}/` : `${route}/${nom.replace(/\.html$/, "")}`;
    return [url, p.contenu];
  }),
);

const ids = (html: string) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1] as string));
const idsParPage = new Map([...pages].map(([url, html]) => [url, ids(html)]));

describe("pages du dossier Espace", () => {
  it("produit trois pages : dossier, glossaire, méthodologie", () => {
    assert.deepEqual(
      [...pages.keys()].sort(),
      [`${route}/`, `${route}/glossaire`, `${route}/methodologie`].sort(),
    );
  });

  for (const [url, html] of pages) {
    it(`${url} : document complet, sans balise ni valeur résiduelle`, () => {
      assert.match(html, /^<!DOCTYPE html>/i);
      assert.match(html, /<html lang="fr"/);
      assert.doesNotMatch(html, /<meta name="robots"/i, "le dossier est publié : aucune consigne noindex");
      for (const interdit of ["{{", "}}", "undefined", "NaN", "[object Object]", "A_VERIFIER"]) {
        assert.ok(!html.includes(interdit), `« ${interdit} » trouvé dans ${url}`);
      }
    });

    it(`${url} : balises Open Graph alignées sur le titre et la description`, () => {
      const meta = (re: RegExp) => (re.exec(html) as RegExpExecArray | null)?.[1];
      const titre = meta(/<title>([^<]*)<\/title>/);
      const description = meta(/<meta name="description" content="([^"]*)"/);
      assert.ok(titre && description);
      assert.equal(meta(/<meta property="og:title" content="([^"]*)"/), titre);
      assert.equal(meta(/<meta property="og:description" content="([^"]*)"/), description);
      assert.equal(meta(/<meta property="og:type" content="([^"]*)"/), "website");
      assert.equal(meta(/<meta property="og:locale" content="([^"]*)"/), "fr_FR");
    });

    it(`${url} : identifiants uniques`, () => {
      const tous = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
      const vus = new Set<string>();
      const doubles = tous.filter((id) => (vus.has(id as string) ? true : (vus.add(id as string), false)));
      assert.deepEqual(doubles, []);
    });

    it(`${url} : chaque lien interne et chaque aria-describedby pointe vers une ancre existante`, () => {
      const casses: string[] = [];
      for (const m of html.matchAll(/\shref="([^"]+)"/g)) {
        const href = (m[1] as string).replace(/&amp;/g, "&");
        const [chemin, ancre] = href.split("#") as [string, string | undefined];
        if (!ancre) continue;
        const cible = chemin === "" ? url : chemin;
        const cibles = idsParPage.get(cible);
        if (!cibles) continue; // lien vers une autre partie du site
        if (!cibles.has(ancre)) casses.push(href);
      }
      for (const m of html.matchAll(/\saria-(?:describedby|controls|labelledby)="([^"]+)"/g)) {
        for (const id of (m[1] as string).split(/\s+/)) if (!idsParPage.get(url)?.has(id)) casses.push(`aria → ${id}`);
      }
      assert.deepEqual(casses, []);
    });
  }

  it("rend les 159 notes de marge une seule fois, à leur premier appel dans le corps du texte", () => {
    const html = pages.get(`${route}/`) as string;
    const notes = [...html.matchAll(/<span class="es-note(?: [^"]*)?" id="(note-[^"]+)"/g)].map((m) => m[1]);
    assert.equal(notes.length, 159);
    assert.equal(new Set(notes).size, 159);
    const dansRetenir = [...html.matchAll(/<aside class="es-retenir[\s\S]*?<\/aside>/g)].flatMap((m) =>
      [...m[0].matchAll(/<span class="es-note(?: [^"]*)?" id="(note-[^"]+)"/g)].map((n) => n[1]),
    );
    assert.deepEqual(dansRetenir, []);
  });

  it("marque « à vérifier » chaque note dont le statut est to_verify", () => {
    const html = pages.get(`${route}/`) as string;
    const attendues = resultat.corpus.editorial.chapters.flatMap((ch) =>
      ch.margin_notes.filter((n) => n.statut === "to_verify").map((n) => `note-${ch.numero}-${n.id}`),
    );
    const marquees = [...html.matchAll(/<span class="es-note es-note--a-verifier" id="(note-[^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(marquees.sort(), attendues.sort());
  });

  it("place chacune des 6 figures, typée, dans l'ordre du manifeste", () => {
    const html = pages.get(`${route}/`) as string;
    const figures = [...html.matchAll(/data-figure="([^"]+)" data-type="([^"]+)"/g)].map((m) => `${m[1]}:${m[2]}`);
    assert.deepEqual(
      figures,
      resultat.corpus.manifeste.figures.map((f) => `${f.id}:${f.type}`),
    );
  });

  it("liste les 158 sources au registre de la méthodologie, et les 18 divergences", () => {
    const html = pages.get(`${route}/methodologie`) as string;
    assert.equal([...html.matchAll(/<tr id="src-[^"]+" class="es-source/g)].length, 158);
    assert.equal([...html.matchAll(/<details[^>]* id="divergence-D\d+"/g)].length, 18);
  });

  it("rend les 49 entrées du glossaire, réparties en 4 thèmes", () => {
    const html = pages.get(`${route}/glossaire`) as string;
    const entrees = resultat.corpus.glossaire.flatMap((t) => t.entrees.map((e) => e.id));
    assert.equal(entrees.length, 49);
    for (const id of entrees) assert.ok(idsParPage.get(`${route}/glossaire`)?.has(id), `entrée ${id} absente`);
    assert.equal([...html.matchAll(/ id="theme-\d+"/g)].length, 4);
  });
});
