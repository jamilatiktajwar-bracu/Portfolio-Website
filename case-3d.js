/* The Diorama — case-study 3D engine (2026-12-27).
   Builds the rotating cube + perspective floor, hero pointer parallax,
   tilt/glare cards and scroll flip-in. No libraries, DOM-built. */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* Pure core: pointer position (0..1) -> clamped tilt angles. */
  function tiltAngles(px, py, max) {
    var clamp = function (v) { return Math.max(-max, Math.min(max, v)); };
    return { rx: clamp((0.5 - py) * 2 * max), ry: clamp((px - 0.5) * 2 * max) };
  }
  function parallaxShift(px, py, depth) {
    return { x: (px - 0.5) * depth, y: (py - 0.5) * depth * 0.6 };
  }

  var FACES = {
    "case-nexa": ["VM", "OS", "CPU", "IPC", "ABI", "CI"],
    "case-storyspace": ["API", "AUTH", "RANK", "DB", "APK", "UI"],
    "case-mac": ["ISO", "GNOME", "DOCK", "ORCA", "PIPE", "SHA"],
    "case-metro": ["3D", "DHAKA", "METRO", "COIN", "NODE", "60FPS"]
  };
  var intro = document.querySelector(".page-intro");
  if (intro) {
    var floor = document.createElement("div");
    floor.className = "dio-floor"; floor.setAttribute("aria-hidden", "true");
    intro.appendChild(floor);
    var key = Object.keys(FACES).filter(function (k) {
      return document.body.classList.contains(k);
    })[0] || "case-nexa";
    var scene = document.createElement("div");
    scene.className = "dio-cube-scene"; scene.setAttribute("aria-hidden", "true");
    var cube = document.createElement("div"); cube.className = "dio-cube";
    FACES[key].forEach(function (label) {
      var face = document.createElement("div");
      face.className = "dio-face"; face.textContent = label;
      cube.appendChild(face);
    });
    var shadow = document.createElement("div"); shadow.className = "dio-cube-shadow";
    scene.appendChild(cube); scene.appendChild(shadow);
    intro.appendChild(scene);
    /* Silicon aurora: accent bloom orbs, swaying beam, glass rings. */
    var aurora = document.createElement("div");
    aurora.className = "dio-aurora"; aurora.setAttribute("aria-hidden", "true");
    ["orb orb-accent","orb orb-violet","orb orb-amber","dio-beam","dio-ring ring-a","dio-ring ring-b"].forEach(function (cls) {
      var span = document.createElement("span"); span.className = cls; aurora.appendChild(span);
    });
    intro.insertBefore(aurora, intro.firstChild);
    /* Signature scene: per-case glass evidence chips, cube halo
       with orbiting satellite, rising accent sparks. */
    var CHIPS = {
      "case-nexa": ["DEMAND PAGING", "IPC QUOTAS", "C ABI"],
      "case-storyspace": ["BCRYPT AUTH", "DIVERSITY RANKING", "ANDROID APK"],
      "case-mac": ["DEBIAN 13", "ORCA A11Y", "SHA-256 ISO"],
      "case-metro": ["DHAKA METRO", "THREE.JS", "LEADERBOARD"]
    };
    (CHIPS[key] || []).forEach(function (label, i) {
      var chip = document.createElement("span");
      chip.className = "dio-chip c" + (i + 1);
      chip.setAttribute("aria-hidden", "true");
      chip.textContent = label;
      intro.appendChild(chip);
    });
    var halo = document.createElement("span");
    halo.className = "dio-halo"; halo.setAttribute("aria-hidden", "true");
    scene.appendChild(halo);
    if (!reduced) {
      for (var s = 0; s < 14; s++) {
        var spark = document.createElement("span");
        spark.className = "dio-spark"; spark.setAttribute("aria-hidden", "true");
        var size = 3 + (s % 4) * 2;
        spark.style.width = size + "px"; spark.style.height = size + "px";
        spark.style.left = (4 + (s * 67) % 92) + "%";
        spark.style.animationDuration = (6 + (s % 5) * 1.7) + "s";
        spark.style.animationDelay = (-(s * 1.31) % 8) + "s";
        aurora.appendChild(spark);
      }
    }
    /* Pause the cube offscreen / when the tab hides. */
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        scene.classList.toggle("is-paused", !entries[0].isIntersecting);
      }).observe(scene);
    }
    document.addEventListener("visibilitychange", function () {
      scene.classList.toggle("is-paused", document.hidden);
    });
    /* Hero parallax: layers already sit at translateZ depths in CSS;
       pointer shifts the whole stage a few px for depth. */
    if (finePointer && !reduced) {
      var raf = 0, last = null;
      intro.addEventListener("pointermove", function (event) {
        var r = intro.getBoundingClientRect();
        last = { px: (event.clientX - r.left) / r.width,
                 py: (event.clientY - r.top) / r.height };
        if (raf) return;
        raf = requestAnimationFrame(function () {
          raf = 0;
          var s = parallaxShift(last.px, last.py, 14);
          scene.style.transform = "translate(" + s.x.toFixed(1) + "px," + s.y.toFixed(1) + "px)";
          floor.style.transform = "rotateX(64deg) translateX(" + (-s.x * 0.7).toFixed(1) + "px)";
        });
      });
      intro.addEventListener("pointerleave", function () {
        scene.style.transform = ""; floor.style.transform = "";
      });
    }
  }

  /* Tilt + glare on the case cards, diagram, facts and doorway. */
  if (finePointer && !reduced) {
    document.querySelectorAll(
      ".project-detail-card,.architecture-card,.mac-feature,.depth-diagram," +
      ".depth-evidence>div,.status-column,.case-facts,.page-next"
    ).forEach(function (el) {
      if (getComputedStyle(el).position === "static") el.style.position = "relative";
      el.classList.add("dio-tilt");
      var glare = document.createElement("span");
      glare.className = "dio-glare"; glare.setAttribute("aria-hidden", "true");
      el.appendChild(glare);
      var raf = 0;
      el.addEventListener("pointermove", function (event) {
        var r = el.getBoundingClientRect();
        var px = (event.clientX - r.left) / r.width;
        var py = (event.clientY - r.top) / r.height;
        el.style.setProperty("--gx", (px * 100) + "%");
        el.style.setProperty("--gy", (py * 100) + "%");
        if (raf) return;
        raf = requestAnimationFrame(function () {
          raf = 0;
          var a = tiltAngles(px, py, el.classList.contains("page-next") ? 3 : 5);
          el.classList.add("is-tilting");
          el.style.transform = "perspective(1100px) rotateX(" + a.rx.toFixed(2) +
            "deg) rotateY(" + a.ry.toFixed(2) + "deg) translateY(-4px)";
        });
      });
      el.addEventListener("pointerleave", function () {
        el.classList.remove("is-tilting");
        el.style.transform = "";
      });
    });
  }

  /* Scroll-driven 3D flip-in for cards + evidence tiles. */
  var flips = document.querySelectorAll(
    ".project-detail-card,.architecture-card,.mac-feature,.depth-evidence>div,.status-column");
  if (!reduced && "IntersectionObserver" in window) {
    flips.forEach(function (el) { el.classList.add("dio-flip"); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    flips.forEach(function (el) { io.observe(el); });
  }
})();
