/* Article 2 : acteurs et distribution. */
(function () {
  "use strict";
  const { s, h, fmt, esc } = AS;
  const C = AS.couleurs;

  /* Barre empilée horizontale générique : parts [{l, v, col, cle?, calc?}] */
  function barre(corps, f, titre, parts, o) {
    o = o || {};
    const L = f.largeur, bh = 30, H = bh + 46;
    const svg = AS.svg(corps, L, H, titre);
    const bulle = o.bulle || AS.bulle(corps);
    s("text", { x: 0, y: 12, class: "t-fort" }, svg).textContent = titre;
    const tot = parts.reduce((a, p) => a + p.v, 0);
    const x = AS.lin(0, o.total || tot, 0, L - 2);
    let c = 0;
    parts.forEach((p) => {
      const w = Math.max(0, x(c + p.v) - x(c) - 1.5);
      const r = s("rect", { x: x(c), y: 20, width: w, height: bh, fill: p.col, "fill-opacity": p.hachure ? 0.25 : 0.88, stroke: p.hachure ? p.col : null, "stroke-dasharray": p.hachure ? "4 3" : null }, svg);
      AS.survol(r, bulle, `<b>${esc(p.l)}</b><br>${fmt(p.v, o.dec)}${o.u || " %"}${p.calc ? ' <span class="as-peda">(calculé)</span>' : ""}`, p.cle ? () => AS.ficheKpi(p.cle) : null);
      if (w > 70) s("text", { x: x(c) + 6, y: 20 + bh / 2 + 4, style: `fill:${p.hachure ? "#f4f1ea" : "#16130b"};font-size:11.5px;pointer-events:none` }, svg).textContent = ((p.l.length + 6) * 6.6 + 12 < w ? p.l + " " : "") + fmt(p.v, o.dec) + (o.u || " %");
      c += p.v;
    });
    const lg = h("div", { classe: "as-legende" }, corps);
    lg.innerHTML = parts.map((p) => `<span><i style="background:${p.col}"></i>${esc(p.l)} ${fmt(p.v, o.dec)}${o.u || " %"}${p.calc ? ' <span class="as-peda">(calculé)</span>' : ""}</span>`).join("");
    return bulle;
  }
  AS.barreEmpilee = barre;

  /* 1. Trois codes, trois gouvernances */
  AS.enregistrer("a2-familles-juridiques", {
    titre: "Trois codes, trois gouvernances",
    nature: "mixte",
    genre: "schéma comparatif",
    lede: "Nombre d'organismes agréés ou dispensés relevant de chaque code fin 2025, puis leur architecture en quatre strates. Survolez une strate pour comparer les trois régimes ligne à ligne ; sélectionnez un code pour l'isoler.",
    rendu(corps, f) {
      const et = f.etat;
      const fam = [
        { cle: "fr.organismes.code_assurances", n: "Code des assurances", court: "Assurances", qui: `${f.terme("sa", "Sociétés anonymes")} et ${f.terme("sam", "sociétés d'assurance mutuelles")}`, col: C[0] },
        { cle: "fr.organismes.code_mutualite", n: "Code de la mutualité", court: "Mutualité", qui: `${f.terme("mutuelle-livre-ii", "Mutuelles et unions")} (livre II)`, col: C[2] },
        { cle: "fr.organismes.institutions_prevoyance", n: "Code de la sécurité sociale", court: "Sécurité sociale", qui: f.terme("ip", "Institutions de prévoyance"), col: C[3] },
      ];
      // Quatre strates, mêmes questions posées aux trois régimes
      const strates = [
        { n: "Détenteurs et membres", t: [
          "Actionnaires pour les sociétés anonymes ; sociétaires, à la fois assurés et propriétaires, pour les mutuelles d'assurance.",
          "Adhérents : membres participants, qui bénéficient des garanties, et membres honoraires. Aucun actionnaire.",
          "Membres adhérents, les employeurs, et membres participants, les salariés couverts. Aucun actionnaire.",
        ] },
        { n: "Organe de gouvernance", t: [
          "Conseil d'administration, ou directoire et conseil de surveillance ; les administrateurs sont élus par l'assemblée générale des actionnaires ou des sociétaires.",
          "Assemblée générale des adhérents ou de leurs délégués, qui élit le conseil d'administration : un membre, une voix.",
          "Gestion paritaire : conseil d'administration composé à parts égales de représentants des employeurs et des salariés.",
        ] },
        { n: "Statut du capital", t: [
          "Capital social rémunéré par des dividendes pour les sociétés anonymes ; pas de capital social pour les mutuelles d'assurance.",
          "Organisme à but non lucratif, sans capital social : les excédents restent dans la mutuelle, au service des adhérents.",
          "Personne morale de droit privé à but non lucratif, sans capital social ni dividende.",
        ] },
        { n: "Partage du risque", t: [
          "Mutualisation entre assurés sur toutes les branches : vie, IARD, santé, réassurance. Les grands groupes et les bancassureurs y sont regroupés.",
          "Solidarité entre adhérents, surtout en complémentaire santé individuelle et pour une part de la prévoyance.",
          "Mutualisation au sein d'une entreprise ou d'une branche, par des contrats collectifs : prévoyance, santé, retraite supplémentaire.",
        ] },
      ];
      const tot = f.v("fr.organismes.total");
      fam.forEach((x) => (x.v = f.v(x.cle)));

      // 1. Barre des effectifs (données sourcées)
      const L = f.largeur, H = 64;
      const svg = AS.svg(corps, L, H, "Répartition des organismes par code");
      const bulle = AS.bulle(corps);
      const xs = AS.lin(0, tot, 0, L - 2);
      let c = 0;
      fam.forEach((x, i) => {
        const w = xs(c + x.v) - xs(c) - 2;
        const r = s("rect", { x: xs(c), y: 6, width: Math.max(2, w), height: 30, fill: x.col, "fill-opacity": 0.9, "data-col": i }, svg);
        AS.survol(r, bulle, `<b>${esc(x.n)}</b><br>${fmt(x.v)} organismes sur ${fmt(tot)}`, () => choisir(i));
        if (w > 40) s("text", { x: xs(c) + 6, y: 25, style: "fill:#16130b;font-size:12px;pointer-events:none" }, svg).textContent = fmt(x.v);
        c += x.v;
      });
      s("text", { x: 0, y: 56, class: "t-petit" }, svg).textContent = `Total : ${fmt(tot)} organismes`;

      // 2. Architecture : trois colonnes alignées, quatre strates
      const grille = h("div", { classe: "as-strates", role: "table", "aria-label": "Architecture comparée des trois codes" }, corps);
      const tete = h("div", { classe: "as-strate as-strate--tete", role: "row" }, grille);
      h("div", { classe: "as-strate__nom", role: "columnheader", html: '<span class="as-mono">Strate</span>' }, tete);
      fam.forEach((x, i) => {
        const d = h("div", { classe: "as-strate__cel", role: "columnheader", "data-col": i, style: `--c:${x.col}` }, tete);
        d.innerHTML = `<button type="button" class="as-strate__code" aria-pressed="false">${esc(x.n)}</button>
          <span class="as-strate__compte">${f.chiffre(x.cle, { unite: "organismes" })}</span>
          <span class="as-strate__qui">${x.qui}</span>`;
        d.querySelector(".as-strate__code").addEventListener("click", () => choisir(i));
      });
      strates.forEach((st, k) => {
        const ligne = h("div", { classe: "as-strate", role: "row", tabindex: "0", "aria-label": st.n }, grille);
        h("div", { classe: "as-strate__nom", role: "rowheader", html: `<span class="as-mono">${String(k + 1).padStart(2, "0")}</span> ${esc(st.n)}` }, ligne);
        fam.forEach((x, i) => {
          const d = h("div", { classe: "as-strate__cel", role: "cell", "data-col": i, style: `--c:${x.col}` }, ligne);
          d.innerHTML = `<span class="as-strate__prefixe">${esc(x.court)}</span>${esc(st.t[i])}`;
        });
        const allumer = () => { grille.setAttribute("data-survol", ""); ligne.setAttribute("data-actif", ""); };
        const eteindre = () => { grille.removeAttribute("data-survol"); ligne.removeAttribute("data-actif"); };
        ligne.addEventListener("mouseenter", allumer);
        ligne.addEventListener("mouseleave", eteindre);
        ligne.addEventListener("focus", allumer);
        ligne.addEventListener("blur", eteindre);
      });
      function choisir(i) {
        et.sel = et.sel === i ? undefined : i;
        grille.querySelectorAll("[data-col]").forEach((d) => (et.sel === undefined || et.sel === +d.getAttribute("data-col") ? d.removeAttribute("data-eteint") : d.setAttribute("data-eteint", "")));
        grille.querySelectorAll(".as-strate__code").forEach((b, j) => b.setAttribute("aria-pressed", String(et.sel === j)));
        svg.querySelectorAll("rect").forEach((r, j) => r.setAttribute("fill-opacity", et.sel === undefined || et.sel === j ? 0.9 : 0.25));
      }
      h("p", { classe: "as-note", texte: "Les trois familles sont contrôlées par le même superviseur, l'ACPR, et soumises à Solvabilité II au-delà des seuils de taille." }, corps);
      if (et.sel !== undefined) { const k = et.sel; et.sel = undefined; choisir(k); }
    },
  });

  /* 2. Qui détient quel marché */
  AS.enregistrer("a2-parts-par-famille", {
    titre: "Qui détient quel marché",
    nature: "mixte",
    genre: "barres",
    lede: "Trois marchés, trois structures. Les parts proviennent de sources différentes ; elles ne s'additionnent pas d'un onglet à l'autre.",
    rendu(corps, f) {
      const et = f.etat;
      et.m = et.m || "sante";
      const cmd = h("div", { classe: "as-cmd" }, corps);
      AS.segment(cmd, "Marché", [{ v: "sante", l: "Santé et prévoyance" }, { v: "vie", l: "Assurance-vie" }, { v: "iard", l: "IARD" }], et.m, (v) => { et.m = v; corps.innerHTML = ""; AS.visuels["a2-parts-par-famille"].rendu(corps, f); });
      if (et.m === "sante") {
        const b = barre(corps, f, "Part des cotisations santé et prévoyance, par famille", [
          { l: "Entreprises d'assurance", v: f.v("fr.sante_prevoyance.part_ea"), col: C[0], cle: "fr.sante_prevoyance.part_ea" },
          { l: "Mutuelles", v: f.v("fr.sante_prevoyance.part_mutuelles"), col: C[2], cle: "fr.sante_prevoyance.part_mutuelles" },
          { l: "Institutions de prévoyance", v: f.v("fr.sante_prevoyance.part_ip"), col: C[3], cle: "fr.sante_prevoyance.part_ip" },
        ]);
        const col = f.v("fr.sante_prevoyance.part_collectif");
        barre(corps, f, "Part des cotisations par type de contrat", [
          { l: "Contrats collectifs", v: col, col: C[4], cle: "fr.sante_prevoyance.part_collectif" },
          { l: "Contrats individuels", v: 100 - col, col: C[7], calc: true },
        ], { bulle: b });
        h("p", { classe: "as-note", html: `Cotisations 2025 : ${f.chiffre("fr.sante.cotisations")} en complémentaire santé et ${f.chiffre("fr.prevoyance.cotisations")} en prévoyance, tous organismes confondus.` }, corps);
      } else if (et.m === "vie") {
        const tot = f.v("fr.vie.collecte_nette_acpr"), ba = f.v("fr.vie.collecte_nette_bancassureurs");
        barre(corps, f, "Collecte nette 2025 des contrats rachetables (Md€)", [
          { l: "Bancassureurs", v: ba, col: C[0], cle: "fr.vie.collecte_nette_bancassureurs" },
          { l: "Autres organismes", v: Math.round((tot - ba) * 10) / 10, col: C[7], calc: true },
        ], { u: " Md€", dec: 1 });
        h("p", { classe: "as-note", html: `Les bancassureurs réalisent ${fmt((ba / tot) * 100, 0)} % <span class="as-peda">(calculé)</span> de la collecte nette de ${f.chiffre("fr.vie.collecte_nette_acpr")}. Leur réseau d'agences bancaires leur donne un accès direct à l'épargne des ménages.` }, corps);
      } else {
        const t10 = f.v("fr.marche.concentration_top10_nonvie");
        barre(corps, f, "Part des primes non-vie des dix premiers assureurs", [
          { l: "Dix premiers assureurs", v: t10, col: C[1], cle: "fr.marche.concentration_top10_nonvie" },
          { l: "Autres organismes", v: 100 - t10, col: C[7], calc: true },
        ]);
        h("p", { classe: "as-note", html: `Un marché peu concentré, partagé entre grandes mutuelles sans intermédiaires, groupes internationaux et bancassureurs. Cotisations IARD 2025 : ${f.chiffre("fr.marche.cotisations_iard")}.` }, corps);
      }
    },
  });

  /* 3. Où va une prime de 100 euros */
  AS.enregistrer("a2-chaine-valeur-prime", {
    titre: "Où va une prime de 100 euros, et qui la collecte",
    nature: "mixte",
    genre: "chaîne de valeur",
    lede: "En haut, la structure moyenne d'une prime non-vie en 2024, déduite des ratios publiés par l'ACPR. En bas, la part des bancassureurs dans les primes d'assurance-vie en 2025 : c'est la seule répartition par réseau publiée par les sources retenues.",
    notePied: "Frais : ratio combiné 2024 moins ratio sinistres à primes 2024. Marge technique : 100 moins ratio combiné 2024. Autres organismes : 100 moins la part des bancassureurs. La ventilation des frais entre acquisition et gestion, et par canal de distribution, n'est pas publiée par les sources retenues : elle n'est pas représentée.",
    rendu(corps, f) {
      const sp = f.v("fr.nonvie.sp_2024"), rc = f.v("fr.nonvie.ratio_combine_2024");
      const bulle = barre(corps, f, "100 € de primes non-vie, marché français 2024 (€)", [
        { l: "Sinistres", v: sp, col: C[1], cle: "fr.nonvie.sp_2024" },
        { l: "Frais d'acquisition et de gestion", v: rc - sp, col: C[3], calc: true },
        { l: "Marge technique", v: 100 - rc, col: "#7cc4a0", calc: true },
      ], { u: " €", dec: 0 });
      const pe = f.v("fr.vie.part_bancassureurs_primes_euros"), pu = f.v("fr.vie.part_bancassureurs_primes_uc");
      h("div", { style: "height:1.4rem" }, corps);
      barre(corps, f, "Primes d'assurance-vie sur supports en euros, 2025 (%)", [
        { l: "Bancassureurs", v: pe, col: C[0], cle: "fr.vie.part_bancassureurs_primes_euros" },
        { l: "Autres organismes", v: 100 - pe, col: C[4], calc: true },
      ], { dec: 0, bulle });
      h("div", { style: "height:0.8rem" }, corps);
      barre(corps, f, "Primes d'assurance-vie sur supports en unités de compte, 2025 (%)", [
        { l: "Bancassureurs", v: pu, col: C[0], cle: "fr.vie.part_bancassureurs_primes_uc" },
        { l: "Autres organismes", v: 100 - pu, col: C[4], calc: true },
      ], { dec: 0, bulle });
      h("p", { classe: "as-note", html: `Contrats rachetables. Les bancassureurs sont des organismes d'assurance filiales de groupes bancaires : ils distribuent l'essentiel de leurs contrats par le réseau d'agences de leur maison mère. Les autres organismes distribuent par les autres réseaux : agents généraux, courtiers, réseaux salariés, vente directe.` }, corps);
    },
  });
})();
