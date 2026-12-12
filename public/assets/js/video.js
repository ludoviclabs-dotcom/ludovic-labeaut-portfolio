/*
 * Séries vidéo « Lignes de force » (/publications/video-…).
 *
 * - Un seul épisode à l'écran : celui de l'adresse (#e2) ou le premier. Le choix d'un autre
 *   épisode met le précédent en pause et met à jour l'adresse, pour qu'on puisse la partager.
 * - Rien n'est téléchargé avant la lecture (preload="none") ; jamais de lecture automatique.
 * - Chapitres : le chapitre en cours s'allume et sa barre avance ; un clic y saute et lance la lecture.
 *   Les horodatages de la transcription font de même.
 * - Épisode hébergé sur YouTube (data-youtube) : le lecteur youtube-nocookie n'est chargé qu'au clic.
 * Sans JavaScript, tous les épisodes restent affichés l'un sous l'autre, avec les contrôles natifs.
 */
(() => {
  "use strict";

  const episodes = Array.from(document.querySelectorAll(".vs-episode"));
  if (episodes.length === 0) return;
  const pickers = Array.from(document.querySelectorAll(".vs-picker__item"));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Lecteur d'un épisode : fichier du site ou YouTube ---------- */

  function makePlayer(article) {
    const video = article.querySelector("video.vs-video");
    const yt = article.querySelector("[data-youtube]");
    const chapters = Array.from(article.querySelectorAll(".pj-chapter"));
    const starts = chapters.map((button) => Number(button.dataset.start));

    const chapterAt = (time) => starts.reduce((found, start, i) => (time >= start - 0.05 ? i : found), 0);

    function render(time, duration) {
      const current = chapterAt(time);
      chapters.forEach((button, index) => {
        const isCurrent = index === current;
        button.classList.toggle("is-active", isCurrent);
        if (isCurrent) button.setAttribute("aria-current", "step");
        else button.removeAttribute("aria-current");
        let progress = index < current ? 1 : 0;
        if (isCurrent && Number.isFinite(duration)) {
          const end = starts[index + 1] ?? duration;
          const span = end - starts[index];
          progress = span > 0 ? Math.min(1, Math.max(0, (time - starts[index]) / span)) : 1;
        }
        button.style.setProperty("--p", progress.toFixed(3));
      });
    }

    if (video) {
      const update = () => render(video.currentTime, video.duration);
      video.addEventListener("timeupdate", update);
      video.addEventListener("seeked", update);
      video.addEventListener("loadedmetadata", update);
      render(0, NaN);
      return {
        seek(time) {
          const go = () => {
            video.currentTime = time;
            update();
          };
          if (video.readyState >= HTMLMediaElement.HAVE_METADATA) go();
          else video.addEventListener("loadedmetadata", go, { once: true });
          video.play().catch(() => {}); // lecture refusée : les contrôles restent disponibles
        },
        stop() {
          video.pause();
        },
        element: video,
      };
    }

    if (yt) {
      const facade = yt.innerHTML;
      const open = (time) => {
        const params = new URLSearchParams({ autoplay: "1", rel: "0", hl: "fr", cc_lang_pref: "fr", start: String(Math.floor(time)) });
        const frame = document.createElement("iframe");
        frame.src = `https://www.youtube-nocookie.com/embed/${yt.dataset.youtube}?${params}`;
        frame.title = yt.dataset.title || "Lecteur vidéo";
        frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
        frame.allowFullscreen = true;
        frame.referrerPolicy = "strict-origin-when-cross-origin";
        yt.replaceChildren(frame);
        render(time, NaN);
      };
      const bind = () => {
        const link = yt.querySelector(".vs-yt");
        if (link)
          link.addEventListener("click", (event) => {
            event.preventDefault();
            open(0);
            yt.querySelector("iframe")?.focus();
          });
      };
      bind();
      render(0, NaN);
      return {
        seek: open,
        stop() {
          if (!yt.querySelector("iframe")) return;
          yt.innerHTML = facade; // retire le lecteur : la lecture s'arrête
          bind();
          render(0, NaN);
        },
        element: yt,
      };
    }
    return { seek() {}, stop() {}, element: article };
  }

  const players = new Map(episodes.map((article) => [article.id, makePlayer(article)]));

  for (const article of episodes) {
    const player = players.get(article.id);
    article.querySelectorAll(".pj-chapter").forEach((button) =>
      button.addEventListener("click", () => player.seek(Number(button.dataset.start))),
    );
    // Transcription : lancer la lecture au passage choisi, lecteur ramené à l'écran.
    article.querySelectorAll(".vs-seek").forEach((button) =>
      button.addEventListener("click", () => {
        player.seek(Number(button.dataset.start));
        player.element.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "center" });
      }),
    );
  }

  /* ---------- Un épisode à la fois ---------- */

  const idFromHash = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    const target = id && document.getElementById(id);
    const article = target && target.closest(".vs-episode");
    return article ? article.id : null;
  };

  let current = null;

  function show(id, { focus = false, scroll = false } = {}) {
    if (!players.has(id)) id = episodes[0].id;
    if (current && current !== id) players.get(current).stop();
    current = id;
    for (const article of episodes) article.hidden = article.id !== id;
    for (const link of pickers) {
      if (link.dataset.goto === id) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
    const article = document.getElementById(id);
    if (scroll) article.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
    if (focus) {
      const title = article.querySelector(".vs-episode__title");
      title.setAttribute("tabindex", "-1");
      title.focus({ preventScroll: true });
    }
  }

  document.addEventListener("click", (event) => {
    const link = event.target.closest("[data-goto]");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const id = link.dataset.goto;
    if (id !== current) history.pushState(null, "", `#${id}`);
    show(id, { focus: true, scroll: link.classList.contains("vs-pager__link") });
  });

  window.addEventListener("popstate", () => show(idFromHash() ?? episodes[0].id, { focus: true }));
  window.addEventListener("hashchange", () => {
    const id = idFromHash();
    if (id && id !== current) show(id, { focus: true });
  });

  const initial = idFromHash();
  show(initial ?? episodes[0].id);
  // Lien direct vers un passage (#e2-tr-3) : ouvrir la transcription qui le contient.
  const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  const details = target && target.closest("details");
  if (details) {
    details.open = true;
    target.scrollIntoView({ block: "center" });
  }
})();
