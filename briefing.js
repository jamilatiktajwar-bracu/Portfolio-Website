/* The 60-Second Briefing — audience tabs, count-up proof ledger,
   3D tilt plates, flip-in reveals and a copyable plain-text summary.
   Pure core (summary text, count easing, tilt math) is UMD-exported
   for Node tests; DOM wiring is guarded and reduced-motion aware. */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.Briefing = api;
  if (typeof document !== "undefined") api.init(document, root);
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var SUMMARY_LINES = [
    "Jamil Atik Tajwar — AI/ML & Systems Designer, Dhaka.",
    "CSE undergraduate at BRAC University, class of 2030. Open to freelance and research collaboration.",
    "Proof, not promises:",
    "- Nexa Machine: C++20 virtual machine + OS-kernel simulator (demand paging, IPC quotas, C ABI), 100+ commits, CI on Linux/Windows/macOS/iOS/Android.",
    "- StorySpace: Java 17 + Spring Boot discovery platform (BCrypt auth, PostgreSQL, Android APK), growing into a streaming platform.",
    "- MAC: Debian 13 + GNOME desktop experiment with a CI-verified 1.8 GB live ISO (SHA-256 checked).",
    "- Metro Dash 3D: Three.js endless runner set in Dhaka Metro, 45 commits, Node leaderboard.",
    "- This portfolio: 32 hand-built pages, 12 interactive labs you can run, zero tracking scripts.",
    "Stack: Python, C++20, Java, Spring Boot, JavaScript, React, SQL, Docker, Linux/Debian, Git/GitHub, Machine Learning, System Design.",
    "Portfolio: https://jamilatiktajwar-bracu.github.io/Portfolio-Website/",
    "GitHub: https://github.com/jamilatiktajwar-bracu",
    "Email: jamiltajwar2007@gmail.com"
  ];

  function summaryText() { return SUMMARY_LINES.join("\n"); }

  function countValue(target, progress) {
    var p = Math.min(1, Math.max(0, progress));
    var eased = 1 - Math.pow(1 - p, 3);
    return Math.round(target * eased);
  }

  function formatCount(value, pad) {
    var s = String(Math.max(0, Math.round(value)));
    while (s.length < (pad || 0)) s = "0" + s;
    return s;
  }

  function tiltFor(x, y, maxDeg) {
    var cx = Math.min(1, Math.max(0, x)) - 0.5;
    var cy = Math.min(1, Math.max(0, y)) - 0.5;
    var max = maxDeg || 7;
    return { rotateY: +(cx * 2 * max).toFixed(2), rotateX: +(-cy * 2 * max).toFixed(2) };
  }

  var LENSES = ["recruiter", "freelance", "research"];

  function swipeDirection(dx, dy) {
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.6) return 0;
    return dx < 0 ? 1 : -1;
  }

  function nextTabIndex(current, key, count) {
    if (key === "ArrowRight") return (current + 1) % count;
    if (key === "ArrowLeft") return (current - 1 + count) % count;
    if (key === "Home") return 0;
    if (key === "End") return count - 1;
    return current;
  }

  function init(doc, win) {
    var section = doc.querySelector(".briefing");
    if (!section) return;
    var reduced = win.matchMedia && win.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var finePointer = win.matchMedia && win.matchMedia("(pointer: fine)").matches;

    /* Audience tabs */
    var tabs = Array.prototype.slice.call(section.querySelectorAll(".briefing-tab"));
    var panels = tabs.map(function (tab) {
      return doc.getElementById(tab.getAttribute("aria-controls"));
    });
    var currentTab = 0;
    function selectTab(index, focus) {
      var dir = index === currentTab ? 0 : (index > currentTab ? 1 : -1);
      currentTab = index;
      section.setAttribute("data-lens", LENSES[index] || LENSES[0]);
      panels.forEach(function (panel) {
        if (!panel) return;
        panel.classList.toggle("bf-from-right", dir > 0);
        panel.classList.toggle("bf-from-left", dir < 0);
      });
      tabs.forEach(function (tab, i) {
        var active = i === index;
        tab.setAttribute("aria-selected", active ? "true" : "false");
        tab.tabIndex = active ? 0 : -1;
        if (panels[i]) panels[i].hidden = !active;
      });
      if (focus && tabs[index]) tabs[index].focus();
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { selectTab(i, false); });
      tab.addEventListener("keydown", function (event) {
        var next = nextTabIndex(i, event.key, tabs.length);
        if (next !== i) { event.preventDefault(); selectTab(next, true); }
      });
    });

    /* Swipe the panel to switch lens (touch/pen; vertical scroll untouched) */
    panels.forEach(function (panel) {
      if (!panel) return;
      var startX = null, startY = null;
      panel.addEventListener("pointerdown", function (event) {
        if (event.pointerType === "mouse") return;
        startX = event.clientX; startY = event.clientY;
      });
      panel.addEventListener("pointerup", function (event) {
        if (startX === null) return;
        var step = swipeDirection(event.clientX - startX, event.clientY - startY);
        startX = startY = null;
        if (step) selectTab((currentTab + step + tabs.length) % tabs.length, false);
      });
      panel.addEventListener("pointercancel", function () { startX = startY = null; });
    });

    /* Count-up ledger + flip-in reveals */
    var counters = Array.prototype.slice.call(section.querySelectorAll("[data-count]"));
    function runCounter(el) {
      var target = parseInt(el.getAttribute("data-count"), 10) || 0;
      var pad = parseInt(el.getAttribute("data-pad"), 10) || 0;
      var suffix = el.getAttribute("data-suffix") || "";
      if (reduced || !win.requestAnimationFrame) {
        el.textContent = formatCount(target, pad) + suffix;
        return;
      }
      var start = null, duration = 1300;
      function frame(now) {
        if (start === null) start = now;
        var progress = (now - start) / duration;
        el.textContent = formatCount(countValue(target, progress), pad) + suffix;
        if (progress < 1) win.requestAnimationFrame(frame);
      }
      win.requestAnimationFrame(frame);
    }
    var reveals = Array.prototype.slice.call(section.querySelectorAll(".bf-reveal"));
    if (reduced || !("IntersectionObserver" in win)) {
      reveals.forEach(function (el) { el.classList.add("bf-in"); });
      counters.forEach(runCounter);
    } else {
      reveals.forEach(function (el) { el.style.setProperty("--i", el.dataset.i || 0); });
      var io = new win.IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("bf-in");
          io.unobserve(entry.target);
        });
      }, { threshold: 0.18 });
      reveals.forEach(function (el) { io.observe(el); });
      var counted = false;
      var cio = new win.IntersectionObserver(function (entries) {
        if (!counted && entries.some(function (e) { return e.isIntersecting; })) {
          counted = true;
          counters.forEach(runCounter);
          cio.disconnect();
        }
      }, { threshold: 0.3 });
      if (counters.length) cio.observe(counters[0]);
    }

    /* 3D tilt on stat plates (fine pointer only) */
    if (!reduced && finePointer) {
      section.querySelectorAll(".briefing-stat").forEach(function (card) {
        card.addEventListener("pointermove", function (event) {
          var rect = card.getBoundingClientRect();
          var tilt = tiltFor((event.clientX - rect.left) / rect.width,
                             (event.clientY - rect.top) / rect.height, 8);
          card.style.setProperty("--mx", ((event.clientX - rect.left) / rect.width * 100) + "%");
          card.style.setProperty("--my", ((event.clientY - rect.top) / rect.height * 100) + "%");
          card.style.transform = "rotateX(" + tilt.rotateX + "deg) rotateY(" +
            tilt.rotateY + "deg) translateY(-3px)";
        });
        card.addEventListener("pointerleave", function () { card.style.transform = ""; });
      });
    }

    /* Dossier Aurora: pointer over the board steers the headline and
       copy-button gradients (--bf-x); proof rows spotlight the pointer
       (--rmx/--rmy) and pulse on tap. Links navigate as before. */
    if (!reduced) {
      var board = section.querySelector(".briefing-board");
      if (board) {
        board.addEventListener("pointermove", function (event) {
          if (event.pointerType === "touch") return;
          var rect = board.getBoundingClientRect();
          var x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
          section.style.setProperty("--bf-x", (x * 100) + "%");
        }, { passive: true });
      }
      var title = doc.getElementById("briefingTitle");
      if (title) {
        title.addEventListener("click", function () {
          title.classList.remove("is-shining");
          void title.offsetWidth;
          title.classList.add("is-shining");
          setTimeout(function () { title.classList.remove("is-shining"); }, 1000);
        });
      }
      section.querySelectorAll(".briefing-proof a").forEach(function (row) {
        row.addEventListener("pointermove", function (event) {
          if (event.pointerType === "touch") return;
          var rect = row.getBoundingClientRect();
          row.style.setProperty("--rmx", ((event.clientX - rect.left) / rect.width * 100) + "%");
          row.style.setProperty("--rmy", ((event.clientY - rect.top) / rect.height * 100) + "%");
        }, { passive: true });
        row.addEventListener("click", function () {
          row.classList.remove("is-pulsed");
          void row.offsetWidth;
          row.classList.add("is-pulsed");
          setTimeout(function () { row.classList.remove("is-pulsed"); }, 600);
        });
      });
    }

    /* Copy the briefing */
    var copyBtn = section.querySelector(".briefing-copy");
    var status = section.querySelector(".briefing-status");
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        var text = summaryText();
        function done(ok) {
          if (status) status.textContent = ok
            ? "Briefing copied — paste it anywhere."
            : "Copy blocked by the browser — the resume page has the same facts.";
        }
        if (win.navigator && win.navigator.clipboard && win.navigator.clipboard.writeText) {
          win.navigator.clipboard.writeText(text).then(function () { done(true); },
            function () { done(false); });
        } else { done(false); }
      });
    }
  }

  return {
    SUMMARY_LINES: SUMMARY_LINES,
    summaryText: summaryText,
    countValue: countValue,
    formatCount: formatCount,
    tiltFor: tiltFor,
    nextTabIndex: nextTabIndex,
    swipeDirection: swipeDirection,
    LENSES: LENSES,
    init: init
  };
});
