/* Article 3 : réassurance et régime CatNat. */
(function () {
  "use strict";
  const { s, h, fmt, esc } = AS;
  const C = AS.couleurs;
  const M = (v) => fmt(v, v % 1 ? 1 : 0) + " M€";

  /* 1. Qui paie un sinistre extrême : programme pédagogique en tranches */
  AS.enregistrer("a3-cascade-transfert", {
    titre: "Qui paie un sinistre extrême",
    nature: "peda",
    genre: "tour de réassurance",
    lede: "Un programme de réassurance fictif, empilé en tranches. Choisissez l'intensité d'une tempête : les tranches déclenchées s'allument, chacune ne payant qu'une fois la précédente épuisée, et le réassureur de la deuxième tranche en rétrocède une part.",
    notePied: "Tous les montants de cette figure sont pédagogiques : ils ne décrivent aucun programme réel. Un traité proportionnel, comme la quote-part, partagerait au contraire chaque sinistre dès le premier euro : voir le simulateur de traité plus bas.",
    rendu(corps, f) {
      const et = f.etat;
      const CRANS = [{ v: 30, l: "Courant" }, { v: 380, l: "Sévère" }, { v: 1300, l: "Extrême" }];
      et.S = et.S === undefined ? 380 : et.S;
      // tranches : bas, haut, payeur, part rétrocédée
      const tr = [
        { b: 0, t: 50, n: "Rétention de la cédante", c: "Rétention", cat: "Rétention", terme: "cedante", p: "ced", col: C[0] },
        { b: 50, t: 200, n: "Excédent de sinistre : 150 XS 50", c: "150 XS 50", cat: "XS", terme: "xs", p: "rea", col: C[3] },
        { b: 200, t: 500, n: "Excédent de sinistre : 300 XS 200", c: "300 XS 200", cat: "XS", terme: "xs", p: "rea", retro: 0.4, col: C[3] },
        { b: 500, t: 1000, n: "Obligation catastrophe : 500 XS 500", c: "Cat bond 500 XS 500", cat: "Marchés", terme: "cat-bond", p: "mar", col: C[4] },
        { b: 1000, t: 1600, n: "Au-delà du programme", c: "Non couvert", cat: "Hors programme", p: "ced", col: C[0], hors: true },
      ];
      const P = { ced: { n: "Cédante (assureur)", col: C[0], v: 0 }, rea: { n: "Réassureurs", col: C[3], v: 0 }, ret: { n: "Rétrocessionnaires", col: C[2], v: 0 }, mar: { n: "Marchés de capitaux", col: C[4], v: 0 } };
      const cmd = h("div", { classe: "as-cmd" }, corps);
      h("span", { texte: "Intensité du sinistre" }, cmd);
      const seg = AS.segment(cmd, "Intensité du sinistre", CRANS.map((c) => ({ v: c.v, l: `${c.l} · ${M(c.v)}` })), et.S, (v) => { curseur.value = v; curseur.dispatchEvent(new Event("input")); });
      const ctr = h("div", {}, corps);
      const out = h("div", { classe: "as-sortie as-sortie--peda", "aria-live": "polite" }, corps);
      const recit = h("p", { classe: "as-note", "aria-live": "polite", style: "min-height:2.6em" }, corps);
      const L = f.largeur, H = 340, tw = f.etroit ? 112 : 190, rw = f.etroit ? 38 : 58;
      const xr = tw + 14, xl = xr + rw + 12;
      const svg = AS.svg(corps, L, H, "Tour de réassurance, rétrocession et répartition du sinistre");
      const g = s("g", {}, svg);
      const y = AS.lin(0, 1600, H - 14, 26);
      function dessiner() {
        g.innerHTML = "";
        seg.querySelectorAll("button").forEach((bt, i) => bt.setAttribute("aria-pressed", String(CRANS[i].v === et.S)));
        Object.values(P).forEach((p) => (p.v = 0));
        s("text", { x: 0, y: 12, class: "t-mono" }, g).textContent = f.etroit ? "Cédante" : "Programme de la cédante";
        s("text", { x: xr, y: 12, class: "t-mono" }, g).textContent = f.etroit ? "Rétro." : "Rétrocession";
        const declenchees = [];
        tr.forEach((t) => {
          const pris = Math.max(0, Math.min(et.S, t.t) - t.b);
          if (pris > 0) declenchees.push(t);
          if (t.p === "rea" && t.retro) { P.rea.v += pris * (1 - t.retro); P.ret.v += pris * t.retro; } else P[t.p].v += pris;
          s("rect", { x: 0, y: y(t.t), width: tw, height: y(t.b) - y(t.t) - 1, fill: "none", stroke: t.hors ? "rgba(229,138,114,.6)" : pris > 0 ? "rgba(244,241,234,.55)" : "rgba(244,241,234,.22)", "stroke-dasharray": t.hors ? "4 3" : null }, g);
          if (pris > 0) s("rect", { x: 0, y: y(t.b + pris), width: tw, height: y(t.b) - y(t.b + pris) - 1, fill: t.col, "fill-opacity": 0.75, class: "anim" }, g);
          if (t.retro) {
            // colonne de rétrocession, adossée à la tranche : le réassureur cède à son tour une part de ce qu'il paie
            const hautR = t.b + (t.t - t.b) * t.retro;
            s("rect", { x: xr, y: y(hautR), width: rw, height: y(t.b) - y(hautR) - 1, fill: "none", stroke: pris > 0 ? "rgba(111,191,168,.7)" : "rgba(244,241,234,.22)", "stroke-dasharray": "3 3" }, g);
            if (pris > 0) s("rect", { x: xr, y: y(t.b + pris * t.retro), width: rw, height: Math.max(0, y(t.b) - y(t.b + pris * t.retro) - 1), fill: C[2], "fill-opacity": 0.7, class: "anim" }, g);
            const ym = (y(hautR) + y(t.b)) / 2;
            s("path", { d: `M${tw + 2},${ym} L${xr - 3},${ym} M${xr - 7},${ym - 3} L${xr - 3},${ym} L${xr - 7},${ym + 3}`, fill: "none", stroke: pris > 0 ? C[2] : "rgba(244,241,234,.3)" }, g);
            s("text", { x: xr + rw / 2, y: ym + 4, "text-anchor": "middle", class: "t-petit", style: "fill:var(--as-ink);pointer-events:none" }, g).textContent = fmt(t.retro * 100) + " %";
          }
        });
        // étiquettes : centrées sur leur tranche, puis écartées pour ne jamais se chevaucher
        const ecart = f.etroit ? 50 : 46;
        const pos = tr.map((t) => (y(t.t) + y(t.b)) / 2);
        for (let it = 0; it < 40; it++) for (let i = 1; i < pos.length; i++) if (pos[i - 1] - pos[i] < ecart) { const d = (ecart - (pos[i - 1] - pos[i])) / 2; pos[i - 1] += d; pos[i] -= d; }
        const bas = Math.max(0, pos[0] - (H - 34)); pos.forEach((_, i) => (pos[i] -= bas));
        const haut = Math.max(0, 40 - pos[pos.length - 1]); pos.forEach((_, i) => (pos[i] += haut));
        tr.forEach((t, i) => {
          const pris = Math.max(0, Math.min(et.S, t.t) - t.b);
          const yc = (y(t.t) + y(t.b)) / 2, ty = pos[i] - 4;
          s("path", { d: `M${tw + 3},${yc} L${xl - 14},${yc} L${xl - 6},${ty - 4}`, fill: "none", stroke: pris > 0 ? "rgba(169,154,216,.55)" : "rgba(244,241,234,.18)" }, g);
          const cat = s("text", { x: xl, y: ty, class: pris > 0 ? "t-mono-v" : "t-mono" }, g);
          cat.textContent = t.cat + (pris > 0 ? " · déclenchée" : "");
          if (t.terme) { cat.setAttribute("data-terme", t.terme); cat.setAttribute("tabindex", "0"); cat.setAttribute("role", "button"); cat.style.cursor = "help"; }
          s("text", { x: xl, y: ty + 15, class: pris > 0 ? "t-fort" : "" }, g).textContent = f.etroit ? t.c : t.n;
          s("text", { x: xl, y: ty + 29, class: "t-petit", style: pris > 0 ? "fill:var(--as-violet)" : null }, g).textContent = pris > 0 ? "prend " + M(pris) + (t.retro ? (f.etroit ? ` (${M(pris * t.retro)} rétro.)` : `, dont ${M(pris * t.retro)} rétrocédés`) : "") : "non touchée";
        });
        s("line", { x1: 0, x2: tw + (et.S > 200 ? rw + 14 : 6), y1: y(et.S), y2: y(et.S), stroke: "#f4f1ea", "stroke-width": 2 }, g);
        s("text", { x: 4, y: y(et.S) - 6, class: "t-fort" }, g).textContent = "Sinistre " + M(et.S);
        out.innerHTML = Object.values(P).map((p) => `<div><span style="color:${p.col}">■</span> ${esc(p.n)}<strong>${M(Math.round(p.v))}</strong>${et.S ? fmt((p.v / et.S) * 100, 0) + " %" : ""}</div>`).join("");
        const noms = declenchees.map((t) => t.c);
        recit.innerHTML = et.S <= 50
          ? `Sinistre de ${M(et.S)} : il reste dans la rétention, la ${f.terme("cedante", "cédante")} paie seule. La réassurance n'est pas sollicitée.`
          : `Sinistre de ${M(et.S)} : ${declenchees.length} tranche${declenchees.length > 1 ? "s" : ""} déclenchée${declenchees.length > 1 ? "s" : ""} (${esc(noms.join(", "))}).`
            + (et.S > 200 ? ` Le réassureur de la deuxième tranche récupère ${fmt(40)} % de sa part auprès de ses rétrocessionnaires : c'est la ${f.terme("retrocession", "rétrocession")}.` : "")
            + (et.S > 500 ? ` Au-delà de ${M(500)}, les investisseurs de l'${f.terme("cat-bond", "obligation catastrophe")} perdent tout ou partie de leur capital.` : "")
            + (et.S > 1000 ? ` Au-delà de ${M(1000)}, le programme est épuisé : la cédante paie à nouveau.` : "");
      }
      const curseur = AS.curseur(ctr, { label: "Réglage fin du coût", min: 0, max: 1600, pas: 10, valeur: et.S, format: M, auChange: (v) => { et.S = v; dessiner(); } });
      dessiner();
    },
  });

  /* 2. Simulateur de traité */
  AS.enregistrer("a3-simulateur-traite", {
    titre: "Simulateur de traité : part cédée, part conservée",
    nature: "peda",
    genre: "simulateur de traité",
    lede: "Choisissez un type de traité, réglez ses paramètres et le montant du sinistre. Les valeurs de départ reprennent les exemples de l'article.",
    notePied: "Montants pédagogiques. Les traités réels prévoient aussi des limites de capacité, des reconstitutions et des commissions qui ne sont pas modélisées ici.",
    rendu(corps, f) {
      const et = f.etat;
      et.t = et.t || "qp";
      et.p = et.p || { qp: { taux: 40, S: 10 }, ep: { plein: 2, si: 10, S: 6 }, xs: { prio: 10, portee: 40, S: 35 }, sl: { seuil: 110, portee: 30, sp: 130 } };
      const cmd = h("div", { classe: "as-cmd" }, corps);
      AS.segment(cmd, "Type de traité", [{ v: "qp", l: "Quote-part" }, { v: "ep", l: "Excédent de plein" }, { v: "xs", l: "Excédent de sinistre" }, { v: "sl", l: "Stop-loss" }], et.t, (v) => { et.t = v; corps.innerHTML = ""; AS.visuels["a3-simulateur-traite"].rendu(corps, f); });
      const ctr = h("div", {}, corps);
      const out = h("div", { classe: "as-sortie", "aria-live": "polite" }, corps);
      const expl = h("p", { classe: "as-note" }, corps);
      const L = f.largeur, H = 70;
      const svg = AS.svg(corps, L, H, "Répartition du sinistre entre cédante et réassureur");
      const p = et.p[et.t];
      const primes = 100;
      function calc() {
        if (et.t === "qp") return { S: p.S, ced: (p.taux / 100) * p.S, e: `Le réassureur prend ${fmt(p.taux)} % de chaque sinistre, quel que soit son montant.` };
        if (et.t === "ep") { const tx = Math.max(0, (p.si - p.plein) / p.si); return { S: p.S, ced: tx * p.S, e: `Somme assurée ${M(p.si)}, plein ${M(p.plein)} : le risque est cédé à ${fmt(tx * 100, 0)} %, et chaque sinistre dans la même proportion.` }; }
        if (et.t === "xs") { const c = Math.min(Math.max(p.S - p.prio, 0), p.portee); return { S: p.S, ced: c, e: `Traité « ${fmt(p.portee)} XS ${fmt(p.prio)} » : le réassureur paie la tranche entre ${M(p.prio)} et ${M(p.prio + p.portee)}.${p.S > p.prio + p.portee ? " Au-delà, le sinistre revient à la cédante." : ""}` }; }
        const S = (p.sp / 100) * primes, c = (Math.min(Math.max(p.sp - p.seuil, 0), p.portee) / 100) * primes;
        return { S, ced: c, e: `Primes annuelles de ${M(primes)}. Le réassureur prend en charge le ratio sinistres à primes entre ${fmt(p.seuil)} % et ${fmt(p.seuil + p.portee)} %.` };
      }
      function dessiner() {
        const r = calc();
        const cons = r.S - r.ced;
        svg.innerHTML = "";
        const x = AS.lin(0, Math.max(r.S, 1), 0, L - 2);
        s("rect", { x: 0, y: 8, width: Math.max(0, x(cons) - 1), height: 34, fill: C[0], class: "anim" }, svg);
        s("rect", { x: x(cons), y: 8, width: Math.max(0, x(r.S) - x(cons)), height: 34, fill: C[3], class: "anim" }, svg);
        s("text", { x: 0, y: 60, class: "t-petit" }, svg).textContent = "Conservé par la cédante";
        s("text", { x: L - 2, y: 60, "text-anchor": "end", class: "t-petit" }, svg).textContent = "Cédé au réassureur";
        out.innerHTML = `<div>${et.t === "sl" ? "Sinistres de l'année" : "Sinistre"}<strong>${M(r.S)}</strong></div><div><span style="color:${C[0]}">■</span> Conservé<strong>${M(cons)}</strong></div><div><span style="color:${C[3]}">■</span> Cédé<strong>${M(r.ced)}</strong></div><div>Part cédée<strong>${r.S ? fmt((r.ced / r.S) * 100, 0) : 0} %</strong></div>`;
        expl.textContent = r.e;
      }
      const cur = (label, k, min, max, pas, fm) => AS.curseur(ctr, { label, min, max, pas, valeur: p[k], format: fm || M, auChange: (v) => { p[k] = v; dessiner(); } });
      const pc = (v) => fmt(v) + " %";
      if (et.t === "qp") { cur("Taux de cession", "taux", 0, 90, 5, pc); cur("Sinistre", "S", 0, 100, 1); }
      if (et.t === "ep") { cur("Plein de conservation", "plein", 0.5, 10, 0.5); cur("Somme assurée", "si", 0.5, 50, 0.5); cur("Sinistre", "S", 0, 50, 0.5); }
      if (et.t === "xs") { cur("Priorité", "prio", 0, 50, 1); cur("Portée", "portee", 0, 100, 5); cur("Sinistre", "S", 0, 150, 1); }
      if (et.t === "sl") { cur("Seuil (S/P)", "seuil", 80, 150, 5, pc); cur("Portée (points de S/P)", "portee", 10, 60, 5, pc); cur("Sinistres de l'année (S/P)", "sp", 40, 200, 5, pc); }
      dessiner();
    },
  });

  /* 3. Les flux du régime CatNat */
  AS.enregistrer("a3-schema-catnat", {
    titre: "Les flux du régime CatNat",
    nature: "mixte",
    genre: "schéma de flux",
    lede: "Quatre éléments font le régime. Parcourez-les dans l'ordre, puis comparez la surprime avant et après 2025.",
    rendu(corps, f) {
      const et = f.etat;
      et.pas = et.pas || 0;
      et.an = et.an || "apres";
      const etapes = [
        { t: "Une garantie obligatoire", d: "Tout contrat de dommages aux biens inclut la garantie catastrophes naturelles. L'assureur ne peut pas la refuser.", n: ["assure", "assureur"] },
        { t: "Une surprime à taux unique", d: "Appliquée à la prime dommages, au même taux pour tous les biens, quelle que soit leur exposition.", n: ["assure", "assureur"] },
        { t: "Une reconnaissance administrative", d: "L'indemnisation n'est déclenchée que par un arrêté interministériel de catastrophe naturelle sur la commune.", n: ["etat", "assureur", "assure"] },
        { t: "Une réassurance publique illimitée", d: "La CCR propose une quote-part et un stop-loss, adossés à la garantie de l'État.", n: ["assureur", "ccr", "etat"] },
      ];
      const pas = h("div", { classe: "as-pas", role: "group", "aria-label": "Étapes" }, corps);
      etapes.forEach((e, i) => h("button", { type: "button", texte: `${i + 1}. ${e.t}` }, pas).addEventListener("click", () => { et.pas = i; maj(); }));
      const txt = h("p", { classe: "as-note", "aria-live": "polite", style: "min-height:2.6em" }, corps);
      const L = f.largeur, nar = f.etroit, H = nar ? 210 : 140;
      const svg = AS.svg(corps, L, H, "Schéma des flux du régime CatNat");
      const defs = s("defs", {}, svg);
      const mk = s("marker", { id: "fl-cn", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, defs);
      s("path", { d: "M0,0 L10,5 L0,10 z", fill: "rgba(244,241,234,.7)" }, mk);
      const bw = nar ? 150 : Math.min(180, (L - 60) / 4), bh = 46;
      const pos = nar
        ? { assure: [10, 10], assureur: [L - bw - 10, 10], ccr: [L - bw - 10, 150], etat: [10, 150] }
        : { assure: [0, 70], assureur: [(L - bw) / 3, 70], ccr: [(2 * (L - bw)) / 3, 70], etat: [L - bw, 70] };
      const nom = { assure: "Assuré", assureur: "Assureur", ccr: "CCR", etat: "État" };
      const noeuds = {};
      Object.keys(pos).forEach((k) => {
        const [x, y] = pos[k];
        const gN = s("g", {}, svg);
        s("rect", { x, y, width: bw, height: bh, rx: 3, fill: "#121418", stroke: "rgba(244,241,234,.3)" }, gN);
        s("text", { x: x + bw / 2, y: y + bh / 2 + 5, "text-anchor": "middle", class: "t-fort t-serif", style: "font-size:17px" }, gN).textContent = nom[k];
        noeuds[k] = gN;
      });
      const fleche = (a, b, lab, dy, cle) => {
        const [xa, ya] = pos[a], [xb, yb] = pos[b];
        let x1, y1, x2, y2;
        if (Math.abs(ya - yb) < 5) { const d = xb > xa ? 1 : -1; x1 = xa + (d > 0 ? bw : 0); x2 = xb + (d > 0 ? 0 : bw); y1 = y2 = ya + bh / 2 + dy; }
        else { x1 = x2 = xa + bw / 2 + dy; y1 = ya + (yb > ya ? bh : 0); y2 = yb + (yb > ya ? 0 : bh); }
        const gF = s("g", { "data-arcs": a + "-" + b }, svg);
        s("line", { x1, y1, x2, y2, stroke: "rgba(244,241,234,.6)", "marker-end": "url(#fl-cn)" }, gF);
        const t = s("text", { x: (x1 + x2) / 2 + (x1 === x2 ? 8 : 0), y: (y1 + y2) / 2 + (x1 === x2 ? 4 : dy < 0 ? -6 : 14), "text-anchor": x1 === x2 ? "start" : "middle", class: "t-petit" }, gF);
        t.textContent = lab;
        return gF;
      };
      const tauxApres = f.v("fr.catnat.surprime_taux"), tauxAvant = f.v("fr.catnat.surprime_taux_avant");
      fleche("assure", "assureur", "prime + surprime", -8);
      fleche("assureur", "assure", "indemnité", 8);
      fleche("assureur", "ccr", "cession", -8);
      fleche("ccr", "assureur", "remboursement", 8);
      if (nar) { fleche("etat", "ccr", "garantie", -8); fleche("etat", "assure", "arrêté", 0); }
      else { fleche("etat", "ccr", "garantie illimitée", -8); }
      if (!nar) {
        const [xe] = pos.etat, [xa] = pos.assure;
        const p = s("path", { d: `M${xe + bw / 2},70 C${xe + bw / 2},14 ${xa + bw / 2},14 ${xa + bw / 2},68`, fill: "none", stroke: "rgba(244,241,234,.6)", "stroke-dasharray": "4 3", "marker-end": "url(#fl-cn)" }, svg);
        p.setAttribute("data-arcs", "etat-assure");
        s("text", { x: (xe + xa + bw) / 2, y: 24, "text-anchor": "middle", class: "t-petit" }, svg).textContent = "arrêté interministériel de catastrophe naturelle";
      }
      // surprime
      const cmd = h("div", { classe: "as-cmd", style: "margin-top:1rem" }, corps);
      AS.segment(cmd, "Période", [{ v: "avant", l: "Avant 2025" }, { v: "apres", l: "Depuis le 1er janvier 2025" }], et.an, (v) => { et.an = v; surp(); });
      const so = h("div", { classe: "as-sortie", "aria-live": "polite" }, corps);
      const surp = () => {
        const t = et.an === "avant" ? tauxAvant : tauxApres;
        so.innerHTML = `<div>Taux de la surprime<strong>${fmt(t)} %</strong></div><div>Pour 100 € de prime dommages<strong>${fmt(t)} €</strong>de surprime CatNat</div><div>Part des sinistres prise par la CCR<strong>${fmt(f.v("fr.catnat.part_ccr_moyenne"))} %</strong>en moyenne récente</div>`;
      };
      f.ind("fr.catnat.surprime_taux_avant"); f.ind("fr.catnat.part_ccr_moyenne");
      function maj() {
        const e = etapes[et.pas];
        txt.innerHTML = `<b>${et.pas + 1}. ${esc(e.t)}.</b> ${esc(e.d)}`;
        pas.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === et.pas)));
        Object.keys(noeuds).forEach((k) => noeuds[k].setAttribute("opacity", e.n.includes(k) ? 1 : 0.3));
      }
      maj(); surp();
    },
  });

  /* 4. Coût annuel moyen du régime CatNat */
  AS.enregistrer("a3-courbe-catnat", {
    titre: "Coût annuel moyen du régime CatNat : la rupture des années 2010",
    nature: "mixte",
    genre: "courbe",
    lede: "La CCR publie des moyennes par période plutôt qu'une série annuelle. La moyenne 1982-2015 se déduit du cumul et de la moyenne 2016-2024.",
    notePied: "Moyenne 1982-2015 calculée : (coût cumulé 1982-2024 − 9 × moyenne 2016-2024) / 34. L'illustration 2050 applique la hausse estimée par la CCR à la moyenne 2016-2024 ; l'étude de la CCR peut retenir une autre base. Ce n'est pas une prévision.",
    rendu(corps, f) {
      const et = f.etat;
      const cum = f.v("fr.catnat.cout_cumule_1982_2024"), m16 = f.v("fr.catnat.cout_moyen_2016_2024"), mLong = f.v("fr.catnat.cout_moyen_1982_2024");
      const r22 = f.v("fr.catnat.cout_2022"), proj = f.v("fr.catnat.projection_2050");
      f.ind("fr.catnat.sp_2016_2024");
      const m82 = (cum - 9 * m16) / 34;
      const cmd = h("div", { classe: "as-cmd" }, corps);
      const lb = h("label", { style: "display:inline-flex;gap:.5rem;align-items:center;cursor:pointer" }, cmd);
      const cb = h("input", { type: "checkbox" }, lb);
      cb.checked = !!et.p2050;
      lb.appendChild(document.createTextNode("Afficher l'illustration 2050"));
      cb.addEventListener("change", () => { et.p2050 = cb.checked; corps.innerHTML = ""; AS.visuels["a3-courbe-catnat"].rendu(corps, f); });
      const L = f.largeur, H = 300, ml = 40, mb = 26;
      const svg = AS.svg(corps, L, H, "Coût annuel moyen du régime CatNat par période");
      const bulle = AS.bulle(corps);
      const xMax = et.p2050 ? 2050 : 2026;
      const x = AS.lin(1982, xMax, ml, L - 10), y = AS.lin(0, 4.5, H - mb, 12);
      [0, 1, 2, 3, 4].forEach((v) => {
        s("line", { x1: ml, x2: L - 10, y1: y(v), y2: y(v), stroke: "rgba(244,241,234,.08)" }, svg);
        s("text", { x: ml - 8, y: y(v) + 4, "text-anchor": "end", class: "t-petit" }, svg).textContent = v;
      });
      s("text", { x: 0, y: 8, class: "t-petit" }, svg).textContent = "Md€ par an";
      (et.p2050 ? [1982, 2000, 2016, 2024, 2050] : [1982, 1990, 2000, 2010, 2016, 2024]).forEach((a) => s("text", { x: x(a), y: H - 6, "text-anchor": "middle", class: "t-petit" }, svg).textContent = a);
      const seg = (a, b, v, col, lab, html, dash, cle) => {
        const gS = s("g", {}, svg);
        s("rect", { x: x(a), y: y(v), width: x(b) - x(a), height: y(0) - y(v), fill: col, "fill-opacity": dash ? 0.06 : 0.16 }, gS);
        s("line", { x1: x(a), x2: x(b), y1: y(v), y2: y(v), stroke: col, "stroke-width": 2.5, "stroke-dasharray": dash || null }, gS);
        s("text", { x: x(a) + 6, y: y(v) - 8, class: "t-fort" }, gS).textContent = lab;
        AS.survol(gS, bulle, html, cle ? () => AS.ficheKpi(cle) : null);
      };
      seg(1982, 2016, m82, C[7], fmt(m82, 2) + " Md€", `<b>1982-2015</b><br>Moyenne ${fmt(m82, 2)} Md€ par an <span class="as-peda">(calculé)</span>`);
      seg(2016, 2025, m16, C[1], fmt(m16, 2) + " Md€", `<b>2016-2024</b><br>Moyenne ${fmt(m16, 2)} Md€ par an<br>Ratio S/P du régime : ${fmt(f.v("fr.catnat.sp_2016_2024"))} %`, null, "fr.catnat.cout_moyen_2016_2024");
      s("line", { x1: x(1982), x2: x(2025), y1: y(mLong), y2: y(mLong), stroke: "rgba(244,241,234,.5)", "stroke-dasharray": "2 4" }, svg);
      s("text", { x: x(1997), y: y(mLong) - 6, class: "t-petit" }, svg).textContent = `moyenne 1982-2024 : ${fmt(mLong, 2)}`;
      const pt = s("circle", { cx: x(2022.5), cy: y(r22), r: 6, fill: C[1] }, svg);
      s("text", { x: x(2022.5) - 10, y: y(r22) + 4, "text-anchor": "end", class: "t-fort" }, svg).textContent = `2022 : ${fmt(r22, 1)} Md€`;
      AS.survol(pt, bulle, `<b>2022, année record</b><br>${fmt(r22, 1)} Md€, presque entièrement dus à la sécheresse`, () => AS.ficheKpi("fr.catnat.cout_2022"));
      if (et.p2050) {
        const v = m16 * (1 + proj / 100);
        seg(2025, 2050, v, C[4], "illustration : " + fmt(v, 2), `<b>Illustration 2050</b><br>${fmt(m16, 2)} × (1 + ${fmt(proj)} %) = ${fmt(v, 2)} Md€ <span class="as-peda">(calculé, pas une prévision)</span>`, "5 4", "fr.catnat.projection_2050");
      }
      h("p", { classe: "as-note", html: `Le coût moyen a plus que doublé entre les deux périodes : ${fmt(m16 / m82, 1)} fois <span class="as-peda">(calculé)</span>. Sur 2016-2024, le ratio sinistres à primes du régime atteint ${f.chiffre("fr.catnat.sp_2016_2024")}.` }, corps);
    },
  });
})();
