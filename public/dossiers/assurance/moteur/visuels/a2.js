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
    lede: "Nombre d'organismes agréés ou dispensés relevant de chaque code fin 2025. Survolez ou sélectionnez une famille pour en lire la gouvernance.",
    rendu(corps, f) {
      const et = f.etat;
      const fam = [
        { cle: "fr.organismes.code_assurances", n: "Code des assurances", qui: "Sociétés anonymes et sociétés d'assurance mutuelles", gouv: "Actionnaires pour les sociétés anonymes ; sociétaires, à la fois assurés et propriétaires, pour les mutuelles d'assurance.", marche: "Toutes les branches : vie, IARD, santé, réassurance. Les grands groupes et les bancassureurs y sont regroupés.", col: C[0] },
        { cle: "fr.organismes.code_mutualite", n: "Code de la mutualité", qui: "Mutuelles et unions (livre II)", gouv: "Organismes à but non lucratif, gouvernés par leurs adhérents réunis en assemblée générale.", marche: "Surtout la complémentaire santé individuelle, et une part de la prévoyance.", col: C[2] },
        { cle: "fr.organismes.institutions_prevoyance", n: "Code de la sécurité sociale", qui: "Institutions de prévoyance", gouv: "Gestion paritaire : représentants des employeurs et des salariés à parts égales.", marche: "Contrats collectifs d'entreprise ou de branche : prévoyance, santé, retraite supplémentaire.", col: C[3] },
      ];
      const tot = f.v("fr.organismes.total");
      fam.forEach((x) => (x.v = f.v(x.cle)));
      const L = f.largeur, H = 64;
      const svg = AS.svg(corps, L, H, "Répartition des organismes par code");
      const bulle = AS.bulle(corps);
      const xs = AS.lin(0, tot, 0, L - 2);
      let c = 0;
      const cols = h("div", { classe: "as-cols" });
      const choisir = (i) => {
        et.sel = et.sel === i ? undefined : i;
        cols.querySelectorAll(":scope > div").forEach((d, j) => (et.sel === undefined || et.sel === j ? d.removeAttribute("data-eteint") : d.setAttribute("data-eteint", "")));
        svg.querySelectorAll("rect").forEach((r, j) => r.setAttribute("fill-opacity", et.sel === undefined || et.sel === j ? 0.9 : 0.25));
      };
      fam.forEach((x, i) => {
        const w = xs(c + x.v) - xs(c) - 2;
        const r = s("rect", { x: xs(c), y: 6, width: Math.max(2, w), height: 30, fill: x.col, "fill-opacity": 0.9 }, svg);
        AS.survol(r, bulle, `<b>${esc(x.n)}</b><br>${fmt(x.v)} organismes sur ${fmt(tot)}`, () => choisir(i));
        if (w > 40) s("text", { x: xs(c) + 6, y: 25, style: "fill:#16130b;font-size:12px;pointer-events:none" }, svg).textContent = fmt(x.v);
        c += x.v;
      });
      s("text", { x: 0, y: 56, class: "t-petit" }, svg).textContent = `Total : ${fmt(tot)} organismes`;
      corps.appendChild(cols);
      fam.forEach((x, i) => {
        const d = h("div", {}, cols);
        d.innerHTML = `<h4 style="border-top:3px solid ${x.col};padding-top:.5rem">${esc(x.n)}</h4>
          <p style="font-size:1.6rem;font-family:var(--as-serif);color:var(--as-ink);margin:.1rem 0">${f.chiffre(x.cle, { unite: "organismes" })}</p>
          <p><b style="color:var(--as-ink);font-weight:500">${esc(x.qui)}</b></p>
          <p><span style="color:var(--as-ink-3)">Gouvernance.</span> ${esc(x.gouv)}</p>
          <p><span style="color:var(--as-ink-3)">Marché.</span> ${esc(x.marche)}</p>`;
        d.addEventListener("mouseenter", () => d.style.background = "rgba(244,241,234,.02)");
        d.addEventListener("mouseleave", () => d.style.background = "");
      });
      h("p", { classe: "as-note", texte: "Les trois familles sont contrôlées par le même superviseur, l'ACPR, et soumises à Solvabilité II au-delà des seuils de taille." }, corps);
      if (et.sel !== undefined) { const k = et.sel; et.sel = undefined; choisir(k); }
    },
  });

  /* 2. Qui détient quel marché */
  AS.enregistrer("a2-parts-par-famille", {
    titre: "Qui détient quel marché",
    nature: "mixte",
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
    titre: "Où va une prime de 100 euros",
    nature: "mixte",
    lede: "Structure moyenne d'une prime non-vie en 2024. La ventilation des frais entre acquisition et gestion, et son niveau par canal de distribution, ne sont pas encore sourcés : le schéma n'affiche que leur nature.",
    notePied: "Frais : ratio combiné 2024 moins ratio sinistres à primes 2024. Marge technique : 100 moins ratio combiné 2024.",
    rendu(corps, f) {
      const et = f.etat;
      et.canal = et.canal === undefined ? 0 : et.canal;
      const sp = f.v("fr.nonvie.sp_2024"), rc = f.v("fr.nonvie.ratio_combine_2024");
      barre(corps, f, "100 € de primes non-vie, marché français 2024 (€)", [
        { l: "Sinistres", v: sp, col: C[1], cle: "fr.nonvie.sp_2024" },
        { l: "Frais d'acquisition et de gestion", v: rc - sp, col: C[3], calc: true, hachure: true },
        { l: "Marge technique", v: 100 - rc, col: "#7cc4a0", calc: true },
      ], { u: " €", dec: 0 });
      const canaux = [
        { n: "Agents généraux", r: "Mandataires exclusifs d'un assureur, rémunérés à la commission sur les primes.", c: "Commission versée à l'agent, comprise dans les frais d'acquisition." },
        { n: "Courtiers", r: "Intermédiaires indépendants qui mettent plusieurs assureurs en concurrence, surtout pour les entreprises.", c: "Commission de courtage, parfois honoraires ; part des frais d'acquisition." },
        { n: "Bancassurance", r: "Réseau d'agences d'une banque qui distribue les contrats de sa filiale d'assurance.", c: "Rémunération intragroupe du réseau bancaire ; coût d'acquisition mutualisé avec la banque." },
        { n: "Réseaux salariés et mutuelles sans intermédiaires", r: "Conseillers salariés, agences en propre, vente à distance.", c: "Coût de structure (salaires, agences) plutôt que commission." },
        { n: "En ligne et comparateurs", r: "Vente directe sur internet ou par l'intermédiaire de comparateurs, surtout en automobile et habitation.", c: "Dépenses de marketing et rémunération du comparateur par contrat apporté." },
      ];
      const pas = h("div", { classe: "as-pas", role: "group", "aria-label": "Canal de distribution" }, corps);
      const fiche = h("div", { classe: "as-sortie", "aria-live": "polite", style: "display:block" }, corps);
      const montrer = () => {
        const c = canaux[et.canal];
        fiche.innerHTML = `<p style="margin:0 0 .3rem;color:var(--as-ink);font-weight:500">${esc(c.n)}</p><p style="margin:0 0 .3rem;font-size:.86rem;color:var(--as-ink-2)">${esc(c.r)}</p><p style="margin:0;font-size:.86rem;color:var(--as-ink-2)"><span style="color:var(--as-ink-3)">Où se loge le coût.</span> ${esc(c.c)}</p><p style="margin:.4rem 0 0;font-size:.8rem">Part des frais d'acquisition pour ce canal <span class="as-av">à sourcer</span></p>`;
        pas.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === et.canal)));
      };
      canaux.forEach((c, i) => h("button", { type: "button", texte: c.n }, pas).addEventListener("click", () => { et.canal = i; montrer(); }));
      montrer();
    },
  });
})();
