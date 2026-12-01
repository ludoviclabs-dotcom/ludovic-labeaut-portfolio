/*
 * Page /publications : filtres, progression de lecture et animations.
 *
 * - Barre de progression dorée sous la barre du haut (--progress sur <html>).
 * - Apparition des blocs à l'entrée dans l'écran ([data-reveal] → .is-in), échelonnée.
 * - Couvertures des dossiers : animation et décompte des chiffres clés quand le dossier
 *   devient visible (.is-live), pas au chargement.
 * - Lueur dorée qui suit le curseur sur la bordure des cartes (.spot, --mouse-x / --mouse-y).
 * - Filtres par format et par thème, compteur de résultats, état repris dans l'adresse
 *   (?format=notes&theme=geopolitique).
 * - Parcours d'une série : le numéro de l'article à l'écran est marqué dans la colonne de gauche.
 *
 * Sans ce script, la page reste complète : rien n'est masqué, les filtres ne s'affichent pas.
 * Les mouvements sont coupés si l'utilisateur a demandé à les réduire.
 */
(() => {
  "use strict";

  const root = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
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
          const el = entry.target;
          revealer.unobserve(el);
          show(el, Math.min(i, 6) * 80);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    $$("[data-reveal]").filter((el) => !hero.includes(el)).forEach((el) => revealer.observe(el));
  }

  /* ---------- Dossiers : couverture animée et décompte des chiffres clés ---------- */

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
          const dossier = entry.target.closest(".dossier");
          live.unobserve(entry.target);
          dossier.classList.add("is-live");
          $$("[data-count]", dossier).forEach(countUp);
        }
      },
      { threshold: 0.35 },
    );
    $$(".dossier__media").forEach((media) => live.observe(media));
  }

  // Sur petit écran, le sommaire du dossier vedette s'ouvre à la demande, comme les autres.
  if (window.matchMedia("(max-width: 899px)").matches) $$(".toc[open]").forEach((toc) => { toc.open = false; });

  /* ---------- Lueur au curseur sur la bordure des cartes ---------- */

  if (window.matchMedia("(hover: hover)").matches) {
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

  /* ---------- Filtres ---------- */

  const cmd = document.querySelector(".cmd");
  const catalogue = document.getElementById("catalogue");
  if (!cmd || !catalogue) return;

  const tabs = $$("[data-filter-format]", cmd);
  const chips = $$("[data-filter-theme]", cmd);
  const reset = cmd.querySelector(".cmd__reset");
  const total = cmd.querySelector("[data-total]");
  const strates = $$(".strate", catalogue);
  const groups = $$("[data-theme]", catalogue);
  const formatOf = (el) => el.closest(".strate").dataset.format;
  const known = (list, key, value) => (list.some((el) => el.dataset[key] === value) ? value : "all");

  const params = new URLSearchParams(location.search);
  const state = {
    format: known(tabs, "filterFormat", params.get("format") ?? "all"),
    theme: known(chips, "filterTheme", params.get("theme") ?? "all"),
  };
  const themeHas = (theme, format) => groups.some((g) => g.dataset.theme === theme && formatOf(g) === format);
  if (state.format !== "all" && state.theme !== "all" && !themeHas(state.theme, state.format)) state.theme = "all";

  // La barre collante change de hauteur selon l'écran : les ancres et la colonne des séries en tiennent compte.
  const measure = () => root.style.setProperty("--cmd-h", `${cmd.offsetHeight}px`);
  if ("ResizeObserver" in window) new ResizeObserver(measure).observe(cmd);
  measure();

  const sentinel = document.querySelector(".cmd-sentinel");
  if (sentinel && "IntersectionObserver" in window) {
    const top = parseFloat(getComputedStyle(cmd).top) || 0;
    new IntersectionObserver(([entry]) => cmd.classList.toggle("is-stuck", !entry.isIntersecting), { rootMargin: `-${top + 1}px 0px 0px 0px` }).observe(sentinel);
  }

  // Quand les thèmes tiennent sur une ligne à faire défiler, la molette verticale les fait défiler aussi.
  const themes = cmd.querySelector(".cmd__themes");
  themes?.addEventListener(
    "wheel",
    (event) => {
      if (themes.scrollWidth <= themes.clientWidth || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const before = themes.scrollLeft;
      themes.scrollLeft += event.deltaY;
      if (themes.scrollLeft !== before) event.preventDefault();
    },
    { passive: false },
  );

  /** Amène un thème au milieu de la ligne défilante, sans faire bouger la page. */
  const centerChip = (chip) => {
    if (!themes || !chip || themes.scrollWidth <= themes.clientWidth) return;
    themes.scrollLeft = chip.offsetLeft - themes.offsetLeft - (themes.clientWidth - chip.offsetWidth) / 2;
  };

  function render() {
    for (const group of groups) group.hidden = state.theme !== "all" && group.dataset.theme !== state.theme;
    for (const strate of strates) {
      const inFormat = state.format === "all" || strate.dataset.format === state.format;
      strate.hidden = !inFormat || !$$("[data-theme]", strate).some((g) => !g.hidden);
    }
    const bento = catalogue.querySelector(".bento");
    if (bento) bento.toggleAttribute("data-solo", $$(".dossier", bento).filter((d) => !d.hidden).length === 1);

    const shown = $$("[data-item]", catalogue).filter((item) => !item.closest("[hidden]")).length;
    total.textContent = String(shown);
    cmd.querySelector("[data-one]").hidden = shown !== 1;
    cmd.querySelector("[data-many]").hidden = shown === 1;

    for (const tab of tabs) tab.setAttribute("aria-pressed", String(tab.dataset.filterFormat === state.format));
    for (const chip of chips) chip.setAttribute("aria-pressed", String(chip.dataset.filterTheme === state.theme));
    // Sous un filtre de thème, les décomptes des strates (« 9 notes ») ne valent plus : ils s'effacent.
    catalogue.toggleAttribute("data-theme-filter", state.theme !== "all");
    const filtered = state.format !== "all" || state.theme !== "all";
    if (reset) reset.hidden = !filtered;

    const next = new URLSearchParams(location.search);
    for (const key of ["format", "theme"]) state[key] === "all" ? next.delete(key) : next.set(key, state[key]);
    const query = next.toString();
    history.replaceState(null, "", `${location.pathname}${query ? `?${query}` : ""}${location.hash}`);
    requestProgress();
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

  cmd.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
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
      centerChip(button);
    } else {
      return;
    }
    apply();
  });

  render();
  centerChip(chips.find((chip) => chip.dataset.filterTheme === state.theme));
})();
