/* The Depth Field — homepage 3D layer.
   A real 3D particle volume behind the hero (perspective projection,
   camera orbits with the pointer), pointer-tilt project panels with
   translateZ depth layers, and scroll parallax. No library, no WebGL.
   Honest limit: canvas 2D painter projection — the full software
   renderer lives in the Dimension Engine lab. */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.HomeDepth = api;
  if (typeof document !== "undefined") api.init();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  /* Deterministic field: same constellation every visit. */
  function makeField(seed, count) {
    var s = seed >>> 0 || 1;
    function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
    var pts = [];
    for (var i = 0; i < count; i++) {
      pts.push({
        x: rnd() * 2 - 1, y: rnd() * 2 - 1, z: rnd() * 2 - 1,
        r: 1.1 + rnd() * 2.4, hue: i % 4, drift: 0.2 + rnd() * 0.8
      });
    }
    return pts;
  }

  /* Rotate around Y then X, perspective-divide. Returns screen coords
     in unit space plus depth scale (bigger = nearer). */
  function project(p, yaw, pitch, focal) {
    var cy = Math.cos(yaw), sy = Math.sin(yaw);
    var cx = Math.cos(pitch), sx = Math.sin(pitch);
    var x1 = p.x * cy + p.z * sy;
    var z1 = -p.x * sy + p.z * cy;
    var y2 = p.y * cx - z1 * sx;
    var z2 = p.y * sx + z1 * cx;
    var scale = focal / (focal + z2 + 1.6);
    return { x: x1 * scale, y: y2 * scale, z: z2, scale: scale };
  }

  /* Pointer position (-1..1) -> tilt angles in degrees. */
  function tiltAngles(nx, ny, maxDeg) {
    return {
      rx: clamp(-ny, -1, 1) * maxDeg,
      ry: clamp(nx, -1, 1) * maxDeg,
      gx: (clamp(nx, -1, 1) + 1) * 50,
      gy: (clamp(ny, -1, 1) + 1) * 50
    };
  }

  var COLORS_DARK = ["#5eead4", "#a78bfa", "#67e8f9", "#fbbf24"];
  var COLORS_LIGHT = ["#0f766e", "#6d28d9", "#0369a1", "#b45309"];

  function init() {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    var fine = window.matchMedia("(pointer: fine)");
    initField(reduced, fine);
    initTilt(reduced, fine);
    initParallax(reduced);
    initGestures(reduced);
    initArsenal(reduced);
    initLabs(reduced);
    initRoutes(reduced);
    initProof(reduced);
    initNotes(reduced);
    initFinale(reduced);
    initMethod(reduced);
    initAtlas(reduced);
    initSignal(reduced);
    initTriptych(reduced);
    initColophon(reduced);
    initBeacon(reduced);
    initSwipeDeck(reduced);
    initSignature(reduced);
    initMasthead(reduced);
    initNow(reduced);
    initDock(reduced);
    initFlagshipTabs(reduced);
    initRail(reduced);
  }

  function initField(reduced, fine) {
    var canvas = document.getElementById("depthField");
    var hero = document.querySelector(".home-hero");
    var toggle = document.getElementById("depthToggle");
    if (!canvas || !hero || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var small = window.innerWidth < 700;
    var field = makeField(20261227, small ? 90 : 170);
    var yaw = 0.35, pitch = -0.12, tYaw = yaw, tPitch = pitch;
    var running = true, visible = true, raf = 0, t0 = performance.now();
    var W = 0, H = 0;

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var rect = hero.getBoundingClientRect();
      W = Math.max(320, rect.width); H = Math.max(320, rect.height);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + "px";
      canvas.style.height = H + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!running || reduced.matches) draw(0);
    }

    function draw(now) {
      var light = document.documentElement.dataset.theme === "light";
      var colors = light ? COLORS_LIGHT : COLORS_DARK;
      ctx.clearRect(0, 0, W, H);
      var cxp = W * 0.62, cyp = H * 0.46, unit = Math.min(W, H) * 0.78;
      var t = (now - t0) / 1000;
      var screen = field.map(function (p) {
        var q = { x: p.x, y: p.y + Math.sin(t * p.drift + p.x * 4) * 0.02, z: p.z };
        var s = project(q, yaw, pitch, 2.4);
        return { sx: cxp + s.x * unit, sy: cyp + s.y * unit * 0.72, z: s.z, scale: s.scale, r: p.r, hue: p.hue };
      });
      /* constellation links between near neighbours in 3D */
      ctx.lineWidth = 1;
      for (var i = 0; i < screen.length; i++) {
        for (var j = i + 1; j < screen.length; j++) {
          var a = field[i], b = field[j];
          var d2 = (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) + (a.z - b.z) * (a.z - b.z);
          if (d2 < 0.095) {
            var alpha = (1 - d2 / 0.095) * 0.55 * Math.min(screen[i].scale, screen[j].scale);
            ctx.strokeStyle = hexA(colors[screen[i].hue], alpha);
            ctx.beginPath();
            ctx.moveTo(screen[i].sx, screen[i].sy);
            ctx.lineTo(screen[j].sx, screen[j].sy);
            ctx.stroke();
          }
        }
      }
      screen.sort(function (a, b) { return b.z - a.z; });
      screen.forEach(function (s) {
        ctx.fillStyle = hexA(colors[s.hue], clamp(0.45 + s.scale * 0.7, 0, 1));
        ctx.beginPath();
        ctx.arc(s.sx, s.sy, Math.max(0.5, s.r * s.scale), 0, Math.PI * 2);
        ctx.fill();
      });
    }

    function hexA(hex, alpha) {
      var n = parseInt(hex.slice(1), 16);
      return "rgba(" + (n >> 16 & 255) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + clamp(alpha, 0, 1).toFixed(3) + ")";
    }

    function frame(now) {
      if (!running || !visible || document.hidden) { raf = 0; return; }
      yaw += (tYaw - yaw) * 0.045;
      pitch += (tPitch - pitch) * 0.045;
      if (!fine.matches) { tYaw = 0.35 + Math.sin(now / 5200) * 0.22; }
      draw(now);
      raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf && running && visible && !reduced.matches) raf = requestAnimationFrame(frame); }

    if (fine.matches) {
      hero.addEventListener("pointermove", function (e) {
        var rect = hero.getBoundingClientRect();
        var nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        var ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        tYaw = 0.35 + nx * 0.55;
        tPitch = -0.12 + ny * 0.3;
        hero.style.setProperty("--scene-x", nx.toFixed(3));
        hero.style.setProperty("--scene-y", ny.toFixed(3));
      }, { passive: true });
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) kick();
      }).observe(hero);
    }
    document.addEventListener("visibilitychange", kick);
    window.addEventListener("resize", resize, { passive: true });
    new MutationObserver(function () { if (!running || reduced.matches) draw(0); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    if (toggle) {
      var syncToggle = function () {
        toggle.setAttribute("aria-pressed", String(!running));
        toggle.textContent = running ? "❚❚ Pause depth" : "▶ Play depth";
      };
      if (reduced.matches) { running = false; }
      syncToggle();
      toggle.addEventListener("click", function () {
        running = !running;
        syncToggle();
        if (running && !reduced.matches) kick(); else draw(0);
      });
    } else if (reduced.matches) running = false;

    resize();
    if (reduced.matches || !running) draw(0); else kick();
  }

  function initTilt(reduced, fine) {
    if (reduced.matches || !fine.matches) return;
    var targets = document.querySelectorAll("[data-tilt]");
    targets.forEach(function (el) {
      var raf = 0, last = null;
      el.addEventListener("pointermove", function (e) {
        var rect = el.getBoundingClientRect();
        last = tiltAngles(((e.clientX - rect.left) / rect.width) * 2 - 1,
                          ((e.clientY - rect.top) / rect.height) * 2 - 1, 6);
        if (!raf) raf = requestAnimationFrame(function () {
          raf = 0;
          if (!last) return;
          el.style.setProperty("--tilt-x", last.rx.toFixed(2) + "deg");
          el.style.setProperty("--tilt-y", last.ry.toFixed(2) + "deg");
          el.style.setProperty("--glare-x", last.gx.toFixed(1) + "%");
          el.style.setProperty("--glare-y", last.gy.toFixed(1) + "%");
          el.classList.add("is-tilting");
        });
      }, { passive: true });
      el.addEventListener("pointerleave", function () {
        last = null;
        el.classList.remove("is-tilting");
        el.style.removeProperty("--tilt-x");
        el.style.removeProperty("--tilt-y");
      });
    });
  }

  function initParallax(reduced) {
    if (reduced.matches) return;
    var copy = document.querySelector(".home-hero-copy");
    var console_ = document.querySelector(".home-cpu-console");
    if (!copy || !console_) return;
    var ticking = false;
    function update() {
      ticking = false;
      var y = window.scrollY || 0;
      if (y > window.innerHeight * 1.2) return;
      copy.style.setProperty("--depth-shift", (y * 0.06).toFixed(1) + "px");
      console_.style.setProperty("--depth-shift", (y * -0.035).toFixed(1) + "px");
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }


  /* Gesture Orbit: drag/swipe spins the halo rings with inertia,
     double-tap pulses the core, city parallaxes with pointer/swipe.
     Chips stay links: a real drag suppresses the click. */
  function initGestures(reduced) {
    var orbit = document.querySelector(".aurora-orbit");
    var city = document.querySelector(".sysblue");
    if (city && !reduced.matches) {
      city.addEventListener("pointermove", function (e) {
        var r = city.getBoundingClientRect();
        var nx = ((e.clientX - r.left) / r.width) * 2 - 1;
        var ny = ((e.clientY - r.top) / r.height) * 2 - 1;
        city.style.setProperty("--city-x", (nx * -10).toFixed(1) + "px");
        city.style.setProperty("--city-y", (ny * -6).toFixed(1) + "px");
      }, { passive: true });
      city.addEventListener("pointerleave", function () {
        city.style.setProperty("--city-x", "0px");
        city.style.setProperty("--city-y", "0px");
      });
    }
    if (!orbit || reduced.matches) return;
    var spin = 0, vel = 0, dragging = false, startX = 0, lastX = 0, moved = 0, raf = 0, lastTap = 0;
    function apply() {
      orbit.style.setProperty("--spin", spin.toFixed(2) + "deg");
      orbit.style.setProperty("--tilt", clamp(vel * 1.6, -14, 14).toFixed(2) + "deg");
      orbit.style.setProperty("--glow", clamp(0.55 + Math.abs(vel) * 0.05, 0.55, 1).toFixed(2));
    }
    function inertia() {
      if (dragging) { raf = 0; return; }
      vel *= 0.94; spin += vel; apply();
      raf = Math.abs(vel) > 0.02 ? requestAnimationFrame(inertia) : 0;
    }
    orbit.addEventListener("pointerdown", function (e) {
      dragging = true; moved = 0; startX = lastX = e.clientX; vel = 0;
      orbit.classList.add("is-dragging");
      if (orbit.setPointerCapture) { try { orbit.setPointerCapture(e.pointerId); } catch (err) {} }
    });
    orbit.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      var dx = e.clientX - lastX; lastX = e.clientX;
      moved += Math.abs(dx); vel = dx * 0.35; spin += vel; apply();
    }, { passive: true });
    function end(e) {
      if (!dragging) return;
      dragging = false; orbit.classList.remove("is-dragging");
      var now = Date.now();
      if (moved < 6 && now - lastTap < 350) {
        orbit.classList.remove("is-pulsing"); void orbit.offsetWidth;
        orbit.classList.add("is-pulsing");
      }
      if (moved < 6) lastTap = now;
      if (!raf) raf = requestAnimationFrame(inertia);
    }
    orbit.addEventListener("pointerup", end);
    orbit.addEventListener("pointercancel", end);
    orbit.addEventListener("click", function (e) {
      if (moved > 14) { e.preventDefault(); e.stopPropagation(); moved = 0; }
    }, true);
    apply();
  }

  /* Arsenal Stack 3D: pointer tilt + spotlight on discipline layers,
     detail panel re-tints to the selected layer, swipe cycles layers. */
  function initArsenal(reduced) {
    var explorer = document.querySelector(".discipline-explorer");
    if (!explorer) return;
    var nodes = Array.prototype.slice.call(explorer.querySelectorAll("[data-discipline]"));
    var detail = explorer.querySelector(".discipline-detail");
    var hues = { systems: "#17e8a2", software: "#38bdf8", algorithms: "#a78bfa", intelligence: "#f472b6", interface: "#fbbf24" };
    function sync() {
      var active = explorer.querySelector(".discipline-node.is-active");
      if (active && hues[active.dataset.discipline]) explorer.style.setProperty("--arsenal", hues[active.dataset.discipline]);
      if (detail && !reduced.matches) {
        detail.classList.remove("is-sheening"); void detail.offsetWidth;
        detail.classList.add("is-sheening");
      }
    }
    nodes.forEach(function (node) {
      node.addEventListener("click", function () {
        setTimeout(sync, 0);
        if (!reduced.matches) {
          node.classList.remove("is-pulsed"); void node.offsetWidth;
          node.classList.add("is-pulsed");
        }
      });
      if (reduced.matches) return;
      node.addEventListener("pointermove", function (e) {
        var r = node.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        node.style.setProperty("--mx", (px * 100) + "%");
        node.style.setProperty("--my", (py * 100) + "%");
        node.style.setProperty("--ry", ((px - .5) * 9).toFixed(2) + "deg");
        node.style.setProperty("--rx", ((.5 - py) * 9).toFixed(2) + "deg");
      }, { passive: true });
      node.addEventListener("pointerleave", function () {
        node.style.setProperty("--rx", "0deg"); node.style.setProperty("--ry", "0deg");
      });
    });
    if (detail) {
      var sx = 0, sy = 0;
      detail.addEventListener("pointerdown", function (e) { sx = e.clientX; sy = e.clientY; }, { passive: true });
      detail.addEventListener("pointerup", function (e) {
        var dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
        var i = nodes.findIndex(function (n) { return n.classList.contains("is-active"); });
        var next = nodes[(i + (dx < 0 ? 1 : nodes.length - 1)) % nodes.length];
        if (next) next.click();
      }, { passive: true });
    }
    sync();
  }

  /* Instrument Deck: lab cards tilt toward the pointer with a
     spotlight that follows it; touch drags tilt too, taps still open. */
  function initLabs(reduced) {
    var cards = Array.prototype.slice.call(document.querySelectorAll(".home-lab-card"));
    if (!cards.length) return;
    /* Aurora Runway: cards ignite in sequence on scroll-in, and a
       tap sends a hue pulse ring. Reduced motion skips both. */
    cards.forEach(function (card, i) {
      card.style.setProperty("--ignite-i", i);
      card.addEventListener("pointerdown", function () {
        if (reduced.matches) return;
        card.classList.remove("is-pulsed"); void card.offsetWidth;
        card.classList.add("is-pulsed");
        setTimeout(function () { card.classList.remove("is-pulsed"); }, 600);
      }, { passive: true });
    });
    var grid = document.querySelector(".home-lab-grid");
    if (grid && !reduced.matches && "IntersectionObserver" in window) {
      grid.classList.add("runway-armed");
      var ignite = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          cards.forEach(function (card) { card.classList.add("is-ignited"); });
          ignite.disconnect();
        });
      }, { threshold: 0.12 });
      ignite.observe(grid);
    }
    if (reduced.matches) return;
    cards.forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        var px = clamp((e.clientX - r.left) / r.width, 0, 1);
        var py = clamp((e.clientY - r.top) / r.height, 0, 1);
        card.style.setProperty("--lmx", (px * 100) + "%");
        card.style.setProperty("--lmy", (py * 100) + "%");
        card.style.setProperty("--lry", ((px - .5) * 11).toFixed(2) + "deg");
        card.style.setProperty("--lrx", ((.5 - py) * 11).toFixed(2) + "deg");
      }, { passive: true });
      function reset() {
        card.style.setProperty("--lrx", "0deg"); card.style.setProperty("--lry", "0deg");
      }
      card.addEventListener("pointerleave", reset, { passive: true });
      card.addEventListener("pointercancel", reset, { passive: true });
      card.addEventListener("blur", reset);
    });
  }

  /* Route Constellation: Start Here cards tilt toward the pointer
     with a route-hued spotlight; taps and links stay untouched. */
  function initRoutes(reduced) {
    var cards = Array.prototype.slice.call(document.querySelectorAll(".route-card"));
    if (!cards.length) return;
    cards.forEach(function (card) {
      /* Aurora Route Atlas: tap pulse on any route link. */
      card.querySelectorAll("a").forEach(function (link) {
        link.addEventListener("pointerdown", function () {
          if (reduced.matches) return;
          card.classList.remove("is-pulsed"); void card.offsetWidth;
          card.classList.add("is-pulsed");
          setTimeout(function () { card.classList.remove("is-pulsed"); }, 600);
        }, { passive: true });
      });
      if (reduced.matches) return;
      card.addEventListener("pointermove", function (e) {
        if (e.pointerType === "touch") return;
        var r = card.getBoundingClientRect();
        var px = clamp((e.clientX - r.left) / r.width, 0, 1);
        var py = clamp((e.clientY - r.top) / r.height, 0, 1);
        card.style.setProperty("--rmx", (px * 100) + "%");
        card.style.setProperty("--rmy", (py * 100) + "%");
        card.style.setProperty("--rry", ((px - .5) * 10).toFixed(2) + "deg");
        card.style.setProperty("--rrx", ((.5 - py) * 10).toFixed(2) + "deg");
      }, { passive: true });
      function reset() {
        card.style.setProperty("--rrx", "0deg"); card.style.setProperty("--rry", "0deg");
      }
      card.addEventListener("pointerleave", reset, { passive: true });
      card.addEventListener("pointercancel", reset, { passive: true });
      card.addEventListener("blur", reset);
    });
  }

  /* Proof Vault: evidence plates tilt toward the pointer with a
     state-hued spotlight; touch keeps the clean flat plate. */
  function initProof(reduced) {
    var cards = Array.prototype.slice.call(document.querySelectorAll(".evidence-card"));
    if (!cards.length) return;
    /* Aurora Proof Seal: tap pulse on any evidence plate. */
    if (!reduced.matches) cards.forEach(function (card) {
      card.addEventListener("pointerdown", function () {
        card.classList.remove("is-pulsed"); void card.offsetWidth;
        card.classList.add("is-pulsed");
        setTimeout(function () { card.classList.remove("is-pulsed"); }, 600);
      }, { passive: true });
    });
    if (reduced.matches) return;
    cards.forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        if (e.pointerType === "touch") return;
        var r = card.getBoundingClientRect();
        var px = clamp((e.clientX - r.left) / r.width, 0, 1);
        var py = clamp((e.clientY - r.top) / r.height, 0, 1);
        card.style.setProperty("--pmx", (px * 100) + "%");
        card.style.setProperty("--pmy", (py * 100) + "%");
        card.style.setProperty("--pry", ((px - .5) * 10).toFixed(2) + "deg");
        card.style.setProperty("--prx", ((.5 - py) * 10).toFixed(2) + "deg");
      }, { passive: true });
      function reset() {
        card.style.setProperty("--prx", "0deg"); card.style.setProperty("--pry", "0deg");
      }
      card.addEventListener("pointerleave", reset, { passive: true });
      card.addEventListener("pointercancel", reset, { passive: true });
    });
  }

  /* Margin Notes: notebook plates tilt toward the pointer with a
     note-hued spotlight; touch keeps the clean flat plate. */
  function initNotes(reduced) {
    var cards = Array.prototype.slice.call(document.querySelectorAll(".notebook-item"));
    if (!cards.length) return;
    /* Aurora Ink Notebook: tap pulse on any note plate. */
    if (!reduced.matches) cards.forEach(function (card) {
      card.addEventListener("pointerdown", function () {
        card.classList.remove("is-pulsed"); void card.offsetWidth;
        card.classList.add("is-pulsed");
        setTimeout(function () { card.classList.remove("is-pulsed"); }, 600);
      }, { passive: true });
    });
    if (reduced.matches) return;
    cards.forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        if (e.pointerType === "touch") return;
        var r = card.getBoundingClientRect();
        var px = clamp((e.clientX - r.left) / r.width, 0, 1);
        var py = clamp((e.clientY - r.top) / r.height, 0, 1);
        card.style.setProperty("--nmx", (px * 100) + "%");
        card.style.setProperty("--nmy", (py * 100) + "%");
        card.style.setProperty("--nry", ((px - .5) * 10).toFixed(2) + "deg");
        card.style.setProperty("--nrx", ((.5 - py) * 10).toFixed(2) + "deg");
      }, { passive: true });
      function reset() {
        card.style.setProperty("--nrx", "0deg"); card.style.setProperty("--nry", "0deg");
      }
      card.addEventListener("pointerleave", reset, { passive: true });
      card.addEventListener("pointercancel", reset, { passive: true });
      card.addEventListener("blur", reset);
    });
  }

  /* Now Aurora: current-work cards tilt toward the pointer with a
     hue spotlight; touch keeps the clean flat card, links untouched. */
  function initNow(reduced) {
    var cards = Array.prototype.slice.call(document.querySelectorAll(".now-card"));
    if (!cards.length || reduced.matches) return;
    cards.forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        if (e.pointerType === "touch") return;
        var r = card.getBoundingClientRect();
        var px = clamp((e.clientX - r.left) / r.width, 0, 1);
        var py = clamp((e.clientY - r.top) / r.height, 0, 1);
        card.style.setProperty("--nmx2", (px * 100) + "%");
        card.style.setProperty("--nmy2", (py * 100) + "%");
        card.style.setProperty("--nry2", ((px - .5) * 8).toFixed(2) + "deg");
        card.style.setProperty("--nrx2", ((.5 - py) * 8).toFixed(2) + "deg");
      }, { passive: true });
      function reset() {
        card.style.setProperty("--nrx2", "0deg"); card.style.setProperty("--nry2", "0deg");
      }
      card.addEventListener("pointerleave", reset, { passive: true });
      card.addEventListener("pointercancel", reset, { passive: true });
    });
  }

  /* Signal Finale: spotlight follows the pointer over the closing panel;
     a tap/click sends one expanding signal pulse from that point. */
  function initFinale(reduced) {
    var panel = document.querySelector(".home-contact-inner");
    if (!panel || reduced.matches) return;
    panel.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var r = panel.getBoundingClientRect();
      panel.style.setProperty("--fmx", (clamp((e.clientX - r.left) / r.width, 0, 1) * 100) + "%");
      panel.style.setProperty("--fmy", (clamp((e.clientY - r.top) / r.height, 0, 1) * 100) + "%");
    }, { passive: true });
    panel.addEventListener("pointerdown", function (e) {
      if (e.target.closest("a,button")) return;
      var r = panel.getBoundingClientRect();
      var pulse = document.createElement("span");
      pulse.className = "finale-pulse";
      pulse.setAttribute("aria-hidden", "true");
      pulse.style.left = (e.clientX - r.left) + "px";
      pulse.style.top = (e.clientY - r.top) + "px";
      panel.appendChild(pulse);
      window.setTimeout(function () { pulse.remove(); }, 1150);
    }, { passive: true });
  }

  /* Aurora Method Seal / Method Orbit: spotlight + J. mark tilt follow the pointer; hovering
     or tapping a method step re-tints the orbit to that step's hue. */
  function initMethod(reduced) {
    var section = document.querySelector(".home-about");
    if (!section) return;
    var hues = ["#17e8a2", "#5eead4", "#a78bfa", "#fbbf24"];
    var steps = Array.prototype.slice.call(section.querySelectorAll(".method-orbit li"));
    steps.forEach(function (step, i) {
      function light() {
        steps.forEach(function (s) { s.classList.remove("is-live"); });
        step.classList.add("is-live");
        section.style.setProperty("--method-hue", hues[i % hues.length]);
      }
      step.addEventListener("pointerenter", light, { passive: true });
      step.addEventListener("pointerdown", function () {
        light();
        /* Aurora Method Seal: tap pulse ring on the chosen step. */
        if (!reduced.matches) {
          step.classList.remove("is-pulsed"); void step.offsetWidth;
          step.classList.add("is-pulsed");
          setTimeout(function () { step.classList.remove("is-pulsed"); }, 600);
        }
      }, { passive: true });
    });
    if (reduced.matches) return;
    section.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var r = section.getBoundingClientRect();
      var px = clamp((e.clientX - r.left) / r.width, 0, 1);
      var py = clamp((e.clientY - r.top) / r.height, 0, 1);
      section.style.setProperty("--mmx", (px * 100) + "%");
      section.style.setProperty("--mmy", (py * 100) + "%");
      section.style.setProperty("--mry", ((px - .5) * 16).toFixed(2) + "deg");
      section.style.setProperty("--mrx", ((.5 - py) * 16).toFixed(2) + "deg");
    }, { passive: true });
    section.addEventListener("pointerleave", function () {
      section.style.setProperty("--mrx", "0deg");
      section.style.setProperty("--mry", "0deg");
    }, { passive: true });
  }

  /* Atlas Constellation: each site-map territory tilts toward the
     pointer with a hue spotlight; tap/hover lights one, dims the rest. */
  function initAtlas(reduced) {
    var grid = document.querySelector(".sitemap-grid");
    if (!grid) return;
    var groups = Array.prototype.slice.call(grid.querySelectorAll(".sitemap-group"));
    groups.forEach(function (group) {
      function light() {
        groups.forEach(function (g) { g.classList.remove("is-live"); });
        group.classList.add("is-live");
        grid.classList.add("has-live");
      }
      group.addEventListener("pointerenter", light, { passive: true });
      group.addEventListener("pointerdown", light, { passive: true });
      if (reduced.matches) return;
      group.addEventListener("pointermove", function (e) {
        if (e.pointerType === "touch") return;
        var r = group.getBoundingClientRect();
        var px = clamp((e.clientX - r.left) / r.width, 0, 1);
        var py = clamp((e.clientY - r.top) / r.height, 0, 1);
        group.style.setProperty("--amx", (px * 100) + "%");
        group.style.setProperty("--amy", (py * 100) + "%");
        group.style.setProperty("--ary", ((px - .5) * 10).toFixed(2) + "deg");
        group.style.setProperty("--arx", ((.5 - py) * 8).toFixed(2) + "deg");
      }, { passive: true });
      group.addEventListener("pointerleave", function () {
        group.style.setProperty("--arx", "0deg");
        group.style.setProperty("--ary", "0deg");
      }, { passive: true });
    });
    grid.addEventListener("pointerleave", function (e) {
      if (e.pointerType === "touch") return;
      grid.classList.remove("has-live");
      groups.forEach(function (g) { g.classList.remove("is-live"); });
    }, { passive: true });
  }

  /* ON AIR Signal Rail: live strip tilts toward the pointer with a
     broadcast spotlight; tap sends one pulse ring. */
  function initSignal(reduced) {
    var rail = document.querySelector(".live-strip");
    if (!rail) return;
    rail.addEventListener("pointerdown", function () {
      rail.classList.remove("is-pulsed");
      void rail.offsetWidth;
      rail.classList.add("is-pulsed");
    }, { passive: true });
    if (reduced.matches) return;
    rail.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var r = rail.getBoundingClientRect();
      var px = clamp((e.clientX - r.left) / r.width, 0, 1);
      var py = clamp((e.clientY - r.top) / r.height, 0, 1);
      rail.style.setProperty("--smx", (px * 100) + "%");
      rail.style.setProperty("--smy", (py * 100) + "%");
      rail.style.setProperty("--sry", ((px - .5) * 5).toFixed(2) + "deg");
      rail.style.setProperty("--srx", ((.5 - py) * 7).toFixed(2) + "deg");
    }, { passive: true });
    rail.addEventListener("pointerleave", function () {
      rail.style.setProperty("--srx", "0deg");
      rail.style.setProperty("--sry", "0deg");
    }, { passive: true });
  }

  /* Proof Triptych: evidence plates spotlight the pointer, pulse on
     tap, and count their numerals up once when scrolled into view. */
  function initTriptych(reduced) {
    var plates = document.querySelectorAll(".home-evidence .evidence-item");
    if (!plates.length) return;
    plates.forEach(function (plate) {
      plate.addEventListener("pointerdown", function () {
        plate.classList.remove("is-pulsed");
        void plate.offsetWidth;
        plate.classList.add("is-pulsed");
      }, { passive: true });
      if (reduced.matches) return;
      plate.addEventListener("pointermove", function (e) {
        if (e.pointerType === "touch") return;
        var r = plate.getBoundingClientRect();
        plate.style.setProperty("--tmx", (clamp((e.clientX - r.left) / r.width, 0, 1) * 100) + "%");
        plate.style.setProperty("--tmy", (clamp((e.clientY - r.top) / r.height, 0, 1) * 100) + "%");
      }, { passive: true });
    });
    if (reduced.matches || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting || entry.target.dataset.counted) return;
        entry.target.dataset.counted = "1";
        io.unobserve(entry.target);
        var num = entry.target.querySelector("strong");
        if (!num) return;
        var target = parseInt(num.textContent, 10);
        if (!target) return;
        var start = null;
        function step(ts) {
          if (!start) start = ts;
          var t = Math.min((ts - start) / 1100, 1);
          var eased = 1 - Math.pow(1 - t, 3);
          num.textContent = String(Math.round(target * eased)).padStart(2, "0");
          if (t < 1) requestAnimationFrame(step);
          else num.textContent = String(target).padStart(2, "0");
        }
        requestAnimationFrame(step);
      });
    }, { threshold: .45 });
    plates.forEach(function (plate) { io.observe(plate); });
  }


  /* Aurora Colophon: footer spotlight follows the pointer, link plates
     pulse on tap, and the clock chip ticks real Asia/Dhaka time. */
  function initColophon(reduced) {
    var footer = document.querySelector(".footer.colophon");
    if (!footer) return;
    var clock = document.getElementById("colophonClock");
    if (clock) {
      var fmt = null;
      try {
        fmt = new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit",
          second: "2-digit", hour12: false
        });
      } catch (err) { fmt = null; }
      var tick = function () {
        clock.textContent = fmt ? fmt.format(new Date()) : "--:--:--";
      };
      tick();
      window.setInterval(tick, 1000);
    }
    footer.querySelectorAll(".footer-link-group").forEach(function (plate) {
      plate.addEventListener("pointerdown", function () {
        plate.classList.remove("is-pulsed");
        void plate.offsetWidth;
        plate.classList.add("is-pulsed");
      }, { passive: true });
    });
    if (reduced.matches) return;
    footer.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var r = footer.getBoundingClientRect();
      footer.style.setProperty("--cmx", (clamp((e.clientX - r.left) / r.width, 0, 1) * 100) + "%");
      footer.style.setProperty("--cmy", (clamp((e.clientY - r.top) / r.height, 0, 1) * 100) + "%");
    }, { passive: true });
  }

  /* Beacon Deck: featured-build pills spotlight under the pointer and
     pulse on tap, matching their orbit-chip hues. */
  function initBeacon(reduced) {
    var pills = document.querySelectorAll(".showcase-projects a");
    if (!pills.length) return;
    pills.forEach(function (pill) {
      pill.addEventListener("pointerdown", function () {
        pill.classList.remove("is-pulsed");
        void pill.offsetWidth;
        pill.classList.add("is-pulsed");
      }, { passive: true });
      if (reduced.matches) return;
      pill.addEventListener("pointermove", function (e) {
        if (e.pointerType === "touch") return;
        var r = pill.getBoundingClientRect();
        pill.style.setProperty("--bmx", (clamp((e.clientX - r.left) / r.width, 0, 1) * 100) + "%");
        pill.style.setProperty("--bmy", (clamp((e.clientY - r.top) / r.height, 0, 1) * 100) + "%");
      }, { passive: true });
    });
  }

  /* Flagship Swipe Deck: drag/swipe the flagship panel sideways to
     cycle Nexa / StorySpace / MAC through the real tabs (URL + aria
     stay correct). Horizontal-dominant only, so vertical phone
     scrolling and link taps are never hijacked. */
  function initSwipeDeck(reduced) {
    var stage = document.querySelector(".project-stage");
    var tabs = Array.prototype.slice.call(document.querySelectorAll(".project-tab"));
    if (!stage || tabs.length < 2) return;
    var hint = document.createElement("div");
    hint.className = "deck-hint";
    hint.setAttribute("aria-hidden", "true");
    function span(cls, text) {
      var s = document.createElement("span");
      if (cls) s.className = cls;
      if (text) s.textContent = text;
      return s;
    }
    var dotWrap = span("deck-dots");
    tabs.forEach(function () { dotWrap.appendChild(document.createElement("i")); });
    hint.appendChild(span("deck-arrow", "\u2190"));
    hint.appendChild(span("", "Drag or swipe the flagship"));
    hint.appendChild(dotWrap);
    hint.appendChild(span("deck-arrow", "\u2192"));
    stage.parentNode.insertBefore(hint, stage.nextSibling);
    var dots = hint.querySelectorAll(".deck-dots i");
    function syncDots() {
      tabs.forEach(function (tab, i) {
        dots[i].classList.toggle("is-on", tab.getAttribute("aria-selected") === "true");
      });
    }
    syncDots();
    tabs.forEach(function (tab) { tab.addEventListener("click", function () { setTimeout(syncDots, 0); }); });
    var sx = 0, sy = 0, dx = 0, dragging = false, swiped = false, panel = null;
    stage.addEventListener("pointerdown", function (e) {
      if (e.target.closest("a,button")) return;
      panel = stage.querySelector(".project-panel:not([hidden])");
      if (!panel) return;
      sx = e.clientX; sy = e.clientY; dx = 0; dragging = true; swiped = false;
      try { stage.setPointerCapture(e.pointerId); } catch (err) {}
    }, { passive: true });
    stage.addEventListener("pointermove", function (e) {
      if (!dragging || !panel) return;
      dx = e.clientX - sx;
      var dy = e.clientY - sy;
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      e.preventDefault();
      if (window.getSelection) window.getSelection().removeAllRanges();
      stage.classList.add("is-dragging");
      if (!reduced.matches) panel.style.translate = (clamp(dx * 0.55, -96, 96)) + "px 0";
    });
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      stage.classList.remove("is-dragging");
      if (panel) panel.style.translate = "";
      if (Math.abs(dx) < 64) { panel = null; return; }
      swiped = true;
      var current = tabs.findIndex(function (tab) { return tab.getAttribute("aria-selected") === "true"; });
      var next = (current + (dx < 0 ? 1 : -1) + tabs.length) % tabs.length;
      tabs[next].click();
      syncDots();
      var incoming = stage.querySelector(".project-panel:not([hidden])");
      if (incoming && !reduced.matches) {
        var cls = dx < 0 ? "deck-in-next" : "deck-in-prev";
        incoming.classList.remove("deck-in-next", "deck-in-prev");
        void incoming.offsetWidth;
        incoming.classList.add(cls);
        setTimeout(function () { incoming.classList.remove(cls); }, 600);
      }
      panel = null;
    }
    stage.addEventListener("pointerup", endDrag, { passive: true });
    stage.addEventListener("pointercancel", endDrag, { passive: true });
    stage.addEventListener("click", function (e) {
      if (swiped) { e.preventDefault(); e.stopPropagation(); swiped = false; }
    }, true);
  }

  /* Aurora Signature: pointer spotlight + tap pulse on the hero CTA
     trio. Navigation is never touched — the pulse rides the click. */
  function initSignature(reduced) {
    var ctas = document.querySelectorAll(".home-actions .home-button");
    if (!ctas.length) return;
    Array.prototype.forEach.call(ctas, function (cta) {
      cta.addEventListener("click", function () {
        if (reduced.matches) return;
        cta.classList.remove("is-pulsed");
        void cta.offsetWidth;
        cta.classList.add("is-pulsed");
        setTimeout(function () { cta.classList.remove("is-pulsed"); }, 600);
      });
      if (reduced.matches) return;
      cta.addEventListener("pointermove", function (e) {
        if (e.pointerType === "touch") return;
        var r = cta.getBoundingClientRect();
        cta.style.setProperty("--smx", (clamp((e.clientX - r.left) / r.width, 0, 1) * 100) + "%");
        cta.style.setProperty("--smy", (clamp((e.clientY - r.top) / r.height, 0, 1) * 100) + "%");
      }, { passive: true });
    });
  }

  /* Masthead Aurora: pointer over the hero copy steers the headline
     gradient (--mast-x); tapping the headline sweeps a shine through
     it. Type only — no navigation or layout is touched. */
  function initMasthead(reduced) {
    var copy = document.querySelector(".home-hero-copy");
    var title = document.getElementById("homeTitle");
    if (!copy || !title) return;
    if (!reduced.matches) {
      copy.addEventListener("pointermove", function (e) {
        if (e.pointerType === "touch") return;
        var r = copy.getBoundingClientRect();
        copy.style.setProperty("--mast-x", (clamp((e.clientX - r.left) / r.width, 0, 1) * 100) + "%");
      }, { passive: true });
      title.addEventListener("click", function () {
        title.classList.remove("is-shining");
        void title.offsetWidth;
        title.classList.add("is-shining");
        setTimeout(function () { title.classList.remove("is-shining"); }, 1000);
      });
    }
  }


  /* Observatory Dock: pointer spotlight + tap pulse on the extra-lab
     pills under the lab grid. Navigation is never touched. */
  function initDock(reduced) {
    var pills = document.querySelectorAll(".dock-pills a");
    if (!pills.length) return;
    Array.prototype.forEach.call(pills, function (pill) {
      pill.addEventListener("click", function () {
        if (reduced.matches) return;
        pill.classList.remove("is-pulsed");
        void pill.offsetWidth;
        pill.classList.add("is-pulsed");
        setTimeout(function () { pill.classList.remove("is-pulsed"); }, 600);
      });
      if (reduced.matches) return;
      pill.addEventListener("pointermove", function (e) {
        if (e.pointerType === "touch") return;
        var r = pill.getBoundingClientRect();
        pill.style.setProperty("--dmx", (clamp((e.clientX - r.left) / r.width, 0, 1) * 100) + "%");
        pill.style.setProperty("--dmy", (clamp((e.clientY - r.top) / r.height, 0, 1) * 100) + "%");
      }, { passive: true });
    });
  }

  /* Flagship Beacon Tabs: pointer spotlight + tap pulse on the three
     flagship tabs. Tab switching itself is never touched. */
  function initFlagshipTabs(reduced) {
    var tabs = document.querySelectorAll(".project-tab");
    if (!tabs.length) return;
    Array.prototype.forEach.call(tabs, function (tab) {
      tab.addEventListener("click", function () {
        if (reduced.matches) return;
        tab.classList.remove("is-pulsed");
        void tab.offsetWidth;
        tab.classList.add("is-pulsed");
        setTimeout(function () { tab.classList.remove("is-pulsed"); }, 600);
      });
      if (reduced.matches) return;
      tab.addEventListener("pointermove", function (e) {
        if (e.pointerType === "touch") return;
        var r = tab.getBoundingClientRect();
        tab.style.setProperty("--tmx", (clamp((e.clientX - r.left) / r.width, 0, 1) * 100) + "%");
        tab.style.setProperty("--tmy", (clamp((e.clientY - r.top) / r.height, 0, 1) * 100) + "%");
      }, { passive: true });
    });
  }


  /* Aurora Constellation Rail: section constellation + scroll progress.
     Desktop nodes jump between homepage sections; phone keeps only the
     slim aurora hairline. Scrollspy via IntersectionObserver, progress
     via rAF-throttled scroll. Reduced motion: instant jumps, no pulse. */
  function initRail(reduced) {
    var stops = [
      ["home", "Home", "#5eead4"], ["system-design", "City", "#67e8f9"],
      ["briefing", "Briefing", "#a78bfa"], ["work", "Work", "#f472b6"],
      ["disciplines", "Layers", "#fbbf24"], ["labs", "Labs", "#5eead4"],
      ["about", "About", "#67e8f9"], ["services", "Services", "#a78bfa"],
      ["contact", "Contact", "#f472b6"]
    ];
    var present = stops.filter(function (s) { return document.getElementById(s[0]); });
    if (present.length < 3) return;
    var bar = document.createElement("div");
    bar.className = "rail-progress";
    bar.setAttribute("aria-hidden", "true");
    var rail = document.createElement("nav");
    rail.className = "aurora-rail";
    rail.setAttribute("aria-label", "Homepage sections");
    var nodes = {};
    present.forEach(function (s) {
      var a = document.createElement("a");
      a.className = "rail-node";
      a.href = "#" + s[0];
      a.style.setProperty("--node", s[2]);
      a.setAttribute("aria-label", "Jump to " + s[1]);
      var label = document.createElement("span");
      label.textContent = s[1];
      var dot = document.createElement("i");
      dot.setAttribute("aria-hidden", "true");
      a.appendChild(label); a.appendChild(dot);
      a.addEventListener("click", function (e) {
        e.preventDefault();
        var target = document.getElementById(s[0]);
        if (!target) return;
        target.scrollIntoView({ behavior: reduced.matches ? "auto" : "smooth", block: "start" });
        if (window.history && history.replaceState) history.replaceState(null, "", "#" + s[0]);
        if (!reduced.matches) {
          a.classList.remove("is-pulsed"); void a.offsetWidth;
          a.classList.add("is-pulsed");
          setTimeout(function () { a.classList.remove("is-pulsed"); }, 600);
        }
      });
      nodes[s[0]] = a;
      rail.appendChild(a);
    });
    document.body.appendChild(bar);
    document.body.appendChild(rail);
    function setActive(id) {
      present.forEach(function (s) {
        var on = s[0] === id;
        nodes[s[0]].classList.toggle("is-active", on);
        if (on) nodes[s[0]].setAttribute("aria-current", "true");
        else nodes[s[0]].removeAttribute("aria-current");
      });
    }
    setActive(present[0][0]);
    if ("IntersectionObserver" in window) {
      var spy = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) setActive(en.target.id); });
      }, { rootMargin: "-42% 0px -52% 0px" });
      present.forEach(function (s) { spy.observe(document.getElementById(s[0])); });
    }
    var ticking = false;
    function paint() {
      ticking = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
      bar.style.setProperty("--rail-p", p);
      rail.style.setProperty("--rail-p", p);
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(paint); }
    }, { passive: true });
    window.addEventListener("resize", paint, { passive: true });
    paint();
  }

  return { clamp: clamp, makeField: makeField, project: project, tiltAngles: tiltAngles, init: init };
});

/* Aurora Ribbon: drag the disciplines marquee sideways to scrub it, then
   let go and it flows on. Vertical page scroll is never trapped
   (touch-action: pan-y in CSS), and reduced-motion visitors keep the
   still ribbon. */
(() => {
  'use strict';
  const ribbon = document.querySelector('.home-marquee');
  const track = ribbon && ribbon.querySelector('.home-marquee-track');
  if (!ribbon || !track || !track.getAnimations) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let dragging = false, startX = 0, startTime = 0, anim = null, groupW = 0;
  ribbon.addEventListener('pointerdown', (event) => {
    anim = track.getAnimations()[0];
    if (!anim) return;
    const group = track.querySelector('.home-marquee-group');
    groupW = group ? group.getBoundingClientRect().width : 0;
    if (!groupW) return;
    dragging = true; startX = event.clientX; startTime = anim.currentTime || 0;
    anim.pause();
    ribbon.classList.add('ribbon-drag');
    try { ribbon.setPointerCapture(event.pointerId); } catch (e) {}
  }, { passive: true });
  ribbon.addEventListener('pointermove', (event) => {
    if (!dragging || !anim) return;
    const dur = (anim.effect && anim.effect.getTiming().duration) || 32000;
    const shift = ((startX - event.clientX) / groupW) * dur;
    anim.currentTime = ((startTime + shift) % dur + dur) % dur;
  }, { passive: true });
  const release = () => {
    if (!dragging) return;
    dragging = false;
    ribbon.classList.remove('ribbon-drag');
    if (anim) anim.play();
  };
  ribbon.addEventListener('pointerup', release, { passive: true });
  ribbon.addEventListener('pointercancel', release, { passive: true });
})();

/* Aurora Process Seal: ignite the five process steps in hue sequence when
   the strip scrolls into view, and pulse the copy pill on tap. No scroll
   trapping, no extra controls; reduced-motion gets the lit state at once. */
(() => {
  'use strict';
  const strip = document.querySelector('.home-services .process-strip');
  if (strip) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !('IntersectionObserver' in window)) {
      strip.classList.add('process-lit');
    } else {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            strip.classList.add('process-lit');
            io.disconnect();
          }
        });
      }, { threshold: 0.25 });
      io.observe(strip);
    }
  }
  const copy = document.querySelector('.home-services .offer-copy');
  if (copy) {
    copy.addEventListener('click', () => {
      copy.classList.remove('seal-pulsed');
      void copy.offsetWidth;
      copy.classList.add('seal-pulsed');
    }, { passive: true });
  }
})();

/* Aurora Ascent: feed the back-to-top orb its reading progress so the
   aurora ring fills as the page scrolls, and pulse it on tap. Passive
   rAF-throttled scroll listener; the click itself stays script.js's. */
(() => {
  'use strict';
  const orb = document.getElementById('backTop');
  if (!orb) return;
  let ticking = false;
  const paint = () => {
    ticking = false;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    orb.style.setProperty('--ascent-p', p.toFixed(4));
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; window.requestAnimationFrame(paint); }
  }, { passive: true });
  window.addEventListener('resize', paint, { passive: true });
  paint();
  orb.addEventListener('click', () => {
    orb.classList.remove('ascent-pulsed');
    void orb.offsetWidth;
    orb.classList.add('ascent-pulsed');
  }, { passive: true });
})();

/* Aurora Depth HUD: tap pulse on the hero 3D controls. The pause state
   itself stays home-depth's own toggle; this only adds the pulse ring. */
(() => {
  'use strict';
  document.querySelectorAll('.depth-hud button, .depth-hud a').forEach((el) => {
    el.addEventListener('click', () => {
      el.classList.remove('hud-pulsed');
      void el.offsetWidth;
      el.classList.add('hud-pulsed');
    }, { passive: true });
  });
})();

/* Aurora Stage Windows: pointer spotlight across each flagship visual
   stage, tap pulse on the window. Passive listeners only; swipe-to-cycle
   and link taps stay untouched. */
(() => {
  'use strict';
  document.querySelectorAll('.project-visual').forEach((stage) => {
    stage.addEventListener('pointermove', (event) => {
      const r = stage.getBoundingClientRect();
      stage.style.setProperty('--stage-x', ((event.clientX - r.left) / r.width * 100).toFixed(1) + '%');
      stage.style.setProperty('--stage-y', ((event.clientY - r.top) / r.height * 100).toFixed(1) + '%');
      stage.classList.add('stage-lit');
    }, { passive: true });
    stage.addEventListener('pointerleave', () => stage.classList.remove('stage-lit'), { passive: true });
    stage.addEventListener('click', () => {
      stage.classList.remove('stage-pulsed');
      void stage.offsetWidth;
      stage.classList.add('stage-pulsed');
    }, { passive: true });
  });
})();

/* Aurora Panel Seal: pointer spotlight across the flagship copy
   column, tap pulse on the panel actions. Passive listeners only;
   swipe-to-cycle, tabs and link taps stay untouched. */
(() => {
  'use strict';
  document.querySelectorAll('.project-panel').forEach((panel) => {
    panel.addEventListener('pointermove', (event) => {
      const r = panel.getBoundingClientRect();
      panel.style.setProperty('--panel-x', ((event.clientX - r.left) / r.width * 100).toFixed(1) + '%');
      panel.style.setProperty('--panel-y', ((event.clientY - r.top) / r.height * 100).toFixed(1) + '%');
      panel.classList.add('panel-lit');
    }, { passive: true });
    panel.addEventListener('pointerleave', () => panel.classList.remove('panel-lit'), { passive: true });
    const cta = panel.querySelector('.project-actions .home-button-primary');
    if (cta) cta.addEventListener('click', () => {
      panel.classList.remove('panel-pulsed');
      void panel.offsetWidth;
      panel.classList.add('panel-pulsed');
    }, { passive: true });
  });
})();

/* Aurora Atlas Seal: pointer spotlight across each site-map plate,
   tap pulse on the plate. Passive listeners only; every link tap
   stays a plain navigation tap. */
(() => {
  'use strict';
  document.querySelectorAll('.sitemap-group').forEach((plate) => {
    plate.addEventListener('pointermove', (event) => {
      const r = plate.getBoundingClientRect();
      plate.style.setProperty('--amx', ((event.clientX - r.left) / r.width * 100).toFixed(1) + '%');
      plate.style.setProperty('--amy', ((event.clientY - r.top) / r.height * 100).toFixed(1) + '%');
      plate.classList.add('atlas-lit');
    }, { passive: true });
    plate.addEventListener('pointerleave', () => plate.classList.remove('atlas-lit'), { passive: true });
    plate.addEventListener('click', () => {
      plate.classList.remove('atlas-pulsed');
      void plate.offsetWidth;
      plate.classList.add('atlas-pulsed');
    }, { passive: true });
  });
})();

/* Aurora Farewell Seal: tap pulse on the closing contact actions.
   Passive listeners only; both links stay plain navigation taps. */
(() => {
  'use strict';
  const inner = document.querySelector('.home-contact-inner');
  if (!inner) return;
  inner.querySelectorAll('.contact-actions a').forEach((link) => {
    link.addEventListener('click', () => {
      inner.classList.remove('farewell-pulsed');
      void inner.offsetWidth;
      inner.classList.add('farewell-pulsed');
    }, { passive: true });
  });
})();

/* Aurora Colophon Map: pointer spotlight across each footer-map
   plate, tap pulse on the plate. Passive listeners only; every
   link tap stays a plain navigation tap. */
(() => {
  'use strict';
  document.querySelectorAll('.footer.colophon .footer-map > div').forEach((plate) => {
    plate.addEventListener('pointermove', (event) => {
      const r = plate.getBoundingClientRect();
      plate.style.setProperty('--fmx', ((event.clientX - r.left) / r.width * 100).toFixed(1) + '%');
      plate.style.setProperty('--fmy', ((event.clientY - r.top) / r.height * 100).toFixed(1) + '%');
    }, { passive: true });
    plate.addEventListener('click', () => {
      plate.classList.remove('colomap-pulsed');
      void plate.offsetWidth;
      plate.classList.add('colomap-pulsed');
    }, { passive: true });
  });
})();

/* Aurora Horizon Lines: insert a decorative aurora hairline before
   each major homepage section; it ignites when scrolled into view.
   Aria-hidden, pointer-events none — taps and scroll untouched. */
(() => {
  'use strict';
  const main = document.querySelector('.home-page-main');
  if (!main) return;
  const ids = ['start-here','briefing','work','disciplines','evidence','labs',
    'notebook','about','now','services','site-map','contact'];
  const lines = [];
  ids.forEach((id) => {
    const section = document.getElementById(id);
    if (!section || !main.contains(section)) return;
    const line = document.createElement('div');
    line.className = 'aurora-horizon';
    line.setAttribute('aria-hidden', 'true');
    line.appendChild(document.createElement('i'));
    section.parentNode.insertBefore(line, section);
    lines.push(line);
  });
  if (!('IntersectionObserver' in window)) {
    lines.forEach((line) => line.classList.add('is-lit'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) entry.target.classList.add('is-lit');
    });
  }, { rootMargin: '0px 0px -12% 0px' });
  lines.forEach((line) => io.observe(line));
})();

/* Aurora Chapter Seal: seal each chapter eyebrow with a cycling hue
   beacon + self-drawing hairline, ignited on scroll into view. */
(() => {
  'use strict';
  const hues = ['#17e8a2', '#22d3ee', '#a78bfa', '#fbbf24', '#fb7185'];
  const ids = ['start-here','briefing','work','disciplines','evidence','labs',
    'notebook','about','now','services','site-map','contact'];
  const seals = [];
  ids.forEach((id, i) => {
    const section = document.getElementById(id);
    if (!section) return;
    const eyebrow = section.querySelector('.home-eyebrow, .start-here-eyebrow');
    if (!eyebrow || eyebrow.id === 'disciplineEyebrow') return;
    eyebrow.classList.add('aurora-seal');
    eyebrow.style.setProperty('--seal', hues[i % hues.length]);
    seals.push(eyebrow);
  });
  if (!('IntersectionObserver' in window)) {
    seals.forEach((s) => s.classList.add('is-sealed'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) entry.target.classList.add('is-sealed');
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  seals.forEach((s) => io.observe(s));
})();

/* Aurora Tap Bloom: tap/click anywhere and an aurora ring blooms
   with sparks at that point, hue cycling mint-cyan-violet-amber-rose.
   Passive listener + pointer-events:none canvas: taps, MAP, dock and
   scrolling are never touched. Skipped for reduced motion. */
(() => {
  'use strict';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (window.matchMedia('(forced-colors: active)').matches) return;
  const hues = ['#17e8a2', '#22d3ee', '#a78bfa', '#fbbf24', '#fb7185'];
  const canvas = document.createElement('canvas');
  canvas.className = 'aurora-tap-bloom';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) { canvas.remove(); return; }
  let dpr = 1, blooms = [], hueAt = 0, raf = 0;
  const size = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
  };
  size();
  addEventListener('resize', size, { passive: true });
  const frame = (now) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    blooms = blooms.filter((b) => now - b.t0 < 980);
    blooms.forEach((b) => {
      const p = Math.min(1, Math.max(0, (now - b.t0) / 980)), e = 1 - Math.pow(1 - p, 3);
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.globalAlpha = (1 - p) * 0.85;
      ctx.strokeStyle = b.hue;
      ctx.lineWidth = 3.4 * (1 - p) + 0.8;
      ctx.shadowColor = b.hue;
      ctx.shadowBlur = 26 * (1 - p);
      const glow = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, 10 + 88 * e);
      glow.addColorStop(0, b.hue);
      glow.addColorStop(1, b.hue + '00');
      ctx.globalAlpha = (1 - p) * 0.22;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 10 + 88 * e, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 10 + 88 * e, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = (1 - p) * 0.5;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 5 + 48 * e, 0, Math.PI * 2);
      ctx.stroke();
      b.sparks.forEach((s) => {
        const d = 16 + 96 * e * s.v;
        ctx.globalAlpha = (1 - p) * 0.95;
        ctx.fillStyle = s.hue;
        ctx.beginPath();
        ctx.arc(b.x + Math.cos(s.a) * d, b.y + Math.sin(s.a) * d,
                3.2 * (1 - p) + 0.7, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    });
    raf = blooms.length ? requestAnimationFrame(frame) : 0;
    if (!raf) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
  addEventListener('pointerdown', (ev) => {
    const hue = hues[hueAt++ % hues.length];
    const sparks = Array.from({ length: 10 }, (_, i) => ({
      a: (i / 10) * Math.PI * 2 + Math.random() * 0.35,
      v: 0.75 + Math.random() * 0.5,
      hue: hues[(hueAt + i) % hues.length]
    }));
    blooms.push({ x: ev.clientX, y: ev.clientY, t0: performance.now(), hue, sparks });
    if (blooms.length > 6) blooms.shift();
    if (!raf) raf = requestAnimationFrame(frame);
  }, { passive: true });
})();

/* Aurora Comet Trail: pointer movement leaves hue-cycling comet sparks
   that drift, shrink and fade within a second. Passive listener +
   pointer-events:none canvas: MAP, dock, taps and scrolling untouched.
   Touch only trails while dragging sideways-ish so vertical scroll
   stays clean. Skipped for reduced motion / forced colors. */
(() => {
  'use strict';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (window.matchMedia('(forced-colors: active)').matches) return;
  const hues = ['#17e8a2', '#22d3ee', '#a78bfa', '#fbbf24', '#fb7185'];
  const canvas = document.createElement('canvas');
  canvas.className = 'aurora-comet-trail';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) { canvas.remove(); return; }
  let dpr = 1, sparks = [], raf = 0, last = null, hueAt = 0;
  const size = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
  };
  size();
  addEventListener('resize', size, { passive: true });
  const frame = (now) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    sparks = sparks.filter((s) => now - s.t0 < 1150);
    sparks.forEach((s) => {
      const p = (now - s.t0) / 1150;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.fillStyle = s.hue;
      ctx.shadowColor = s.hue;
      ctx.shadowBlur = 24 * (1 - p);
      ctx.beginPath();
      ctx.arc(s.x + s.vx * p * 46, s.y + s.vy * p * 46 - p * 18,
              s.r * (1 - p) + 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    raf = sparks.length ? requestAnimationFrame(frame) : 0;
    if (!raf) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
  addEventListener('pointermove', (ev) => {
    if (ev.pointerType === 'touch' && !ev.buttons) return;
    if (last) {
      const dx = ev.clientX - last.x, dy = ev.clientY - last.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 14) return;
      if (ev.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx) * 1.6) {
        last = { x: ev.clientX, y: ev.clientY }; return;
      }
      const steps = Math.min(6, Math.max(1, Math.round(dist / 18)));
      for (let i = 0; i < steps; i++) {
        const t = (i + 1) / (steps + 1);
        sparks.push({
          x: last.x + dx * t + (Math.random() - 0.5) * 7,
          y: last.y + dy * t + (Math.random() - 0.5) * 7,
          vx: -dx / dist * (0.4 + Math.random() * 0.5),
          vy: -dy / dist * (0.4 + Math.random() * 0.5),
          r: 3.8 + Math.random() * 3.2,
          hue: hues[hueAt++ % hues.length],
          t0: performance.now()
        });
      }
      if (sparks.length > 90) sparks.splice(0, sparks.length - 90);
      if (!raf) raf = requestAnimationFrame(frame);
    }
    last = { x: ev.clientX, y: ev.clientY };
  }, { passive: true });
  addEventListener('pointerleave', () => { last = null; }, { passive: true });
})();

/* Aurora Press Halo: press and hold anywhere and a grand aurora halo
   charges up around the touch point - three counter-rotating hue rings,
   orbiting sparks and a breathing core - then dissolves on release.
   Passive listeners + pointer-events:none canvas: taps, MAP, dock and
   scrolling are never touched; any real move cancels the charge.
   Skipped for reduced motion. */
(() => {
  'use strict';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (window.matchMedia('(forced-colors: active)').matches) return;
  const hues = ['#17e8a2', '#22d3ee', '#a78bfa', '#fbbf24', '#fb7185'];
  const canvas = document.createElement('canvas');
  canvas.className = 'aurora-press-halo';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) { canvas.remove(); return; }
  let dpr = 1, raf = 0, hold = null, hueAt = 0;
  const size = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
  };
  size();
  addEventListener('resize', size, { passive: true });
  const frame = (now) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!hold) { raf = 0; return; }
    const age = now - hold.t0;
    const charge = Math.max(0, Math.min(1, age / 650));
    const fade = hold.released ? Math.max(0, 1 - (now - hold.released) / 420) : 1;
    if (fade <= 0) { hold = null; raf = 0; return; }
    const e = 1 - Math.pow(1 - charge, 3);
    const breathe = 1 + Math.sin(now / 260) * 0.045 * charge;
    const R = (26 + 96 * e) * breathe;
    ctx.save();
    ctx.scale(dpr, dpr);
    const glow = ctx.createRadialGradient(hold.x, hold.y, 0, hold.x, hold.y, R * 1.5);
    glow.addColorStop(0, hold.hue);
    glow.addColorStop(1, hold.hue + '00');
    ctx.globalAlpha = 0.2 * e * fade;
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(hold.x, hold.y, R * 1.5, 0, Math.PI * 2); ctx.fill();
    [1, 0.72, 0.46].forEach((k, i) => {
      const hue = hues[(hold.hueIdx + i) % hues.length];
      ctx.globalAlpha = (0.95 - i * 0.22) * e * fade;
      ctx.strokeStyle = hue;
      ctx.lineWidth = 3.2 - i * 0.8;
      ctx.shadowColor = hue;
      ctx.shadowBlur = 24;
      ctx.setLineDash([R * 0.55, R * 0.34]);
      ctx.lineDashOffset = (i % 2 ? 1 : -1) * now / (14 + i * 7);
      ctx.beginPath(); ctx.arc(hold.x, hold.y, R * k, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.setLineDash([]);
    for (let i = 0; i < 14; i++) {
      const a = now / 900 + (i / 14) * Math.PI * 2;
      const hue = hues[(hold.hueIdx + i) % hues.length];
      ctx.globalAlpha = 0.95 * e * fade;
      ctx.fillStyle = hue;
      ctx.shadowColor = hue;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(hold.x + Math.cos(a) * R, hold.y + Math.sin(a) * R,
              2.6 + Math.sin(now / 200 + i) * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.9 * e * fade;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = hold.hue;
    ctx.shadowBlur = 30;
    ctx.beginPath(); ctx.arc(hold.x, hold.y, 4 + 5 * e * breathe, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    raf = requestAnimationFrame(frame);
  };
  addEventListener('pointerdown', (ev) => {
    if (ev.button !== undefined && ev.button !== 0) return;
    const idx = hueAt++ % hues.length;
    hold = { x: ev.clientX, y: ev.clientY, t0: performance.now() + 240,
             hue: hues[idx], hueIdx: idx, released: 0 };
    if (!raf) raf = requestAnimationFrame(frame);
  }, { passive: true });
  addEventListener('pointermove', (ev) => {
    if (hold && !hold.released &&
        Math.hypot(ev.clientX - hold.x, ev.clientY - hold.y) > 14) {
      hold.released = performance.now();
    }
  }, { passive: true });
  const release = () => { if (hold && !hold.released) hold.released = performance.now(); };
  addEventListener('pointerup', release, { passive: true });
  addEventListener('pointercancel', release, { passive: true });
  addEventListener('scroll', release, { passive: true });
})();

/* Aurora Double-Tap Nova: two quick taps/clicks near the same point
   burst a grand aurora nova - 28 long hue rays, twin expanding rings,
   orbiting sparks and a white-hot core - fading clean away in just
   over a second. Passive listener + pointer-events:none canvas:
   taps, MAP, dock and scrolling are never touched, and nothing is
   prevented or delayed. Skipped for reduced motion. */
(() => {
  'use strict';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (window.matchMedia('(forced-colors: active)').matches) return;
  const hues = ['#17e8a2', '#22d3ee', '#a78bfa', '#fbbf24', '#fb7185'];
  const canvas = document.createElement('canvas');
  canvas.className = 'aurora-double-nova';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) { canvas.remove(); return; }
  let dpr = 1, novas = [], hueAt = 0, raf = 0, last = null;
  const size = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
  };
  size();
  addEventListener('resize', size, { passive: true });
  const frame = (now) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    novas = novas.filter((n) => now - n.t0 < 1250);
    novas.forEach((n) => {
      const p = Math.min(1, Math.max(0, (now - n.t0) / 1250));
      const e = 1 - Math.pow(1 - p, 3);
      const fade = Math.pow(1 - p, 1.4);
      const R = 34 + 210 * e;
      ctx.save();
      ctx.scale(dpr, dpr);
      const glow = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, R * 1.25);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.25, n.hue);
      glow.addColorStop(1, n.hue + '00');
      ctx.globalAlpha = 0.34 * fade;
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(n.x, n.y, R * 1.25, 0, Math.PI * 2); ctx.fill();
      n.rays.forEach((r, i) => {
        const hue = hues[(n.hueIdx + i) % hues.length];
        const inner = 14 + 30 * e;
        const outer = inner + r.len * e;
        ctx.globalAlpha = 0.92 * fade;
        ctx.strokeStyle = hue;
        ctx.lineWidth = r.w * (1 - p * 0.7);
        ctx.lineCap = 'round';
        ctx.shadowColor = hue;
        ctx.shadowBlur = 26 * fade;
        ctx.beginPath();
        ctx.moveTo(n.x + Math.cos(r.a) * inner, n.y + Math.sin(r.a) * inner);
        ctx.lineTo(n.x + Math.cos(r.a) * outer, n.y + Math.sin(r.a) * outer);
        ctx.stroke();
        ctx.globalAlpha = 0.95 * fade;
        ctx.fillStyle = hue;
        ctx.beginPath();
        ctx.arc(n.x + Math.cos(r.a) * outer, n.y + Math.sin(r.a) * outer,
                2.4 * (1 - p) + 0.8, 0, Math.PI * 2);
        ctx.fill();
      });
      [1, 0.62].forEach((k, i) => {
        const hue = hues[(n.hueIdx + i * 2) % hues.length];
        ctx.globalAlpha = (0.9 - i * 0.25) * fade;
        ctx.strokeStyle = hue;
        ctx.lineWidth = 3.4 - i * 1.1;
        ctx.shadowColor = hue;
        ctx.shadowBlur = 24 * fade;
        ctx.setLineDash([R * 0.5, R * 0.3]);
        ctx.lineDashOffset = (i ? -1 : 1) * now / 16;
        ctx.beginPath(); ctx.arc(n.x, n.y, R * k, 0, Math.PI * 2); ctx.stroke();
      });
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.98 * fade;
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = n.hue;
      ctx.shadowBlur = 42 * fade;
      ctx.beginPath();
      ctx.arc(n.x, n.y, 5 + 15 * Math.sin(Math.min(1, p * 1.6) * Math.PI / 2) * (1 - p * 0.55),
              0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    raf = novas.length ? requestAnimationFrame(frame) : 0;
    if (!raf) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
  addEventListener('pointerdown', (ev) => {
    if (ev.button !== undefined && ev.button !== 0) return;
    const now = performance.now();
    const isDouble = last && now - last.t < 450 &&
      Math.hypot(ev.clientX - last.x, ev.clientY - last.y) < 56;
    last = { x: ev.clientX, y: ev.clientY, t: now };
    if (!isDouble) return;
    last = null;
    const idx = hueAt++ % hues.length;
    const rays = Array.from({ length: 28 }, (_, i) => ({
      a: (i / 28) * Math.PI * 2 + Math.random() * 0.12,
      len: (i % 2 ? 96 : 168) * (0.82 + Math.random() * 0.36),
      w: i % 2 ? 3.0 : 4.8
    }));
    novas.push({ x: ev.clientX, y: ev.clientY, t0: now,
                 hue: hues[idx], hueIdx: idx, rays });
    if (novas.length > 4) novas.shift();
    if (!raf) raf = requestAnimationFrame(frame);
  }, { passive: true });
})();

/* Aurora Scroll Surge: scrolling ignites twin aurora rivers down both
   screen edges - five hues flowing against the scroll direction with
   streaking sparks, brightness and width driven by real scroll
   velocity, decaying clean away when scrolling stops. Passive scroll
   listener + pointer-events:none canvas: MAP, dock, taps and the
   scroll itself are never touched. Skipped for reduced motion. */
(() => {
  'use strict';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (window.matchMedia('(forced-colors: active)').matches) return;
  const hues = ['#17e8a2', '#22d3ee', '#a78bfa', '#fbbf24', '#fb7185'];
  const canvas = document.createElement('canvas');
  canvas.className = 'aurora-scroll-surge';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) { canvas.remove(); return; }
  let dpr = 1, raf = 0, energy = 0, dir = 1, phase = 0;
  let lastY = window.scrollY, lastT = performance.now();
  const sparks = Array.from({ length: 46 }, (_, i) => ({
    side: i % 2, y: Math.random(), off: Math.random(),
    speed: 0.35 + Math.random() * 0.9, hue: i % hues.length,
    len: 26 + Math.random() * 70
  }));
  const size = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
  };
  size();
  addEventListener('resize', size, { passive: true });
  const frame = (now) => {
    energy *= 0.92;
    phase += 0.012 + energy * 0.05;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (energy > 0.012) {
      ctx.save();
      ctx.scale(dpr, dpr);
      const W = innerWidth, H = innerHeight;
      const band = Math.min(W * 0.13, 22 + energy * 74);
      [0, 1].forEach((side) => {
        const x0 = side ? W : 0, x1 = side ? W - band : band;
        const g = ctx.createLinearGradient(x0, 0, x1, 0);
        g.addColorStop(0, hues[side ? 2 : 0] + '59');
        g.addColorStop(0.45, hues[side ? 4 : 1] + '2e');
        g.addColorStop(1, '#00000000');
        ctx.globalAlpha = Math.min(0.6, energy * 0.8);
        ctx.fillStyle = g;
        ctx.fillRect(side ? W - band : 0, 0, band, H);
        for (let k = 0; k < 5; k++) {
          const hue = hues[(k + (side ? 2 : 0)) % hues.length];
          const inset = 3 + k * (band / 6.5);
          const x = side ? W - inset : inset;
          ctx.globalAlpha = Math.min(0.95, energy * 1.3) * (1 - k * 0.16);
          ctx.strokeStyle = hue;
          ctx.lineWidth = 3.2 - k * 0.45;
          ctx.lineCap = 'round';
          ctx.shadowColor = hue;
          ctx.shadowBlur = 22 * energy;
          ctx.setLineDash([H * 0.16, H * 0.11]);
          ctx.lineDashOffset = dir * (phase * H * 0.55 + k * 90);
          ctx.beginPath(); ctx.moveTo(x, -30); ctx.lineTo(x, H + 30); ctx.stroke();
        }
        ctx.setLineDash([]);
      });
      sparks.forEach((s) => {
        s.y -= dir * s.speed * (0.0016 + energy * 0.012);
        if (s.y < -0.08) s.y += 1.16;
        if (s.y > 1.08) s.y -= 1.16;
        const inset = 2 + s.off * band * 0.85;
        const x = s.side ? W - inset : inset;
        const y = s.y * H, len = s.len * (0.4 + energy);
        const hue = hues[s.hue];
        ctx.globalAlpha = Math.min(0.95, energy * 1.4);
        ctx.strokeStyle = hue;
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.shadowColor = hue;
        ctx.shadowBlur = 16 * energy;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + dir * len);
        ctx.stroke();
      });
      ctx.restore();
      raf = requestAnimationFrame(frame);
    } else {
      energy = 0; raf = 0;
    }
  };
  addEventListener('scroll', () => {
    const now = performance.now();
    const y = window.scrollY;
    const dy = y - lastY, dt = Math.max(1, now - lastT);
    lastY = y; lastT = now;
    if (!dy) return;
    dir = dy > 0 ? 1 : -1;
    const velocity = Math.abs(dy) / dt; /* px per ms */
    energy = Math.min(1, energy + velocity * 0.55 + Math.abs(dy) * 0.0012);
    if (!raf && energy > 0.05) raf = requestAnimationFrame(frame);
  }, { passive: true });
})();

/* Aurora Flick Stars: a fast swipe or flick throws twenty-two hue
   shooting stars along the flick direction - tapered glowing trails,
   white-hot heads and tiny cross sparkles - fading within a second.
   Passive pointer listeners + pointer-events:none canvas: MAP, dock,
   taps and scrolling are never touched. Reduced motion skips it. */
(() => {
  'use strict';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (window.matchMedia('(forced-colors: active)').matches) return;
  const hues = ['#17e8a2', '#22d3ee', '#a78bfa', '#fbbf24', '#fb7185'];
  const canvas = document.createElement('canvas');
  canvas.className = 'aurora-flick-stars';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) { canvas.remove(); return; }
  let dpr = 1, raf = 0, start = null;
  const stars = [];
  const size = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
  };
  size();
  addEventListener('resize', size, { passive: true });
  const frame = (now) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    for (let i = stars.length - 1; i >= 0; i--) {
      const s = stars[i];
      const p = (now - s.t0) / s.life;
      if (p >= 1) { stars.splice(i, 1); continue; }
      const ease = 1 - Math.pow(1 - p, 3);
      const x = s.x + s.vx * ease, y = s.y + s.vy * ease;
      const fade = Math.sin(Math.min(1, p) * Math.PI);
      const tx = x - s.vx * 0.58, ty = y - s.vy * 0.58;
      const g = ctx.createLinearGradient(tx, ty, x, y);
      g.addColorStop(0, s.hue + '00');
      g.addColorStop(0.65, s.hue + '88');
      g.addColorStop(1, '#ffffff');
      ctx.globalAlpha = 0.95 * fade;
      ctx.strokeStyle = g;
      ctx.lineWidth = s.w;
      ctx.shadowColor = s.hue;
      ctx.shadowBlur = 34 * fade;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x, y, s.w * 1.15, 0, Math.PI * 2); ctx.fill();
      const r = 8 + s.w * 2.2;
      ctx.strokeStyle = s.hue;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
      ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
      ctx.stroke();
    }
    ctx.restore();
    raf = stars.length ? requestAnimationFrame(frame) : 0;
    if (!raf) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
  addEventListener('pointerdown', (ev) => {
    if (ev.button !== undefined && ev.button !== 0) return;
    start = { x: ev.clientX, y: ev.clientY, t: performance.now() };
  }, { passive: true });
  addEventListener('pointerup', (ev) => {
    if (!start) return;
    const dx = ev.clientX - start.x, dy = ev.clientY - start.y;
    const dt = Math.max(1, performance.now() - start.t);
    const dist = Math.hypot(dx, dy);
    const speed = dist / dt; /* px per ms */
    const ox = start.x, oy = start.y;
    start = null;
    if (dist < 90 || speed < 0.55) return;
    const ux = dx / dist, uy = dy / dist;
    const now = performance.now();
    for (let i = 0; i < 22; i++) {
      const spread = (Math.random() - 0.5) * 0.55;
      const cos = Math.cos(spread), sin = Math.sin(spread);
      const reach = 260 + Math.random() * 380;
      stars.push({
        x: ox + (Math.random() - 0.5) * 70,
        y: oy + (Math.random() - 0.5) * 70,
        vx: (ux * cos - uy * sin) * reach,
        vy: (ux * sin + uy * cos) * reach,
        hue: hues[i % hues.length],
        w: 3.4 + Math.random() * 3.2,
        life: 900 + Math.random() * 520,
        t0: now + Math.random() * 90
      });
    }
    if (stars.length > 72) stars.splice(0, stars.length - 72);
    if (!raf) raf = requestAnimationFrame(frame);
  }, { passive: true });
  addEventListener('pointercancel', () => { start = null; }, { passive: true });
})();

/* Aurora Pinch Bloom: a two-finger pinch or spread blooms three
   expanding hue rings, a counter-rotating dashed halo, orbiting sparks
   and a white-hot core from the pinch centre, sized by how far the
   fingers travel. Passive pointer listeners + pointer-events:none
   canvas: MAP, dock, taps, scrolling and browser zoom are never
   touched. Reduced motion skips it. */
(() => {
  'use strict';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (window.matchMedia('(forced-colors: active)').matches) return;
  const hues = ['#17e8a2', '#22d3ee', '#a78bfa', '#fbbf24', '#fb7185'];
  const canvas = document.createElement('canvas');
  canvas.className = 'aurora-pinch-bloom';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) { canvas.remove(); return; }
  let dpr = 1, raf = 0;
  const blooms = [];
  const pointers = new Map();
  let pinch = null;
  const size = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
  };
  size();
  addEventListener('resize', size, { passive: true });
  const frame = (now) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    for (let i = blooms.length - 1; i >= 0; i--) {
      const b = blooms[i];
      if (!b.started) { b.started = true; b.t0 = now; }
      const p = (now - b.t0) / b.life;
      if (p >= 1) { blooms.splice(i, 1); continue; }
      const ease = 1 - Math.pow(1 - p, 3);
      const fade = Math.sin(Math.min(1, p) * Math.PI);
      for (let r = 0; r < 3; r++) {
        const rad = Math.max(1, b.reach * ease * (1 - r * 0.24));
        const hue = hues[(b.seed + r) % hues.length];
        ctx.globalAlpha = 0.9 * fade * (1 - r * 0.22);
        ctx.strokeStyle = hue;
        ctx.lineWidth = 4.6 - r * 1.1;
        ctx.shadowColor = hue;
        ctx.shadowBlur = 34 * fade;
        ctx.setLineDash(r === 1 ? [16, 12] : []);
        ctx.lineDashOffset = (r === 1 ? -1 : 1) * now * 0.05;
        ctx.beginPath(); ctx.arc(b.x, b.y, rad, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.setLineDash([]);
      for (let s = 0; s < 18; s++) {
        const a = (s / 18) * Math.PI * 2 + now * 0.0011 * (s % 2 ? 1 : -1);
        const rad = b.reach * ease;
        const hue = hues[(b.seed + s) % hues.length];
        ctx.globalAlpha = 0.95 * fade;
        ctx.fillStyle = hue;
        ctx.shadowColor = hue;
        ctx.shadowBlur = 20 * fade;
        ctx.beginPath();
        ctx.arc(b.x + Math.cos(a) * rad, b.y + Math.sin(a) * rad, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = fade;
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 42 * fade;
      ctx.beginPath(); ctx.arc(b.x, b.y, 7 + 9 * (1 - p), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    raf = blooms.length ? requestAnimationFrame(frame) : 0;
    if (!raf) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
  const bloom = (x, y, travel) => {
    blooms.push({
      x, y,
      reach: Math.min(340, 110 + travel * 1.15),
      seed: Math.floor(Math.random() * hues.length),
      life: 1150,
      t0: performance.now()
    });
    if (blooms.length > 4) blooms.splice(0, blooms.length - 4);
    if (!raf) raf = requestAnimationFrame(frame);
  };
  addEventListener('pointerdown', (ev) => {
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        travel: 0,
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        fired: false
      };
    }
  }, { passive: true });
  addEventListener('pointermove', (ev) => {
    if (!pointers.has(ev.pointerId)) return;
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (!pinch || pointers.size !== 2) return;
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    pinch.travel += Math.abs(dist - pinch.dist);
    pinch.dist = dist;
    pinch.x = (a.x + b.x) / 2;
    pinch.y = (a.y + b.y) / 2;
    if (!pinch.fired && pinch.travel > 46) {
      pinch.fired = true;
      bloom(pinch.x, pinch.y, pinch.travel);
    }
  }, { passive: true });
  const release = (ev) => {
    pointers.delete(ev.pointerId);
    if (pointers.size < 2) pinch = null;
  };
  addEventListener('pointerup', release, { passive: true });
  addEventListener('pointercancel', release, { passive: true });
})();

/* Aurora Swirl Vortex: drawing a circle with the pointer (mouse hover
   or a touch/pen drag) spins up a grand aurora vortex at the circle's
   centre — five spiral hue arms winding outward in the direction you
   drew, a counter-rotating dashed halo, arm-tip sparks and a white-hot
   core — then it unwinds and fades clean away. Passive listeners +
   pointer-events:none canvas: MAP, dock, taps and scrolling are never
   touched. Reduced motion skips it. */
(() => {
  'use strict';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (window.matchMedia('(forced-colors: active)').matches) return;
  const hues = ['#17e8a2', '#22d3ee', '#a78bfa', '#fbbf24', '#fb7185'];
  const canvas = document.createElement('canvas');
  canvas.className = 'aurora-swirl-vortex';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) { canvas.remove(); return; }
  let dpr = 1, raf = 0;
  const vortices = [];
  const size = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
  };
  size();
  addEventListener('resize', size, { passive: true });
  const frame = (now) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    for (let i = vortices.length - 1; i >= 0; i--) {
      const v = vortices[i];
      const p = (now - v.t0) / v.life;
      if (p >= 1) { vortices.splice(i, 1); continue; }
      const ease = 1 - Math.pow(1 - p, 3);
      const fade = Math.sin(Math.min(1, p) * Math.PI);
      const spin = v.dir * (0.6 + ease * 2.4);
      for (let arm = 0; arm < 5; arm++) {
        const hue = hues[(v.seed + arm) % hues.length];
        ctx.globalAlpha = 0.92 * fade;
        ctx.strokeStyle = hue;
        ctx.lineWidth = 4.4;
        ctx.shadowColor = hue;
        ctx.shadowBlur = 30 * fade;
        ctx.beginPath();
        for (let s = 0; s <= 42; s++) {
          const t = s / 42;
          const a = (arm / 5) * Math.PI * 2 + spin + v.dir * t * 3.6;
          const rad = 8 + v.reach * ease * t;
          const x = v.x + Math.cos(a) * rad;
          const y = v.y + Math.sin(a) * rad;
          if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        const tipA = (arm / 5) * Math.PI * 2 + spin + v.dir * 3.6;
        ctx.globalAlpha = 0.95 * fade;
        ctx.fillStyle = hue;
        ctx.beginPath();
        ctx.arc(v.x + Math.cos(tipA) * (8 + v.reach * ease),
                v.y + Math.sin(tipA) * (8 + v.reach * ease), 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 0.75 * fade;
      ctx.strokeStyle = hues[(v.seed + 2) % hues.length];
      ctx.lineWidth = 2.2;
      ctx.shadowColor = hues[(v.seed + 2) % hues.length];
      ctx.shadowBlur = 22 * fade;
      ctx.setLineDash([18, 14]);
      ctx.lineDashOffset = -v.dir * now * 0.06;
      ctx.beginPath();
      ctx.arc(v.x, v.y, Math.max(1, (v.reach + 26) * ease), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = fade;
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 46 * fade;
      ctx.beginPath(); ctx.arc(v.x, v.y, 8 + 10 * (1 - p), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    raf = vortices.length ? requestAnimationFrame(frame) : 0;
    if (!raf) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
  const vortex = (x, y, reach, dir) => {
    vortices.push({
      x, y, dir,
      reach: Math.min(280, Math.max(110, reach)),
      seed: Math.floor(Math.random() * hues.length),
      life: 1450,
      t0: performance.now()
    });
    if (vortices.length > 3) vortices.splice(0, vortices.length - 3);
    if (!raf) raf = requestAnimationFrame(frame);
  };
  let track = null, cooldownUntil = 0;
  const reset = () => { track = null; };
  addEventListener('pointermove', (ev) => {
    const now = performance.now();
    if (now < cooldownUntil) { reset(); return; }
    if (ev.pointerType !== 'mouse' && ev.buttons === 0) { reset(); return; }
    if (!track || track.id !== ev.pointerId || now - track.at > 420) {
      track = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, at: now,
                angle: null, turn: 0, len: 0, pts: [[ev.clientX, ev.clientY]] };
      return;
    }
    const dx = ev.clientX - track.x, dy = ev.clientY - track.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 7) return;
    const angle = Math.atan2(dy, dx);
    if (track.angle !== null) {
      let delta = angle - track.angle;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      if (Math.abs(delta) < 1.2) track.turn += delta;
    }
    track.angle = angle;
    track.x = ev.clientX; track.y = ev.clientY; track.at = now;
    track.len += dist;
    track.pts.push([ev.clientX, ev.clientY]);
    if (track.pts.length > 90) track.pts.shift();
    if (Math.abs(track.turn) >= 4.6 && track.len >= 190) {
      const n = track.pts.length;
      const cx = track.pts.reduce((s, q) => s + q[0], 0) / n;
      const cy = track.pts.reduce((s, q) => s + q[1], 0) / n;
      const reach = track.pts.reduce((s, q) => s + Math.hypot(q[0] - cx, q[1] - cy), 0) / n;
      vortex(cx, cy, reach * 1.35, track.turn > 0 ? 1 : -1);
      cooldownUntil = now + 1100;
      reset();
    }
  }, { passive: true });
  addEventListener('pointerup', reset, { passive: true });
  addEventListener('pointercancel', reset, { passive: true });
})();
