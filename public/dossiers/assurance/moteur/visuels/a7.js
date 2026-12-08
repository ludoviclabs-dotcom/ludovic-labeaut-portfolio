/* Article 7 : synthèse et perspectives. */
(function () {
  "use strict";
  const { h, esc } = AS;

  /* 1. Le dossier en six indicateurs */
  AS.enregistrer("a7-recapitulatif", {
    titre: "Le dossier en six indicateurs",
    nature: "donnee",
    genre: "récapitulatif",
    lede: "Un chiffre par article. Chaque chiffre ouvre sa fiche ; chaque ligne renvoie à l'article qui le développe.",
    rendu(corps, f) {
      const L = [
        { a: 1, cle: "fr.placements.fa_total", t: "Un investisseur avant d'être un payeur", d: "de placements, majoritairement en dette" },
        { a: 2, cle: "fr.organismes.total", t: "Un marché à trois codes", d: "organismes, entre sociétés d'assurance, mutuelles et institutions de prévoyance", u: "organismes" },
        { a: 3, cle: "fr.catnat.sp_2016_2024", t: "Une solidarité climatique sous tension", d: "de sinistres rapportés aux primes du régime CatNat sur 2016-2024" },
        { a: 4, cle: "fr.prudentiel.scr_ratio", t: "Des bilans bien capitalisés", d: "de taux de couverture du SCR fin 2025, à ne pas comparer à un ratio RBC" },
        { a: 5, cle: "fr.vie.collecte_nette_acpr", t: "Une épargne qui arbitre", d: "de collecte nette en 2025, un record depuis 2011" },
        { a: 6, cle: "us.marche.part_mondiale", t: "Trois modèles, des risques communs", d: "des primes mondiales pour les seuls États-Unis" },
      ];
      const w = h("div", { classe: "as-defile" }, corps);
      const t = h("table", { classe: "as-table" }, w);
      const tb = h("tbody", {}, t);
      L.forEach((r) => {
        h("tr", { html: `<td style="width:3rem"><a href="#art-${r.a}" style="font-family:var(--as-serif);font-size:1.5rem;color:var(--as-or);text-decoration:none" aria-label="Aller à l'article ${r.a}">${r.a}</a></td>
          <td><span style="color:var(--as-ink);font-weight:500">${esc(r.t)}</span><br><span style="font-size:.8rem;color:var(--as-ink-3)">${esc(r.d)}</span></td>
          <td class="n" style="font-family:var(--as-serif);font-size:1.55rem;vertical-align:middle">${f.chiffre(r.cle, r.u ? { unite: "" } : undefined)}</td>` }, tb);
      });
    },
  });

  /* 2. Explorer les scénarios */
  const SC = [
    { n: "La normalisation", hyp: { Taux: "stables, à un niveau modéré", Climat: "sinistralité en hausse au rythme projeté", Démographie: "vieillissement tendanciel" },
      eff: [["Fonds en euros face aux livrets", "+", "reste compétitif"], ["Rachats", "=", "stables"], ["Régime CatNat", "+", "surprime ajustée progressivement"], ["Réassurance", "=", "capacité disponible, prix cycliques"], ["Solvabilité", "=", "ratios élevés et stables"], ["Retraite et dépendance", "+", "essor du PER, dépendance toujours mal couverte"]] },
    { n: "Le choc climatique", hyp: { Taux: "inchangés", Climat: "succession d'années extrêmes", Démographie: "vieillissement tendanciel" },
      eff: [["Fonds en euros face aux livrets", "=", "peu affecté"], ["Rachats", "=", "peu affectés"], ["Régime CatNat", "−", "réserves épuisées, intervention de l'État"], ["Réassurance", "−", "renchérit fortement"], ["Solvabilité", "−", "pression sur les assureurs dommages"], ["Retraite et dépendance", "=", "inchangé"]], debat: "Modulation de la surprime selon l'exposition, en rupture avec quarante ans de solidarité uniforme." },
    { n: "Le retour de l'instabilité des taux", hyp: { Taux: "remontée brutale après une poussée d'inflation", Climat: "sinistralité en hausse au rythme projeté", Démographie: "vieillissement tendanciel" },
      eff: [["Fonds en euros face aux livrets", "−", "les placements liquides redeviennent plus attractifs"], ["Rachats", "−", "en hausse"], ["Régime CatNat", "=", "inchangé"], ["Réassurance", "=", "inchangée"], ["Solvabilité", "±", "ratio soutenu, mais moins-values latentes et liquidité sous tension"], ["Retraite et dépendance", "=", "inchangé"]], debat: "PPB, pouvoirs du superviseur et fonds de garantie mis à l'épreuve." },
  ];
  const SIG = { "+": ["↗", "#7cc4a0", "favorable"], "−": ["↘", "#e58a72", "défavorable"], "=": ["→", "rgba(244,241,234,.6)", "neutre"], "±": ["↕", "#e2c27d", "ambivalent"] };
  AS.enregistrer("a7-explorateur-scenarios", {
    titre: "Explorer les scénarios : taux, climat, démographie",
    nature: "editorial",
    genre: "explorateur de scénarios",
    lede: "Trois récits contrastés pour 2040. Ce ne sont pas des prévisions : aucun chiffre n'y est projeté, les flèches indiquent un sens d'évolution pour le modèle français.",
    notePied: "Scénarios et sens d'évolution : construction éditoriale à partir de l'article 7.",
    rendu(corps, f) {
      const et = f.etat;
      et.s = et.s || 0;
      const pas = h("div", { classe: "as-pas", role: "group", "aria-label": "Scénarios" }, corps);
      SC.forEach((sc, i) => h("button", { type: "button", texte: `${i + 1}. ${sc.n}` }, pas).addEventListener("click", () => { et.s = i; maj(); }));
      const zone = h("div", { "aria-live": "polite" }, corps);
      function maj() {
        pas.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === et.s)));
        const sc = SC[et.s];
        zone.innerHTML = `<div class="as-cols">${Object.entries(sc.hyp).map(([k, v]) => `<div><p style="font-size:.7rem;letter-spacing:.14em;text-transform:uppercase;color:var(--as-ink-3);margin:0">${esc(k)}</p><p style="color:var(--as-ink);margin:.2rem 0 0">${esc(v)}</p></div>`).join("")}</div>
          <table class="as-table" style="margin-top:.8rem"><tbody>${sc.eff.map(([d, sg, t]) => `<tr><td>${esc(d)}</td><td style="width:2.4rem;text-align:center;font-size:1.2rem;color:${SIG[sg][1]}" aria-label="${SIG[sg][2]}">${SIG[sg][0]}</td><td style="color:var(--as-ink-2)">${esc(t)}</td></tr>`).join("")}</tbody></table>
          ${sc.debat ? `<p class="as-note"><b>Le débat qui s'ouvre.</b> ${esc(sc.debat)}</p>` : ""}
          <p class="as-note">Point commun aux trois récits : la valeur de l'assurance se déplace de l'indemnisation vers la gestion du risque, la prévention et l'allocation de long terme de l'épargne.</p>`;
      }
      maj();
    },
  });
})();
