/*
 * Page /publications : barre d'index, progression de lecture et animations.
 *
 * - Barre de progression dorée sous la barre du haut (--progress sur <html>).
 * - Apparition des blocs à l'entrée dans l'écran ([data-reveal] → .is-in), échelonnée.
 * - Dossiers : décompte des chiffres clés à l'entrée dans l'écran ; les données s'incrustent
 *   sur la photo de couverture au survol ou avec le bouton « Données » (.is-data).
 * - Lueur dorée qui suit le curseur sur la bordure des cartes (.spot, --mouse-x / --mouse-y).
 * - Barre d'index : formats (filet doré glissant, compteurs), panneau des thèmes, compteur de
 *   résultats ; l'état est repris dans l'adresse (?format=notes&theme=geopolitique).
 * - Parcours d'une série : le numéro de l'article à l'écran est marqué dans la colonne de gauche.
 *
 * Les planches filaires des marges sont dans publications-planches.js.
 * Sans ce script, la page reste complète : rien n'est masqué, la barre d'index ne s'affiche pas.
 * Les mouvements sont coupés si l'utilisateur a demandé à les réduire.
 */
(() => {
  "use strict";

  const root = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const canHover = window.matchMedia("(hover: hover)").matches;
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];

  /* ---------- Progression de lecture ---------- */

  let ticking = false;
  const updateProgress = () => {
    ticking = false;
    const max = root.scrollHeight - window.innerHeight;
    root.style.setProperty("--progress", max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : "0");
  };
  const requestProgress = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(updateProgress);
  };
  window.addEventListener("scroll", requestProgress, { passive: true });
  window.addEventListener("resize", requestProgress);
  updateProgress();

  /* ---------- Apparition au défilement ---------- */

  const settle = (el) => {
    el.removeAttribute("data-reveal");
    el.classList.remove("is-in");
    el.style.removeProperty("--d");
  };

  const show = (el, delay) => {
    el.style.setProperty("--d", `${delay}ms`);
    el.classList.add("is-in");
    // Une fois apparu, l'élément retrouve ses transitions de survol.
    setTimeout(() => settle(el), delay + 1000);
  };

  if (reduce.matches || !("IntersectionObserver" in window)) {
    $$("[data-reveal]").forEach(settle);
  } else {
    // Le héros est à l'écran dès l'ouverture : il se compose tout de suite, sans attendre l'observateur.
    const hero = $$(".hero [data-reveal]");
    void document.body.offsetHeight;
    hero.forEach((el, i) => show(el, i * 90));

    const revealer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left);
        visible.forEach((entry, i) => {
          revealer.unobserve(entry.target);
          show(entry.target, Math.min(i, 6) * 80);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    $$("[data-reveal]").filter((el) => !hero.includes(el)).forEach((el) => revealer.observe(el));
  }

  /* ---------- Dossiers : décompte des chiffres clés ---------- */

  const english = root.lang.toLowerCase().startsWith("en");

  /** Fait défiler un chiffre clé de 0 à sa valeur, dans son format d'origine (« 5 000 Md$ », « $12.6bn »). */
  function countUp(el) {
    const text = el.textContent;
    const raw = text.match(/\d[\d\s  .,]*\d|\d/)?.[0];
    if (!raw) return;
    const decimalMark = english ? "." : ",";
    const [whole, fraction = ""] = raw.split(decimalMark);
    const target = Number(`${whole.replace(/\D/g, "")}.${fraction.replace(/\D/g, "") || "0"}`);
    const groupMark = english ? "," : (raw.match(/[\s  ]/)?.[0] ?? " ");
    const format = (value) => {
      const [int, dec] = value.toFixed(fraction.length).split(".");
      const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, groupMark);
      return dec ? `${grouped}${decimalMark}${dec}` : grouped;
    };
    const duration = 1500;
    const start = performance.now();
    const frame = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 3;
      el.textContent = t < 1 ? text.replace(raw, format(target * eased)) : text;
      if (t < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  if (!reduce.matches && "IntersectionObserver" in window) {
    const live = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          live.unobserve(entry.target);
          $$("[data-count]", entry.target).forEach(countUp);
          // Une couverture sans photo montre ses données dès qu'elle est à l'écran.
          entry.target.querySelector(".dossier__media:not(.dossier__media--photo)")?.classList.add("is-data");
        }
      },
      { threshold: 0.3 },
    );
    $$(".dossier").forEach((dossier) => live.observe(dossier));
  } else {
    $$(".dossier__media:not(.dossier__media--photo)").forEach((media) => media.classList.add("is-data"));
  }

  /* ---------- Dossiers : photo ou données ---------- */

  for (const media of $$(".dossier__media--photo")) {
    const buttons = $$("[data-view]", media);
    let pinned = false;
    let hovered = false;
    const sync = () => {
      media.classList.toggle("is-data", pinned || hovered);
      for (const button of buttons) button.setAttribute("aria-pressed", String((button.dataset.view === "data") === pinned));
    };
    for (const button of buttons) {
      button.addEventListener("click", () => {
        pinned = button.dataset.view === "data";
        // « Aperçu » rend la photo tout de suite, même si le curseur est encore sur la couverture.
        if (!pinned) hovered = false;
        sync();
      });
    }
    if (canHover) {
      const cover = media.querySelector(".dossier__cover");
      cover.addEventListener("pointerenter", () => {
        hovered = true;
        sync();
      });
      cover.addEventListener("pointerleave", () => {
        hovered = false;
        sync();
      });
    }
  }

  // Sur petit écran, le sommaire du dossier vedette s'ouvre à la demande, comme les autres.
  if (window.matchMedia("(max-width: 899px)").matches) $$(".toc[open]").forEach((toc) => { toc.open = false; });

  /* ---------- Lueur au curseur sur la bordure des cartes ---------- */

  if (canHover) {
    document.addEventListener(
      "pointermove",
      (event) => {
        const card = event.target.closest?.(".spot");
        if (!card) return;
        const box = card.getBoundingClientRect();
        card.style.setProperty("--mouse-x", `${(event.clientX - box.left).toFixed(0)}px`);
        card.style.setProperty("--mouse-y", `${(event.clientY - box.top).toFixed(0)}px`);
      },
      { passive: true },
    );
  }

  /* ---------- Parcours des séries : numéro de l'article à l'écran ---------- */

  if ("IntersectionObserver" in window) {
    const spy = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const serie = entry.target.closest(".serie");
          const step = serie?.querySelector(`.stepper [data-step="${entry.target.dataset.num}"]`);
          if (!step) continue;
          if (entry.isIntersecting) $$(".stepper .is-current", serie).forEach((el) => el.classList.remove("is-current"));
          step.classList.toggle("is-current", entry.isIntersecting);
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    $$(".index__row").forEach((row) => spy.observe(row));
  }

  /* ---------- Barre d'index ---------- */

  const cmd = document.querySelector(".cmd");
  const catalogue = document.getElementById("catalogue");
  if (!cmd || !catalogue) return;

  const tabs = $$("[data-filter-format]", cmd);
  const themeButtons = $$("[data-filter-theme]", cmd);
  const reset = cmd.querySelector(".cmd__reset");
  const total = cmd.querySelector("[data-total]");
  const formats = cmd.querySelector(".cmd__formats");
  const opener = cmd.querySelector(".cmd__themes");
  const panel = document.getElementById("themes");
  const current = cmd.querySelector("[data-theme-current]");
  const strates = $$(".strate", catalogue);
  const groups = $$("[data-theme]", catalogue);
  const items = $$("[data-item]", catalogue);
  const formatOf = (el) => el.closest(".strate").dataset.format;
  const known = (list, key, value) => (list.some((el) => el.dataset[key] === value) ? value : "all");

  const params = new URLSearchParams(location.search);
  const state = {
    format: known(tabs, "filterFormat", params.get("format") ?? "all"),
    theme: known(themeButtons, "filterTheme", params.get("theme") ?? "all"),
  };
  const themeHas = (theme, format) => groups.some((g) => g.dataset.theme === theme && formatOf(g) === format);
  if (state.format !== "all" && state.theme !== "all" && !themeHas(state.theme, state.format)) state.theme = "all";

  // La barre collante peut changer de hauteur : les ancres et la colonne des séries en tiennent compte.
  const measure = () => root.style.setProperty("--cmd-h", `${cmd.offsetHeight}px`);
  if ("ResizeObserver" in window) new ResizeObserver(measure).observe(cmd);
  measure();

  const sentinel = document.querySelector(".cmd-sentinel");
  if (sentinel && "IntersectionObserver" in window) {
    const top = parseFloat(getComputedStyle(cmd).top) || 0;
    new IntersectionObserver(([entry]) => cmd.classList.toggle("is-stuck", !entry.isIntersecting), { rootMargin: `-${top + 1}px 0px 0px 0px` }).observe(sentinel);
  }

  /** Glisse le filet doré sous le format actif. */
  const placeRule = () => {
    const tab = tabs.find((t) => t.dataset.filterFormat === state.format);
    if (!tab || !formats) return;
    formats.style.setProperty("--rule-x", `${tab.offsetLeft}px`);
    formats.style.setProperty("--rule-w", String(tab.offsetWidth));
  };
  window.addEventListener("resize", placeRule);
  document.fonts?.ready.then(placeRule);

  function render() {
    for (const group of groups) group.hidden = state.theme !== "all" && group.dataset.theme !== state.theme;
    for (const strate of strates) {
      const inFormat = state.format === "all" || strate.dataset.format === state.format;
      strate.hidden = !inFormat || !$$("[data-theme]", strate).some((g) => !g.hidden);
    }
    const bento = catalogue.querySelector(".bento");
    if (bento) bento.toggleAttribute("data-solo", $$(".dossier", bento).filter((d) => !d.hidden).length === 1);

    const shown = items.filter((item) => !item.closest("[hidden]")).length;
    total.textContent = String(shown);
    cmd.querySelector("[data-one]").hidden = shown !== 1;
    cmd.querySelector("[data-many]").hidden = shown === 1;

    // Compteur de chaque format, dans le thème choisi.
    const inTheme = items.filter((item) => state.theme === "all" || item.closest("[data-theme]").dataset.theme === state.theme);
    for (const tab of tabs) {
      const format = tab.dataset.filterFormat;
      tab.setAttribute("aria-pressed", String(format === state.format));
      tab.querySelector("sup").textContent = String(format === "all" ? inTheme.length : inTheme.filter((item) => formatOf(item) === format).length);
    }
    for (const button of themeButtons) button.setAttribute("aria-pressed", String(button.dataset.filterTheme === state.theme));
    current.textContent = state.theme === "all" ? "" : (themeButtons.find((b) => b.dataset.filterTheme === state.theme)?.querySelector(".themes__name")?.textContent ?? "");

    // Sous un filtre de thème, les décomptes des strates (« 9 notes ») ne valent plus : ils s'effacent.
    catalogue.toggleAttribute("data-theme-filter", state.theme !== "all");
    if (reset) reset.hidden = state.format === "all" && state.theme === "all";
    placeRule();

    const next = new URLSearchParams(location.search);
    for (const key of ["format", "theme"]) state[key] === "all" ? next.delete(key) : next.set(key, state[key]);
    const query = next.toString();
    history.replaceState(null, "", `${location.pathname}${query ? `?${query}` : ""}${location.hash}`);
    requestProgress();
    window.dispatchEvent(new Event("publications:filter"));
  }

  /** Si le lecteur est déjà dans le catalogue, on le ramène à son début : le résultat du filtre est sous ses yeux. */
  function backToTop() {
    const offset = cmd.getBoundingClientRect().bottom;
    const top = catalogue.getBoundingClientRect().top;
    if (top < offset - 1) window.scrollTo({ top: window.scrollY + top - offset, behavior: "instant" });
  }

  let switching = 0;
  function apply() {
    clearTimeout(switching);
    if (reduce.matches) {
      render();
      backToTop();
      return;
    }
    catalogue.classList.add("is-switching");
    switching = setTimeout(() => {
      render();
      backToTop();
      requestAnimationFrame(() => requestAnimationFrame(() => catalogue.classList.remove("is-switching")));
    }, 200);
  }

  /* Panneau des thèmes : s'ouvre sous la barre, se ferme au choix, à Échap ou au clic ailleurs. */
  const setPanel = (open, focusOpener = false) => {
    panel.hidden = !open;
    opener.setAttribute("aria-expanded", String(open));
    if (open) (themeButtons.find((b) => b.getAttribute("aria-pressed") === "true") ?? themeButtons[0])?.focus({ preventScroll: true });
    else if (focusOpener) opener.focus({ preventScroll: true });
  };
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) setPanel(false, true);
  });
  document.addEventListener("pointerdown", (event) => {
    if (!panel.hidden && !panel.contains(event.target) && !opener.contains(event.target)) setPanel(false);
  });

  cmd.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button === opener) {
      setPanel(panel.hidden);
      return;
    }
    if (button === reset) {
      state.format = "all";
      state.theme = "all";
    } else if (button.dataset.filterFormat) {
      state.format = button.dataset.filterFormat;
      // Un thème sans publication dans ce format est relâché, pour ne jamais afficher une page vide.
      if (state.format !== "all" && state.theme !== "all" && !themeHas(state.theme, state.format)) state.theme = "all";
    } else if (button.dataset.filterTheme) {
      const theme = button.dataset.filterTheme;
      state.theme = state.theme === theme ? "all" : theme;
      if (state.format !== "all" && state.theme !== "all" && !themeHas(state.theme, state.format)) state.format = "all";
      setPanel(false, true);
    } else {
      return;
    }
    apply();
  });

  render();
})();
