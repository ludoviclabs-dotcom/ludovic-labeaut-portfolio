/*
 * Dossier « L'assurance » : noyau des figures.
 * - charge le référentiel unique et le glossaire (donnees/*.json) ;
 * - formate les nombres en français ;
 * - résout une clé (« fr.vie.ppb ») ou un point de série (« fr.epargne.livret_a_taux@2025-02-01 ») ;
 * - monte les figures déclarées par <div data-visuel="id">, avec cadre, étiquette et pied de sources automatique ;
 * - gère le tiroir KPI, le glossaire contextuel, les infobulles, l'apparition au défilement et le scrollytelling.
 * Aucun chiffre de donnée n'est écrit dans les composants : ils passent tous par f.v(clé) ou f.ind(clé).
 */
(function () {
  "use strict";
  const AS = (window.AS = window.AS || {});
  const SVGNS = "http://www.w3.org/2000/svg";
  const script = document.currentScript;
  AS.base = script ? script.src.replace(/moteur\/noyau\.js.*$/, "") : "/dossiers/assurance/";
  AS.reduit = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  AS.couleurs = ["#e2c27d", "#d9826a", "#6fbfa8", "#7fa7d4", "#a99ad8", "#a7bf6e", "#d98fb0", "#93a3b4"];
  AS.visuels = AS.visuels || {};

  /* ---------- Données ---------- */
  AS.charger = function () {
    if (AS._charge) return AS._charge;
    const j = (n) => fetch(AS.base + "donnees/" + n, { cache: "no-cache" }).then((r) => {
      if (!r.ok) throw new Error("[assurance] lecture impossible : " + n);
      return r.json();
    });
    AS._charge = Promise.all([j("referentiel-assurance-2025.json"), j("glossaire.json")]).then(([ref, glo]) => {
      AS.ref = ref;
      AS.glo = glo;
      AS.termes = {};
      glo.termes.forEach((t) => (AS.termes[t.id] = t));
      return AS;
    });
    return AS._charge;
  };

  /** Indicateur complet pour une clé ou un point de série. Lève une erreur si la clé n'existe pas. */
  AS.ind = function (cle) {
    const ref = AS.ref;
    if (cle.includes("@")) {
      const [sk, pt] = cle.split("@");
      const s = ref.series[sk];
      if (!s || !(pt in s.points)) throw new Error("[assurance] point de série inconnu : " + cle);
      const sp = s.sources_points && s.sources_points[pt];
      return Object.assign({}, s, { cle, serie: sk, point: pt, valeur: s.points[pt], date_reference: pt, points: undefined, sources_points: undefined },
        sp ? { source: sp[0], localisation: sp[1] } : {});
    }
    const i = ref.indicateurs[cle];
    if (!i) throw new Error("[assurance] clé inconnue : " + cle);
    return Object.assign({ cle }, i);
  };
  AS.serie = function (cle) {
    const s = AS.ref.series[cle];
    if (!s) throw new Error("[assurance] série inconnue : " + cle);
    return Object.assign({ cle }, s);
  };
  AS.source = (id) => (AS.ref.sources[id] ? Object.assign({ id }, AS.ref.sources[id]) : { id, organisme: id, titre: id });

  const decimales = (v) => {
    const s = String(v);
    const i = s.indexOf(".");
    return i < 0 || /e/i.test(s) ? 0 : s.length - i - 1;
  };
  /** Format français : espace fine insécable pour les milliers, virgule décimale, signe moins typographique. */
  AS.fmt = function (v, dec) {
    if (v === null || v === undefined || Number.isNaN(v)) return "n.d.";
    if (typeof v === "string") return /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(v + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }).replace(/^1 /, "1er ") : v;
    const d = dec === undefined ? decimales(v) : dec;
    return new Intl.NumberFormat("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d })
      .format(v)
      .replace(/[   ]/g, " ")
      .replace(/^-/, "−");
  };
  /** Unité courte pour l'affichage. */
  AS.unite = function (u) {
    if (!u || u === "date") return "";
    if (u.startsWith("% ") || u.startsWith("%")) return "%";
    if (u === "Md€/an") return "Md€ par an";
    return u;
  };
  AS.esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------- Fabrique DOM et SVG ---------- */
  AS.s = function (tag, attrs, parent) {
    const n = document.createElementNS(SVGNS, tag);
    for (const k in attrs || {}) if (attrs[k] !== undefined && attrs[k] !== null) {
      if (k === "texte") n.textContent = attrs[k];
      else n.setAttribute(k, attrs[k]);
    }
    if (parent) parent.appendChild(n);
    return n;
  };
  AS.h = function (tag, attrs, parent) {
    const n = document.createElement(tag);
    for (const k in attrs || {}) if (attrs[k] !== undefined && attrs[k] !== null) {
      if (k === "html") n.innerHTML = attrs[k];
      else if (k === "texte") n.textContent = attrs[k];
      else if (k === "classe") n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    }
    if (parent) parent.appendChild(n);
    return n;
  };
  AS.svg = function (parent, l, h, label) {
    return AS.s("svg", { viewBox: `0 0 ${l} ${h}`, role: "img", "aria-label": label || "", preserveAspectRatio: "xMinYMin meet" }, parent);
  };
  /** Commande segmentée accessible. options : [{v, l}] */
  AS.segment = function (parent, label, options, actif, auChoix) {
    const w = AS.h("div", { classe: "as-seg", role: "group", "aria-label": label }, parent);
    options.forEach((o) => {
      const b = AS.h("button", { type: "button", "aria-pressed": String(o.v === actif), texte: o.l }, w);
      b.addEventListener("click", () => {
        w.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", "false"));
        b.setAttribute("aria-pressed", "true");
        auChoix(o.v);
      });
    });
    return w;
  };
  /** Curseur étiqueté avec sortie formatée. */
  AS.curseur = function (parent, o) {
    const id = "as-c-" + Math.random().toString(36).slice(2, 8);
    const w = AS.h("div", { classe: "as-curseur" }, parent);
    AS.h("label", { for: id, texte: o.label }, w);
    const i = AS.h("input", { type: "range", id, min: o.min, max: o.max, step: o.pas || 1, value: o.valeur }, w);
    const out = AS.h("output", { for: id }, w);
    const maj = () => {
      const v = parseFloat(i.value);
      out.textContent = (o.format || ((x) => AS.fmt(x)))(v);
      o.auChange(v);
    };
    i.addEventListener("input", maj);
    out.textContent = (o.format || ((x) => AS.fmt(x)))(parseFloat(i.value));
    return i;
  };
  /** Échelle linéaire minimale. */
  AS.lin = (d0, d1, r0, r1) => {
    const f = (x) => r0 + ((x - d0) / (d1 - d0 || 1)) * (r1 - r0);
    f.inv = (y) => d0 + ((y - r0) / (r1 - r0 || 1)) * (d1 - d0);
    return f;
  };

  /* ---------- Infobulle ---------- */
  AS.bulle = function (conteneur) {
    const b = AS.h("div", { classe: "as-bulle", role: "status", "aria-live": "polite" }, conteneur);
    return {
      montrer(evt, html) {
        b.innerHTML = html;
        b.setAttribute("data-visible", "");
        const r = conteneur.getBoundingClientRect();
        let x, y;
        if (evt && evt.clientX !== undefined && evt.type !== "focus") {
          x = evt.clientX - r.left;
          y = evt.clientY - r.top;
        } else {
          const t = (evt && evt.target) || evt;
          const tr = t.getBoundingClientRect();
          x = tr.left + tr.width / 2 - r.left;
          y = tr.top - r.top;
        }
        const bl = b.offsetWidth, bh = b.offsetHeight;
        x = Math.max(0, Math.min(r.width - bl, x + 12));
        y = y - bh - 10 < 0 ? y + 16 : y - bh - 10;
        b.style.left = x + "px";
        b.style.top = y + "px";
      },
      cacher() { b.removeAttribute("data-visible"); },
    };
  };
  /** Rend un élément SVG focalisable et lui attache une infobulle (souris et clavier). */
  AS.survol = function (el, bulle, html, auClic) {
    el.setAttribute("tabindex", "0");
    el.style.cursor = auClic ? "pointer" : "default";
    const h = typeof html === "function" ? html : () => html;
    el.addEventListener("mousemove", (e) => bulle.montrer(e, h()));
    el.addEventListener("mouseleave", () => bulle.cacher());
    el.addEventListener("focus", (e) => bulle.montrer(e, h()));
    el.addEventListener("blur", () => bulle.cacher());
    if (auClic) {
      el.addEventListener("click", auClic);
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); auClic(e); } });
    }
  };

  /* ---------- Contexte d'une figure : traçabilité des clés ---------- */
  function contexte(id) {
    const cles = new Map();
    const f = {
      id,
      etat: {},
      cles,
      ind(cle) { const i = AS.ind(cle); cles.set(cle, i); return i; },
      v(cle) { return f.ind(cle).valeur; },
      serie(cle) { const s = AS.serie(cle); cles.set(cle, s); return s; },
      /** Chiffre cliquable (ouvre le tiroir KPI), avec badge si « à vérifier ». */
      chiffre(cle, o) {
        o = o || {};
        const i = f.ind(cle);
        const u = o.unite !== undefined ? o.unite : AS.unite(i.unite);
        const txt = AS.fmt(i.valeur, o.dec) + (u ? " " + u : "");
        return `<button type="button" class="as-chiffre" data-cle="${AS.esc(cle)}" aria-label="${AS.esc(i.libelle)} : ${AS.esc(txt)}. Ouvrir la fiche">${txt}</button>${badge(i)}`;
      },
      terme(id, texte) {
        const t = AS.termes[id];
        if (!t) throw new Error("[assurance] terme inconnu : " + id);
        return `<button type="button" class="as-terme" data-terme="${id}">${AS.esc(texte || t.terme)}</button>`;
      },
      badge: (cle) => badge(f.ind(cle)),
    };
    return f;
  }
  function badge(i) {
    return i.statut === "à vérifier" ? '<span class="as-av" title="Chiffre non encore confirmé sur source primaire">à vérifier</span>' : "";
  }
  AS.badge = badge;

  /** Pied de figure : sources groupées, localisations, statuts et millésime. */
  function pied(f, def) {
    const parSource = new Map();
    let av = 0;
    f.cles.forEach((i) => {
      if (i.statut === "à vérifier") av++;
      const ajoute = (sid, loc) => {
        if (!sid) return;
        if (!parSource.has(sid)) parSource.set(sid, new Set());
        if (loc) parSource.get(sid).add(loc);
      };
      if (i.sources_points) Object.values(i.sources_points).forEach(([sid, loc]) => ajoute(sid, loc));
      else ajoute(i.source, i.localisation);
    });
    const parts = [];
    parSource.forEach((locs, sid) => {
      const s = AS.source(sid);
      const t = `${AS.esc(s.organisme)}, ${AS.esc(s.titre)}`;
      const lien = s.url ? `<a href="${AS.esc(s.url)}" target="_blank" rel="noopener">${t}</a>` : t;
      parts.push(lien + (locs.size ? ` (${AS.esc([...locs].slice(0, 4).join(" ; "))})` : ""));
    });
    const m = AS.ref.meta;
    let html = "";
    if (parts.length) html += `<b>Sources.</b> ${parts.join(" · ")}. `;
    if (def.notePied) html += def.notePied + " ";
    html += `Millésime ${AS.esc(m.millesime)}, données arrêtées au ${new Date(m.date_arrete).toLocaleDateString("fr-FR")}. `;
    if (f.cles.size) html += `${f.cles.size} chiffre${f.cles.size > 1 ? "s" : ""} appelé${f.cles.size > 1 ? "s" : ""} depuis le référentiel${av ? `, dont <span class="as-av">${av} à vérifier</span>` : ""}.`;
    return html;
  }

  const ETIQ = {
    donnee: "Données sourcées",
    mixte: "Données sourcées et calculs",
    peda: "Exemple pédagogique",
    schema: "Schéma",
    editorial: "Jugement éditorial",
  };

  AS.enregistrer = function (id, def) { AS.visuels[id] = def; };

  /** Monte toutes les figures [data-visuel] présentes sous racine. */
  AS.monter = async function (racine) {
    await AS.charger();
    (racine || document).querySelectorAll("[data-visuel]").forEach((hote) => {
      if (hote.__monte) return;
      hote.__monte = true;
      const id = hote.getAttribute("data-visuel");
      const def = AS.visuels[id];
      if (!def) { console.error("[assurance] visuel non enregistré : " + id); return; }
      const fig = AS.h("figure", { classe: "as-fig as-rev", id: "fig-" + id, "aria-labelledby": "t-" + id });
      const tete = AS.h("div", { classe: "as-fig__tete" }, fig);
      AS.h("h3", { classe: "as-fig__titre", id: "t-" + id, texte: (hote.getAttribute("data-titre") || def.titre).replace(/ ([:;!?])/g, "\u202f$1") }, tete);
      AS.h("span", { classe: "as-fig__etiq" + (def.nature === "peda" || def.nature === "editorial" ? " as-fig__etiq--peda" : ""), texte: ETIQ[def.nature] || "" }, tete);
      const lede = def.lede ? AS.h("p", { classe: "as-fig__lede" }, fig) : null;
      const corps = AS.h("div", { classe: "as-fig__corps" }, fig);
      const piedEl = AS.h("figcaption", { classe: "as-fig__pied" }, fig);
      hote.replaceWith(fig);
      const f = contexte(id);
      f.corps = corps;
      f.fig = fig;
      const rendre = () => {
        f.cles.clear();
        corps.innerHTML = "";
        f.largeur = Math.max(300, Math.round(corps.clientWidth || fig.clientWidth || 720));
        f.etroit = f.largeur < 560;
        try {
          if (lede) lede.innerHTML = typeof def.lede === "function" ? def.lede(f) : def.lede;
          def.rendu(corps, f);
        } catch (e) {
          console.error(e);
          corps.innerHTML = `<p class="as-av">Erreur de rendu : ${AS.esc(e.message)}</p>`;
        }
        piedEl.innerHTML = pied(f, def);
      };
      rendre();
      let l0 = f.largeur, t;
      new ResizeObserver(() => {
        clearTimeout(t);
        t = setTimeout(() => {
          const l = Math.round(corps.clientWidth);
          if (Math.abs(l - l0) > 24) { l0 = l; rendre(); }
        }, 150);
      }).observe(fig);
      observerApparition(fig);
    });
  };

  /* ---------- Apparition au défilement ---------- */
  let io;
  function observerApparition(el) {
    if (AS.reduit() || !("IntersectionObserver" in window)) { el.setAttribute("data-vu", ""); return; }
    io = io || new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.setAttribute("data-vu", ""); io.unobserve(e.target); AS.tracer(e.target); }
    }), { rootMargin: "0px 0px -8% 0px" });
    io.observe(el);
  }

  /**
   * Tracé progressif, une seule fois, à la première apparition d'une figure :
   * les filets et tracés au trait (path, line, polyline sans remplissage) se dessinent,
   * les aplats et le texte apparaissent en fondu court. Rien ne bouge en mouvement réduit,
   * et un nouveau rendu (redimensionnement, commande) s'affiche directement.
   */
  AS.tracer = function (fig) {
    if (AS.reduit() || fig.__trace) return;
    fig.__trace = true;
    const svgs = fig.querySelectorAll(".as-fig__corps svg");
    const traits = [], aplats = [];
    svgs.forEach((svg) => svg.querySelectorAll("path, line, polyline, rect, circle, text").forEach((el) => {
      const tag = el.tagName.toLowerCase();
      let trait = false;
      if (tag === "line" || tag === "polyline" || tag === "path") {
        const cs = getComputedStyle(el);
        trait = cs.stroke !== "none" && (tag === "line" || cs.fill === "none") && (cs.strokeDasharray === "none" || cs.strokeDasharray === "");
      }
      (trait ? traits : aplats).push(el);
    }));
    if (traits.length + aplats.length > 900) return;
    const DUREE = 900;
    traits.forEach((el) => {
      el.setAttribute("pathLength", "1");
      el.style.strokeDasharray = "1";
      el.style.strokeDashoffset = "1";
    });
    aplats.forEach((el) => { el.__op = el.style.opacity; el.style.opacity = "0"; });
    // deux images plus tard : l'état initial est peint avant la transition
    requestAnimationFrame(() => requestAnimationFrame(() => {
      traits.forEach((el) => {
        el.style.transition = `stroke-dashoffset ${DUREE}ms cubic-bezier(0.22, 1, 0.36, 1)`;
        el.style.strokeDashoffset = "0";
      });
      aplats.forEach((el) => {
        el.style.transition = "opacity 420ms ease-out 180ms";
        el.style.opacity = el.__op || "";
      });
      setTimeout(() => {
        traits.forEach((el) => {
          el.removeAttribute("pathLength");
          el.style.removeProperty("stroke-dasharray");
          el.style.removeProperty("stroke-dashoffset");
          el.style.removeProperty("transition");
        });
        aplats.forEach((el) => el.style.removeProperty("transition"));
      }, DUREE + 120);
    }));
  };

  /** Scrollytelling : appelle auPas(index) quand une étape passe au centre de l'écran. */
  AS.scrolly = function (etapes, auPas) {
    if (!("IntersectionObserver" in window)) { etapes.forEach((e) => e.setAttribute("data-actif", "")); auPas(etapes.length - 1); return; }
    const o = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) {
        etapes.forEach((x) => x.removeAttribute("data-actif"));
        e.target.setAttribute("data-actif", "");
        auPas(etapes.indexOf(e.target));
      }
    }), { rootMargin: "-45% 0px -45% 0px" });
    etapes.forEach((e) => o.observe(e));
  };

  /* ---------- Tiroir : fiche KPI et fiche glossaire ---------- */
  let tiroir, dernierFocus;
  function assurerTiroir() {
    if (tiroir) return tiroir;
    tiroir = AS.h("aside", { classe: "as-tiroir", role: "dialog", "aria-modal": "false", "aria-labelledby": "as-tiroir-t", tabindex: "-1" }, document.body);
    tiroir.hidden = true;
    return tiroir;
  }
  function ouvrir(html) {
    const t = assurerTiroir();
    dernierFocus = document.activeElement;
    t.innerHTML = `<button type="button" class="as-tiroir__fermer" aria-label="Fermer">×</button>` + html;
    t.hidden = false;
    requestAnimationFrame(() => t.setAttribute("data-ouvert", ""));
    t.querySelector(".as-tiroir__fermer").addEventListener("click", AS.fermerTiroir);
    t.querySelector(".as-tiroir__fermer").focus();
    t.scrollTop = 0;
  }
  AS.fermerTiroir = function () {
    if (!tiroir || tiroir.hidden) return;
    tiroir.removeAttribute("data-ouvert");
    const fin = () => { tiroir.hidden = true; };
    if (AS.reduit()) fin(); else setTimeout(fin, 650);
    if (dernierFocus && dernierFocus.focus) dernierFocus.focus();
  };

  /** Résout les {{clé}} d'un texte de glossaire en chiffres cliquables. */
  AS.resoudreTexte = function (txt) {
    return AS.esc(txt).replace(/\{\{([^}]+)\}\}/g, (m, cle) => {
      try {
        const i = AS.ind(cle.trim());
        return `<button type="button" class="as-chiffre" data-cle="${AS.esc(cle.trim())}">${AS.fmt(i.valeur)}</button>${badge(i)}`;
      } catch (e) { console.error(e); return `<span class="as-av">${AS.esc(cle)}</span>`; }
    });
  };

  AS.ficheKpi = function (cle) {
    const i = AS.ind(cle);
    const s = i.source ? AS.source(i.source) : null;
    const u = AS.unite(i.unite);
    const statut = i.statut === "vérifié" ? '<span style="color:#7cc4a0">vérifié</span>' : i.statut === "à vérifier" ? '<span class="as-av">à vérifier</span>' : `<span class="as-peda">${AS.esc(i.statut)}</span>`;
    let dl = `<dt>Statut</dt><dd>${statut}</dd>`;
    dl += `<dt>Date</dt><dd>${AS.esc(i.date_reference || "")}</dd>`;
    if (i.perimetre) dl += `<dt>Périmètre</dt><dd>${AS.esc(i.perimetre)}</dd>`;
    if (s) dl += `<dt>Source</dt><dd>${s.url ? `<a href="${AS.esc(s.url)}" target="_blank" rel="noopener">${AS.esc(s.organisme)}, ${AS.esc(s.titre)}</a>` : AS.esc(s.organisme + ", " + s.titre)}${s.date_publication ? `, ${AS.esc(s.date_publication)}` : ""}</dd>`;
    if (i.localisation) dl += `<dt>Où le lire</dt><dd>${AS.esc(i.localisation)}</dd>`;
    if (i.formule) dl += `<dt>Calcul</dt><dd>${AS.esc(i.formule)}</dd>`;
    dl += `<dt>Clé</dt><dd><code style="font-size:.78rem;color:rgba(244,241,234,.6)">${AS.esc(cle)}</code></dd>`;
    ouvrir(`<div class="as-tiroir__cat">${i.serie ? "Point de série" : "Indicateur"}</div>
      <h3 id="as-tiroir-t">${AS.esc(i.libelle)}</h3>
      <div class="as-tiroir__valeur">${AS.fmt(i.valeur)}<span style="font-size:1rem;margin-left:.3rem;font-family:Inter,sans-serif;color:rgba(244,241,234,.7)">${AS.esc(i.unite === "date" ? "" : i.unite || u)}</span></div>
      ${i.note ? `<p>${AS.esc(i.note)}</p>` : ""}
      <dl>${dl}</dl>`);
  };

  AS.ficheTerme = function (id) {
    const t = AS.termes[id];
    if (!t) return;
    let html = `<div class="as-tiroir__cat">${AS.esc(t.categorie || "Glossaire")}</div><h3 id="as-tiroir-t">${AS.esc(t.terme)}</h3>`;
    html += `<p>${AS.resoudreTexte(t.definition)}</p>`;
    const fd = t.fiche_decryptage;
    if (fd) {
      html += `<div class="as-fiche">`;
      if (fd.ce_que_ca_mesure) html += `<div><b>Ce que ça mesure</b><span>${AS.resoudreTexte(fd.ce_que_ca_mesure)}</span></div>`;
      if (fd.comment_l_interpreter) html += `<div><b>Comment l'interpréter</b><span>${AS.resoudreTexte(fd.comment_l_interpreter)}</span></div>`;
      if (fd.point_de_vigilance) html += `<div><b>Point de vigilance</b><span>${AS.resoudreTexte(fd.point_de_vigilance)}</span></div>`;
      html += `</div>`;
    }
    let dl = "";
    if (t.equivalents && t.equivalents.en) dl += `<dt>En anglais</dt><dd>${AS.esc(t.equivalents.en)}</dd>`;
    if (t.reference_juridique) dl += `<dt>Référence</dt><dd>${AS.esc(t.reference_juridique)}</dd>`;
    if (t.cles_referentiel && t.cles_referentiel.length) dl += `<dt>Chiffres</dt><dd>${t.cles_referentiel.filter((k) => { try { return AS.ind(k).statut === "vérifié"; } catch (e) { return false; } }).map((k) => `<button type="button" class="as-chiffre" data-cle="${AS.esc(k)}">${AS.esc(AS.ind(k).libelle)}</button>`).join("<br>")}</dd>`;
    if (t.voir_aussi && t.voir_aussi.length) dl += `<dt>Voir aussi</dt><dd>${t.voir_aussi.filter((v) => AS.termes[v]).map((v) => `<button type="button" class="as-terme" data-terme="${v}">${AS.esc(AS.termes[v].terme)}</button>`).join(", ")}</dd>`;
    if (dl) html += `<dl>${dl}</dl>`;
    ouvrir(html);
  };

  /** Index du glossaire (ouvert par le repère pédagogique). */
  AS.ficheGlossaire = function () {
    const parCat = {};
    AS.glo.termes.forEach((t) => (parCat[t.categorie] = parCat[t.categorie] || []).push(t));
    let html = `<div class="as-tiroir__cat">Repère pédagogique</div><h3 id="as-tiroir-t">Glossaire du dossier</h3>
      <p>${AS.glo.termes.length} termes. Les termes soulignés dans le texte ouvrent leur définition.</p>
      <input type="search" class="as-glo-filtre" placeholder="Filtrer un terme" aria-label="Filtrer le glossaire" style="width:100%;padding:.5rem .7rem;background:#0b0c0e;border:1px solid rgba(244,241,234,.26);color:#f4f1ea;border-radius:4px;font:inherit;font-size:.85rem">`;
    Object.keys(parCat).forEach((c) => {
      html += `<div class="as-fiche as-glo-cat"><div><b>${AS.esc(c)}</b><span>${parCat[c].sort((a, b) => a.terme.localeCompare(b.terme, "fr")).map((t) => `<button type="button" class="as-terme" data-terme="${t.id}">${AS.esc(t.terme)}</button>`).join(" · ")}</span></div></div>`;
    });
    ouvrir(html);
    const inp = tiroir.querySelector(".as-glo-filtre");
    inp.addEventListener("input", () => {
      const q = inp.value.trim().toLowerCase();
      tiroir.querySelectorAll(".as-glo-cat .as-terme").forEach((b) => (b.style.display = !q || b.textContent.toLowerCase().includes(q) ? "" : "none"));
    });
  };

  /** Repère pédagogique flottant : ouvre le glossaire et met en évidence les termes. */
  AS.repere = function () {
    if (document.querySelector(".as-repere")) return;
    const b = AS.h("button", { type: "button", classe: "as-repere", "aria-pressed": "false", "aria-label": "Repère pédagogique : glossaire et lecture guidée" }, document.body);
    b.innerHTML = `<svg viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="12" fill="none" stroke="#e2c27d" stroke-width="1"/><path d="M8 17.5 L13 7.5 L18 17.5 M10 13.8 H16" fill="none" stroke="#e2c27d" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Glossaire</span>`;
    b.addEventListener("click", () => {
      const on = b.getAttribute("aria-pressed") !== "true";
      b.setAttribute("aria-pressed", String(on));
      document.body.classList.toggle("as-lecture-guidee", on);
      if (on) AS.ficheGlossaire(); else AS.fermerTiroir();
    });
  };

  /**
   * Notes de marge : sur grand écran, place la définition courte du premier terme
   * de chaque paragraphe d'un conteneur .as-prose dans la marge droite.
   */
  AS.notesMarge = function (racine) {
    (racine || document).querySelectorAll(".as-prose p").forEach((p) => {
      if (p.__marge) return;
      const t = p.querySelector("[data-terme]");
      if (!t) return;
      const def = AS.termes[t.getAttribute("data-terme")];
      if (!def) return;
      p.__marge = true;
      const court = def.definition.split(/(?<=\.)\s/)[0];
      const a = AS.h("aside", { classe: "as-marge", "aria-hidden": "true" });
      a.innerHTML = `<b>${AS.esc(def.terme)}</b> ${AS.resoudreTexte(court)}`;
      p.insertBefore(a, p.firstChild);
    });
  };

  document.addEventListener("click", (e) => {
    const c = e.target.closest("[data-cle]");
    if (c && c.matches("button, a, [tabindex]")) { e.preventDefault(); AS.ficheKpi(c.getAttribute("data-cle")); return; }
    const t = e.target.closest("[data-terme]");
    if (t) { e.preventDefault(); AS.ficheTerme(t.getAttribute("data-terme")); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") AS.fermerTiroir();
    // termes du glossaire portés par un élément SVG focalisable (schémas) : Entrée ou Espace ouvrent la fiche
    if ((e.key === "Enter" || e.key === " ") && e.target.closest && e.target.matches("svg [data-terme]")) { e.preventDefault(); AS.ficheTerme(e.target.getAttribute("data-terme")); }
  });
})();
