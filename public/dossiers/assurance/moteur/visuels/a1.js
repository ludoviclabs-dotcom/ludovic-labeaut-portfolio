/* Article 1 : poids macroéconomique et inversion du cycle de production. */
(function () {
  "use strict";
  const { s, h, fmt, esc } = AS;
  const C = AS.couleurs;

  /* 1. Le secteur en quatre ordres de grandeur */
  AS.enregistrer("a1-chiffres-cles", {
    titre: "Le secteur en quatre ordres de grandeur",
    nature: "mixte",
    genre: "chiffres clés",
    lede: "Chaque chiffre ouvre sa fiche : définition, périmètre, source et page.",
    rendu(corps, f) {
      const pib = f.v("fr.macro.pib_nominal");
      const plac = f.v("fr.placements.fa_total");
      const ratio = (plac / pib) * 100;
      const kpis = [
        { cle: "fr.marche.cotisations_total", l: "de cotisations encaissées en 2025, toutes branches" },
        { cle: "fr.marche.taux_penetration", l: "du PIB : le taux de pénétration (cotisations rapportées au PIB)" },
        { cle: "fr.placements.fa_total", l: `de placements, soit ${fmt(ratio, 0)} % du PIB <span class="as-peda" title="Calcul : placements France Assureurs / PIB nominal INSEE">(calculé)</span>` },
        { cle: "fr.marche.effectifs", l: "salariés dans les entreprises d'assurance", unite: "" },
      ];
      const w = h("div", { classe: "as-kpis" }, corps);
      kpis.forEach((k) => {
        const i = f.ind(k.cle);
        const d = h("div", { classe: "as-kpi" }, w);
        const u = k.unite !== undefined ? k.unite : AS.unite(i.unite);
        d.innerHTML = `<div class="as-kpi__v"><button type="button" class="as-chiffre" data-cle="${k.cle}" style="border-bottom-color:transparent">${fmt(i.valeur)}</button><span class="as-kpi__u">${esc(u)}</span>${AS.badge(i)}</div><div class="as-kpi__l">${k.l}</div>`;
      });
    },
  });

  /* 2. Le trajet d'un euro de prime : cotisations → prestations / solde, puis coupure vers le stock de placements */
  const STOCK = [
    { k: "souverains", l: "Obligations souveraines", r: "Finance les États et les collectivités publiques." },
    { k: "dette_financiere", l: "Obligations financières", r: "Finance les banques et les autres sociétés financières." },
    { k: "dette_snf", l: "Obligations d'entreprises", r: "Finance par la dette les entreprises non financières." },
    { k: "actions", l: "Actions et participations", r: "Finance en fonds propres les entreprises, filiales comprises." },
    { k: "opc_residuels", l: "OPC non transparisés", r: "Fonds dont le contenu n'a pas pu être ventilé par classe d'actifs." },
    { k: "immobilisations", l: "Immobilisations corporelles", r: "Actifs physiques détenus en direct, comme des immeubles." },
    { k: "autres", l: "Autres placements", r: "Placements qui n'entrent dans aucune des classes précédentes." },
  ];
  AS.enregistrer("a1-sankey-euro-prime", {
    titre: "Le trajet d'un euro de prime",
    nature: "mixte",
    genre: "flux primes → placements",
    lede: "Ménages et entreprises paient leurs cotisations ; une partie revient dans l'année en prestations, le solde couvre les frais et alimente les provisions, qui restent placées et financent l'économie. Survolez un flux pour suivre son chemin.",
    notePied: "Santé-prévoyance : cotisations des assurances de personnes moins cotisations vie. Prestations santé-prévoyance : total moins vie moins IARD. Les deux sont calculées par différence. La colonne des placements est un stock, à une autre échelle que les flux de l'année : seules ses proportions sont tracées.",
    rendu(corps, f) {
      const et = f.etat;
      et.mode = et.mode || "md";
      const tot = f.v("fr.marche.cotisations_total");
      const cv = f.v("fr.marche.cotisations_vie"), ci = f.v("fr.marche.cotisations_iard"), cp = f.v("fr.marche.cotisations_personnes");
      const pt = f.v("fr.marche.prestations_total"), pv = f.v("fr.marche.prestations_vie"), pi = f.v("fr.marche.prestations_iard");
      const plac = f.v("fr.placements.fa_total");
      const br = [
        { n: "Vie et capitalisation", c: cv, p: pv, col: C[0] },
        { n: "Biens et responsabilité", c: ci, p: pi, col: C[3] },
        { n: "Santé et prévoyance", c: cp - cv, p: pt - pv - pi, col: C[2], calc: true },
      ];
      const stock = STOCK.map((x, i) => ({ ...x, v: f.v("fr.placements.alloc." + x.k), col: C[i] }));
      const totStock = stock.reduce((a, x) => a + x.v, 0);
      const k = et.mode === "md" ? 1 : 100 / tot;
      const u = et.mode === "md" ? "Md€" : "€";
      const dec = 1;
      const cmd = h("div", { classe: "as-cmd" }, corps);
      AS.segment(cmd, "Unité", [{ v: "md", l: "Milliards d'euros" }, { v: "100", l: "Pour 100 € de cotisations" }], et.mode, (v) => { et.mode = v; corps.innerHTML = ""; AS.visuels["a1-sankey-euro-prime"].rendu(corps, f); });

      const L = f.largeur, large = L >= 800;
      const top = 30, Hs = f.etroit ? 300 : 360, nw = 12, gap = 16;
      const xL = 0, xR = large ? Math.round(L * 0.53) : L - nw;
      const xS = large ? Math.round(L * 0.67) : 0;
      const yCoupure = top + Hs + 22, yBarre = yCoupure + 44, hBarre = 22;
      const H = large ? top + Hs + 8 : yBarre + hBarre + 6;
      const svg = AS.svg(corps, L, H, "Diagramme de flux : cotisations par branche vers prestations et solde, puis répartition du stock de placements");
      const bulle = AS.bulle(corps);
      const legende = h("p", { classe: "as-note as-flux-legende", "aria-live": "polite" }, corps);
      const DEFAUT = "Survolez un flux, un nœud ou une classe de placements pour suivre le chemin d'un euro de cotisation.";
      legende.textContent = DEFAUT;
      const sc = (Hs - gap * (br.length - 1)) / tot;
      let y = top;
      br.forEach((b) => { b.y0 = y; b.hh = b.c * sc; y += b.hh + gap; });
      const prest = pt, solde = tot - pt;
      const dr = [{ n: "Prestations de l'année", v: prest, y0: top }, { n: "Solde : frais, provisions, résultat", v: solde, y0: top + prest * sc + gap * 2 }];
      dr[1].y0 = Math.min(dr[1].y0, top + Hs - solde * sc);
      const mono = (x, yy, t, anc) => { const e = s("text", { x, y: yy, class: "t-mono", "text-anchor": anc || "start" }, svg); e.textContent = t; return e; };
      mono(0, 12, "Cotisations 2025 · flux");
      mono(xR + nw, 12, "Sorties de l'année", "end");

      // éléments à surligner
      const flux = br.map(() => []), nL = [], nR = [], segs = [];
      let conn = null;
      const tous = () => [...flux.flat(), ...nL, ...nR, ...segs, conn].filter(Boolean);
      function allumer(actifs, texte) {
        tous().forEach((e) => {
          e.style.opacity = actifs ? (actifs.includes(e) ? "1" : "0.16") : "";
          if (e.tagName === "path" && e !== conn) e.style.fillOpacity = actifs && actifs.includes(e) ? "0.62" : "";
        });
        legende.innerHTML = texte || DEFAUT;
      }
      const brancher = (el, actifs, html, texte) => {
        AS.survol(el, bulle, html);
        const on = () => allumer(actifs(), texte);
        const off = () => allumer(null);
        el.addEventListener("mouseenter", on); el.addEventListener("focus", on);
        el.addEventListener("mouseleave", off); el.addEventListener("blur", off);
      };
      const versStock = () => [conn, ...segs, nR[1], ...flux.map((x) => x[1])];
      const nAnnees = `${fmt(plac / tot, 1)} années de cotisations <span class="as-peda">(calculé)</span>`;

      const g = s("g", {}, svg);
      br.forEach((b, ib) => {
        let offL = 0;
        [[b.p, 0], [b.c - b.p, 1]].forEach(([v, j]) => {
          const hh = v * sc;
          const ya = b.y0 + offL, yb = dr[j].y0 + (dr[j].off || 0);
          offL += hh; dr[j].off = (dr[j].off || 0) + hh;
          const x0 = xL + nw, x1 = xR, xm = (x0 + x1) / 2;
          const d = `M${x0},${ya} C${xm},${ya} ${xm},${yb} ${x1},${yb} L${x1},${yb + hh} C${xm},${yb + hh} ${xm},${ya + hh} ${x0},${ya + hh} Z`;
          const p = s("path", { d, fill: b.col, "fill-opacity": 0.38, stroke: b.col, "stroke-opacity": 0.5, "stroke-width": 0.5, class: "as-surligne" }, g);
          flux[ib][j] = p;
          const lib = j === 0 ? "prestations de l'année" : "solde (frais, provisions, résultat)";
          brancher(p, () => [p, nL[ib], nR[j], ...(j ? versStock() : [])],
            `<b>${esc(b.n)}</b> → ${lib}<br>${fmt(v * k, dec)} ${u}${b.calc ? ' <span class="as-peda">(calculé)</span>' : ""}<br>${fmt((v / b.c) * 100, 0)} % des cotisations de la branche`,
            j === 0 ? `<b>${esc(b.n)} → prestations.</b> Charge des prestations de l'année pour la branche : ce qui revient aux assurés et aux victimes.`
              : `<b>${esc(b.n)} → solde.</b> La part non reversée dans l'année paie les frais et alimente les provisions techniques, qui restent placées${large ? " : suivez le chemin jusqu'au stock, à droite" : " : suivez le chemin jusqu'au stock, en bas"}.`);
        });
        nL[ib] = s("rect", { x: xL, y: b.y0, width: nw, height: b.hh, fill: b.col, class: "as-surligne" }, svg);
        brancher(nL[ib], () => [nL[ib], ...flux[ib], ...nR], `<b>${esc(b.n)}</b><br>${fmt(b.c * k, dec)} ${u} de cotisations${b.calc ? ' <span class="as-peda">(calculé)</span>' : ""}`,
          `<b>${esc(b.n)}.</b> Ce que paient ménages et entreprises pour cette branche en 2025, et sa répartition entre prestations et solde.`);
      });
      dr.forEach((d, j) => {
        nR[j] = s("rect", { x: xR, y: d.y0, width: nw, height: d.v * sc, fill: j ? "#93a3b4" : "#f4f1ea", "fill-opacity": j ? 0.9 : 0.85, class: "as-surligne" }, svg);
      });
      brancher(nR[0], () => [nR[0], ...flux.map((x) => x[0])], `<b>Prestations de l'année</b><br>${fmt(prest * k, dec)} ${u}`, "<b>Prestations.</b> Ce qui revient dans l'année aux assurés, toutes branches.");

      // coupure flux / stock et stock de placements (proportions seulement, autre échelle)
      const halo = { "paint-order": "stroke", stroke: "#0b0c0e", "stroke-width": 4, "stroke-linejoin": "round" };
      const ys = AS.lin(0, totStock, 0, large ? Hs : L);
      const s0 = dr[1].y0, s1 = dr[1].y0 + solde * sc;
      if (large) {
        const xB = Math.round((xR + nw + xS) / 2);
        s("line", { x1: xB, x2: xB, y1: 2, y2: H, stroke: "rgba(244,241,234,.35)", "stroke-dasharray": "2 4" }, svg);
        mono(xS, 12, "Placements fin 2025 · stock");
        s("text", { x: xS, y: 26, class: "t-petit" }, svg).textContent = "autre échelle : seules les proportions comptent";
        const xa = xR + nw, xb = xS, xm = (xa + xb) / 2;
        conn = s("path", { d: `M${xa},${s0} C${xm},${s0} ${xm},${top} ${xb},${top} L${xb},${top + Hs} C${xm},${top + Hs} ${xm},${s1} ${xa},${s1} Z`, fill: "#93a3b4", "fill-opacity": 0.1, stroke: "#93a3b4", "stroke-opacity": 0.45, "stroke-dasharray": "3 3", class: "as-surligne" }, svg);
        let c = 0;
        stock.forEach((x) => { x.y0 = top + ys(c); x.hh = ys(c + x.v) - ys(c); c += x.v; });
        // étiquettes : position au centre du segment, puis écartement minimal de 26 px
        const pos = stock.map((x) => x.y0 + x.hh / 2);
        for (let it = 0; it < 30; it++) for (let i = 1; i < pos.length; i++) if (pos[i] - pos[i - 1] < 26) { const dlt = (26 - (pos[i] - pos[i - 1])) / 2; pos[i - 1] -= dlt; pos[i] += dlt; }
        const dec0 = Math.max(0, top + 6 - pos[0]); pos.forEach((_, i) => (pos[i] += dec0));
        const dec1 = Math.max(0, pos[pos.length - 1] - (top + Hs - 4)); pos.forEach((_, i) => (pos[i] -= dec1));
        stock.forEach((x, i) => {
          const r = s("rect", { x: xS, y: x.y0, width: nw, height: Math.max(1, x.hh - 1), fill: x.col, "fill-opacity": 0.88, class: "as-surligne" }, svg);
          segs.push(r);
          const xt = xS + nw + 22;
          s("path", { d: `M${xS + nw + 2},${x.y0 + x.hh / 2} L${xt - 4},${pos[i] - 4}`, fill: "none", stroke: "rgba(244,241,234,.28)" }, svg);
          s("text", Object.assign({ x: xt, y: pos[i] }, halo), svg).textContent = x.l;
          s("text", Object.assign({ x: xt, y: pos[i] + 13, class: "t-petit" }, halo), svg).textContent = fmt(x.v, 1) + " %";
        });
      } else {
        s("line", { x1: 0, x2: L, y1: yCoupure, y2: yCoupure, stroke: "rgba(244,241,234,.35)", "stroke-dasharray": "2 4" }, svg);
        s("text", { x: 0, y: yCoupure + 16, class: "t-mono" }, svg).textContent = "Placements fin 2025 · stock";
        s("text", { x: 0, y: yCoupure + 32, class: "t-petit" }, svg).textContent = "autre échelle : seules les proportions comptent";
        // fil du solde vers le stock, le long du bord droit
        conn = s("path", { d: `M${xR + nw / 2},${s1} V${yBarre - 2}`, fill: "none", stroke: "#93a3b4", "stroke-opacity": 0.6, "stroke-dasharray": "3 3", "stroke-width": 1.5, class: "as-surligne" }, svg);
        let c = 0;
        stock.forEach((x) => {
          const r = s("rect", { x: ys(c), y: yBarre, width: Math.max(1, ys(c + x.v) - ys(c) - 1), height: hBarre, fill: x.col, "fill-opacity": 0.88, class: "as-surligne" }, svg);
          segs.push(r);
          c += x.v;
        });
      }
      stock.forEach((x, i) => brancher(segs[i], () => [segs[i], ...versStock()], `<b>${esc(x.l)}</b><br>${fmt(x.v, 1)} % des placements, après transparisation`,
        `<b>${esc(x.l)} : ${fmt(x.v, 1)} % des placements.</b> ${esc(x.r)} Les placements produisent les revenus et la liquidité qui paieront les prestations des années suivantes.`));
      brancher(conn, versStock, `<b>Du flux au stock</b><br>Le solde de l'année rejoint des provisions accumulées depuis des années.`,
        `<b>Coupure flux / stock.</b> Le solde d'une année s'ajoute aux provisions accumulées. Le stock de placements, ${f.chiffre("fr.placements.fa_total")}, représente ${nAnnees}.`);
      brancher(nR[1], versStock, `<b>Solde : frais, provisions, résultat</b><br>${fmt(solde * k, dec)} ${u}`,
        `<b>Solde.</b> Il n'est pas un bénéfice : il couvre les frais, alimente les provisions qui restent placées, puis le résultat. Le stock placé représente ${nAnnees}.`);

      // étiquettes des flux
      br.forEach((b) => {
        const t = s("text", Object.assign({ x: nw + 8, y: b.y0 + Math.min(b.hh / 2, 40) + 4, class: "t-fort" }, halo), svg);
        t.textContent = b.n + (b.calc ? " *" : "");
        s("text", Object.assign({ x: nw + 8, y: b.y0 + Math.min(b.hh / 2, 40) + 20 }, halo), svg).textContent = fmt(b.c * k, dec) + " " + u;
      });
      dr.forEach((d) => {
        const yy = d.y0 + Math.min((d.v * sc) / 2, 40) + 4;
        s("text", Object.assign({ x: xR - 8, y: yy, "text-anchor": "end", class: "t-fort" }, halo), svg).textContent = d.n;
        s("text", Object.assign({ x: xR - 8, y: yy + 16, "text-anchor": "end" }, halo), svg).textContent = fmt(d.v * k, dec) + " " + u;
      });
      if (!large) {
        const lg = h("div", { classe: "as-legende" }, corps);
        stock.forEach((x, i) => {
          const it = h("span", { tabindex: "0", html: `<i style="background:${x.col}"></i>${esc(x.l)} ${fmt(x.v, 1)} %` }, lg);
          const on = () => allumer([segs[i], ...versStock()], `<b>${esc(x.l)} : ${fmt(x.v, 1)} % des placements.</b> ${esc(x.r)}`);
          it.addEventListener("mouseenter", on); it.addEventListener("focus", on);
          it.addEventListener("mouseleave", () => allumer(null)); it.addEventListener("blur", () => allumer(null));
        });
        corps.appendChild(legende);
      }
      h("p", { classe: "as-note", html: `<b>L'inversion du cycle en un chiffre.</b> Le stock de placements, ${f.chiffre("fr.placements.fa_total")}, représente ${nAnnees}. C'est l'argent déjà encaissé qui attend d'être versé, et qui est placé entre-temps. * calculé par différence.` }, corps);
    },
  });

  /* 3. Allocation des placements après transparisation, 2024 et 2025 */
  const CATS = [
    { k: "souverains", l: "Obligations souveraines", g: "obl" },
    { k: "dette_financiere", l: "Obligations du secteur financier", g: "obl" },
    { k: "dette_snf", l: "Obligations des entreprises non financières", g: "obl" },
    { k: "actions", l: "Actions et participations", g: "act" },
    { k: "opc_residuels", l: "OPC non transparisés", g: "opc" },
    { k: "immobilisations", l: "Immobilisations corporelles", g: "imm" },
    { k: "autres", l: "Autres placements", g: "aut" },
  ];
  const GRP = { obl: "Obligations", act: "Actions et participations", opc: "OPC non transparisés", imm: "Immobilisations corporelles", aut: "Autres placements" };
  AS.enregistrer("a1-allocation-actifs", {
    titre: "Allocation des placements après transparisation, 2024 et 2025",
    nature: "donnee",
    genre: "barres",
    lede: "Part de chaque classe d'actifs dans les placements des organismes d'assurance, après transparisation des fonds. Les totaux affichés peuvent différer de 100 % à cause des arrondis de la source.",
    rendu(corps, f) {
      const et = f.etat;
      et.vue = et.vue || "detail";
      const cmd = h("div", { classe: "as-cmd" }, corps);
      AS.segment(cmd, "Niveau de détail", [{ v: "detail", l: "Détail" }, { v: "groupe", l: "Obligations regroupées" }], et.vue, (v) => { et.vue = v; corps.innerHTML = ""; AS.visuels["a1-allocation-actifs"].rendu(corps, f); });
      const s24 = f.serie("fr.placements.alloc_2024");
      let lignes = CATS.map((c, i) => ({ l: c.l, g: c.g, a: s24.points[c.k], b: f.v("fr.placements.alloc." + c.k), col: C[i], cle: "fr.placements.alloc." + c.k }));
      if (et.vue === "groupe") {
        const m = {};
        lignes.forEach((x) => {
          if (!m[x.g]) m[x.g] = { l: GRP[x.g], a: 0, b: 0, col: x.g === "obl" ? C[0] : x.col, cle: x.g === "obl" ? "fr.placements.alloc.obligations_total" : x.cle };
          m[x.g].a += x.a; m[x.g].b += x.b;
        });
        lignes = Object.values(m);
        f.ind("fr.placements.alloc.obligations_total");
      }
      const L = f.largeur, lab = f.etroit ? 40 : 52, bh = 34, H = 150;
      const svg = AS.svg(corps, L, H, "Barres empilées de l'allocation 2024 et 2025");
      const bulle = AS.bulle(corps);
      const x = AS.lin(0, 100, lab, L - 4);
      const ys = [14, 14 + bh + 56];
      const annees = [["2024", "a"], ["2025", "b"]];
      const bords = [[], []];
      annees.forEach(([an, k], j) => {
        s("text", { x: 0, y: ys[j] + bh / 2 + 4, class: "t-fort" }, svg).textContent = an;
        let cum = 0;
        lignes.forEach((ln) => {
          const v = ln[k];
          const r = s("rect", { x: x(cum), y: ys[j], width: Math.max(0, x(cum + v) - x(cum) - 1), height: bh, fill: ln.col, "fill-opacity": 0.85 }, svg);
          AS.survol(r, bulle, `<b>${esc(ln.l)}</b><br>${an} : ${fmt(v, 1)} %`);
          if (x(cum + v) - x(cum) > 34) s("text", { x: x(cum) + 5, y: ys[j] + bh / 2 + 4, fill: "#16130b", style: "fill:#16130b;font-size:11px;pointer-events:none" }, svg).textContent = fmt(v, 1);
          bords[j].push(cum);
          cum += v;
        });
        bords[j].push(cum);
      });
      bords[0].forEach((b0, i) => s("line", { x1: x(b0), y1: ys[0] + bh, x2: x(bords[1][i]), y2: ys[1], stroke: "rgba(244,241,234,.22)" }, svg));
      // tableau
      const wrap = h("div", { classe: "as-defile" }, corps);
      const t = h("table", { classe: "as-table" }, wrap);
      t.innerHTML = `<thead><tr><th>Classe d'actifs</th><th class="n">2024</th><th class="n">2025</th><th class="n">Écart (pts)</th></tr></thead>`;
      const tb = h("tbody", {}, t);
      lignes.forEach((ln) => {
        const d = ln.b - ln.a;
        h("tr", { html: `<td><i style="display:inline-block;width:.65rem;height:.65rem;background:${ln.col};margin-right:.5rem;border-radius:2px"></i>${esc(ln.l)}</td><td class="n">${fmt(ln.a, 1)} %</td><td class="n"><button type="button" class="as-chiffre" data-cle="${ln.cle}">${fmt(ln.b, 1)} %</button></td><td class="n" style="color:${d > 0.05 ? "#7cc4a0" : d < -0.05 ? "#e58a72" : "inherit"}">${d > 0 ? "+" : ""}${fmt(d, 1)}</td>` }, tb);
      });
      h("p", { classe: "as-note", html: `Environ ${f.chiffre("fr.placements.uc_part")} des placements sont adossés à des contrats en unités de compte : leur risque de marché est porté par l'assuré.` }, corps);
    },
  });

  /* 4. Décomposer un ratio combiné */
  AS.enregistrer("a1-decomposeur-ratio-combine", {
    titre: "Décomposer un ratio combiné",
    nature: "mixte",
    genre: "décomposeur",
    lede: "Ratio combiné = sinistres / primes + frais / primes. Faites varier les deux composantes et, en option, le produit financier. Les repères sous l'échelle sont des ratios publiés.",
    notePied: "Le ratio de frais du préréglage « Marché non-vie 2024 » est calculé : ratio combiné 2024 moins ratio sinistres à primes 2024. Le produit financier est un paramètre pédagogique.",
    rendu(corps, f) {
      const et = f.etat;
      const sp24 = f.v("fr.nonvie.sp_2024"), rc24 = f.v("fr.nonvie.ratio_combine_2024");
      if (et.sp === undefined) { et.sp = sp24; et.fr = rc24 - sp24; et.fin = 3; }
      const pres = h("div", { classe: "as-pas", role: "group", "aria-label": "Préréglages" }, corps);
      const presets = [
        { l: "Marché non-vie 2024", sp: sp24, fr: rc24 - sp24 },
        { l: "Exemple : frais d'un quart des primes", sp: 75, fr: 25 },
        { l: "Exemple : sinistralité lourde", sp: 88, fr: 24 },
      ];
      presets.forEach((p) => {
        const b = h("button", { type: "button", "aria-pressed": String(et.sp === p.sp && et.fr === p.fr), texte: p.l }, pres);
        b.addEventListener("click", () => { et.sp = p.sp; et.fr = p.fr; corps.innerHTML = ""; AS.visuels["a1-decomposeur-ratio-combine"].rendu(corps, f); });
      });
      const ctr = h("div", {}, corps);
      const out = h("div", { classe: "as-sortie", "aria-live": "polite" }, corps);
      const L = f.largeur, H = 270;
      const svg = AS.svg(corps, L, H, "Décomposition de 100 euros de primes et repères publiés");
      const x = AS.lin(0, 130, 0, L - 2);
      const g = s("g", {}, svg);
      const refs = [
        { cle: "fr.nonvie.ratio_combine", l: "France 2025" },
        { cle: "fr.nonvie.rc_auto_2024", l: "Auto 2024" },
        { cle: "fr.nonvie.rc_dab_part_2024", l: "DAB part. 2024" },
        { cle: "us.pc.ratio_combine", l: "États-Unis P&C" },
        { cle: "eu.nonvie.ratio_combine_median", l: "UE médiane" },
      ].map((r) => Object.assign(r, { v: f.v(r.cle) }));
      function dessiner() {
        g.innerHTML = "";
        const rc = et.sp + et.fr, tech = 100 - rc, glob = tech + et.fin;
        const y = 8, bh = 40;
        s("rect", { x: x(0), y, width: x(et.sp) - x(0), height: bh, fill: C[1], class: "anim" }, g);
        s("rect", { x: x(et.sp), y, width: x(rc) - x(et.sp), height: bh, fill: C[3], class: "anim" }, g);
        if (tech > 0) s("rect", { x: x(rc), y, width: x(100) - x(rc), height: bh, fill: "#7cc4a0", "fill-opacity": 0.8 }, g);
        s("line", { x1: x(100), x2: x(100), y1: 0, y2: bh + 18, stroke: "#f4f1ea", "stroke-dasharray": "3 3" }, g);
        s("text", { x: x(100), y: bh + 30, "text-anchor": "middle", class: "t-fort" }, g).textContent = "100 € de primes";
        if (rc > 100) s("rect", { x: x(100), y: y + bh - 6, width: x(rc) - x(100), height: 6, fill: "#e58a72" }, g);
        const lbl = (xx, t) => { if (xx > 30) s("text", { x: x(0) + 6, y: y + 25, style: "fill:#16130b;font-size:11.5px" }, g).textContent = t; };
        lbl(x(et.sp), "Sinistres " + fmt(et.sp, 1));
        if (x(rc) - x(et.sp) > 60) s("text", { x: x(et.sp) + 6, y: y + 25, style: "fill:#16130b;font-size:11.5px" }, g).textContent = "Frais " + fmt(et.fr, 1);
        // repères publiés : une ligne par ratio, sur une échelle 85-105 %
        const y0 = bh + 66, rh = 22, lab = f.etroit ? 118 : 170;
        const xs = AS.lin(85, 105, lab, L - 30);
        s("text", { x: 0, y: y0 - 8, class: "t-petit" }, g).textContent = "Repères publiés (ratio combiné, %)";
        [85, 90, 95, 100, 105].forEach((v) => {
          s("line", { x1: xs(v), x2: xs(v), y1: y0, y2: y0 + refs.length * rh, stroke: v === 100 ? "rgba(244,241,234,.4)" : "rgba(244,241,234,.1)", "stroke-dasharray": v === 100 ? "3 3" : null }, g);
          s("text", { x: xs(v), y: y0 + refs.length * rh + 14, "text-anchor": "middle", class: "t-petit" }, g).textContent = v;
        });
        refs.slice().sort((a, b) => a.v - b.v).forEach((r, i) => {
          const yy = y0 + i * rh + rh / 2;
          s("text", { x: 0, y: yy + 4 }, g).textContent = r.l;
          s("circle", { cx: xs(r.v), cy: yy, r: 4.5, fill: C[0] }, g);
          s("text", { x: xs(r.v) + 9, y: yy + 4, class: "t-petit" }, g).textContent = fmt(r.v, 1);
        });
        const xc = xs(Math.max(85, Math.min(105, rc)));
        s("line", { x1: xc, x2: xc, y1: y0 - 2, y2: y0 + refs.length * rh, stroke: rc > 100 ? "#e58a72" : "#f4f1ea", "stroke-width": 2, class: "anim" }, g);
        s("text", { x: xc, y: y0 - 8, "text-anchor": xc > L - 90 ? "end" : "middle", class: "t-fort" }, g).textContent = "Votre ratio " + fmt(rc, 1);
        out.innerHTML = `<div>Ratio combiné<strong class="${rc > 100 ? "ko" : ""}">${fmt(rc, 1)} %</strong></div>
          <div>Résultat technique pour 100 €<strong class="${tech < 0 ? "ko" : "ok"}">${tech > 0 ? "+" : ""}${fmt(tech, 1)} €</strong></div>
          <div>Avec le produit financier<strong class="${glob < 0 ? "ko" : "ok"}">${glob > 0 ? "+" : ""}${fmt(glob, 1)} €</strong></div>`;
      }
      AS.curseur(ctr, { label: "Sinistres / primes", min: 40, max: 115, pas: 0.5, valeur: et.sp, format: (v) => fmt(v, 1) + " %", auChange: (v) => { et.sp = v; dessiner(); } });
      AS.curseur(ctr, { label: "Frais / primes", min: 5, max: 40, pas: 0.5, valeur: et.fr, format: (v) => fmt(v, 1) + " %", auChange: (v) => { et.fr = v; dessiner(); } });
      AS.curseur(ctr, { label: "Produit financier (pédagogique)", min: 0, max: 10, pas: 0.5, valeur: et.fin, format: (v) => fmt(v, 1) + " €", auChange: (v) => { et.fin = v; dessiner(); } });
      dessiner();
    },
  });
})();
