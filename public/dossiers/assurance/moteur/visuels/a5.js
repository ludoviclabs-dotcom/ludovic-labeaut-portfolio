/* Article 5 : détenteurs, régimes de taux et évictions. */
(function () {
  "use strict";
  const { s, h, fmt, esc } = AS;
  const C = AS.couleurs;
  const an = (d) => { const [y, m, j] = String(d).split("-").map(Number); return y + ((m || 1) - 1) / 12 + ((j || 1) - 1) / 365; };

  /* 1. Taux de détention 1998-2021, en scrollytelling sobre */
  AS.enregistrer("a5-detention-serie", {
    titre: "Taux de détention de l'assurance-vie, 1998-2021",
    nature: "donnee",
    lede: "Part des ménages détenant au moins un contrat d'assurance-vie, enquêtes Patrimoine de l'INSEE. Faites défiler : le graphique suit le texte.",
    rendu(corps, f) {
      const se = f.serie("fr.menages.detention_av_serie");
      const pts = Object.entries(se.points).map(([a, v]) => ({ a: +a, v }));
      const etapes = [
        { i: 0, t: `En ${pts[0].a}, ${fmt(pts[0].v)} % des ménages détiennent une assurance-vie.` },
        { i: 1, t: `Le début des années 2000 marque un recul : ${fmt(pts[1].v)} % en ${pts[1].a}.` },
        { i: 2, t: `La diffusion reprend ensuite, à ${fmt(pts[2].v)} % en ${pts[2].a}.` },
        { i: pts.length - 1, t: `Elle progresse sans interruption depuis : ${fmt(pts[pts.length - 1].v)} % des ménages en ${pts[pts.length - 1].a}, le placement financier le plus répandu après les livrets.` },
      ];
      const sc = h("div", { classe: "as-scrolly" }, corps);
      const gr = h("div", { classe: "as-scrolly__graph" }, sc);
      const et = h("div", { classe: "as-scrolly__etapes" }, sc);
      const L = f.largeur >= 960 ? Math.round(f.largeur * 0.6) : f.largeur, H = f.etroit ? 230 : 280, ml = 34;
      const svg = AS.svg(gr, L, H, "Courbe du taux de détention de l'assurance-vie");
      const bulle = AS.bulle(gr);
      const x = AS.lin(1997, 2022, ml, L - 16), y = AS.lin(20, 45, H - 24, 14);
      [20, 25, 30, 35, 40, 45].forEach((v) => {
        s("line", { x1: ml, x2: L - 16, y1: y(v), y2: y(v), stroke: "rgba(244,241,234,.08)" }, svg);
        s("text", { x: ml - 6, y: y(v) + 4, "text-anchor": "end", class: "t-petit" }, svg).textContent = v;
      });
      s("text", { x: 0, y: 8, class: "t-petit" }, svg).textContent = "% des ménages";
      pts.forEach((p) => s("text", { x: x(p.a), y: H - 6, "text-anchor": "middle", class: "t-petit" }, svg).textContent = p.a);
      const ligne = s("path", { fill: "none", stroke: C[0], "stroke-width": 2.5 }, svg);
      const ronds = pts.map((p, i) => {
        const c = s("circle", { cx: x(p.a), cy: y(p.v), r: 5, fill: C[0] }, svg);
        AS.survol(c, bulle, `<b>${p.a}</b><br>${fmt(p.v)} % des ménages`, () => AS.ficheKpi("fr.menages.detention_av_serie@" + p.a));
        return c;
      });
      const etiq = s("text", { class: "t-fort", "text-anchor": "middle" }, svg);
      const dessiner = (k) => {
        const n = etapes[k].i;
        ligne.setAttribute("d", "M" + pts.slice(0, n + 1).map((p) => x(p.a) + "," + y(p.v)).join(" L"));
        ronds.forEach((c, i) => { c.setAttribute("opacity", i <= n ? 1 : 0.2); c.setAttribute("r", i === n ? 7 : 4.5); });
        etiq.setAttribute("x", x(pts[n].a)); etiq.setAttribute("y", y(pts[n].v) - 14);
        etiq.textContent = fmt(pts[n].v) + " %";
      };
      const els = etapes.map((e) => { const d = h("div", { classe: "as-scrolly__etape" }, et); h("div", { texte: e.t }, d); return d; });
      if (AS.reduit()) { els.forEach((e) => e.setAttribute("data-actif", "")); dessiner(etapes.length - 1); }
      else { dessiner(0); AS.scrolly(els, dessiner); }
      if (AS.reduit()) els.forEach((e) => (e.style.minHeight = "auto"));
    },
  });

  /* 2. Qui détient : âge, PCS, type de ménage */
  AS.enregistrer("a5-detention-filtrable", {
    titre: "Qui détient une assurance-vie : âge, catégorie sociale, type de ménage",
    nature: "donnee",
    lede: "Part des ménages détenteurs selon la personne de référence, début 2021. Filtrez par critère et par produit ; le trait vertical marque la moyenne de l'ensemble des ménages.",
    rendu(corps, f) {
      const et = f.etat;
      et.axe = et.axe || "age"; et.prod = et.prod || "av"; et.tri = et.tri || "source";
      const re = () => { corps.innerHTML = ""; AS.visuels["a5-detention-filtrable"].rendu(corps, f); };
      const cmd = h("div", { classe: "as-cmd" }, corps);
      AS.segment(cmd, "Critère", [{ v: "age", l: "Âge" }, { v: "pcs", l: "Catégorie sociale" }, { v: "menage", l: "Type de ménage" }], et.axe, (v) => { et.axe = v; re(); });
      AS.segment(cmd, "Produit", [{ v: "av", l: "Assurance-vie" }, { v: "er", l: "Épargne retraite" }, { v: "les2", l: "Les deux" }], et.prod, (v) => { et.prod = v; re(); });
      AS.segment(cmd, "Tri", [{ v: "source", l: "Ordre de la source" }, { v: "desc", l: "Décroissant" }], et.tri, (v) => { et.tri = v; re(); });
      const sAV = f.serie("fr.menages.detention_av_" + et.axe), sER = f.serie("fr.menages.detention_er_" + et.axe);
      let cats = Object.keys(sAV.points).map((k) => ({ k, av: sAV.points[k], er: sER.points[k] }));
      if (et.tri === "desc") cats.sort((a, b) => (et.prod === "er" ? b.er - a.er : b.av - a.av));
      const prods = et.prod === "les2" ? ["av", "er"] : [et.prod];
      const moy = { av: f.v("fr.menages.detention_av"), er: f.v("fr.menages.detention_epargne_retraite") };
      const col = { av: C[0], er: C[2] }, nom = { av: "Assurance-vie", er: "Épargne retraite" };
      const lab = f.etroit ? 0 : 250, rh = prods.length * 16 + 12;
      const L = f.largeur, H = cats.length * (rh + (f.etroit ? 16 : 0)) + 30;
      const svg = AS.svg(corps, L, H, "Barres du taux de détention par catégorie");
      const bulle = AS.bulle(corps);
      const x = AS.lin(0, 70, lab, L - 40);
      [0, 20, 40, 60].forEach((v) => {
        s("line", { x1: x(v), x2: x(v), y1: 0, y2: H - 20, stroke: "rgba(244,241,234,.07)" }, svg);
        s("text", { x: x(v), y: H - 4, "text-anchor": "middle", class: "t-petit" }, svg).textContent = v + " %";
      });
      cats.forEach((c, i) => {
        const y0 = i * (rh + (f.etroit ? 16 : 0)) + (f.etroit ? 14 : 0);
        s("text", { x: f.etroit ? 0 : lab - 10, y: f.etroit ? y0 - 3 : y0 + rh / 2 + 2, "text-anchor": f.etroit ? "start" : "end" }, svg).textContent = c.k.charAt(0).toUpperCase() + c.k.slice(1);
        prods.forEach((p, j) => {
          const yy = y0 + 4 + j * 16;
          const r = s("rect", { x: x(0), y: yy, width: x(c[p]) - x(0), height: 13, fill: col[p], "fill-opacity": 0.88, class: "anim" }, svg);
          s("text", { x: x(c[p]) + 5, y: yy + 11, class: "t-petit", style: "fill:rgba(244,241,234,.8)" }, svg).textContent = fmt(c[p]);
          AS.survol(r, bulle, `<b>${esc(c.k)}</b><br>${nom[p]} : ${fmt(c[p])} % des ménages<br>Moyenne : ${fmt(moy[p])} %`, () => AS.ficheKpi(`fr.menages.detention_${p}_${et.axe}@${c.k}`));
        });
      });
      prods.forEach((p) => {
        s("line", { x1: x(moy[p]), x2: x(moy[p]), y1: 0, y2: H - 20, stroke: col[p], "stroke-dasharray": "3 3", "stroke-width": 1.5 }, svg);
      });
      const lg = h("div", { classe: "as-legende" }, corps);
      lg.innerHTML = prods.map((p) => `<span><i style="background:${col[p]}"></i>${nom[p]} · moyenne ${fmt(moy[p])} % (pointillé)</span>`).join("");
    },
  });

  /* 3. La frise 2000-2026 */
  AS.enregistrer("a5-frise-2000-2026", {
    titre: "Fonds en euros, taux à 10 ans, Livret A : la frise 2007-2025",
    nature: "mixte",
    lede: "Quatre régimes de taux. Choisissez une période pour zoomer ; survolez un point pour lire sa valeur, cliquez pour ouvrir sa fiche. Les séries de l'ACPR commencent en 2007.",
    notePied: "Taux de revalorisation : un rapport annuel de l'ACPR par point, cité dans la fiche de chaque point. Taux à 10 ans : valeurs citées par l'ACPR d'après la Banque de France ; 2017 et 2018 ne sont pas chiffrés dans ces rapports, la courbe est interrompue.",
    rendu(corps, f) {
      const et = f.etat;
      et.per = et.per || "tout";
      const reg = AS.ref.regimes_historiques_fr;
      const D0 = 2007;
      const bornes = { tout: [D0, 2026.6] };
      reg.forEach((r) => { const [a, b] = r.periode.split("-").map(Number); bornes[r.periode] = [Math.max(a, D0), b + 1]; });
      const cmd = h("div", { classe: "as-cmd" }, corps);
      AS.segment(cmd, "Période", [{ v: "tout", l: "2007-2025" }].concat(reg.map((r) => ({ v: r.periode, l: r.periode.replace(/^2000/, String(D0)) }))), et.per, (v) => { et.per = v; corps.innerHTML = ""; AS.visuels["a5-frise-2000-2026"].rendu(corps, f); });
      const [x0, x1] = bornes[et.per];
      const fe = f.serie("fr.vie.rendement_fonds_euros_serie"), oat = f.serie("fr.taux.oat10_serie"), la = f.serie("fr.epargne.livret_a_taux");
      const L = f.largeur, H = 330, ml = 34, mt = 44;
      const svg = AS.svg(corps, L, H, "Frise des taux 2007-2025 : taux de revalorisation des fonds en euros, taux à 10 ans et Livret A");
      const bulle = AS.bulle(corps);
      const clip = "cl-frise-" + Math.random().toString(36).slice(2, 7);
      s("rect", { x: ml, y: 0, width: L - ml - 8, height: H }, s("clipPath", { id: clip }, s("defs", {}, svg)));
      const x = AS.lin(x0, x1, ml, L - 8), y = AS.lin(-0.5, 4.6, H - 26, mt);
      const gc = s("g", { "clip-path": `url(#${clip})` }, svg);
      reg.forEach((r, i) => {
        const [a, b] = r.periode.split("-").map(Number);
        const band = s("rect", { x: x(a), y: mt - 4, width: x(b + 1) - x(a), height: H - 26 - mt + 4, fill: i % 2 ? "rgba(244,241,234,.035)" : "rgba(226,194,125,.05)" }, gc);
        AS.survol(band, bulle, `<b>${esc(r.periode)} · ${esc(r.nom)}</b>${r.faits ? "<br>" + r.faits.map(esc).join("<br>") : ""}`);
        const xm = (Math.max(x(a), ml) + Math.min(x(b + 1), L - 8)) / 2;
        if (x(b + 1) > ml && x(a) < L - 8) {
          const t = s("text", { x: xm, y: 14, "text-anchor": "middle", class: "t-petit", style: "fill:#e2c27d" }, svg);
          const per = r.periode.replace(/^2000/, String(D0));
          t.textContent = f.etroit || (Math.min(x(b + 1), L - 8) - Math.max(x(a), ml) < 170) ? per : per + " · " + r.nom;
        }
      });
      [0, 1, 2, 3, 4].forEach((v) => {
        s("line", { x1: ml, x2: L - 8, y1: y(v), y2: y(v), stroke: v === 0 ? "rgba(244,241,234,.3)" : "rgba(244,241,234,.07)" }, svg);
        s("text", { x: ml - 6, y: y(v) + 4, "text-anchor": "end", class: "t-petit" }, svg).textContent = v;
      });
      s("text", { x: 0, y: mt - 10, class: "t-petit" }, svg).textContent = "%";
      const pas = x1 - x0 > 12 ? 5 : x1 - x0 > 6 ? 2 : 1;
      for (let a = Math.ceil(x0 / pas) * pas; a <= x1; a += pas) s("text", { x: x(a), y: H - 8, "text-anchor": x(a) > L - 24 ? "end" : "middle", class: "t-petit" }, svg).textContent = a;
      // Courbe interrompue là où la source ne publie pas de valeur (null).
      const courbe = (pts, col, nom, base) => {
        let d = "", lever = true;
        pts.forEach((p) => { if (p[1] === null) { lever = true; return; } d += (lever ? "M" : "L") + x(p[0]) + "," + y(p[1]) + " "; lever = false; });
        s("path", { d, fill: "none", stroke: col, "stroke-width": 2.2 }, gc);
        pts.filter((p) => p[1] !== null).forEach((p) => {
          const c = s("circle", { cx: x(p[0]), cy: y(p[1]), r: 3.5, fill: col }, gc);
          AS.survol(c, bulle, `<b>${esc(nom)}</b><br>${esc(p[2])} : ${fmt(p[1])} %`, () => AS.ficheKpi(base + "@" + p[2]));
        });
      };
      courbe(Object.entries(oat.points).map(([a, v]) => [+a + 0.5, v, a]), C[3], "Taux de l'emprunt d'État à 10 ans", "fr.taux.oat10_serie");
      courbe(Object.entries(fe.points).map(([a, v]) => [+a + 0.5, v, a]), C[0], "Taux de revalorisation moyen des fonds en euros", "fr.vie.rendement_fonds_euros_serie");
      // Livret A : escalier à partir du premier changement connu
      const lp = Object.entries(la.points).map(([d, v]) => [an(d), v, d]);
      let d = "";
      lp.forEach((p, i) => { const xe = i < lp.length - 1 ? lp[i + 1][0] : 2026.6; d += `${i ? "L" : "M"}${x(p[0])},${y(p[1])} L${x(xe)},${y(p[1])} `; });
      s("path", { d, fill: "none", stroke: C[2], "stroke-width": 2.2 }, gc);
      lp.forEach((p) => { const c = s("circle", { cx: x(p[0]), cy: y(p[1]), r: 3.5, fill: C[2] }, gc); AS.survol(c, bulle, `<b>Livret A</b><br>à compter du ${fmt(p[2])} : ${fmt(p[1])} %`, () => AS.ficheKpi("fr.epargne.livret_a_taux@" + p[2])); });
      const lg = h("div", { classe: "as-legende" }, corps);
      lg.innerHTML = `<span><i style="background:${C[0]}"></i>Taux de revalorisation moyen des fonds en euros (ACPR)</span><span><i style="background:${C[3]}"></i>Emprunt d'État à 10 ans, moyenne annuelle</span><span><i style="background:${C[2]}"></i>Livret A (changements depuis février 2023)</span>`;
      // collecte nette
      const out = h("div", { classe: "as-sortie" }, corps);
      out.innerHTML = `<div>Supports en euros, 2023<strong>${f.chiffre("fr.vie.collecte_nette_euros_2023", { unite: "Md€" })}</strong>collecte nette, au creux du cycle</div>
        <div>Collecte nette 2024<strong>${f.chiffre("fr.vie.collecte_nette_2024", { unite: "Md€" })}</strong>dont euros ${f.chiffre("fr.vie.collecte_nette_euros_2024", { unite: "Md€" })}</div>
        <div>Collecte nette 2025<strong>${f.chiffre("fr.vie.collecte_nette_acpr", { unite: "Md€" })}</strong>dont euros ${f.chiffre("fr.vie.collecte_nette_euros", { unite: "Md€" })}</div>
        <div>Premier trimestre 2026<strong>${f.chiffre("fr.vie.collecte_nette_t1_2026", { unite: "Md€" })}</strong>tous supports</div>`;
    },
  });

  /* 4. Trois modèles de retraite */
  AS.enregistrer("a5-comparateur-retraite", {
    titre: "Trois modèles de retraite : France, Allemagne, Pays-Bas",
    nature: "mixte",
    lede: "Où se loge l'épargne retraite dans chaque pays, et qui en porte le risque. Sélectionnez un pays.",
    rendu(corps, f) {
      const et = f.etat;
      et.p = et.p || "tous";
      const pays = [
        { k: "fr", n: "France", base: "Régimes publics et complémentaires obligatoires par répartition.", pro: "Plans d'épargne retraite d'entreprise et retraite supplémentaire, facultatifs.", ind: "Assurance-vie et PER individuel : le cœur de l'épargne longue.", risque: "L'épargnant arbitre entre fonds en euros garanti et unités de compte.", chiffres: [["fr.retraite.per_provisions", "provisions des PER assurantiels"], ["fr.menages.detention_epargne_retraite", "des ménages détiennent une épargne retraite"]] },
        { k: "de", n: "Allemagne", base: "Assurance retraite légale par répartition.", pro: "Retraite d'entreprise, encouragée fiscalement.", ind: "Assurance-vie à taux garanti et épargne retraite subventionnée (Riester).", risque: "L'assureur, qui garantit un taux sur toute la durée du contrat ; la ZZR a absorbé le coût des garanties anciennes.", chiffres: [["de.marche.cotisations_vie_2024", "de cotisations vie en 2024"], ["de.pkv.alterungsrueckstellungen", "de provisions de vieillissement en santé privée"]] },
        { k: "nl", n: "Pays-Bas", base: "Pension de base forfaitaire, financée par l'impôt et les cotisations.", pro: "Fonds de pension collectifs, quasi obligatoires par branche : l'essentiel de l'épargne retraite.", ind: "Rôle secondaire de l'assurance-vie individuelle.", risque: "Hier le fonds (prestations définies), demain le participant (cotisations définies, comptes individualisés).", chiffres: [["nl.pensions.wtp_fonds_convertis_2026q3", "fonds passés au nouveau système au 30 septembre 2026"], ["nl.pensions.wtp_echeance", "échéance de la transition"]] },
      ];
      const lignes = [["base", "Socle public"], ["pro", "Pilier professionnel"], ["ind", "Épargne individuelle"], ["risque", "Qui porte le risque"]];
      const cmd = h("div", { classe: "as-cmd" }, corps);
      AS.segment(cmd, "Pays", [{ v: "tous", l: "Les trois" }].concat(pays.map((p) => ({ v: p.k, l: p.n }))), et.p, (v) => { et.p = v; maj(); });
      const w = h("div", { classe: "as-defile" }, corps);
      const t = h("table", { classe: "as-table", style: "min-width:620px" }, w);
      t.innerHTML = `<thead><tr><th></th>${pays.map((p) => `<th data-p="${p.k}">${esc(p.n)}</th>`).join("")}</tr></thead><tbody>${lignes.map(([k, l]) => `<tr><th scope="row" style="text-transform:none;letter-spacing:0;font-size:.8rem">${esc(l)}</th>${pays.map((p) => `<td data-p="${p.k}">${esc(p[k])}</td>`).join("")}</tr>`).join("")}<tr><th scope="row" style="text-transform:none;letter-spacing:0;font-size:.8rem">Repères chiffrés</th>${pays.map((p) => `<td data-p="${p.k}">${p.chiffres.map(([c, l]) => `${f.chiffre(c)} ${esc(l)}`).join("<br>")}</td>`).join("")}</tr></tbody>`;
      const maj = () => t.querySelectorAll("[data-p]").forEach((c) => { const on = et.p === "tous" || c.getAttribute("data-p") === et.p; c.style.opacity = on ? 1 : 0.25; });
      maj();
    },
  });
})();
