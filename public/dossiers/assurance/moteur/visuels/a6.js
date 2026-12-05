/* Article 6 : comparaison France, Allemagne, États-Unis et risques émergents. */
(function () {
  "use strict";
  const { s, h, fmt, esc } = AS;
  const C = AS.couleurs;
  const PAYS = { FR: { n: "France", col: C[0] }, DE: { n: "Allemagne", col: C[1] }, NL: { n: "Pays-Bas", col: C[4] }, UE: { n: "Union européenne", col: C[3] }, US: { n: "États-Unis", col: C[2] } };

  /* 1. Moteur de comparaison */
  const INDIC = [
    { id: "cot", l: "Cotisations totales", r: [["FR", "fr.marche.cotisations_total"], ["DE", "de.marche.cotisations_total_2024"], ["US", "us.marche.primes_vie_pc_total"]], n: "Périmètres différents : affaires directes en France et en Allemagne ; aux États-Unis, primes directes vie et dommages hors assureurs santé et hors dépôts. Devises différentes." },
    { id: "vie", l: "Vie et retraite", r: [["FR", "fr.marche.cotisations_vie"], ["DE", "de.marche.cotisations_vie_2024"], ["US", "us.vie.primes_directes_total"]], n: "Aux États-Unis, le total inclut les rentes et l'assurance accident et santé des assureurs vie." },
    { id: "dom", l: "Dommages", r: [["FR", "fr.marche.cotisations_iard"], ["DE", "de.marche.cotisations_su_2024"], ["US", "us.pc.primes_directes"]], n: "France : biens et responsabilité. Allemagne : dommages et accidents. États-Unis : property & casualty." },
    { id: "sante", l: "Santé privée", r: [["FR", "fr.sante.cotisations"], ["DE", "de.marche.cotisations_pkv_2024"]], n: "France : complémentaire santé, tous organismes. Allemagne : santé privée PKV, en grande partie substitutive au régime public. États-Unis : industrie à part, non couverte ici." },
    { id: "plac", l: "Placements", r: [["FR", "fr.placements.fa_total"], ["DE", "de.placements.total_2024"], ["US", "us.vie.actifs_investis"]], n: "États-Unis : assureurs vie seulement, actifs investis et trésorerie." },
    { id: "rc", l: "Ratio combiné non-vie", r: [["FR", "fr.nonvie.ratio_combine"], ["UE", "eu.nonvie.ratio_combine_median"], ["US", "us.pc.ratio_combine"]], comp: true, n: "Indicateur comparable en tendance ; la médiane européenne porte sur le troisième trimestre 2025." },
    { id: "solv", l: "Solvabilité publiée", r: [["FR", "fr.prudentiel.scr_ratio"], ["UE", "eu.prudentiel.scr_median_vie"], ["US", "us.rbc.ratio_agrege_vie", true]], comp: true, n: "Ratios Solvabilité II (% du SCR) comparables entre eux. Le ratio RBC américain (% de l'ACL) ne se compare pas en niveau : il n'est pas tracé. Le taux de couverture agrégé du marché allemand n'est pas publié dans les sources retenues." },
    { id: "pen", l: "Taux de pénétration", r: [["FR", "fr.marche.taux_penetration"]], n: "Primes rapportées au PIB, France seulement : les sources retenues ne publient pas de taux de pénétration homogène pour les autres pays." },
  ];
  AS.enregistrer("a6-moteur-comparaison", {
    titre: "Comparer les trois marchés, indicateur par indicateur",
    nature: "donnee",
    genre: "comparateur FR/DE/US",
    lede: "Choisissez un indicateur et les pays à afficher. Les barres ne sont tracées qu'entre valeurs de même unité ; chaque ligne rappelle son année et son périmètre.",
    rendu(corps, f) {
      const et = f.etat;
      et.i = et.i || "cot";
      et.p = et.p || { FR: true, DE: true, NL: true, UE: true, US: true };
      const re = () => { corps.innerHTML = ""; AS.visuels["a6-moteur-comparaison"].rendu(corps, f); };
      const cmd = h("div", { classe: "as-cmd" }, corps);
      const lab = h("label", { texte: "Indicateur ", style: "display:inline-flex;gap:.5rem;align-items:center" }, cmd);
      const sel = h("select", { style: "font:inherit;font-size:.85rem;background:#121418;color:#f4f1ea;border:1px solid rgba(244,241,234,.26);border-radius:4px;padding:.3rem .5rem" }, lab);
      INDIC.forEach((x) => { const o = h("option", { value: x.id, texte: x.l }, sel); if (x.id === et.i) o.selected = true; });
      sel.addEventListener("change", () => { et.i = sel.value; re(); });
      const fp = h("div", { role: "group", "aria-label": "Pays", style: "display:flex;gap:.8rem;flex-wrap:wrap" }, cmd);
      const presents = new Set(INDIC.flatMap((x) => x.r.map((r) => r[0])));
      Object.keys(PAYS).filter((k) => presents.has(k)).forEach((k) => {
        const l = h("label", { style: "display:inline-flex;gap:.3rem;align-items:center;cursor:pointer" }, fp);
        const c = h("input", { type: "checkbox" }, l);
        c.checked = et.p[k];
        l.appendChild(document.createTextNode(PAYS[k].n));
        c.addEventListener("change", () => { et.p[k] = c.checked; re(); });
      });
      const ind = INDIC.find((x) => x.id === et.i);
      const rows = ind.r.filter(([p]) => et.p[p]).map(([p, cle, horsEchelle]) => ({ p, cle, hors: horsEchelle, i: f.ind(cle) }));
      const maxU = {};
      rows.forEach((r) => { if (r.i.valeur != null && !r.hors) maxU[r.i.unite] = Math.max(maxU[r.i.unite] || 0, r.i.valeur); });
      const plusieurs = Object.keys(maxU).length > 1;
      const w = h("div", { classe: "as-defile" }, corps);
      const t = h("table", { classe: "as-table" }, w);
      t.innerHTML = `<thead><tr><th>Pays</th><th class="n">Valeur</th><th style="width:38%"></th><th>Année · périmètre</th></tr></thead>`;
      const tb = h("tbody", {}, t);
      if (!rows.length) h("tr", { html: `<td colspan="4">Aucun pays sélectionné pour cet indicateur.</td>` }, tb);
      rows.forEach((r) => {
        const v = r.i.valeur;
        const u = AS.unite(r.i.unite);
        const larg = v != null && !r.hors ? (v / maxU[r.i.unite]) * 100 : 0;
        h("tr", { html: `<td style="white-space:nowrap"><i style="display:inline-block;width:.6rem;height:.6rem;border-radius:50%;background:${PAYS[r.p].col};margin-right:.45rem"></i>${PAYS[r.p].n}</td>
          <td class="n">${v == null ? `n.d. ${AS.badge(r.i)}` : f.chiffre(r.cle, { unite: u })}</td>
          <td>${r.hors ? '<span style="font-size:.75rem;color:var(--as-ink-3)">autre échelle (% de l\'ACL), non tracé</span>' : v == null ? "" : `<div style="height:10px;width:${larg}%;background:${PAYS[r.p].col};opacity:.85;border-radius:1px"></div>${plusieurs ? `<span style="font-size:.7rem;color:var(--as-ink-3)">échelle des ${esc(u)}</span>` : ""}`}</td>
          <td style="font-size:.78rem;color:var(--as-ink-2)">${esc([r.i.date_reference, r.i.perimetre].filter(Boolean).join(" · "))}</td>` }, tb);
      });
      h("p", { classe: "as-note", html: `<b>Lecture.</b> ${esc(ind.n)}` }, corps);
    },
  });

  /* 2. Trois manières de placer l'argent des assurés */
  AS.enregistrer("a6-allocations-comparees", {
    titre: "Trois manières de placer l'argent des assurés",
    nature: "donnee",
    genre: "barres",
    lede: "Les trois colonnes n'ont pas la même base : placements après transparisation en France, médianes du total actif dans l'Union européenne, actifs investis des assureurs vie américains. Les médianes européennes ne s'additionnent pas.",
    rendu(corps, f) {
      const cols = [
        { k: "FR", t: "France, 2025", b: "placements après transparisation" },
        { k: "UE", t: "Union européenne", b: "médianes du total actif, T3 2025" },
        { k: "US", t: "États-Unis, assureurs vie", b: "actifs investis, 2025" },
      ];
      const L = [
        { l: "Obligations, total", FR: "fr.placements.alloc.obligations_total", UE: "eu.placements.obligations_median", US: "us.vie.alloc.obligations" },
        { l: "dont souveraines", FR: "fr.placements.alloc.souverains", UE: "eu.placements.souverains_median", sous: true },
        { l: "Actions et participations", FR: "fr.placements.alloc.actions", UE: "eu.placements.actions_median", US: "us.vie.alloc.actions" },
        { l: "Prêts hypothécaires", US: "us.vie.alloc.prets_hypothecaires" },
        { l: "Actifs alternatifs (Schedule BA)", US: "us.vie.alloc.schedule_ba" },
        { l: "OPC non transparisés", FR: "fr.placements.alloc.opc_residuels" },
        { l: "Immobilier", FR: "fr.placements.alloc.immobilisations", US: "us.vie.alloc.immobilier" },
        { l: "Trésorerie et court terme", US: "us.vie.alloc.tresorerie" },
        { l: "Autres", FR: "fr.placements.alloc.autres", US: "us.vie.alloc.autres" },
      ];
      const w = h("div", { classe: "as-defile" }, corps);
      const t = h("table", { classe: "as-table", style: "min-width:560px" }, w);
      t.innerHTML = `<thead><tr><th>Classe d'actifs</th>${cols.map((c) => `<th>${esc(c.t)}<br><span style="text-transform:none;letter-spacing:0;font-size:.7rem">${esc(c.b)}</span></th>`).join("")}</tr></thead>`;
      const tb = h("tbody", {}, t);
      L.forEach((r) => {
        h("tr", { html: `<td style="${r.sous ? "padding-left:1.4rem;color:var(--as-ink-2)" : ""}">${esc(r.l)}</td>${cols.map((c) => {
          if (!r[c.k]) return `<td style="color:var(--as-ink-3)">–</td>`;
          const v = f.v(r[c.k]);
          return `<td><div style="display:flex;align-items:center;gap:.5rem"><div style="flex:0 0 ${(v / 70) * 6}rem;height:9px;background:${PAYS[c.k].col};opacity:${r.sous ? 0.5 : 0.85};border-radius:1px"></div>${f.chiffre(r[c.k], { unite: "%" })}</div></td>`;
        }).join("")}</tr>` }, tb);
      });
      h("p", { classe: "as-note", html: `Aux États-Unis, les titres adossés à des actifs représentent ${f.chiffre("us.vie.abs_part_obligations")} des obligations des assureurs vie. Un tiret signale une catégorie absente de la source, pas une valeur nulle.` }, corps);
    },
  });

  /* 3. Matrice des risques émergents */
  const RISQUES = [
    { k: "climat", n: "Climat", pos: { FR: [4, 4], DE: [3, 4], US: [5, 5] }, d: "Le risque physique est déjà dans les comptes. Aux États-Unis, des assureurs se retirent de certains segments en Floride et en Californie ; en Allemagne, la faible couverture inondation relance le débat sur une assurance obligatoire ; en France, le régime CatNat amortit le choc au prix d'un déséquilibre.", cles: ["us.pc.catnat", "de.climat.ahrtal_2021", "fr.catnat.sp_2016_2024"] },
    { k: "taux", n: "Taux et gestion actif-passif", pos: { FR: [3, 4], DE: [3, 4], US: [2, 3] }, d: "Une hausse brutale relancerait la concurrence des placements liquides et les rachats ; une baisse durable réduirait de nouveau les rendements. Les épargnes liquides et garanties y sont les plus sensibles.", cles: ["fr.vie.taux_rachat_euros", "fr.placements.pvl_souverains"] },
    { k: "cyber", n: "Cyber", pos: { FR: [3, 3], DE: [3, 3], US: [3, 4] }, d: "Risque opérationnel sur les systèmes des assureurs et marché en croissance, limité par le risque d'accumulation. L'EIOPA le classe à un niveau moyen.", cles: [] },
    { k: "credit", n: "Crédit privé et réassurance offshore", pos: { FR: [2, 3], DE: [2, 3], US: [4, 4] }, d: "Le rapprochement entre assureurs vie et gestionnaires d'actifs, souvent via une réassurance offshore, préoccupe le Trésor et la NAIC ; aux Pays-Bas, la part des actifs privés progresse aussi.", cles: ["us.vie.alloc.schedule_ba", "nl.placements.prives_assureurs"] },
    { k: "marches", n: "Géopolitique et marchés", pos: { FR: [4, 3], DE: [4, 3], US: [4, 3] }, d: "L'EIOPA juge les risques de marché élevés début 2026, avec une volatilité accrue. Les tensions commerciales pèsent sur les couvertures de guerre et de commerce.", cles: [] },
  ];
  AS.enregistrer("a6-matrice-risques", {
    titre: "Matrice probabilité × impact, par pays",
    nature: "editorial",
    genre: "matrice des risques",
    lede: "Positions qualitatives sur une échelle de 1 à 5, fondées sur les sources citées dans l'article. Ce sont des jugements éditoriaux, pas des mesures. Sélectionnez un risque pour lire la justification.",
    notePied: "Positions : jugement éditorial de l'auteur, révisable. Les chiffres cités dans les justifications viennent du référentiel.",
    rendu(corps, f) {
      const et = f.etat;
      et.p = et.p || { FR: true, DE: true, US: true };
      et.r = et.r || "climat";
      const cmd = h("div", { classe: "as-cmd" }, corps);
      ["FR", "DE", "US"].forEach((k) => {
        const l = h("label", { style: "display:inline-flex;gap:.3rem;align-items:center;cursor:pointer" }, cmd);
        const c = h("input", { type: "checkbox" }, l);
        c.checked = et.p[k];
        l.insertAdjacentHTML("beforeend", `<i style="display:inline-block;width:.6rem;height:.6rem;border-radius:50%;background:${PAYS[k].col}"></i>${PAYS[k].n}`);
        c.addEventListener("change", () => { et.p[k] = c.checked; dessiner(); });
      });
      const L = f.largeur, S = Math.min(L, 520), H = S, m = 36;
      const wrap = h("div", { style: `display:grid;grid-template-columns:${L >= 860 ? `${S}px 1fr` : "1fr"};gap:1.5rem;align-items:start` }, corps);
      const gzone = h("div", { style: "position:relative" }, wrap);
      const svg = AS.svg(gzone, S, H, "Matrice probabilité impact des risques émergents");
      const bulle = AS.bulle(gzone);
      const txt = h("div", { "aria-live": "polite" }, wrap);
      const x = AS.lin(0.5, 5.5, m, S - 8), y = AS.lin(0.5, 5.5, H - m, 8);
      s("rect", { x: x(3), y: y(5.5), width: x(5.5) - x(3), height: y(3) - y(5.5), fill: "rgba(229,138,114,.07)" }, svg);
      for (let v = 1; v <= 5; v++) {
        s("text", { x: x(v), y: H - 22, "text-anchor": "middle", class: "t-petit" }, svg).textContent = v;
        s("text", { x: m - 10, y: y(v) + 4, "text-anchor": "end", class: "t-petit" }, svg).textContent = v;
        s("line", { x1: x(v), x2: x(v), y1: y(0.5), y2: y(5.5), stroke: "rgba(244,241,234,.07)" }, svg);
        s("line", { x1: x(0.5), x2: x(5.5), y1: y(v), y2: y(v), stroke: "rgba(244,241,234,.07)" }, svg);
      }
      s("text", { x: (x(0.5) + x(5.5)) / 2, y: H - 8, "text-anchor": "middle", class: "t-petit" }, svg).textContent = "Probabilité →";
      s("text", { x: 12, y: (y(0.5) + y(5.5)) / 2, "text-anchor": "middle", class: "t-petit", transform: `rotate(-90 12 ${(y(0.5) + y(5.5)) / 2})` }, svg).textContent = "Impact →";
      const g = s("g", {}, svg);
      function dessiner() {
        g.innerHTML = "";
        const occ = {};
        RISQUES.forEach((r) => Object.keys(r.pos).forEach((p) => {
          if (!et.p[p]) return;
          const [pr, im] = r.pos[p];
          const key = pr + "-" + im;
          const n = (occ[key] = (occ[key] || 0) + 1) - 1;
          const ang = n * 2.1, rad = n ? 13 : 0;
          const cx = x(pr) + rad * Math.cos(ang), cy = y(im) + rad * Math.sin(ang);
          const sel = r.k === et.r;
          const c = s("circle", { cx, cy, r: sel ? 9 : 7, fill: PAYS[p].col, "fill-opacity": sel ? 1 : 0.45, stroke: sel ? "#f4f1ea" : "none", "stroke-width": 1.5 }, g);
          AS.survol(c, bulle, `<b>${esc(r.n)}</b> · ${PAYS[p].n}<br>probabilité ${pr}/5, impact ${im}/5`, () => { et.r = r.k; dessiner(); });
        }));
        const r = RISQUES.find((x) => x.k === et.r);
        txt.innerHTML = `<div class="as-pas" role="group" aria-label="Risques">${RISQUES.map((x) => `<button type="button" data-r="${x.k}" aria-pressed="${x.k === et.r}">${esc(x.n)}</button>`).join("")}</div>
          <h4 style="font-family:var(--as-serif);font-size:1.3rem;margin:.6rem 0 .3rem">${esc(r.n)}</h4>
          <p style="font-size:.88rem;color:var(--as-ink-2);margin:0 0 .6rem">${esc(r.d)}</p>
          ${r.cles.length ? `<p style="font-size:.84rem;color:var(--as-ink-2);margin:0">${r.cles.map((c) => `${f.chiffre(c)} <span style="color:var(--as-ink-3)">${esc(AS.ind(c).libelle)}</span>`).join("<br>")}</p>` : ""}`;
        txt.querySelectorAll("[data-r]").forEach((b) => b.addEventListener("click", () => { et.r = b.getAttribute("data-r"); dessiner(); }));
      }
      RISQUES.forEach((r) => r.cles.forEach((c) => f.ind(c)));
      dessiner();
    },
  });
})();
