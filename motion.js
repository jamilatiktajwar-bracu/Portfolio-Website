/* The Kinetic Loom — site-wide animation engine (2026-12-27).
   Intro sweep, kinetic headlines, staggered scroll reveals, magnetic
   elastic controls, cursor comet, progress thread, footer ticker.
   Guards: prefers-reduced-motion, fine-pointer only for cursor/magnetic,
   DPR cap, pause when tab hidden, IntersectionObserver reveals.
   Pure helpers exported for Node tests; no unsafe DOM writes. */
(function (root) {
  "use strict";
  var HUES = ["#17e8a2", "#37c8ff", "#8b6cff", "#ffb042"];
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function staggerDelay(index, step, cap) {
    return Math.min(Math.max(0, index) * step, cap);
  }
  function magneticOffset(dx, dy, strength, max) {
    return {
      x: clamp(dx * strength, -max, max),
      y: clamp(dy * strength, -max, max)
    };
  }
  function particleStep(p, dt) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy -= 26 * dt; /* sparks drift upward */
    p.vx *= Math.pow(0.12, dt); p.vy *= Math.pow(0.35, dt);
    p.life -= dt;
    return p;
  }
  function scrollProgress(scrollY, docH, viewH) {
    var span = docH - viewH;
    return span <= 0 ? 0 : clamp(scrollY / span, 0, 1);
  }
  var core = {
    clamp: clamp, staggerDelay: staggerDelay,
    magneticOffset: magneticOffset, particleStep: particleStep,
    scrollProgress: scrollProgress, HUES: HUES
  };
  if (typeof module !== "undefined" && module.exports) module.exports = core;
  root.KineticLoom = core;
  if (typeof document === "undefined") return;

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(pointer: fine)").matches;
  var doc = document;

  function el(tag, cls) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    return n;
  }

  /* woven thread ribbons */
  if (!reduced) {
    var loom = el("div", "km-loom");
    loom.setAttribute("aria-hidden", "true");
    ["t1", "t2", "t3"].forEach(function (t) { loom.appendChild(el("div", "km-thread " + t)); });
    doc.body.appendChild(loom);

    /* intro sweep — brief, non-blocking, once per session so it never
       covers the nav on every page change */
    var seenIntro = false;
    try { seenIntro = sessionStorage.getItem("jt-intro-seen") === "1"; sessionStorage.setItem("jt-intro-seen", "1"); } catch (e) {}
    if (!seenIntro) {
    var intro = el("div", "km-intro");
    intro.setAttribute("aria-hidden", "true");
    intro.appendChild(el("i")); intro.appendChild(el("i")); intro.appendChild(el("i"));
    var chip = el("b"); chip.textContent = "J·T";
    intro.appendChild(chip);
    doc.body.appendChild(intro);
    window.setTimeout(function () { intro.remove(); }, 950);
    }
  }

  /* animated progress thread */
  var bar = el("div", "km-progress");
  bar.setAttribute("aria-hidden", "true");
  doc.body.appendChild(bar);
  var ticking = false;
  function paintBar() {
    ticking = false;
    var h = doc.documentElement;
    bar.style.transform = "scaleX(" +
      scrollProgress(window.scrollY, h.scrollHeight, window.innerHeight) + ")";
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; window.requestAnimationFrame(paintBar); }
  }, { passive: true });
  paintBar();

  /* kinetic headline: wrap each word of the first h1 */
  if (!reduced) {
    var h1 = doc.querySelector("main h1, h1");
    if (h1) {
      var idx = 0;
      (function wrap(node) {
        Array.prototype.slice.call(node.childNodes).forEach(function (child) {
          if (child.nodeType === 3 && child.textContent.trim()) {
            var frag = doc.createDocumentFragment();
            child.textContent.split(/(\s+)/).forEach(function (part) {
              if (!part) return;
              if (/^\s+$/.test(part)) { frag.appendChild(doc.createTextNode(" ")); return; }
              var s = el("span", "km-word");
              s.style.setProperty("--km-i", String(idx++));
              s.textContent = part;
              frag.appendChild(s);
            });
            node.replaceChild(frag, child);
          } else if (child.nodeType === 1 && child.tagName !== "BR") {
            wrap(child);
          }
        });
      })(h1);
    }
  }

  /* staggered scroll reveals + heading underlines */
  var variants = ["v-rise", "v-left", "v-flip", "v-right"];
  var targets = doc.querySelectorAll(
    "main > section, main article, main .km-card, main h2");
  if (!reduced && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("km-in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.06, rootMargin: "0px 0px -6% 0px" });
    var perParent = new Map();
    targets.forEach(function (t, i) {
      if (t.tagName === "H2") { t.classList.add("km-h2"); io.observe(t); return; }
      var parent = t.parentElement;
      var n = perParent.get(parent) || 0;
      perParent.set(parent, n + 1);
      t.classList.add("km-reveal", variants[i % variants.length]);
      t.style.setProperty("--km-d", String(Math.min(n, 6)));
      io.observe(t);
    });
    /* safety: never leave content hidden */
    window.setTimeout(function () {
      doc.querySelectorAll(".km-reveal:not(.km-in)").forEach(function (t) {
        var r = t.getBoundingClientRect();
        if (r.top < window.innerHeight) t.classList.add("km-in");
      });
    }, 2600);
  } else {
    targets.forEach(function (t) {
      if (t.tagName === "H2") t.classList.add("km-h2", "km-in");
    });
  }

  /* footer ticker marquee */
  var footer = doc.querySelector("footer");
  if (footer && footer.parentElement) {
    var words = ["Design", "Build", "Prove", "Ship", "Dhaka", "AI / ML",
      "Systems", "C++20", "Spring Boot", "Three.js"];
    var ticker = el("div", "km-ticker");
    ticker.setAttribute("aria-hidden", "true");
    var track = el("div", "km-ticker-track");
    for (var copy = 0; copy < 2; copy++) {
      words.forEach(function (w, i) {
        var s = el("span", "s" + ((i % 4) + 1));
        s.textContent = w + "  ✦  ";
        track.appendChild(s);
      });
    }
    ticker.appendChild(track);
    footer.parentElement.insertBefore(ticker, footer);
  }

  if (reduced || !fine) return;

  /* magnetic elastic controls */
  var magnets = doc.querySelectorAll(
    'header nav a, main a[class*="btn"], main a[class*="button"], ' +
    'main button:not([disabled]), footer a[class*="btn"]');
  magnets.forEach(function (m) {
    if (m.closest("[data-no-magnetic], canvas, .km-ticker")) return;
    m.classList.add("km-magnetic");
    m.addEventListener("pointermove", function (e) {
      var r = m.getBoundingClientRect();
      var o = magneticOffset(e.clientX - (r.left + r.width / 2),
        e.clientY - (r.top + r.height / 2), 0.22, 7);
      m.classList.add("km-pull");
      m.style.transform = "translate(" + o.x + "px," + o.y + "px) scale(1.035)";
    });
    m.addEventListener("pointerleave", function () {
      m.classList.remove("km-pull");
      m.style.transform = "";
    });
  });

  /* cursor comet trail */
  var canvas = el("canvas", "km-comet");
  canvas.setAttribute("aria-hidden", "true");
  doc.body.appendChild(canvas);
  var ctx = canvas.getContext("2d");
  var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  function size() {
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
  }
  size();
  window.addEventListener("resize", size, { passive: true });
  var sparks = [], last = 0, raf = 0, hue = 0;
  function frame(now) {
    raf = 0;
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    sparks = sparks.filter(function (p) { return p.life > 0; });
    sparks.forEach(function (p) {
      particleStep(p, dt);
      ctx.globalAlpha = Math.max(0, p.life / p.max) * 0.9;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x * dpr, p.y * dpr, Math.max(0, p.r * dpr * (p.life / p.max)), 0, 6.2832);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    if (sparks.length && !doc.hidden) raf = window.requestAnimationFrame(frame);
  }
  var lastSpawn = 0;
  window.addEventListener("pointermove", function (e) {
    var now = performance.now();
    if (now - lastSpawn < 24 || doc.hidden) return;
    lastSpawn = now;
    for (var i = 0; i < 2; i++) {
      if (sparks.length > 90) sparks.shift();
      var life = 0.55 + Math.random() * 0.5;
      sparks.push({
        x: e.clientX, y: e.clientY,
        vx: (Math.random() - 0.5) * 46, vy: (Math.random() - 0.5) * 46,
        r: 2.6 + Math.random() * 3.2, life: life, max: life,
        color: HUES[hue++ % HUES.length]
      });
    }
    if (!raf) { last = now; raf = window.requestAnimationFrame(frame); }
  }, { passive: true });
  doc.addEventListener("visibilitychange", function () {
    if (doc.hidden && raf) { window.cancelAnimationFrame(raf); raf = 0; sparks = []; }
  });
})(typeof window !== "undefined" ? window : this);
