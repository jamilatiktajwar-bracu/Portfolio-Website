/* The Coverflow Deck — projects page 3D engine (2026-12-27).
   Coverflow carousel (drag / swipe / keyboard / buttons), pointer tilt
   with glare on records, scroll-driven 3D flip-in. No libraries. */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* Pure layout core (also exercised by the validator's expectations):
     offset 0 = centre card; neighbours rotate away and recede. */
  function coverflowTransform(offset) {
    var abs = Math.abs(offset), sign = offset < 0 ? -1 : 1;
    if (abs === 0) return "translateX(0px) translateZ(0px) rotateY(0deg) scale(1)";
    return "translateX(" + sign * (360 + (abs - 1) * 210) + "px)" +
      " translateZ(" + (-230 * abs) + "px)" +
      " rotateY(" + (-sign * 46) + "deg) scale(" + (1 - abs * 0.06) + ")";
  }
  function clampIndex(i, n) { return Math.max(0, Math.min(n - 1, i)); }

  var stage = document.getElementById("deck3dStage");
  if (stage) {
    var cards = Array.prototype.slice.call(stage.querySelectorAll(".deck3d-card"));
    var dotsWrap = document.getElementById("deck3dDots");
    var status = document.getElementById("deck3dStatus");
    var index = 0, dragX = null, dragged = false;
    var dots = cards.map(function (card, i) {
      var dot = document.createElement("button");
      dot.type = "button"; dot.className = "deck3d-dot";
      dot.setAttribute("aria-label", "Show " + card.getAttribute("data-name"));
      dot.addEventListener("click", function () { go(i); });
      dotsWrap.appendChild(dot);
      return dot;
    });
    function render() {
      cards.forEach(function (card, i) {
        var offset = i - index;
        card.style.transform = coverflowTransform(offset);
        card.style.zIndex = String(20 - Math.abs(offset));
        card.style.opacity = Math.abs(offset) > 2 ? "0" : String(1 - Math.abs(offset) * 0.22);
        card.style.filter = offset === 0 ? "none" : "saturate(.75) brightness(.82)";
        card.style.pointerEvents = Math.abs(offset) > 2 ? "none" : "auto";
        card.setAttribute("aria-hidden", offset === 0 ? "false" : "true");
        card.tabIndex = offset === 0 ? 0 : -1;
      });
      dots.forEach(function (dot, i) {
        dot.setAttribute("aria-current", i === index ? "true" : "false");
      });
      status.textContent = (index + 1) + " / " + cards.length + " — " +
        cards[index].getAttribute("data-name") + " · " + cards[index].getAttribute("data-status");
    }
    function go(i) { index = clampIndex(i, cards.length); render(); }
    document.getElementById("deck3dPrev").addEventListener("click", function () { go(index - 1); });
    document.getElementById("deck3dNext").addEventListener("click", function () { go(index + 1); });
    stage.addEventListener("keydown", function (event) {
      if (event.key === "ArrowLeft") { event.preventDefault(); go(index - 1); }
      if (event.key === "ArrowRight") { event.preventDefault(); go(index + 1); }
      if (event.key === "Home") { event.preventDefault(); go(0); }
      if (event.key === "End") { event.preventDefault(); go(cards.length - 1); }
    });
    cards.forEach(function (card, i) {
      card.addEventListener("click", function (event) {
        if (dragged) { event.preventDefault(); return; }
        if (i !== index) { event.preventDefault(); go(i); }
      });
      if (finePointer && !reduced) {
        card.addEventListener("pointermove", function (event) {
          var r = card.getBoundingClientRect();
          card.style.setProperty("--gx", ((event.clientX - r.left) / r.width * 100) + "%");
          card.style.setProperty("--gy", ((event.clientY - r.top) / r.height * 100) + "%");
        });
      }
    });
    stage.addEventListener("pointerdown", function (event) {
      dragX = event.clientX; dragged = false;
    });
    stage.addEventListener("pointermove", function (event) {
      if (dragX !== null && Math.abs(event.clientX - dragX) > 8) dragged = true;
    });
    function endDrag(event) {
      if (dragX === null) return;
      var dx = event.clientX - dragX;
      if (Math.abs(dx) > 48) go(index + (dx < 0 ? 1 : -1));
      dragX = null;
      window.setTimeout(function () { dragged = false; }, 0);
    }
    stage.addEventListener("pointerup", endDrag);
    stage.addEventListener("pointercancel", function () { dragX = null; dragged = false; });
    render();
  }

  /* Pointer tilt + glare on the record / comparison / status cards. */
  if (finePointer && !reduced) {
    document.querySelectorAll(".project-record,.project-compare-card,.build-detail")
      .forEach(function (el) {
        if (getComputedStyle(el).position === "static") el.style.position = "relative";
        var glare = document.createElement("span");
        glare.className = "tilt-glare"; glare.setAttribute("aria-hidden", "true");
        el.appendChild(glare);
        var raf = 0;
        el.addEventListener("pointermove", function (event) {
          var r = el.getBoundingClientRect();
          var px = (event.clientX - r.left) / r.width, py = (event.clientY - r.top) / r.height;
          el.style.setProperty("--gx", (px * 100) + "%");
          el.style.setProperty("--gy", (py * 100) + "%");
          if (raf) return;
          raf = requestAnimationFrame(function () {
            raf = 0;
            el.classList.add("is-tilting");
            el.style.transform = "perspective(1100px) rotateX(" + ((0.5 - py) * 7).toFixed(2) +
              "deg) rotateY(" + ((px - 0.5) * 9).toFixed(2) + "deg) translateY(-4px)";
          });
        });
        el.addEventListener("pointerleave", function () {
          el.classList.remove("is-tilting");
          el.style.transform = "";
        });
      });
  }

  /* Scroll-driven 3D flip-in for comparison + status cards. */
  var flipTargets = document.querySelectorAll(".project-compare-card,.build-detail");
  if (!reduced && "IntersectionObserver" in window) {
    flipTargets.forEach(function (el) { el.classList.add("flip3d"); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.18 });
    flipTargets.forEach(function (el) { io.observe(el); });
  }
})();
