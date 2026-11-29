/* Jahaziel Guerra · portafolio
   Primero lo que no depende del movimiento (el plano de Rumbo y su demo, la mano),
   después el mazo y la línea de tiempo de cada escena. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const root = document.documentElement;
  let desktopContext;
  let entries;
  let stopGrowthMotion;
  let modelsRequested = false;

  /* ── Reloj de Lima ───────────────────────────────────────── */
  const clock = $("[data-clock]");
  if (clock) {
    const fmt = new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
    const tick = () => { clock.textContent = fmt.format(new Date()); };
    tick(); setInterval(tick, 1000);
  }

  /* ── RUMBO: plano, muros, ambientes y grafo ───────────────── */
  const plan = $(".ru-plan svg");
  const W = (x0, x1, y, gaps = []) => { // muro horizontal con puertas de 60
    let d = "", x = x0;
    for (const g of gaps.sort((a, b) => a - b)) { d += `M${x} ${y}H${g - 30}`; x = g + 30; }
    return d + `M${x} ${y}H${x1}`;
  };
  const V = (x, y0, y1) => `M${x} ${y0}V${y1}`;
  const wallPaths = [
    "M460 560H40V40H960V560H540",                 // perímetro con la entrada abajo
    W(40, 960, 260, [150, 370, 600, 840]),          // pasillo, lado norte
    W(40, 460, 340, [150, 370]), W(540, 960, 340, [600, 840]),
    V(460, 340, 560), V(540, 340, 560),             // pasillo hacia la entrada
    V(260, 40, 260), V(480, 40, 260), V(720, 40, 260),
    V(260, 340, 560), V(750, 340, 560),
  ];
  const rooms = [
    ["adm", "Admisión", 40, 40, 220, 220], ["tri", "Triaje", 260, 40, 220, 220],
    ["lab", "Laboratorio", 480, 40, 240, 220], ["rx", "Rayos X", 720, 40, 240, 220],
    ["farm", "Farmacia", 40, 340, 220, 220], ["c1", "Consultorio 1", 260, 340, 200, 220],
    ["c2", "Consultorio 2", 540, 340, 210, 220], ["c3", "Consultorio 3", 750, 340, 210, 220],
  ];
  // Nodos: entrada, pasillos, puertas y el centro de cada ambiente
  const N = {
    E: [500, 548], V: [500, 420], C: [500, 300],
    h150: [150, 300], h370: [370, 300], h600: [600, 300], h840: [840, 300],
    adm: [150, 150], tri: [370, 150], lab: [600, 150], rx: [840, 150],
    farm: [150, 450], c1: [370, 450], c2: [600, 450], c3: [840, 450],
  };
  const edges = [["E", "V"], ["V", "C"], ["C", "h370"], ["h370", "h150"], ["C", "h600"], ["h600", "h840"],
    ["h150", "adm"], ["h370", "tri"], ["h600", "lab"], ["h840", "rx"],
    ["h150", "farm"], ["h370", "c1"], ["h600", "c2"], ["h840", "c3"]];
  const M_PER_UNIT = 0.05; // 1000 unidades = 50 m

  if (plan) {
    const raw = $(".raw", plan), walls = $(".walls", plan), roomG = $(".rooms", plan), graph = $(".graph", plan);
    // El plano «escaneado»: los mismos trazos, gruesos, grises y un poco corridos
    wallPaths.forEach((d) => el("path", { d, transform: "translate(3 2)" }, raw));
    [["PLANTA 1", 52, 590], ["ESC 1:200", 860, 590], ["N.P.T. +0.15", 600, 330]].forEach(([t, x, y]) => {
      const n = el("text", { x, y }, raw); n.textContent = t;
    });
    rooms.forEach(([id, name, x, y, w, h]) => {
      const g = el("g", { "data-room": id }, roomG);
      el("rect", { x: x + 8, y: y + 8, width: w - 16, height: h - 16, rx: 6 }, g);
      const t = el("text", { x: x + w / 2, y: y + h / 2 + (y < 200 ? -40 : 46), "text-anchor": "middle" }, g);
      t.textContent = name;
    });
    wallPaths.forEach((d) => el("path", { d, pathLength: 1 }, walls));
    edges.forEach(([a, b]) => el("line", { x1: N[a][0], y1: N[a][1], x2: N[b][0], y2: N[b][1] }, graph));
    Object.entries(N).forEach(([k, [x, y]]) => el("circle", { cx: x, cy: y, r: k === "E" ? 9 : 6 }, graph));
  }

  // A*: distancia euclidiana como heurística (admisible sobre este grafo)
  const adj = {};
  edges.forEach(([a, b]) => { (adj[a] ||= []).push(b); (adj[b] ||= []).push(a); });
  const dist = (a, b) => Math.hypot(N[a][0] - N[b][0], N[a][1] - N[b][1]);
  function astar(start, goal) {
    const open = new Set([start]), from = {}, g = { [start]: 0 }, f = { [start]: dist(start, goal) };
    while (open.size) {
      let cur = null;
      for (const n of open) if (cur === null || f[n] < f[cur]) cur = n;
      if (cur === goal) {
        const path = [cur];
        while (from[path[0]]) path.unshift(from[path[0]]);
        return { path, length: g[goal] };
      }
      open.delete(cur);
      for (const nb of adj[cur]) {
        const t = g[cur] + dist(cur, nb);
        if (g[nb] === undefined || t < g[nb]) { from[nb] = cur; g[nb] = t; f[nb] = t + dist(nb, goal); open.add(nb); }
      }
    }
    return null;
  }

  const route = $(".route"), you = $(".you"), distEl = $("[data-dist]");
  const ru = { to: "lab", meters: 0, drawn: 1 };
  function paintRoute(animate) {
    const r = astar("E", ru.to);
    if (!r || !route) return;
    route.setAttribute("d", "M" + r.path.map((n) => N[n].join(" ")).join("L"));
    const len = route.getTotalLength();
    route.style.strokeDasharray = len;
    $$(".rooms g").forEach((g) => g.querySelector("rect").style.fill = g.dataset.room === ru.to ? "#ffd9cc" : "");
    const meters = Math.round(r.length * M_PER_UNIT);
    const end = route.getPointAtLength(len);
    if (animate && desktopContext) {
      gsap.fromTo(route, { strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.1, ease: "expo.out", overwrite: true });
      gsap.to(ru, { meters, duration: .9, ease: "expo.out", overwrite: true, onUpdate: () => distEl.textContent = Math.round(ru.meters) });
      const st = { t: 0 };
      gsap.to(st, { t: 1, duration: 1.1, ease: "expo.out", onUpdate: () => {
        const p = route.getPointAtLength(len * st.t); you.setAttribute("cx", p.x); you.setAttribute("cy", p.y);
      } });
    } else {
      route.style.strokeDashoffset = len * (1 - ru.drawn);
      ru.meters = meters; distEl.textContent = meters;
      you.setAttribute("cx", end.x); you.setAttribute("cy", end.y);
    }
  }
  $$(".ru-pick button").forEach((b) => b.addEventListener("click", () => {
    $$(".ru-pick button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    ru.to = b.dataset.to; ru.drawn = 1;
    paintRoute(true);
  }));
  paintRoute(false);

  /* ── INCLUTALK: la mano (21 puntos, como MediaPipe) ───────── */
  const HAND = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]];
  // Puntos de una mano abierta (x, y con y hacia arriba en negativo), como los entrega MediaPipe
  const OPEN = [[0, 0], [-40, -25], [-70, -60], [-90, -95], [-105, -125],
    [-35, -120], [-42, -170], [-46, -202], [-49, -230], [-5, -125], [-6, -182], [-7, -216], [-8, -246],
    [25, -118], [30, -168], [33, -199], [35, -226], [50, -102], [60, -140], [66, -164], [70, -186]];
  // La misma mano con cada dedo cerrado sobre la palma
  const CLOSED = OPEN.map((p) => p.slice());
  [5, 9, 13, 17].forEach((m) => {
    const [x, y] = OPEN[m];
    CLOSED[m + 1] = [x + 2, y - 34]; CLOSED[m + 2] = [x + 4, y - 14]; CLOSED[m + 3] = [x + 5, y + 8];
  });
  CLOSED[2] = [-50, -55]; CLOSED[3] = [-28, -82]; CLOSED[4] = [-4, -92];
  const FINGER_OF = (j) => j === 0 ? -1 : Math.floor((j - 1) / 4); // 0 pulgar ... 4 meñique
  // Poses: curvatura de cada dedo (0 estirado, 1 cerrado) y giro de la mano
  const POSES = [
    { c: [0, 0, 0, 0, 0], r: 0 },          // abierta
    { c: [.3, 0, 0, 1, 1], r: -10 },        // BUENOS DÍAS
    { c: [1, 0, 1, 1, 1], r: 8 },           // CONSULTAR
    { c: [0, 1, 1, 1, 0], r: -6 },          // HORARIO
    { c: [.9, 0, 0, 0, 1], r: 12 },         // ATENCIÓN
  ];
  const hand = $(".hand");
  let bones = [], joints = [];
  if (hand) {
    bones = HAND.map(() => el("line", {}, $(".bones", hand)));
    joints = Array.from({ length: 21 }, (_, i) => el("circle", { r: i === 0 ? 10 : i % 4 === 0 ? 8 : 6 }, $(".joints", hand)));
  }
  function handPoints(pose) {
    const r = pose.r * Math.PI / 180;
    return OPEN.map((o, j) => {
      const f = FINGER_OF(j), k = f < 0 ? 0 : pose.c[f];
      const x = o[0] + (CLOSED[j][0] - o[0]) * k, y = o[1] + (CLOSED[j][1] - o[1]) * k;
      return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
    });
  }
  function paintHand(t) { // t en [0, POSES.length-1]
    const i = Math.min(Math.floor(t), POSES.length - 2), k = t - i;
    const a = POSES[i], b = POSES[i + 1];
    const pose = { c: a.c.map((v, j) => v + (b.c[j] - v) * k), r: a.r + (b.r - a.r) * k };
    const p = handPoints(pose);
    joints.forEach((c, j) => { c.setAttribute("cx", p[j][0]); c.setAttribute("cy", p[j][1]); });
    bones.forEach((l, j) => {
      const [m, n] = HAND[j];
      l.setAttribute("x1", p[m][0]); l.setAttribute("y1", p[m][1]); l.setAttribute("x2", p[n][0]); l.setAttribute("y2", p[n][1]);
    });
  }
  const typed = $(".typed"), typedText = typed ? typed.dataset.text : "";
  const refreshDesktop = () => ScrollTrigger.refresh();

  function startGrowthMotion() {
    // Measure the untransformed grid items so animation never changes scroll progress.
    const effects = [
      [".phone", ".phone > img", 0, .78, [
        { transform: "translateY(36px) perspective(760px) rotateY(-23deg) rotateZ(-7deg) scale(.86)" },
        { transform: "none" },
      ]],
      [".phone", ".notif", .34, 1, [
        { opacity: 0, transform: "translateY(56px) scale(.9)" },
        { opacity: 1, transform: "none" },
      ]],
      ...[".q", ".a", ".perm"].map((selector, i) => [".chat", ".chat " + selector, i * .18, .52 + i * .18, [
        { opacity: .12, transform: `translate(${i === 0 ? 24 : -18}px, 20px)` },
        { opacity: 1, transform: "none" },
      ]]),
      [".mac", ".mac > img", 0, .85, [
        { transform: "translateY(34px) perspective(800px) rotateX(24deg) scale(.88)", opacity: .6 },
        { transform: "none", opacity: 1 },
      ]],
    ].map(([anchor, target, from, to, frames]) => {
      const animation = $(target, $(".gr")).animate(frames, { duration: 1000, easing: "ease-out", fill: "both" });
      animation.pause();
      return { anchor: $(anchor, $(".gr")), animation, from, to };
    });
    let frameId = 0;
    const clamp = (value) => Math.max(0, Math.min(1, value));
    const draw = () => {
      frameId = 0;
      const height = innerHeight;
      const positions = effects.map(({ anchor }) => anchor.getBoundingClientRect());
      effects.forEach(({ animation, from, to }, i) => {
        const { top, height: itemHeight } = positions[i];
        const distance = Math.min(height * .68, itemHeight * .58 + height * .28);
        const progress = (height * .97 - top) / distance;
        animation.currentTime = 1000 * clamp((progress - from) / (to - from));
      });
    };
    const schedule = () => {
      if (!frameId) frameId = requestAnimationFrame(draw);
    };
    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", schedule);
    addEventListener("load", schedule);
    draw();
    return () => {
      removeEventListener("scroll", schedule);
      removeEventListener("resize", schedule);
      removeEventListener("load", schedule);
      cancelAnimationFrame(frameId);
      effects.forEach(({ animation }) => animation.cancel());
    };
  }

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  // The compact query can stay true when reduced motion changes on mobile.
  reducedMotion.addEventListener("change", () => {
    if (root.classList.contains("rm")) configureGrowthMotion();
  });

  function configureGrowthMotion() {
    stopGrowthMotion?.();
    stopGrowthMotion = null;
    if (!reducedMotion.matches && Element.prototype.animate) stopGrowthMotion = startGrowthMotion();
  }

  function setSceneMode() {
    entries?.disconnect();
    stopGrowthMotion?.();
    stopGrowthMotion = null;
    desktopContext?.revert();
    desktopContext = null;
    root.classList.remove("mx");
    const desktop = !compactPortfolio.matches && window.gsap && window.ScrollTrigger && window.Lenis;
    root.classList.toggle("rm", !desktop);
    ru.drawn = 1;
    paintRoute(false);
    paintHand(desktop ? 0 : POSES.length - 1);
    if (typed) typed.textContent = desktop ? "" : typedText;

    if (desktop) {
      desktopContext = gsap.context(startDesktop);
      if (!modelsRequested) {
        modelsRequested = true;
        import("./device.js");
        import("./growth3d.js");
      }
      requestAnimationFrame(() => {
        if (desktopContext) refreshDesktop();
      });
      return;
    }

    configureGrowthMotion();
    if (!("IntersectionObserver" in window)) return;
    entries = new IntersectionObserver((items, observer) => {
      for (const item of items) {
        if (!item.isIntersecting) continue;
        item.target.classList.add("compact-enter");
        observer.unobserve(item.target);
      }
    }, { threshold: .15 });
    $$(".hero-name, .sf-shot, .gr-head, .ru-plan, .hand, .tw-title, .end-big")
      .filter((element) => !element.classList.contains("compact-enter"))
      .forEach((element) => entries.observe(element));
  }

  function startDesktop() {
    /* ── MOTOR ─────────────────────────────────────────────────── */
    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({ lerp: 0.1 });
    lenis.on("scroll", ScrollTrigger.update);
    const tickScroll = (t) => lenis.raf(t * 1000);
    gsap.ticker.add(tickScroll);
    gsap.ticker.lagSmoothing(0);
    const desktopLinks = new AbortController();
    $$('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => {
      const target = $(a.getAttribute("href"));
      if (!target) return;
      e.preventDefault();
      // El mazo superpone secciones: se baja hasta donde la escena ya cubrió la pantalla
      const y = target.id === "inicio" ? 0 : target.offsetTop + innerHeight * .02;
      lenis.scrollTo(y, { duration: 1.4 });
    }, { signal: desktopLinks.signal }));

    const scrub = (trigger, extra = {}) => gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger, start: "top top", end: "bottom 200%", scrub: 0.6, ...extra },
    });

    /* Hero: el nombre entra por líneas; al irse, capas a distinta velocidad */
    gsap.from(".hero-name .ln>span", { yPercent: 110, duration: 1.3, ease: "expo.out", stagger: .1, delay: .1 });
    gsap.from([".hero-where", ".hero-line", ".hero-day"], { y: 16, opacity: 0, duration: 1.1, ease: "expo.out", stagger: .08, delay: .35 });
    gsap.from(".index a", { y: 18, opacity: 0, duration: 1, ease: "expo.out", stagger: .06, delay: .5 });
    gsap.timeline({ scrollTrigger: { trigger: "main", start: "top bottom", end: "top top", scrub: true } })
      .to(".hero-in", { yPercent: -8, ease: "none" }, 0)
      .to(".index", { yPercent: -16, ease: "none" }, 0);

    /* El mazo: cada escena entra como una carta y la anterior se queda detrás */
    document.documentElement.classList.add("mx");
    const sections = $$("main > section");
    sections.forEach((sec, i) => {
      const pin = sec.querySelector(".pin");
      const prev = i === 0 ? $(".hero") : sections[i - 1].querySelector(".pin");
      const range = { trigger: sec, start: "top bottom", end: "top top", invalidateOnRefresh: true };
      gsap.fromTo(pin, { y: () => -innerHeight }, { y: 0, ease: "none", scrollTrigger: { ...range, scrub: true } });
      gsap.timeline({ scrollTrigger: { ...range, scrub: 0.8 } })
        .fromTo(pin, { clipPath: "inset(100% 2.5% 0% 2.5% round 40px 40px 0px 0px)" },
          { clipPath: "inset(0% 0% 0% 0% round 0px 0px 0px 0px)", ease: "power1.out", duration: 1 }, 0)
        .fromTo(prev, { scale: 1, borderRadius: 0 },
          { scale: .93, borderRadius: 32, ease: "power1.in", duration: 1, immediateRender: false }, 0);
    });

    /* 1 · Smart Finance: la página sube y el panel se arma con el scroll */
    const sfCount = $("[data-count]"), sfState = { n: 0 };
    const fmt = (n) => n >= 1000 ? `${Math.floor(n / 1000)}.${String(n % 1000).padStart(3, "0")}` : String(n);
    const paintCount = () => sfCount.textContent = fmt(Math.round(sfState.n));
    paintCount();
    gsap.timeline({ scrollTrigger: { trigger: ".sf", start: "top 60%", end: "top top", scrub: .6 } })
      .to(sfState, { n: 2200, ease: "power2.out", onUpdate: paintCount }, 0);
    scrub(".sf").to({}, { duration: 10 })
      .fromTo(".sf-shot", { y: () => innerHeight * .25, scale: .94 }, { y: 0, scale: 1, duration: 4, ease: "power2.out" }, 0)
      .to([".sf-title", ".sf-note"], { opacity: 0, y: -30, duration: 1.2, ease: "power2.in" }, 6.2)
      .to(".sf-shot", { y: () => -$(".sf-shot").offsetTop + innerHeight * .1, scale: 1.06, duration: 3.4, ease: "power1.inOut" }, 6.2);

    /* 2 · Growth: captura → asistente → Mac */
    const dim = .28;
    gsap.set([".notif", ".flow", ".chat .q", ".chat .a", ".perm"], { opacity: 0, y: 24 });
    gsap.set(".notif", { y: -40 });
    gsap.set([".b2", ".b3"], { opacity: dim });
    const typing = { n: 0 };
    scrub(".gr", { invalidateOnRefresh: true }).to({}, { duration: 10 })
      .to(".notif", { opacity: 1, y: 0, duration: .8, ease: "expo.out" }, .4)
      .to(".b1", { opacity: dim, duration: .4 }, 2.8)
      .to(".b2", { opacity: 1, duration: .4 }, 2.9)
      .to(".flow", { opacity: 1, y: 0, duration: .6, ease: "expo.out" }, 2.6)
      .to(".chat .q", { opacity: 1, y: 0, duration: .6, ease: "expo.out" }, 3)
      .to(".chat .a", { opacity: 1, y: 0, duration: .6, ease: "expo.out" }, 3.6)
      .to(typing, { n: typedText.length, duration: 1.6, onUpdate: () => typed.textContent = typedText.slice(0, Math.round(typing.n)) }, 3.9)
      .to(".perm", { opacity: 1, y: 0, duration: .8, ease: "expo.out" }, 5.4)
      .to(".b2", { opacity: dim, duration: .4 }, 6.6)
      .to(".b3", { opacity: 1, duration: .4 }, 6.7);
    /* 3 · Rumbo: plano → muros → ambientes → grafo → ruta */
    const steps = $$(".ru-steps li");
    const wallEls = $$(".walls path"), roomEls = $$(".rooms g"), graphEls = $$(".graph > *");
    gsap.set(wallEls, { strokeDasharray: 1, strokeDashoffset: 1 });
    gsap.set(roomEls, { opacity: 0 });
    gsap.set(graphEls, { opacity: 0 });
    gsap.set([you, ".ru-pick", ".ru-dist"], { opacity: 0 });
    ru.drawn = 0; paintRoute(false);
    const setStep = (p) => { const k = Math.min(4, Math.floor(p * 5.2)); steps.forEach((s, i) => s.classList.toggle("on", i <= k)); };
    scrub(".ru", { onUpdate: (s) => setStep(s.progress) }).to({}, { duration: 10 })
      .to(wallEls, { strokeDashoffset: 0, duration: 2, stagger: .12, ease: "power2.out" }, .6)
      .to(".raw", { opacity: .35, duration: 1.5 }, 1.2)
      .to(roomEls, { opacity: 1, duration: .8, stagger: .12, ease: "expo.out" }, 3.4)
      .to(graphEls, { opacity: 1, duration: .6, stagger: .02, ease: "expo.out" }, 5.2)
      .to(ru, { drawn: 1, duration: 1.6, ease: "power2.out", onUpdate: () => {
        const len = route.getTotalLength(); route.style.strokeDashoffset = len * (1 - ru.drawn);
        const p = route.getPointAtLength(len * ru.drawn); you.setAttribute("cx", p.x); you.setAttribute("cy", p.y);
        distEl.textContent = Math.round(ru.meters * ru.drawn);
      } }, 7)
      .to(you, { opacity: 1, duration: .3 }, 7)
      .to([".ru-pick", ".ru-dist"], { opacity: 1, duration: .6, ease: "expo.out" }, 7.6);

    /* 4 · IncluTalk: la mano hace las señas, aparecen las palabras y la frase */
    const handState = { t: 0 };
    const wordEls = $$(".words li");
    gsap.set(wordEls, { opacity: 0, y: 10 });
    wordEls.forEach((w) => w.querySelector("i").style.setProperty("--f", 0));
    gsap.set(".said", { opacity: 0, y: 40 });
    gsap.set(".said-ask", { opacity: 0 });
    const tl = scrub(".in").to({}, { duration: 10 })
      .to(handState, { t: POSES.length - 1, duration: 6.4, onUpdate: () => paintHand(handState.t) }, .4);
    wordEls.forEach((w, i) => {
      const at = 1.6 + i * 1.5;
      tl.to(w, { opacity: 1, y: 0, duration: .5, ease: "expo.out" }, at)
        .fromTo(w.querySelector("i"), { "--f": 0 }, { "--f": 1, duration: .8, ease: "power2.out" }, at);
    });
    tl.to(".said", { opacity: 1, y: 0, duration: .9, ease: "expo.out" }, 7.6)
      .to(".said-ask", { opacity: 1, duration: .5 }, 8.6);

    return () => {
      desktopLinks.abort();
      gsap.ticker.remove(tickScroll);
      lenis.destroy();
    };
  }

  setSceneMode();
  compactPortfolio.addEventListener("change", setSceneMode);
  addEventListener("load", () => {
    if (desktopContext) refreshDesktop();
  });
})();
