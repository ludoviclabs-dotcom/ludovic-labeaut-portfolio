/*
 * Page /publications : planches filaires des marges (écrans d'au moins 1400 px).
 *
 * De part et d'autre de la colonne de lecture, un objet technique dessiné au trait accompagne la
 * section lue : globe et routes maritimes (héros, notes), actionneur harmonique (robotique),
 * cryostat et sphère de Bloch (quantique), molécule et gélule (nutraceutique), nappe de la courbe
 * des taux et treillis (séries). Les sections portent data-scene et data-rail ; les légendes sont
 * dans la page (.plate__note), seuls les tracés sont calculés ici.
 *
 * - La planche de la section à l'écran s'affiche en fondu, ses traits se dessinent (CSS).
 * - Le défilement fait tourner lentement l'objet et le déplace un peu (parallaxe).
 * - Rien n'est construit sous 1400 px ; si l'utilisateur a demandé moins de mouvement, les planches
 *   restent fixes.
 */
(() => {
  "use strict";

  const gutters = document.querySelector(".gutters");
  if (!gutters) return;

  const wide = window.matchMedia("(min-width: 1400px)");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const SVG = "http://www.w3.org/2000/svg";
  const TAU = Math.PI * 2;
  const RAD = Math.PI / 180;

  /* ---------- Géométrie : repère 3D (x à droite, y en haut, z vers le lecteur), projection orthographique ---------- */

  const turn = ([x, y, z], yaw, pitch) => {
    const x1 = x * Math.cos(yaw) + z * Math.sin(yaw);
    const z1 = -x * Math.sin(yaw) + z * Math.cos(yaw);
    return [x1, y * Math.cos(pitch) - z1 * Math.sin(pitch), y * Math.sin(pitch) + z1 * Math.cos(pitch)];
  };
  const n = (v) => v.toFixed(1);
  const at = (p) => `${n(p[0])} ${n(-p[1])}`;
  const line = (points, close = false) => (points.length ? `M${points.map(at).join("L")}${close ? "Z" : ""}` : "");
  /** Tracé des seuls tronçons tournés vers le lecteur (z ≥ 0) : la face cachée n'est pas dessinée. */
  const front = (points) => {
    let d = "";
    let pen = false;
    for (const p of points) {
      if (p[2] >= 0) {
        d += `${pen ? "L" : "M"}${at(p)}`;
        pen = true;
      } else pen = false;
    }
    return d;
  };
  const ring = (r, y, yaw, pitch, phase = 0, steps = 48, rz = r) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const a = (i / steps) * TAU;
      const [x, z] = [r * Math.cos(a), rz * Math.sin(a)];
      return turn([x * Math.cos(phase) - z * Math.sin(phase), y, x * Math.sin(phase) + z * Math.cos(phase)], yaw, pitch);
    });
  const dot = (p, r = 2.4) => `M${n(p[0] - r)} ${n(-p[1])}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
  const disc = (r) => `M${-r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
  const sphere = (lat, lon, r) => [r * Math.cos(lat * RAD) * Math.sin(lon * RAD), r * Math.sin(lat * RAD), r * Math.cos(lat * RAD) * Math.cos(lon * RAD)];
  const rot2 = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), 0];

  /* ---------- Scènes : chaque fonction renvoie ses tracés [d, classe] pour un angle t ---------- */

  function globe(t) {
    const R = 88;
    const pitch = 0.36;
    const out = [[disc(R), ""]];
    for (let lon = 0; lon < 180; lon += 30) {
      // Un grand cercle passant par les pôles couvre le méridien et son opposé.
      const meridian = Array.from({ length: 73 }, (_, i) => {
        const a = i * 5 * RAD;
        return turn([R * Math.cos(a) * Math.sin(lon * RAD), R * Math.sin(a), R * Math.cos(a) * Math.cos(lon * RAD)], t, pitch);
      });
      out.push([front(meridian), ""]);
    }
    for (const lat of [-60, -30, 0, 30, 60]) {
      out.push([front(ring(R * Math.cos(lat * RAD), R * Math.sin(lat * RAD), 0, pitch)), lat === 0 ? "g" : ""]);
    }
    return out;
  }

  // Détroits et ports reliés par des arcs de grand cercle (latitude, longitude).
  const PORTS = { shanghai: [31, 121], malacca: [1.3, 103], ormuz: [26, 56], bab: [12.5, 43], suez: [30, 32.5], rotterdam: [52, 4], cap: [-34, 18], panama: [9, -80] };
  const ROUTES = [["shanghai", "malacca"], ["malacca", "bab"], ["bab", "suez"], ["suez", "rotterdam"], ["ormuz", "malacca"], ["rotterdam", "cap"], ["cap", "malacca"], ["rotterdam", "panama"]];

  function routes(t) {
    const R = 88;
    const pitch = 0.3;
    const yaw = -55 * RAD + 0.45 * Math.sin(t * 0.6);
    const out = [[disc(R), ""]];
    for (const lat of [-30, 0, 30]) out.push([front(ring(R * Math.cos(lat * RAD), R * Math.sin(lat * RAD), 0, pitch)), "d"]);
    for (const [a, b] of ROUTES) {
      const [p, q] = [sphere(...PORTS[a], 1), sphere(...PORTS[b], 1)];
      const angle = Math.acos(Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]));
      const arc = Array.from({ length: 25 }, (_, i) => {
        const k = i / 24;
        const [u, v] = [Math.sin((1 - k) * angle) / Math.sin(angle), Math.sin(k * angle) / Math.sin(angle)];
        return turn([R * (u * p[0] + v * q[0]), R * (u * p[1] + v * q[1]), R * (u * p[2] + v * q[2])], yaw, pitch);
      });
      out.push([front(arc), "g"]);
    }
    for (const port of Object.values(PORTS)) {
      const p = turn(sphere(...port, R), yaw, pitch);
      out.push([p[2] >= 0 ? dot(p, 2.2) : "", "g"]);
    }
    return out;
  }

  /** Dents ou perçages répartis sur un cercle : petits traits radiaux entre deux rayons. */
  const ticks = (r0, r1, y, count, phase, yaw, pitch) =>
    Array.from({ length: count }, (_, i) => {
      const a = phase + (i / count) * TAU;
      return line([turn([r0 * Math.cos(a), y, r0 * Math.sin(a)], yaw, pitch), turn([r1 * Math.cos(a), y, r1 * Math.sin(a)], yaw, pitch)]);
    }).join("");

  function actuator(t) {
    const [yaw, pitch] = [0, 0.5];
    const closed = (r, y, phase = 0, rz = r) => line(ring(r, y, yaw, pitch, phase, 48, rz), true);
    const holes = Array.from({ length: 6 }, (_, i) => {
      const a = t * 0.5 + (i / 6) * TAU;
      return dot(turn([33 * Math.cos(a), 78, 33 * Math.sin(a)], yaw, pitch), 3.2);
    }).join("");
    return [
      [line([turn([0, 100, 0], yaw, pitch), turn([0, -104, 0], yaw, pitch)]), "g d"],
      // Bride de sortie et ses perçages.
      [closed(46, 78) + closed(14, 78), ""],
      [holes, ""],
      // Couronne rigide à denture intérieure.
      [closed(54, 40) + closed(54, 32) + closed(43, 40), ""],
      [ticks(43, 47, 40, 40, t * 0.5, yaw, pitch), ""],
      // Cloche déformable à denture extérieure.
      [closed(40, 2) + closed(38, -22), "g"],
      [ticks(40, 43, 2, 38, -t * 0.5, yaw, pitch), "g"],
      [line([turn([-40, 2, 0], yaw, pitch), turn([-38, -22, 0], yaw, pitch)]) + line([turn([40, 2, 0], yaw, pitch), turn([38, -22, 0], yaw, pitch)]), "g"],
      // Générateur d'onde elliptique et arbre d'entrée.
      [closed(40, -54, t, 33) + closed(15, -54), ""],
      [closed(21, -88) + closed(10, -88) + closed(10, -100), ""],
    ];
  }

  function joint(t) {
    const hatch = Array.from({ length: 13 }, (_, i) => {
      const a = (-66 + i * 11) * RAD;
      return line([[46 * Math.cos(a), 46 * Math.sin(a)], [64 * Math.cos(a), 64 * Math.sin(a)]]);
    }).join("");
    const bolts = Array.from({ length: 8 }, (_, i) => dot(rot2([75, 0], t * 0.4 + (i / 8) * TAU), 3.4)).join("");
    return [
      [disc(86) + disc(66), ""],
      [disc(44) + disc(16), ""],
      [hatch, ""],
      [bolts, ""],
      [line([[-98, 0], [98, 0]]) + line([[0, -98], [0, 98]]), "g d"],
      [line([[0, 0], rot2([86, 0], t * 0.4)]) + dot(rot2([86, 0], t * 0.4), 2.2), "g"],
    ];
  }

  function cryostat(t) {
    const [yaw, pitch] = [0, 0.3];
    const stages = [[82, 60], [48, 52], [16, 44], [-14, 34], [-42, 24]];
    const out = [[line([turn([0, 98, 0], yaw, pitch), turn([0, -92, 0], yaw, pitch)]), "g d"]];
    stages.forEach(([y, r], i) => {
      out.push([line(ring(r, y, yaw, pitch), true) + line(ring(r, y - 4, yaw, pitch), true), i === stages.length - 1 ? "g" : ""]);
    });
    for (let i = 0; i < stages.length - 1; i += 1) {
      const [[y0], [y1, r1]] = [stages[i], stages[i + 1]];
      out.push([
        Array.from({ length: 3 }, (_, k) => {
          const a = t * 0.5 + i * 0.7 + (k / 3) * TAU;
          const [x, z] = [r1 * 0.78 * Math.cos(a), r1 * 0.78 * Math.sin(a)];
          return line([turn([x, y0 - 4, z], yaw, pitch), turn([x, y1, z], yaw, pitch)]);
        }).join(""),
        "",
      ]);
    }
    // Chambre de mélange, sous le dernier étage.
    out.push([line(ring(11, -72, yaw, pitch), true) + line([turn([-11, -46, 0], yaw, pitch), turn([-11, -72, 0], yaw, pitch)]) + line([turn([11, -46, 0], yaw, pitch), turn([11, -72, 0], yaw, pitch)]), "g"]);
    return out;
  }

  function bloch(t) {
    const R = 80;
    const pitch = 0.32;
    const yaw = t * 0.25;
    const [theta, phi] = [0.95, t * 0.9];
    const tip = [R * Math.sin(theta) * Math.cos(phi), R * Math.cos(theta), R * Math.sin(theta) * Math.sin(phi)];
    const foot = [tip[0], 0, tip[2]];
    const axis = (v) => line([turn(v.map((c) => -c), yaw, pitch), turn(v, yaw, pitch)]);
    return [
      [disc(R), ""],
      [line(ring(R, 0, yaw, pitch), true), ""],
      [line(Array.from({ length: 49 }, (_, i) => turn([R * Math.cos((i / 48) * TAU), R * Math.sin((i / 48) * TAU), 0], yaw, pitch)), true), ""],
      [axis([94, 0, 0]) + axis([0, 0, 94]), "d"],
      [axis([0, 96, 0]), "d"],
      [line([[0, 0, 0], turn(tip, yaw, pitch)]) + dot(turn(tip, yaw, pitch), 2.6), "g"],
      [line([turn(tip, yaw, pitch), turn(foot, yaw, pitch), [0, 0, 0]]), "g d"],
    ];
  }

  function molecule(t) {
    const a = t * 0.22;
    const r = 26;
    const centres = [[-22.5, -13], [22.5, -13], [0, 26]];
    const vertex = ([cx, cy], k, radius = r) => [cx + radius * Math.cos((30 + 60 * k) * RAD), cy + radius * Math.sin((30 + 60 * k) * RAD)];
    const out = [];
    for (const c of centres) {
      out.push([line(Array.from({ length: 6 }, (_, k) => rot2(vertex(c, k), a)), true), ""]);
      // Liaisons doubles : un trait intérieur sur une arête sur deux.
      out.push([[0, 2, 4].map((k) => line([rot2(vertex(c, k, r * 0.76), a), rot2(vertex(c, k + 1, r * 0.76), a)])).join(""), ""]);
    }
    // Substituants : une liaison vers l'extérieur, terminée par un atome.
    for (const [c, k] of [[centres[0], 3], [centres[1], 5], [centres[2], 1], [centres[2], 2]]) {
      const [from, to] = [vertex(c, k), vertex(c, k, r + 20)];
      out.push([line([rot2(from, a), rot2(to, a)]) + dot(rot2(to, a), 3.4), "g"]);
    }
    return out;
  }

  function capsule(t) {
    const a = -28 * RAD + 0.09 * Math.sin(t);
    const [half, r] = [46, 30];
    const cap = (side) => Array.from({ length: 25 }, (_, i) => rot2([side * half + side * r * Math.sin((i / 24) * Math.PI), r * Math.cos((i / 24) * Math.PI) * side], a));
    const body = [...cap(1), ...cap(-1)];
    const seam = (x) => line([rot2([x, -r], a), rot2([x, r], a)]);
    const grains = [[-58, 6], [-46, -12], [-40, 12], [-30, -4], [-22, 14], [-18, -16], [-52, -8], [-34, 20]];
    return [
      [line(body, true), ""],
      [seam(6) + seam(13), ""],
      [grains.map((g) => dot(rot2(g, a), 4.5)).join(""), "g"],
      [line([rot2([-96, 0], a), rot2([96, 0], a)]), "g d"],
      // Cote de longueur, parallèle à l'axe.
      [line([rot2([-76, 46], a), rot2([76, 46], a)]) + line([rot2([-76, 40], a), rot2([-76, 52], a)]) + line([rot2([76, 40], a), rot2([76, 52], a)]), ""],
    ];
  }

  function yieldMesh(t) {
    const [nx, ny] = [9, 7];
    const yaw = 0.68 + 0.22 * Math.sin(t * 0.6);
    const pitch = 0.5;
    // Taux en fonction de la maturité (x) et du temps (y) : une courbe concave qui se déforme.
    const point = (i, j) => {
      const [x, y] = [(i / (nx - 1)) * 2 - 1, (j / (ny - 1)) * 2 - 1];
      const rate = 0.62 * (1 - Math.exp(-2.1 * (x + 1))) * (0.72 + 0.28 * y) + 0.07 * Math.sin(3 * y + 2 * x);
      return turn([x * 72, rate * 78 - 30, y * 56], yaw, pitch);
    };
    const out = [];
    for (let j = 0; j < ny; j += 1) out.push([line(Array.from({ length: nx }, (_, i) => point(i, j))), j === ny - 1 ? "g" : ""]);
    for (let i = 0; i < nx; i += 1) out.push([line(Array.from({ length: ny }, (_, j) => point(i, j))), ""]);
    const base = (x, z) => turn([x * 72, -34, z * 56], yaw, pitch);
    out.push([line([base(-1, 1), base(-1, -1), base(1, -1)]) + line([base(-1, -1), turn([-72, 40, -56], yaw, pitch)]), "d"]);
    return out;
  }

  function lattice(t) {
    const yaw = t * 0.3;
    const pitch = 0.58;
    const s = 44;
    const grid = [-s, 0, s];
    const p = (v) => turn(v, yaw, pitch);
    const out = [];
    // Neuf arêtes parallèles à chaque axe.
    for (let axis = 0; axis < 3; axis += 1) {
      let d = "";
      for (const u of grid) {
        for (const v of grid) {
          const [from, to] = [[0, 0, 0], [0, 0, 0]];
          from[axis] = -s;
          to[axis] = s;
          from[(axis + 1) % 3] = to[(axis + 1) % 3] = u;
          from[(axis + 2) % 3] = to[(axis + 2) % 3] = v;
          d += line([p(from), p(to)]);
        }
      }
      out.push([d, ""]);
    }
    out.push([line([p([-s, -s, -s]), p([s, s, s])]) + dot(p([0, 0, 0]), 3) + dot(p([s, s, s]), 2.2) + dot(p([-s, -s, -s]), 2.2), "g"]);
    return out;
  }

  const SCENES = { globe: [globe, routes], robot: [actuator, joint], quantum: [cryostat, bloch], nutra: [molecule, capsule], mesh: [yieldMesh, lattice] };

  /* ---------- Montage ---------- */

  const START = 0.7; // angle de repos, aussi utilisé quand les mouvements sont réduits
  let plates = null;
  let anchors = [];
  let active = null;
  let queued = false;

  function build() {
    plates = [...gutters.querySelectorAll(".plate")].flatMap((el) => {
      const fn = SCENES[el.dataset.scene]?.[el.closest(".gutter--r") ? 1 : 0];
      if (!fn) return [];
      const svg = document.createElementNS(SVG, "svg");
      svg.setAttribute("viewBox", "-105 -105 210 210");
      const paths = fn(START).map(([d, cls]) => {
        const path = document.createElementNS(SVG, "path");
        path.setAttribute("d", d);
        // Longueur normalisée : le tracé progressif (stroke-dashoffset) vaut pour tous les traits.
        if (!cls.includes("d")) path.setAttribute("pathLength", "1");
        if (cls) path.setAttribute("class", cls);
        svg.append(path);
        return path;
      });
      el.querySelector(".plate__fig").append(svg);
      return [{ el, fn, paths, svg, scene: el.dataset.scene, side: el.closest(".gutter--r") ? -0.6 : 1 }];
    });
    anchors = [...document.querySelectorAll("main [data-scene][data-rail]")];
  }

  /** Épaisseur de trait constante à l'écran (environ 0,85 px), quelle que soit la largeur de la marge. */
  function fit() {
    for (const plate of plates) {
      const width = plate.svg.getBoundingClientRect().width;
      if (width) plate.el.style.setProperty("--sw", (0.85 * 210 / width).toFixed(2));
    }
  }

  function frame() {
    queued = false;
    if (!wide.matches || !plates) return;
    const mid = window.innerHeight / 2;
    // Section lue : la dernière, dans l'ordre de la page, dont le haut a passé le milieu de l'écran.
    let current = null;
    for (const anchor of anchors) {
      if (anchor.closest("[hidden]")) continue;
      current ??= anchor;
      if (anchor.getBoundingClientRect().top <= mid) current = anchor;
    }
    if (!current) return;
    // Deux dossiers côte à côte : chacun a sa planche, dans la marge de son côté.
    const row = anchors.filter((anchor) => !anchor.closest("[hidden]") && Math.abs(anchor.getBoundingClientRect().top - current.getBoundingClientRect().top) < 4);
    const scenes = [row[0].dataset.scene, row[row.length - 1].dataset.scene];
    const shows = (plate) => plate.scene === scenes[plate.side > 0 ? 0 : 1];
    if (current !== active) {
      active = current;
      for (const plate of plates) plate.el.classList.toggle("is-on", shows(plate));
      for (const label of gutters.querySelectorAll("[data-rail-label]")) label.classList.toggle("is-on", row.some((anchor) => anchor.dataset.rail === label.dataset.railLabel));
    }
    if (reduce.matches) return;
    const box = current.getBoundingClientRect();
    const through = Math.min(1, Math.max(0, (mid - box.top) / Math.max(1, box.height)));
    const t = START + window.scrollY * 0.0011;
    for (const plate of plates) {
      if (!shows(plate)) continue;
      plate.el.style.setProperty("--py", `${((0.5 - through) * 110 * plate.side).toFixed(1)}px`);
      const next = plate.fn(t);
      for (let i = 0; i < plate.paths.length; i += 1) plate.paths[i].setAttribute("d", next[i][0]);
    }
  }

  const request = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(frame);
  };

  function start() {
    if (!wide.matches) return;
    if (!plates) build();
    fit();
    active = null;
    request();
  }

  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", start);
  window.addEventListener("publications:filter", () => {
    active = null;
    request();
  });
  wide.addEventListener("change", start);
  start();
})();
