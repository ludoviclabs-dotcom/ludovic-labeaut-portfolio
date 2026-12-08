/* Article 4 : régulation, Solvabilité II, RBC, IFRS 17. */
(function () {
  "use strict";
  const { s, h, fmt, esc } = AS;
  const C = AS.couleurs;

  /* 1. Qui supervise qui */
  AS.enregistrer("a4-cartographie-regulateurs", {
    titre: "Qui supervise qui : France, Allemagne, Pays-Bas, États-Unis",
    nature: "schema",
    genre: "cartographie",
    lede: "Quatre architectures. Sélectionnez un pays pour le mettre en avant.",
    rendu(corps, f) {
      const et = f.etat;
      et.p = et.p || "tous";
      const pays = [
        { k: "fr", n: "France", sup: "EIOPA (Union européenne)", pru: "ACPR, adossée à la Banque de France", com: "ACPR, avec un pôle commun avec l'AMF", coo: "Haut Conseil de stabilité financière pour le risque systémique" },
        { k: "de", n: "Allemagne", sup: "EIOPA (Union européenne)", pru: "BaFin", com: "BaFin", coo: "Supervision fédérale unique" },
        { k: "nl", n: "Pays-Bas", sup: "EIOPA (Union européenne)", pru: "DNB, banque centrale", com: "AFM, autorité des marchés", coo: "Modèle « twin peaks » : un superviseur prudentiel, un superviseur des pratiques" },
        { k: "us", n: "États-Unis", sup: "Pas de superviseur supranational", pru: "Commissaire aux assurances de chaque État", com: "Commissaire aux assurances de chaque État", coo: "NAIC pour les standards communs ; Federal Insurance Office (Trésor), sans pouvoir de supervision directe" },
      ];
      const lignes = [["sup", "Échelon supranational"], ["pru", "Contrôle prudentiel"], ["com", "Pratiques commerciales"], ["coo", "Coordination et vue d'ensemble"]];
      const cmd = h("div", { classe: "as-cmd" }, corps);
      AS.segment(cmd, "Pays", [{ v: "tous", l: "Tous" }].concat(pays.map((p) => ({ v: p.k, l: p.n }))), et.p, (v) => { et.p = v; maj(); });
      const w = h("div", { classe: "as-defile" }, corps);
      const t = h("table", { classe: "as-table", style: "min-width:640px" }, w);
      t.innerHTML = `<thead><tr><th></th>${pays.map((p) => `<th data-p="${p.k}">${esc(p.n)}</th>`).join("")}</tr></thead><tbody>${lignes.map(([k, l]) => `<tr><th scope="row" style="text-transform:none;letter-spacing:0;font-size:.8rem">${esc(l)}</th>${pays.map((p) => `<td data-p="${p.k}" style="${p.k === "us" && k !== "coo" ? "" : ""}">${esc(p[k])}</td>`).join("")}</tr>`).join("")}</tbody>`;
      const maj = () => t.querySelectorAll("[data-p]").forEach((c) => {
        const on = et.p === "tous" || c.getAttribute("data-p") === et.p;
        c.style.opacity = on ? 1 : 0.25;
        c.style.color = on && et.p !== "tous" ? "var(--as-ink)" : "";
      });
      maj();
      h("p", { classe: "as-note", html: `Dans l'Union européenne, ${f.terme("solvabilite-ii", "Solvabilité II")} fixe un cadre commun que chaque superviseur national applique ; aux États-Unis, chaque État adopte les standards de la ${f.terme("naic", "NAIC")}.` }, corps);
    },
  });

  /* 2. Du bilan comptable au bilan prudentiel */
  AS.enregistrer("a4-bilan-compare", {
    titre: "Du bilan comptable au bilan prudentiel",
    nature: "peda",
    genre: "bilan anatomique",
    lede: "Un bilan d'assureur vie fictif, ramené à 100. La vue côte à côte montre l'anatomie des deux bilans et les seuils du SCR et du MCR ; les étapes détaillent les trois retraitements qui mènent aux fonds propres éligibles.",
    notePied: "Bilan pédagogique. Seuls deux paramètres viennent du référentiel : le taux de plus-values latentes des placements, appliqué ici à tout l'actif, et le taux de couverture du SCR du marché, qui sert à caler le SCR de l'exemple. Dans la vue côte à côte, les proportions suivent ce même exemple et aucune valeur n'est affichée ; la bande du MCR matérialise son encadrement réglementaire, entre 25 et 45 % du SCR.",
    rendu(corps, f) {
      const et = f.etat;
      if (et.pas === undefined) et.pas = -1;
      const pvl = f.v("fr.placements.pvl_totales"), ratio = f.v("fr.prudentiel.scr_ratio");
      const A = 100, PT = 90, FP = 10, BE = 86, RM = 3;
      const Am = A * (1 + pvl / 100), FPe = Am - BE - RM, SCR = FPe / (ratio / 100);
      const pas = [
        { t: "Bilan comptable", d: "Placements à leur coût historique, provisions techniques calculées selon les règles comptables, fonds propres comptables." },
        { t: "1. Actifs en valeur de marché", d: `Les placements sont pris à leur valeur de marché. Avec des plus-values latentes de ${fmt(pvl)} % des placements, l'actif passe de ${fmt(A)} à ${fmt(Am, 1)}.` },
        { t: "2. Best Estimate et marge de risque", d: `Les provisions comptables (${fmt(PT)}) sont remplacées par le Best Estimate (${fmt(BE)}), valeur actuelle probable des flux, et la marge de risque (${fmt(RM)}).` },
        { t: "3. Fonds propres éligibles et SCR", d: `Les fonds propres éligibles sont le solde : ${fmt(FPe, 1)}. Rapportés à un SCR de ${fmt(SCR, 1)}, ils donnent un taux de couverture de ${fmt(ratio)} %, celui du marché français fin 2025.` },
      ];
      const pb = h("div", { classe: "as-pas", role: "group", "aria-label": "Vue et étapes" }, corps);
      h("button", { type: "button", texte: "Côte à côte" }, pb).addEventListener("click", () => { et.pas = -1; dessiner(); });
      pas.forEach((p, i) => h("button", { type: "button", texte: p.t }, pb).addEventListener("click", () => { et.pas = i; dessiner(); }));
      const txt = h("p", { classe: "as-note", "aria-live": "polite", style: "min-height:2.6em" }, corps);
      const zone = h("div", {}, corps);
      const bulle = AS.bulle(corps);
      const L = f.largeur;
      const court = (id) => { const t = AS.termes[id]; return t ? t.definition.split(/(?<=\.)\s/)[0] : ""; };

      /* Vue anatomique : deux bilans côte à côte et une loupe sur les fonds propres, sans valeur affichée */
      function anatomie() {
        const empile = L < 840;
        const cw = empile ? Math.min(74, (L - 214) / 2) : Math.max(56, Math.min(100, (L - 440) / 4.8));
        const gc = 4, top = 34, hh = empile ? 160 : 250, gl = empile ? 124 : 190;
        const H = empile ? top + hh + 48 + top + hh + 26 : top + hh + 26;
        const svg = AS.svg(zone, L, H, "Anatomie comparée du bilan comptable et du bilan prudentiel Solvabilité II, avec une loupe sur les fonds propres et les seuils du SCR et du MCR");
        const y0c = top + hh, y0s = empile ? top + hh + 48 + top + hh : top + hh;
        const yc = AS.lin(0, 110, y0c, y0c - hh), ys = AS.lin(0, 110, y0s, y0s - hh);
        const xC = 0, xS = empile ? 0 : 2 * cw + gc + gl;
        const xK = xS + 2 * cw + gc + gl - (empile ? 14 : 0), kw = empile ? 40 : Math.round(cw * 0.8);
        const ZH = hh * 0.9, zb = y0s, zt = y0s - ZH, kS = 100 / ratio;
        const blocs = [];
        const bloc = (o) => (blocs.push(o), o);
        bloc({ id: "pc", f: "c", x: xC, b: 0, t: A, col: C[3], l: "Placements", l2: "au coût historique", li: ["Placements", "au coût", "historique"], terme: "plus-value-latente", def: "Placements inscrits à leur coût d'acquisition : l'écart avec la valeur de marché forme les plus-values latentes, invisibles au bilan comptable.", paire: ["pm"] });
        bloc({ id: "pt", f: "c", x: xC + cw + gc, b: 0, t: PT, col: C[0], l: "Provisions", l2: "techniques", terme: "provisions-techniques", paire: ["be", "rm"] });
        bloc({ id: "fp", f: "c", x: xC + cw + gc, b: PT, t: A, col: "#7cc4a0", l: "Fonds propres", l2: "comptables", def: "Solde du bilan comptable : actif au coût historique moins provisions techniques.", paire: ["fe"] });
        bloc({ id: "pm", f: "s", x: xS, b: 0, t: Am, col: C[3], l: "Placements", l2: "valeur de marché", li: ["Placements", "en valeur", "de marché"], terme: "bilan-prudentiel", paire: ["pc"] });
        bloc({ id: "be", f: "s", x: xS + cw + gc, b: 0, t: BE, col: C[0], l: "Best", l2: "Estimate", terme: "best-estimate", paire: ["pt"] });
        bloc({ id: "rm", f: "s", x: xS + cw + gc, b: BE, t: BE + RM, col: C[1], l: "Marge de risque", terme: "marge-risque", paire: ["pt"] });
        bloc({ id: "fe", f: "s", x: xS + cw + gc, b: BE + RM, t: Am, col: "#7cc4a0", l: "Fonds propres", l2: "éligibles", terme: "fonds-propres-eligibles", paire: ["fp", "zfe", "scr", "mcr"] });
        bloc({ id: "zfe", f: "z", x: xK, w: kw, yy: [zt, zb], col: "#7cc4a0", l: "Fonds propres éligibles, agrandis", terme: "fonds-propres-eligibles", interieur: false, paire: ["fe", "scr", "mcr"] });
        bloc({ id: "scr", f: "z", x: xK, w: kw, yy: [zb - ZH * kS, zb], seuil: true, col: "#e58a72", l: "SCR", terme: "scr", paire: ["fe", "zfe"] });
        bloc({ id: "mcr", f: "z", x: xK, w: kw, yy: [zb - ZH * kS * 0.45, zb - ZH * kS * 0.25], seuil: true, col: C[4], l: "MCR", terme: "mcr", paire: ["fe", "zfe"] });
        const geo = (bk) => bk.yy || (bk.f === "c" ? [yc(bk.t), yc(bk.b)] : [ys(bk.t), ys(bk.b)]);
        // titres, pieds de colonnes, passage entre les deux bilans
        const mono = (x, y, t, cl) => (s("text", { x, y, class: cl || "t-mono" }, svg).textContent = t);
        mono(xC, 14, "Bilan comptable");
        mono(xS, empile ? y0s - hh - 20 : 14, "Bilan prudentiel · Solvabilité II");
        mono(xK, empile ? y0s - hh - 4 : 28, "Loupe", "t-mono-v");
        [[xC, y0c, "Actif"], [xC + cw + gc, y0c, "Passif"], [xS, y0s, "Actif"], [xS + cw + gc, y0s, "Passif"]].forEach(([x, yy, t]) => (s("text", { x, y: yy + 15, class: "t-petit" }, svg).textContent = t));
        if (empile) {
          const ym = y0c + 30;
          s("path", { d: `M${cw},${ym - 8} L${cw},${ym + 6} M${cw - 4},${ym + 2} L${cw},${ym + 6} L${cw + 4},${ym + 2}`, fill: "none", stroke: C[4] }, svg);
          mono(cw + 12, ym + 4, "trois retraitements", "t-mono-v");
        } else {
          const xa = 2 * cw + gc + 12, xb = xS - 12;
          s("path", { d: `M${xa},14 L${xb},14 M${xb - 6},10 L${xb},14 L${xb - 6},18`, fill: "none", stroke: C[4] }, svg);
          s("text", { x: (xa + xb) / 2, y: 28, "text-anchor": "middle", class: "t-mono-v" }, svg).textContent = "trois retraitements";
        }
        // traits de loupe : du bloc des fonds propres éligibles vers la colonne agrandie
        const fe = blocs.find((x) => x.id === "fe"), [ft, fb] = geo(fe), xf = fe.x + cw + 2;
        s("path", { d: `M${xf},${ft} L${xK - 2},${zt} L${xK - 2},${zb} L${xf},${fb} Z`, fill: "#7cc4a0", "fill-opacity": 0.035, stroke: "none" }, svg);
        // blocs
        const fs = empile ? 10 : 11;
        blocs.forEach((bk) => {
          const w = bk.w || cw, [yt, yb] = geo(bk);
          bk.el = s("rect", { x: bk.x, y: yt, width: w, height: Math.max(2, yb - yt - 1), fill: bk.col, "fill-opacity": bk.id === "scr" ? 0.06 : bk.id === "mcr" ? 0.4 : bk.id === "zfe" ? 0.45 : 0.82, stroke: bk.seuil ? bk.col : null, "stroke-dasharray": bk.id === "scr" ? "4 3" : null, class: "as-surligne", "data-terme": bk.terme || null, role: bk.terme ? "button" : null, "aria-label": bk.l + (bk.l2 ? " " + bk.l2 : "") }, svg);
          if (bk.terme) bk.el.style.cursor = "help";
          // étiquette intérieure quand le bloc est assez grand, sinon à droite de sa colonne
          const lignes = bk.li || (bk.l2 ? [bk.l, bk.l2] : [bk.l]);
          const large = Math.max(...lignes.map((x) => x.length)) * fs * 0.56 + 10 <= w;
          if (bk.id === "zfe") return;
          if (!bk.seuil && yb - yt >= lignes.length * 14 + 8 && large) {
            lignes.forEach((x, j) => (s("text", { x: bk.x + 5, y: yt + 14 + j * 13, style: `fill:#16130b;font-size:${fs}px;pointer-events:none` }, svg).textContent = x));
          } else bk.dehors = true;
        });
        // étiquettes extérieures (blocs étroits, SCR et MCR) : à droite de leur colonne, écartées pour ne pas se chevaucher
        ["c", "s", "z"].forEach((grp) => {
          const liste = blocs.filter((bk) => bk.f === grp && bk.dehors).sort((a, b) => geo(a)[0] - geo(b)[0]);
          if (!liste.length) return;
          const xBord = Math.max(...liste.map((bk) => bk.x + (bk.w || cw)));
          const xLab = xBord + (grp === "z" ? 12 : 22);
          const pos = liste.map((bk) => { const [a, b] = geo(bk); return bk.id === "scr" ? a + 8 : (a + b) / 2; });
          const v = [...pos];
          const ec = empile ? 32 : 24;
          for (let it = 0; it < 40; it++) for (let i = 1; i < v.length; i++) if (v[i] - v[i - 1] < ec) { const d = (ec - (v[i] - v[i - 1])) / 2; v[i - 1] -= d; v[i] += d; }
          liste.forEach((bk, i) => {
            const xb = bk.x + (bk.w || cw) + 2;
            if (grp !== "z") s("path", { d: `M${xb},${pos[i]} L${xLab - 6},${v[i]}`, fill: "none", stroke: "rgba(244,241,234,.3)" }, svg);
            const plein = bk.l + (bk.l2 ? " " + bk.l2 : "");
            const coupe = bk.l2 ? [bk.l, bk.l2] : plein.length > 12 ? [plein.slice(0, plein.indexOf(" ", 4)), plein.slice(plein.indexOf(" ", 4) + 1)] : [plein];
            const deux = empile && coupe.length > 1;
            const t = s("text", { x: xLab, y: v[i] + (deux ? -2 : 4), class: bk.seuil ? "t-fort" : "", style: `font-size:${empile ? 10.5 : fs + 1}px`, "paint-order": "stroke", stroke: "#0b0c0e", "stroke-width": 4, "stroke-linejoin": "round", "data-terme": bk.terme || null, tabindex: bk.terme ? "0" : null, role: bk.terme ? "button" : null }, svg);
            if (deux) { t.textContent = coupe[0]; s("tspan", { x: xLab, dy: 13 }, t).textContent = coupe[1]; } else t.textContent = plein;
            if (bk.terme) t.style.cursor = "help";
            bk.lab = t;
          });
        });
        // survol synchronisé : le bloc, sa définition, et son équivalent dans l'autre bilan
        blocs.forEach((bk) => {
          const html = () => `<b>${esc(bk.l + (bk.l2 ? " " + bk.l2 : ""))}</b><br>${esc(bk.def || court(bk.terme))}${bk.terme ? '<br><span style="color:var(--as-ink-3)">Cliquez pour la fiche du glossaire.</span>' : ""}`;
          const on = () => {
            const actifs = [bk.id, ...bk.paire];
            blocs.forEach((x) => { x.el.style.opacity = actifs.includes(x.id) ? "1" : "0.2"; if (x.lab) x.lab.style.opacity = actifs.includes(x.id) ? "1" : "0.35"; });
          };
          const off = () => blocs.forEach((x) => { x.el.style.opacity = ""; if (x.lab) x.lab.style.opacity = ""; });
          [bk.el, bk.lab].filter(Boolean).forEach((el) => {
            AS.survol(el, bulle, html);
            el.addEventListener("mouseenter", on); el.addEventListener("focus", on);
            el.addEventListener("mouseleave", off); el.addEventListener("blur", off);
          });
        });
      }

      function etape() {
        const p = et.pas;
        const H = 300;
        const svg = AS.svg(zone, L, H, "Bilan comptable et bilan prudentiel");
        const g = s("g", {}, svg);
        const actif = p >= 1 ? [{ l: "Placements (valeur de marché)", v: Am, col: C[3] }] : [{ l: "Placements (coût historique)", v: A, col: C[3] }];
        const passif = p >= 2 ? [{ l: "Best Estimate", v: BE, col: C[0] }, { l: "Marge de risque", v: RM, col: C[1] }, { l: p >= 3 ? "Fonds propres éligibles" : "Solde", v: Am - BE - RM, col: "#7cc4a0" }]
          : [{ l: "Provisions techniques", v: PT, col: C[0] }, { l: p >= 1 ? "Fonds propres (avant retraitement)" : "Fonds propres", v: (p >= 1 ? Am : A) - PT, col: "#7cc4a0" }];
        const cw = Math.min(170, (L - 40) / (p >= 3 ? 3.2 : 2.4));
        const y = AS.lin(0, 110, H - 24, 10);
        const col = (x, items, titre) => {
          let c = 0;
          s("text", { x: x + cw / 2, y: H - 6, "text-anchor": "middle", class: "t-fort" }, g).textContent = titre;
          items.forEach((it) => {
            const r = s("rect", { x, y: y(c + it.v), width: cw, height: Math.max(0, y(c) - y(c + it.v) - 1.5), fill: it.col, "fill-opacity": 0.82, class: "anim" }, g);
            r.setAttribute("aria-label", it.l + " " + fmt(it.v, 1));
            const lab = (it.l + " " + fmt(it.v, 1)).length * 6.2 + 10 > cw ? it.l.split(" (")[0] + " " + fmt(it.v, 1) : it.l + " " + fmt(it.v, 1);
            if (y(c) - y(c + it.v) > 15) s("text", { x: x + 6, y: y(c + it.v) + 14, style: "fill:#16130b;font-size:11px" }, g).textContent = lab.length * 6.2 + 10 > cw ? fmt(it.v, 1) : lab;
            else s("text", { x: x + cw + 6, y: y(c + it.v / 2) + 4, class: "t-petit" }, g).textContent = it.l + " " + fmt(it.v, 1);
            c += it.v;
          });
        };
        col(0, actif, "Actif");
        col(cw + 14, passif, "Passif");
        if (p >= 3) {
          const x = 2 * cw + 60;
          s("rect", { x, y: y(SCR), width: cw * 0.7, height: y(0) - y(SCR), fill: "none", stroke: "#e58a72", "stroke-dasharray": "4 3" }, g);
          s("rect", { x: x + cw * 0.7 + 8, y: y(FPe), width: cw * 0.7, height: y(0) - y(FPe), fill: "#7cc4a0", "fill-opacity": 0.82 }, g);
          s("text", { x: x, y: y(SCR) - 6, class: "t-petit" }, g).textContent = "SCR " + fmt(SCR, 1);
          s("text", { x: x + cw * 0.7 + 8, y: y(FPe) - 6, class: "t-petit" }, g).textContent = "FPE " + fmt(FPe, 1);
          s("text", { x: x, y: y(FPe) - 26, class: "t-fort" }, g).textContent = "Couverture " + fmt(ratio) + " %";
        }
      }

      function dessiner() {
        pb.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", String(i - 1 === et.pas)));
        zone.innerHTML = "";
        bulle.cacher();
        if (et.pas < 0) {
          txt.innerHTML = "Survolez un bloc : sa définition s'affiche et son équivalent dans l'autre bilan s'allume. Un clic ouvre la fiche du glossaire.";
          anatomie();
        } else {
          txt.innerHTML = esc(pas[et.pas].d);
          etape();
        }
      }
      dessiner();
      h("p", { classe: "as-note", html: `Pour ordre de grandeur, le bilan prudentiel agrégé des organismes français atteint ${f.chiffre("fr.prudentiel.total_bilan")} fin 2025.` }, corps);
    },
  });

  /* 3. Simulateur de stress Solvabilité II */
  AS.enregistrer("a4-simulateur-stress", {
    titre: "Simulateur : un bilan Solvabilité II sous stress",
    nature: "peda",
    genre: "simulateur S2",
    lede: "Bilan normalisé : SCR = 100, fonds propres éligibles = 250, soit le taux de couverture publié du marché. Trois chocs sont modélisés : hausse des taux, baisse des actions, catastrophe naturelle majeure. Chaque curseur applique une fraction du choc de référence ; les effets s'additionnent.",
    notePied: "Les sensibilités sont des paramètres pédagogiques, pas des résultats publiés par l'ACPR. Le simulateur ne modélise ni choc immobilier ni minimum de capital requis (MCR).",
    rendu(corps, f) {
      const et = f.etat;
      const sim = AS.ref.simulateur_solvabilite_ii;
      const ratio0 = f.v(sim.point_de_depart.scr_ratio_cle);
      const ch = {};
      sim.chocs.forEach((c) => (ch[c.id] = c));
      const E0 = sim.point_de_depart.eof_base_100 * (ratio0 / 250), S0 = sim.point_de_depart.scr_base_100;
      if (!et.k) et.k = { taux: 0, act: 0, cat: 0 }, et.comb = false;
      const def = [
        { k: "taux", id: "IR_UP_250BPS", label: "Hausse des taux (pb)", max: 250, pas: 25, unit: (v) => (v ? "+" : "") + fmt(v) + " pb", ref: 250 },
        { k: "act", id: "EQUITY_CRASH_30PCT", label: "Baisse des actions", max: 30, pas: 5, unit: (v) => (v ? "−" : "") + fmt(v) + " %", ref: 30 },
        { k: "cat", id: "NATCAT_MAJOR", label: "Catastrophes majeures", max: 2, pas: 1, unit: (v) => fmt(v) + " év.", ref: 1 },
      ];
      const pres = h("div", { classe: "as-pas", role: "group", "aria-label": "Scénarios" }, corps);
      const bRaz = h("button", { type: "button", texte: "Aucun choc" }, pres);
      const bComb = h("button", { type: "button", texte: "Choc combiné", "aria-pressed": String(et.comb) }, pres);
      bRaz.addEventListener("click", () => { et.k = { taux: 0, act: 0, cat: 0 }; et.comb = false; corps.innerHTML = ""; AS.visuels["a4-simulateur-stress"].rendu(corps, f); });
      bComb.addEventListener("click", () => { et.comb = !et.comb; corps.innerHTML = ""; AS.visuels["a4-simulateur-stress"].rendu(corps, f); });
      const ctr = h("div", { style: et.comb ? "opacity:.35;pointer-events:none" : "" }, corps);
      const out = h("div", { classe: "as-sortie", "aria-live": "polite" }, corps);
      const L = f.largeur, H = 230;
      const svg = AS.svg(corps, L, H, "Cascade des fonds propres et taux de couverture");
      const g = s("g", {}, svg);
      function dessiner() {
        let contrib;
        if (et.comb) contrib = [{ l: ch.COMBINED_STRESS.libelle, de: ch.COMBINED_STRESS.delta_eof_pct_scr, ds: ch.COMBINED_STRESS.delta_scr_pct }];
        else contrib = def.map((d) => ({ l: ch[d.id].libelle, de: (et.k[d.k] / d.ref) * ch[d.id].delta_eof_pct_scr, ds: (et.k[d.k] / d.ref) * ch[d.id].delta_scr_pct }));
        const E = E0 + contrib.reduce((a, c) => a + c.de, 0);
        const S = S0 * (1 + contrib.reduce((a, c) => a + c.ds, 0) / 100);
        const r = (E / S) * 100;
        out.innerHTML = `<div>Fonds propres éligibles<strong>${fmt(E, 1)}</strong></div><div>SCR<strong>${fmt(S, 1)}</strong></div><div>Taux de couverture<strong class="${r < 100 ? "ko" : r < 150 ? "" : "ok"}">${fmt(r, 0)} %</strong></div><div>Variation<strong class="${r < ratio0 ? "ko" : ""}">${r - ratio0 > 0 ? "+" : ""}${fmt(r - ratio0, 0)} pts</strong></div>`;
        g.innerHTML = "";
        // cascade des fonds propres
        const cw = Math.min(90, (L - 20) / (contrib.length + 3));
        const y = AS.lin(0, 280, 170, 8);
        let x = 0, c = E0;
        const barre = (v0, v1, col, lab, val) => {
          s("rect", { x, y: y(Math.max(v0, v1)), width: cw - 10, height: Math.max(1, Math.abs(y(v0) - y(v1))), fill: col, "fill-opacity": 0.85, class: "anim" }, g);
          s("text", { x: x + (cw - 10) / 2, y: y(Math.max(v0, v1)) - 5, "text-anchor": "middle", class: "t-petit" }, g).textContent = val;
          const t = s("text", { x: x + (cw - 10) / 2, y: 186, "text-anchor": "middle", class: "t-petit" }, g);
          lab.split(" ").reduce((acc, w) => { const last = acc[acc.length - 1]; if (last && (last + " " + w).length < 13) acc[acc.length - 1] = last + " " + w; else acc.push(w); return acc; }, []).slice(0, 3).forEach((ln, i) => s("tspan", { x: x + (cw - 10) / 2, dy: i ? 12 : 0, texte: ln }, t));
          x += cw;
        };
        barre(0, E0, "#7cc4a0", "Départ", fmt(E0, 0));
        contrib.forEach((k) => { barre(c, c + k.de, "#e58a72", k.l, (k.de > 0 ? "+" : "") + fmt(k.de, 1)); c += k.de; });
        barre(0, E, "#7cc4a0", "Après choc", fmt(E, 1));
        barre(0, S, "none", "SCR après choc", fmt(S, 1));
        g.lastChild.previousSibling && g.querySelectorAll("rect")[g.querySelectorAll("rect").length - 1].setAttribute("stroke", "#e2c27d");
        // jauge du taux de couverture
        const xg0 = Math.min(x + 20, L - 160), gw = L - xg0 - 6;
        if (gw > 120) {
          const xs = AS.lin(0, 300, xg0, xg0 + gw);
          s("text", { x: xg0, y: 20, class: "t-fort" }, g).textContent = "Taux de couverture";
          s("rect", { x: xs(0), y: 34, width: xs(300) - xs(0), height: 14, fill: "rgba(244,241,234,.08)" }, g);
          s("rect", { x: xs(0), y: 34, width: Math.max(0, xs(Math.min(300, r)) - xs(0)), height: 14, fill: r < 100 ? "#e58a72" : C[0], class: "anim" }, g);
          s("line", { x1: xs(100), x2: xs(100), y1: 28, y2: 56, stroke: "#e58a72", "stroke-width": 2 }, g);
          s("text", { x: xs(100), y: 70, "text-anchor": "middle", class: "t-petit" }, g).textContent = "seuil 100 % du SCR";
          s("line", { x1: xs(ratio0), x2: xs(ratio0), y1: 30, y2: 52, stroke: "#f4f1ea", "stroke-dasharray": "2 2" }, g);
          s("text", { x: xs(ratio0), y: 86, "text-anchor": "middle", class: "t-petit" }, g).textContent = "départ " + fmt(ratio0) + " %";
        }
      }
      def.forEach((d) => AS.curseur(ctr, { label: d.label, min: 0, max: d.max, pas: d.pas, valeur: et.k[d.k], format: d.unit, auChange: (v) => { et.k[d.k] = v; dessiner(); } }));
      if (et.comb) h("p", { classe: "as-note", html: "Le choc combiné n'est pas la somme des chocs isolés : il suppose des effets croisés sur le SCR. Désactivez-le pour revenir aux curseurs." }, corps);
      dessiner();
    },
  });

  /* 4. L'échelle des seuils RBC */
  AS.enregistrer("a4-echelle-rbc", {
    titre: "L'échelle des seuils RBC",
    nature: "donnee",
    genre: "échelle RBC",
    lede: "Le ratio RBC rapporte le capital ajusté total (TAC) au capital de référence (ACL). Les deux échelles ci-dessous ne se comparent pas : chaque ratio se lit par rapport à ses propres seuils.",
    notePied: "Seuils de la loi type #312 de la NAIC, adoptée par chaque État. Entre 200 % et 300 % de l'ACL, un test de tendance peut déclencher le premier niveau d'action. L'échelle RBC est coupée à 400 % : le ratio agrégé se lit au-delà.",
    rendu(corps, f) {
      const agg = f.v("us.rbc.ratio_agrege_vie"), s300 = f.v("us.rbc.seuil_sans_intervention"), cal = f.v("us.rbc.seuil_intervention"), ral = f.v("us.rbc.seuil_regulatory_action"), acl = f.v("us.rbc.seuil_authorized_control"), mcl = f.v("us.rbc.seuil_prise_controle");
      const sii = f.v("fr.prudentiel.scr_ratio");
      const L = f.largeur, H = 270, ml = 0;
      const svg = AS.svg(corps, L, H, "Échelle des quatre seuils RBC et échelle Solvabilité II");
      const bulle = AS.bulle(corps);
      const echelle = (y0, max, titre, zones, marques) => {
        const x = AS.lin(0, max, ml, L - 12);
        if (ml) s("text", { x: 0, y: y0 + 16, class: "t-fort" }, svg).textContent = titre;
        else s("text", { x: 0, y: y0 - 8, class: "t-fort" }, svg).textContent = titre;
        zones.forEach((z) => {
          const r = s("rect", { x: x(z.a), y: y0, width: x(Math.min(z.b, max)) - x(z.a), height: 24, fill: z.col, "fill-opacity": 0.55 }, svg);
          AS.survol(r, bulle, `<b>${esc(z.l)}</b><br>${esc(z.d)}`);
          if (z.sigle && x(z.b) - x(z.a) > 26) s("text", { x: (x(z.a) + x(z.b)) / 2, y: y0 + 16, "text-anchor": "middle", style: "fill:#16130b;font-size:10.5px;font-weight:600;pointer-events:none" }, svg).textContent = z.sigle;
        });
        marques.forEach((m) => {
          const hors = m.v > max, xv = x(Math.min(m.v, max));
          s("line", { x1: xv, x2: xv, y1: y0 - 4, y2: y0 + 30, stroke: m.col || "#f4f1ea", "stroke-width": m.fort ? 2.5 : 1 }, svg);
          s("text", { x: xv, y: y0 + 44 + (m.bas || 0), "text-anchor": xv > L - 60 ? "end" : "middle", class: m.fort ? "t-fort" : "t-petit" }, svg).textContent = m.l + (hors ? " →" : "");
        });
      };
      const z = (a, b, col, sigle, l, d) => ({ a, b, col, sigle, l, d });
      echelle(28, 400, "RBC, assureurs vie (% de l'ACL)", [
        z(0, mcl, "#c9604a", "MCL", "Mandatory Control Level", `Sous ${fmt(mcl)} % de l'ACL, le régulateur doit placer l'assureur sous son contrôle.`),
        z(mcl, acl, "#e58a72", "ACL", "Authorized Control Level", `Entre ${fmt(mcl)} % et ${fmt(acl)} % : le régulateur peut placer l'assureur sous son contrôle.`),
        z(acl, ral, "#e2a56f", "RAL", "Regulatory Action Level", `Entre ${fmt(acl)} % et ${fmt(ral)} % : le régulateur exige un plan et peut imposer des mesures correctrices.`),
        z(ral, cal, "#e2c27d", "CAL", "Company Action Level", `Entre ${fmt(ral)} % et ${fmt(cal)} % : l'assureur doit présenter un plan de redressement.`),
        z(cal, s300, "#93a3b4", "", "Test de tendance", `Entre ${fmt(cal)} % et ${fmt(s300)} % : un test de tendance peut déclencher le premier niveau d'action.`),
        z(s300, 400, "#6fbfa8", "", "Aucune intervention", `Au-delà de ${fmt(s300)} % de l'ACL, aucune intervention n'est requise.`),
      ], [{ v: mcl, l: fmt(mcl) }, { v: acl, l: fmt(acl), bas: 13 }, { v: ral, l: fmt(ral) }, { v: cal, l: fmt(cal), bas: 13 }, { v: s300, l: fmt(s300) }, { v: agg, l: `Agrégé ${fmt(agg)} %`, fort: true, col: C[0], bas: 30 }]);
      echelle(160, 300, "Solvabilité II, France (% du SCR)", [
        z(0, 100, "#e58a72", "", "Sous le SCR", "Plan de rétablissement exigé par le superviseur ; sous le MCR, retrait d'agrément possible."),
        z(100, 300, "#6fbfa8", "", "Au-dessus du SCR", "Exigence de capital couverte."),
      ], [{ v: 100, l: "100" }, { v: sii, l: `Marché ${fmt(sii)} %`, fort: true, col: C[0] }]);
      h("p", { classe: "as-note", html: `${f.chiffre("us.rbc.societes_niveaux_action", { unite: "sociétés" })} d'assurance vie se trouvent à un niveau d'action réglementaire fin 2025. Le dénominateur RBC n'est pas calibré sur un choc bicentenaire : un ratio de ${fmt(agg)} % ne signifie pas une capitalisation trois fois supérieure à celle d'un marché à ${fmt(sii)} % du SCR.` }, corps);
    },
  });

  /* 5. Comment la CSM se libère */
  AS.enregistrer("a4-deroule-csm", {
    titre: "Comment la CSM se libère année après année",
    nature: "peda",
    genre: "déroulé CSM",
    lede: "Un groupe de contrats fictif avec une marge sur services contractuels (CSM) initiale de 10. Chaque année, la CSM est désactualisée, ajustée des révisions d'hypothèses, puis libérée au résultat au prorata des unités de couverture.",
    notePied: "Exemple pédagogique simplifié : taux de désactualisation fixe de 2 %, révision d'hypothèses non financières en année 4. Il ne reproduit ni la VFA ni la PAA.",
    rendu(corps, f) {
      const et = f.etat;
      if (et.n === undefined) Object.assign(et, { n: 10, dec: 5, rev: 0 });
      const ctr = h("div", {}, corps);
      const out = h("div", { classe: "as-sortie", "aria-live": "polite" }, corps);
      const L = f.largeur, H = 250, ml = 30;
      const svg = AS.svg(corps, L, H, "Libération de la CSM par année");
      const bulle = AS.bulle(corps);
      const g = s("g", {}, svg);
      function calc() {
        const cu = [];
        for (let t = 0; t < et.n; t++) cu.push(Math.pow(1 - et.dec / 100, t));
        let csm = 10, perte = 0, lib = [], sol = [], tot = 0;
        for (let t = 0; t < et.n; t++) {
          csm *= 1.02;
          let p = 0;
          if (t === 3 && et.rev) { if (et.rev > csm) { p = et.rev - csm; csm = 0; } else csm -= et.rev; }
          const reste = cu.slice(t).reduce((a, b) => a + b, 0);
          const l = csm * (cu[t] / reste);
          csm -= l; tot += l; perte += p;
          lib.push({ l, p }); sol.push(csm);
        }
        return { lib, sol, tot, perte };
      }
      function dessiner() {
        const r = calc();
        g.innerHTML = "";
        const x = AS.lin(0, et.n, ml, L - 8);
        const ymax = 11, ymin = -Math.max(2, Math.ceil(r.perte));
        const y = AS.lin(ymin, ymax, H - 24, 10);
        [0, 5, 10].concat(ymin < 0 ? [ymin] : []).forEach((v) => {
          s("line", { x1: ml, x2: L - 8, y1: y(v), y2: y(v), stroke: v === 0 ? "rgba(244,241,234,.35)" : "rgba(244,241,234,.08)" }, g);
          s("text", { x: ml - 6, y: y(v) + 4, "text-anchor": "end", class: "t-petit" }, g).textContent = fmt(v);
        });
        const bw = (x(1) - x(0)) * 0.55;
        r.lib.forEach((k, t) => {
          const xx = x(t) + (x(1) - x(0) - bw) / 2;
          const b = s("rect", { x: xx, y: y(k.l), width: bw, height: y(0) - y(k.l), fill: C[0], class: "anim" }, g);
          AS.survol(b, bulle, `<b>Année ${t + 1}</b><br>CSM libérée au résultat : ${fmt(k.l, 2)}<br>CSM restante : ${fmt(r.sol[t], 2)}${k.p ? `<br>Perte constatée : ${fmt(k.p, 2)}` : ""}`);
          if (k.p) s("rect", { x: xx, y: y(0), width: bw, height: y(-k.p) - y(0), fill: "#e58a72" }, g);
          if (et.n <= 12 || t % 2 === 0) s("text", { x: xx + bw / 2, y: H - 8, "text-anchor": "middle", class: "t-petit" }, g).textContent = t + 1;
        });
        const pts = [[x(0), y(10)]].concat(r.sol.map((v, t) => [x(t + 1), y(v)]));
        s("path", { d: "M" + pts.map((p) => p.join(",")).join(" L"), fill: "none", stroke: "#f4f1ea", "stroke-width": 1.5, "stroke-dasharray": "3 3" }, g);
        s("text", { x: x(0) + 4, y: y(10) - 6, class: "t-petit" }, g).textContent = "CSM restante (pointillé)";
        if (et.rev) s("text", { x: x(3.5), y: 22, "text-anchor": "middle", class: "t-petit" }, g).textContent = "révision en année 4";
        out.innerHTML = `<div>CSM libérée au total<strong>${fmt(r.tot, 1)}</strong></div><div>Perte constatée immédiatement<strong class="${r.perte ? "ko" : ""}">${fmt(r.perte, 1)}</strong></div><div>Première année<strong>${fmt(r.lib[0].l, 2)}</strong>libérée</div>`;
      }
      AS.curseur(ctr, { label: "Durée de couverture (ans)", min: 3, max: 20, pas: 1, valeur: et.n, format: (v) => fmt(v) + " ans", auChange: (v) => { et.n = v; dessiner(); } });
      AS.curseur(ctr, { label: "Sorties annuelles (rachats, décès)", min: 0, max: 20, pas: 1, valeur: et.dec, format: (v) => fmt(v) + " %", auChange: (v) => { et.dec = v; dessiner(); } });
      AS.curseur(ctr, { label: "Révision défavorable en année 4", min: 0, max: 15, pas: 0.5, valeur: et.rev, format: (v) => fmt(v, 1), auChange: (v) => { et.rev = v; dessiner(); } });
      dessiner();
      h("p", { classe: "as-note", html: `Quand la révision dépasse la CSM restante, le groupe devient déficitaire : l'excédent est constaté immédiatement en perte. C'est l'asymétrie d'${f.terme("ifrs17", "IFRS 17")} : le profit est étalé, la perte ne l'est pas.` }, corps);
    },
  });
})();
