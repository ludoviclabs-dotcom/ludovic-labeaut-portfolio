/*
 * Dossier Espace : comportements de lecture (écrit à la main, sans donnée).
 * Sans JavaScript, chaque page reste complète : sommaire ouvert, notes visibles, registre entier.
 *
 * - sommaire : chapitre et section actifs au défilement ; accordéon sous 1180 px ;
 * - notes de marge : calées sur la ligne de leur appel, texte replié sur deux lignes, dépliable ;
 *   sous 820 px, notes en ligne ouvertes par leur appel ;
 * - infobulles du glossaire : survol, focus clavier, toucher ; Échap les referme ;
 * - registre des sources : filtres, compteur, ouverture de la cible d'un lien (#src-…, #divergence-…).
 */
(function () {
  "use strict";

  var doc = document;
  var LARGE = window.matchMedia("(min-width: 1180px)");
  var ETROIT = window.matchMedia("(max-width: 819.98px)");
  var REDUIT = window.matchMedia("(prefers-reduced-motion: reduce)");

  function tous(sel, racine) {
    return Array.prototype.slice.call((racine || doc).querySelectorAll(sel));
  }

  function defiler(el) {
    el.scrollIntoView({ behavior: REDUIT.matches ? "auto" : "smooth", block: "center" });
  }

  function signaler(el) {
    el.classList.remove("est-signale");
    void el.offsetWidth;
    el.classList.add("est-signale");
    window.setTimeout(function () { el.classList.remove("est-signale"); }, 1800);
  }

  /* ------------------------------------------------------------ Sommaire */

  function sommaire() {
    var nav = doc.querySelector(".es-sommaire");
    if (!nav) return;
    var repli = nav.querySelector(".es-sommaire__repli");
    var courant = nav.querySelector(".es-sommaire__courant");
    var chapitres = tous(".es-sommaire__chapitre", nav);
    var sections = tous(".es-section");
    var liens = {};
    tous(".es-sommaire__sections a", nav).forEach(function (a) { liens[a.getAttribute("href").slice(1)] = a; });

    function adapter() {
      repli.open = LARGE.matches;
    }
    adapter();
    LARGE.addEventListener("change", adapter);

    repli.querySelector("summary").addEventListener("click", function (e) {
      if (LARGE.matches) e.preventDefault();
    });
    nav.addEventListener("click", function (e) {
      if (!LARGE.matches && e.target.closest("a")) repli.open = false;
    });

    var actif = null;
    function activer(section) {
      if (!section || section === actif) return;
      actif = section;
      var chapitre = section.closest(".es-chapitre");
      chapitres.forEach(function (li) {
        li.classList.toggle("est-actif", chapitre && li.getAttribute("data-cible") === chapitre.id);
      });
      Object.keys(liens).forEach(function (id) {
        if (id === section.id) liens[id].setAttribute("aria-current", "location");
        else liens[id].removeAttribute("aria-current");
      });
      if (courant && chapitre) {
        var titre = chapitre.querySelector("h2");
        var num = chapitre.querySelector(".es-chapitre__num");
        courant.textContent = (num ? num.textContent.replace(/^\D*(\d+).*$/, "$1") + " · " : "") + (titre ? titre.textContent : "");
      }
    }

    if (!("IntersectionObserver" in window) || !sections.length) return;
    var visibles = new Map();
    var obs = new IntersectionObserver(function (entrees) {
      entrees.forEach(function (en) {
        if (en.isIntersecting) visibles.set(en.target, en.boundingClientRect.top);
        else visibles.delete(en.target);
      });
      var premier = null;
      sections.forEach(function (s) { if (!premier && visibles.has(s)) premier = s; });
      if (premier) activer(premier);
    }, { rootMargin: "-15% 0px -55% 0px", threshold: 0 });
    sections.forEach(function (s) { obs.observe(s); });
    activer(sections[0]);
  }

  /* ------------------------------------------------------------ Notes de marge */

  function notes() {
    var appels = tous(".es-appel");
    if (!appels.length) return;
    var lecture = doc.querySelector(".es-lecture");
    var listeNotes = tous(".es-lecture .es-note");
    var figures = tous(".es-lecture .es-figure");
    // Chaque note est rendue à son premier appel ; les rappels renvoient à la même note.
    var premiersAppels = listeNotes.map(function (n) {
      return doc.querySelector('.es-appel[data-note="' + n.id + '"]:not(.es-appel--rappel)');
    });
    var ECART = 14;
    var attente = 0;

    // Avec JavaScript, chaque note suit son paragraphe au lieu de le couper : en marge elle est placée
    // à part (voir placer), en ligne elle s'ouvre sous le paragraphe, sans briser la phrase.
    var derniers = new Map();
    listeNotes.forEach(function (n) {
      var p = n.parentNode && n.parentNode.closest ? n.parentNode.closest("p") : null;
      if (!p) return;
      var apres = derniers.get(p) || p;
      apres.parentNode.insertBefore(n, apres.nextSibling);
      derniers.set(p, n);
    });

    function deborde(el) {
      return !!el && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1);
    }

    function boutonsSuite() {
      listeNotes.forEach(function (note) {
        var bouton = note.querySelector(".es-note__suite");
        if (!bouton) return;
        if (ETROIT.matches) { bouton.hidden = true; return; }
        if (note.classList.contains("est-deplie") || note.classList.contains("est-condensee")) { bouton.hidden = false; return; }
        bouton.hidden = !(deborde(note.querySelector(".es-note__texte")) || deborde(note.querySelector(".es-note__sources")));
      });
    }

    /* Hauteur de chaque note sous une forme donnée (pleine ou condensée). */
    function mesurer(condensee) {
      listeNotes.forEach(function (n) { n.classList.toggle("est-condensee", condensee); });
      boutonsSuite();
      return listeNotes.map(function (n) { return n.offsetHeight; });
    }

    /*
     * Empile les notes : chacune à hauteur de son appel, sous la précédente, hors des figures. Une note
     * qui heurterait une figure finit juste au-dessus, quitte à faire remonter les notes qui la
     * précèdent d'au plus LEVEE pixels au-dessus de leur appel ; sinon elle passe sous la figure.
     */
    var LEVEE = 32;
    function empiler(voulus, hauteurs, obstacles) {
      var tops = [];
      var heurte = function (t, h) {
        return obstacles.some(function (o) { return t < o[1] && t + h > o[0]; });
      };
      // Positions qui libèrent `limite` (bas maximal) au-dessus de la note i, ou null si impossible.
      var remonter = function (i, limite) {
        var nouveaux = {};
        for (var j = i - 1; j >= 0 && tops[j] + hauteurs[j] > limite; j--) {
          var t = limite - hauteurs[j];
          if ((voulus[j] !== null && voulus[j] - t > LEVEE) || heurte(t, hauteurs[j])) return null;
          nouveaux[j] = t;
          limite = t - ECART;
        }
        return nouveaux;
      };
      for (var i = 0; i < voulus.length; i++) {
        var h = hauteurs[i];
        var bas = i ? tops[i - 1] + hauteurs[i - 1] : -Infinity;
        var top = Math.max(voulus[i] === null ? -Infinity : voulus[i], bas + ECART);
        for (var k = 0; k < obstacles.length; k++) {
          var o = obstacles[k];
          if (top >= o[1] || top + h <= o[0]) continue;
          var dessus = o[0] - h;
          var nouveaux = top - dessus <= h ? (dessus >= bas + ECART ? {} : remonter(i, dessus - ECART)) : null;
          if (nouveaux) {
            Object.keys(nouveaux).forEach(function (j) { tops[j] = nouveaux[j]; });
            top = dessus;
          } else {
            top = o[1];
          }
        }
        tops.push(top);
      }
      return tops;
    }

    /*
     * Placement en marge (820 px et plus) : chaque note se cale sur la ligne de son appel et ne
     * descend que pour ne pas chevaucher la précédente ou une figure pleine largeur ; les notes sortent
     * du flux, la colonne de texte ne se creuse jamais. Quand une grappe d'appels ferait dériver une
     * note de plus de DERIVE pixels, les notes qui la précèdent se condensent (titre, statut, « Lire la
     * note ») jusqu'à ce qu'elle retrouve sa ligne. Sans JavaScript, les notes restent flottantes.
     */
    var DERIVE = 60;
    function placer() {
      attente = 0;
      if (!lecture || !listeNotes.length) return;
      if (ETROIT.matches) {
        doc.documentElement.classList.remove("es-notes-placees");
        listeNotes.forEach(function (n) { n.style.top = ""; n.classList.remove("est-condensee"); });
        lecture.style.minHeight = "";
        boutonsSuite();
        return;
      }
      doc.documentElement.classList.add("es-notes-placees");
      var base = lecture.getBoundingClientRect().top;
      var obstacles = figures.map(function (f) {
        var r = f.getBoundingClientRect();
        return [r.top - base - ECART, r.bottom - base + ECART];
      });
      // Milieu de la première ligne de la note (le titre), à caler sur le milieu de l'appel.
      var premiereLigne = listeNotes[0].querySelector(".es-note__titre").offsetTop + 10;
      var voulus = premiersAppels.map(function (a) {
        if (!a) return null;
        var r = a.getBoundingClientRect();
        return (r.top + r.bottom) / 2 - base - premiereLigne;
      });
      var pleines = mesurer(false);
      var condensees = mesurer(true);
      var condensee = listeNotes.map(function () { return false; });
      var hauteurs = pleines.slice();
      var tops = empiler(voulus, hauteurs, obstacles);
      for (var tour = 0; tour < listeNotes.length; tour++) {
        var change = false;
        for (var i = 1; i < listeNotes.length; i++) {
          if (voulus[i] === null || tops[i] - voulus[i] <= DERIVE) continue;
          // Tête de la grappe : première note de la chaîne de poussées qui mène à la note i.
          var k = i;
          while (k > 0 && voulus[k] !== null && tops[k] > voulus[k] + 0.5) k--;
          var j = i - 1;
          while (j >= k && condensee[j]) j--;
          if (j < k) j = condensee[i] ? -1 : i;
          if (j < 0) continue;
          condensee[j] = true;
          hauteurs[j] = condensees[j];
          change = true;
          break;
        }
        if (!change) break;
        tops = empiler(voulus, hauteurs, obstacles);
      }
      listeNotes.forEach(function (n, i) {
        n.classList.toggle("est-condensee", condensee[i]);
        n.style.top = Math.round(tops[i]) + "px";
      });
      boutonsSuite();
      lecture.style.minHeight = Math.ceil(Math.max(0, tops[tops.length - 1] + hauteurs[hauteurs.length - 1])) + "px";
    }

    function replacer() {
      if (!attente) attente = window.requestAnimationFrame(placer);
    }

    function remettre() {
      boutonsSuite();
      placer();
    }

    doc.addEventListener("click", function (e) {
      var bouton = e.target.closest(".es-note__suite");
      if (!bouton) return;
      var note = bouton.closest(".es-note");
      var deplie = note.classList.toggle("est-deplie");
      bouton.setAttribute("aria-expanded", String(deplie));
      bouton.textContent = deplie ? "Réduire la note" : "Lire la note";
      placer();
    });

    function modeEtroit() {
      appels.forEach(function (a) {
        var id = a.getAttribute("data-note");
        var note = doc.getElementById(id);
        if (ETROIT.matches) {
          a.setAttribute("role", "button");
          a.setAttribute("aria-controls", id);
          a.setAttribute("aria-expanded", String(!!note && note.classList.contains("est-ouverte")));
        } else {
          a.removeAttribute("role");
          a.removeAttribute("aria-controls");
          a.removeAttribute("aria-expanded");
        }
      });
      remettre();
    }
    modeEtroit();
    ETROIT.addEventListener("change", modeEtroit);
    window.addEventListener("load", remettre);
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(remettre);
    window.addEventListener("resize", replacer);
    if (lecture && "ResizeObserver" in window) new ResizeObserver(replacer).observe(lecture);

    doc.addEventListener("click", function (e) {
      var a = e.target.closest(".es-appel");
      if (!a) return;
      var note = doc.getElementById(a.getAttribute("data-note"));
      if (!note) return;
      e.preventDefault();
      if (ETROIT.matches) {
        var ouverte = note.classList.toggle("est-ouverte");
        tous('.es-appel[data-note="' + note.id + '"]').forEach(function (x) { x.setAttribute("aria-expanded", String(ouverte)); });
        if (ouverte) {
          var r = note.getBoundingClientRect();
          if (r.top < 0 || r.bottom > window.innerHeight) note.scrollIntoView({ behavior: REDUIT.matches ? "auto" : "smooth", block: "nearest" });
        }
      } else {
        var r = note.getBoundingClientRect();
        if (r.top < 0 || r.bottom > window.innerHeight) defiler(note);
        signaler(note);
      }
    });

    doc.addEventListener("keydown", function (e) {
      if ((e.key === " " || e.key === "Spacebar") && e.target.matches && e.target.matches('.es-appel[role="button"]')) {
        e.preventDefault();
        e.target.click();
      }
    });
  }

  /* ------------------------------------------------------------ Infobulles du glossaire */

  function infobulles() {
    var termes = tous(".es-terme");
    if (!termes.length) return;

    function placer(terme) {
      var tip = terme.querySelector(".es-tip");
      if (!tip) return;
      tip.style.left = "";
      tip.style.top = "";
      tip.style.bottom = "";
      var r = tip.getBoundingClientRect();
      if (!r.width) return;
      var marge = 12;
      var largeur = doc.documentElement.clientWidth;
      if (r.right > largeur - marge) tip.style.left = Math.min(0, largeur - marge - r.right) + "px";
      r = tip.getBoundingClientRect();
      if (r.left < marge) tip.style.left = (parseFloat(tip.style.left || "0") + (marge - r.left)) + "px";
      if (r.bottom > window.innerHeight - marge && r.height + 40 < terme.getBoundingClientRect().top) {
        tip.style.top = "auto";
        tip.style.bottom = "calc(100% + 6px)";
      }
    }

    function fermerTous(sauf) {
      termes.forEach(function (t) { if (t !== sauf) t.classList.remove("est-ouvert"); });
    }

    termes.forEach(function (terme) {
      var lien = terme.querySelector(".es-terme__lien");
      terme.addEventListener("mouseenter", function () { terme.classList.remove("est-ferme"); placer(terme); });
      terme.addEventListener("mouseleave", function () { terme.classList.remove("est-ferme"); });
      terme.addEventListener("focusin", function () { terme.classList.remove("est-ferme"); placer(terme); });
      terme.addEventListener("focusout", function () { terme.classList.remove("est-ferme", "est-ouvert"); });
      var tactile = false;
      lien.addEventListener("pointerdown", function (e) { tactile = e.pointerType === "touch"; });
      lien.addEventListener("click", function (e) {
        if (!tactile || terme.classList.contains("est-ouvert")) return;
        e.preventDefault();
        fermerTous(terme);
        terme.classList.add("est-ouvert");
        placer(terme);
      });
    });

    doc.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      termes.forEach(function (t) {
        if (t.matches(":hover") || t.contains(doc.activeElement) || t.classList.contains("est-ouvert")) {
          t.classList.add("est-ferme");
          t.classList.remove("est-ouvert");
        }
      });
    });
    doc.addEventListener("pointerdown", function (e) {
      if (!e.target.closest(".es-terme")) fermerTous(null);
    });
  }

  /* ------------------------------------------------------------ Registre des sources */

  function registre() {
    var form = doc.querySelector("[data-filtres]");
    if (!form) return;
    var lignes = tous(".es-source");
    var compte = doc.querySelector("[data-compte]");
    var vide = doc.querySelector("[data-vide]");
    var total = lignes.length;
    var nf = new Intl.NumberFormat("fr-FR");

    function filtrer() {
      var q = (form.elements.q.value || "").trim().toLowerCase();
      var statut = form.elements.statut.value;
      var niveau = form.elements.niveau.value;
      var nature = form.elements.nature.value;
      var usage = form.elements.usage.value;
      var divergence = form.elements.divergence.checked;
      var n = 0;
      lignes.forEach(function (tr) {
        var ok =
          (!statut || tr.getAttribute("data-statut") === statut) &&
          (!niveau || tr.getAttribute("data-niveau") === niveau) &&
          (!nature || tr.getAttribute("data-nature") === nature) &&
          (!usage || tr.getAttribute("data-usage") === usage) &&
          (!divergence || tr.getAttribute("data-divergence") === "1") &&
          (!q || tr.getAttribute("data-texte").indexOf(q) !== -1);
        tr.hidden = !ok;
        if (ok) n++;
      });
      // Accord français : singulier pour 0 et 1.
      var sources = function (k) { return nf.format(k) + (k > 1 ? " sources" : " source"); };
      compte.textContent = n === total ? sources(total) : sources(n) + (n > 1 ? " affichées" : " affichée") + " sur " + nf.format(total);
      vide.hidden = n !== 0;
    }

    form.addEventListener("input", filtrer);
    form.addEventListener("change", filtrer);
    form.addEventListener("submit", function (e) { e.preventDefault(); });
    form.addEventListener("reset", function () { window.setTimeout(filtrer, 0); });
    filtrer();

    function cible() {
      var id = decodeURIComponent(location.hash.slice(1));
      if (!id) return;
      var el = doc.getElementById(id);
      if (!el) return;
      if (el.classList.contains("es-source") && el.hidden) { form.reset(); filtrer(); }
      if (el.tagName === "DETAILS") el.open = true;
      window.setTimeout(function () { defiler(el); signaler(el); }, 0);
    }
    window.addEventListener("hashchange", cible);
    cible();
  }

  function divergencesHorsRegistre() {
    if (doc.querySelector("[data-filtres]")) return;
    var id = decodeURIComponent(location.hash.slice(1));
    var el = id && doc.getElementById(id);
    if (el && el.tagName === "DETAILS") el.open = true;
  }

  /* ------------------------------------------------------------------ Figures interactives (lot 2) */

  /* Le contenu des figures est rendu au build ; ce module n'ajoute que filtres, fiches et onglets. */
  function figures() {
    var large = window.matchMedia("(min-width: 820px)");

    tous(".es-fig").forEach(function (fig) {
      var apresFiltre = [];

      /* Textes repliés (mécanismes) : le bouton n'apparaît que si le texte est réellement tronqué. */
      tous("[data-deplier]", fig).forEach(function (bouton) {
        var texte = doc.getElementById(bouton.getAttribute("aria-controls"));
        if (!texte) return;
        var ferme = bouton.textContent;
        var ouvert = bouton.getAttribute("data-libelle-ouvert") || ferme;
        function ajuster() {
          if (texte.classList.contains("est-deplie")) return;
          bouton.hidden = texte.scrollHeight <= texte.clientHeight + 1;
        }
        bouton.addEventListener("click", function () {
          var deplie = !texte.classList.contains("est-deplie");
          texte.classList.toggle("est-deplie", deplie);
          bouton.setAttribute("aria-expanded", String(deplie));
          bouton.textContent = deplie ? ouvert : ferme;
        });
        apresFiltre.push(ajuster);
        window.addEventListener("resize", ajuster);
        if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(ajuster);
        ajuster();
      });

      /* Filtres : boutons (un seul actif) ou listes déroulantes, croisés entre eux. */
      var controles = tous("[data-fig-filtre]", fig);
      if (controles.length) {
        var estomper = fig.getAttribute("data-filtre-mode") === "estomper";
        var items = tous("[data-item]", fig);
        var compte = fig.querySelector("[data-fig-compte]");
        var vide = fig.querySelector("[data-fig-vide]");
        var raz = fig.querySelector("[data-reinitialiser]");
        var valeurs = function (ctl) {
          if (ctl.tagName === "SELECT") return ctl.value ? [ctl.value] : [];
          var actif = ctl.querySelector('[aria-pressed="true"]');
          var v = actif ? actif.getAttribute("data-valeurs") : "";
          return v ? v.split("|") : [];
        };
        var appliquer = function () {
          var actifs = controles.map(function (ctl) { return [ctl.getAttribute("data-fig-filtre"), valeurs(ctl)]; });
          var n = 0;
          items.forEach(function (item) {
            var retenu = actifs.every(function (a) {
              if (!a[1].length) return true;
              var v = (item.getAttribute("data-" + a[0]) || "").split("|");
              return a[1].some(function (x) { return v.indexOf(x) !== -1; });
            });
            if (estomper) item.classList.toggle("est-hors-filtre", !retenu);
            else item.hidden = !retenu;
            if (retenu) n += 1;
          });
          if (compte) compte.textContent = (compte.getAttribute(n > 1 ? "data-gabarit" : "data-gabarit-un") || "{n}").replace("{n}", String(n));
          if (vide) vide.hidden = n !== 0;
          if (raz) raz.disabled = !actifs.some(function (a) { return a[1].length; });
          apresFiltre.forEach(function (f) { f(); });
        };
        var reinitialiser = function () {
          controles.forEach(function (ctl) {
            if (ctl.tagName === "SELECT") { ctl.value = ""; return; }
            tous("button", ctl).forEach(function (b, i) { b.setAttribute("aria-pressed", String(i === 0)); });
          });
          appliquer();
        };
        controles.forEach(function (ctl) {
          if (ctl.tagName === "SELECT") { ctl.addEventListener("change", appliquer); return; }
          ctl.addEventListener("click", function (e) {
            var bouton = e.target.closest("button");
            if (!bouton || !ctl.contains(bouton)) return;
            tous("button", ctl).forEach(function (b) { b.setAttribute("aria-pressed", String(b === bouton)); });
            appliquer();
          });
        });
        if (raz) raz.addEventListener("click", reinitialiser);
        /* Un renvoi vers une ligne masquée par le filtre lève le filtre avant d'y mener. */
        fig.addEventListener("click", function (e) {
          var lien = e.target.closest("[data-renvoi]");
          var cible = lien && doc.getElementById(lien.getAttribute("href").slice(1));
          if (cible && cible.hidden) reinitialiser();
        });
        appliquer();
      }

      /* Volet de fiches : une fiche à la fois, synchronisée avec l'élément choisi. */
      var volet = fig.querySelector("[data-volet]");
      if (volet) {
        var fiches = tous("[data-fiche]", volet);
        var declencheurs = tous("[data-detail]", fig);
        var annonce = volet.querySelector("[data-annonce]");
        var fermer = volet.querySelector("[data-fermer]");
        var choisir = function (id, annoncer) {
          var trouvee = null;
          fiches.forEach(function (f) {
            f.hidden = f.id !== id;
            if (f.id === id) trouvee = f;
          });
          declencheurs.forEach(function (d) {
            if (trouvee && d.getAttribute("data-detail") === id) d.setAttribute("aria-current", "true");
            else d.removeAttribute("aria-current");
          });
          volet.classList.toggle("a-une-fiche", !!trouvee);
          if (fermer) fermer.hidden = !trouvee;
          volet.scrollTop = 0;
          if (annonce) annonce.textContent = trouvee && annoncer ? annonce.getAttribute("data-annonce").replace("{t}", trouvee.getAttribute("data-titre") || "") : "";
        };
        fig.addEventListener("click", function (e) {
          var d = e.target.closest("[data-detail]");
          if (!d || !fig.contains(d)) return;
          e.preventDefault();
          choisir(d.getAttribute("data-detail"), true);
        });
        fig.addEventListener("keydown", function (e) {
          var d = e.target.closest && e.target.closest("[data-detail]");
          if (d && (e.key === " " || e.key === "Spacebar")) {
            e.preventDefault();
            choisir(d.getAttribute("data-detail"), true);
          } else if (e.key === "Escape" && !large.matches && volet.classList.contains("a-une-fiche")) {
            choisir(null, false);
          }
        });
        if (fermer) fermer.addEventListener("click", function () { choisir(null, false); });
        var ancre = decodeURIComponent(location.hash.slice(1));
        var initiale = fiches.some(function (f) { return f.id === ancre; }) ? ancre : null;
        if (!initiale && large.matches && declencheurs[0]) initiale = declencheurs[0].getAttribute("data-detail");
        choisir(initiale, false);
      }

      /* Onglets : flèches, Début et Fin déplacent la sélection. */
      var racine = fig.querySelector("[data-onglets]");
      var liste = racine && racine.querySelector("[data-onglets-liste]");
      if (liste) {
        var boutons = tous("[data-onglet]", liste);
        var panneaux = boutons.map(function (b) { return doc.getElementById(b.getAttribute("data-onglet")); });
        var activer = function (i, focus) {
          boutons.forEach(function (b, j) {
            b.setAttribute("aria-selected", String(i === j));
            b.tabIndex = i === j ? 0 : -1;
            panneaux[j].hidden = i !== j;
          });
          if (focus) boutons[i].focus();
          /* Bande d'onglets défilante en colonne étroite : l'onglet choisi reste visible. */
          if (liste.scrollWidth > liste.clientWidth) liste.scrollLeft = Math.max(0, boutons[i].offsetLeft - 24);
        };
        liste.setAttribute("role", "tablist");
        boutons.forEach(function (b, i) {
          b.setAttribute("role", "tab");
          b.setAttribute("aria-controls", panneaux[i].id);
          panneaux[i].setAttribute("role", "tabpanel");
          panneaux[i].setAttribute("aria-labelledby", b.id);
          panneaux[i].tabIndex = 0;
          b.addEventListener("click", function () { activer(i, false); });
        });
        liste.addEventListener("keydown", function (e) {
          var i = boutons.indexOf(doc.activeElement);
          if (i === -1) return;
          var n = boutons.length;
          var vers = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i + n - 1) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
          if (vers === -1) return;
          e.preventDefault();
          activer(vers, true);
        });
        racine.classList.add("est-actif");
        activer(0, false);
      }
    });
  }

  function demarrer() {
    sommaire();
    figures();
    notes();
    infobulles();
    registre();
    divergencesHorsRegistre();
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", demarrer);
  else demarrer();
})();
