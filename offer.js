/* The Offer Deck — pick-your-problem selector, 3D tilt glass cards,
   flip-in reveals and a copyable first-message brief starter.
   Pure core (offer catalogue, brief text, tilt math) is UMD-exported
   for Node tests; DOM wiring is guarded and reduced-motion aware. */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.OfferDeck = api;
  if (typeof document !== "undefined") api.init(document, root);
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  var OFFERS = {
    web: {
      label: "Web application",
      proof: "This portfolio: 32 hand-built pages, 12 runnable labs, offline support.",
      brief: "Hi Jamil — I need a web application. Here is the problem it has to solve, who it is for, and what \"done\" looks like. Can we talk scope and timeline?"
    },
    backend: {
      label: "Spring Boot backend",
      proof: "StorySpace: Java 17 + Spring Boot, BCrypt auth, PostgreSQL, Flyway migrations.",
      brief: "Hi Jamil — I need a backend API. Here are the core resources, the auth model, and the data it has to hold. Can we talk architecture and timeline?"
    },
    ml: {
      label: "ML feature",
      proof: "StorySpace adaptive ranking plus trainable k-NN and neural labs you can run.",
      brief: "Hi Jamil — I want an ML feature in my product. Here is the data I have, the decision it should improve, and how we would know it works. Can we talk?"
    },
    systems: {
      label: "Deep system / research",
      proof: "Nexa Machine: C++20 VM + OS-kernel simulator. MAC: CI-verified Debian live ISO.",
      brief: "Hi Jamil — I have a deep systems or research problem. Here is the question, the constraints, and the evidence that would convince us. Can we collaborate?"
    }
  };
  var KEYS = ["web", "backend", "ml", "systems"];

  function isValidKey(key) { return KEYS.indexOf(key) !== -1; }

  function briefFor(key) {
    return isValidKey(key) ? OFFERS[key].brief : OFFERS.web.brief;
  }

  function proofFor(key) {
    return isValidKey(key) ? OFFERS[key].proof : OFFERS.web.proof;
  }

  function tiltFor(x, y, maxDeg) {
    var cx = Math.min(1, Math.max(0, x)) - 0.5;
    var cy = Math.min(1, Math.max(0, y)) - 0.5;
    var max = maxDeg || 7;
    return { rotateY: +(cx * 2 * max).toFixed(2), rotateX: +(-cy * 2 * max).toFixed(2) };
  }

  function nextChipIndex(current, key, count) {
    if (key === "ArrowRight" || key === "ArrowDown") return (current + 1) % count;
    if (key === "ArrowLeft" || key === "ArrowUp") return (current - 1 + count) % count;
    if (key === "Home") return 0;
    if (key === "End") return count - 1;
    return current;
  }

  function init(doc, win) {
    var section = doc.querySelector(".offer-deck");
    if (!section) return;
    var reduced = win.matchMedia && win.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var finePointer = win.matchMedia && win.matchMedia("(pointer: fine)").matches;

    /* Pick-your-problem selector */
    var chips = Array.prototype.slice.call(section.querySelectorAll(".offer-chip"));
    var cards = Array.prototype.slice.call(section.querySelectorAll(".service-card[data-offer]"));
    var briefEl = section.querySelector(".offer-brief-text");
    var proofEl = section.querySelector(".offer-brief-proof");
    var status = section.querySelector(".offer-status");

    function select(key, focusChip) {
      if (!isValidKey(key)) key = "web";
      chips.forEach(function (chip) {
        var active = chip.getAttribute("data-offer-key") === key;
        chip.setAttribute("aria-pressed", active ? "true" : "false");
        chip.classList.toggle("is-picked", active);
        if (active && focusChip) chip.focus();
      });
      cards.forEach(function (card) {
        var active = card.getAttribute("data-offer") === key;
        card.classList.toggle("is-picked", active);
        card.classList.toggle("is-dimmed", !active);
      });
      if (briefEl) briefEl.textContent = briefFor(key);
      if (proofEl) proofEl.textContent = proofFor(key);
      section.setAttribute("data-picked", key);
      /* Offer Prism: tap pulse on the picked chip + brief slide-in */
      if (!reduced) {
        chips.forEach(function (chip) {
          if (chip.getAttribute("data-offer-key") === key) {
            chip.classList.remove("is-pulsed"); void chip.offsetWidth;
            chip.classList.add("is-pulsed");
          }
        });
        if (briefEl) {
          briefEl.classList.remove("is-swapping"); void briefEl.offsetWidth;
          briefEl.classList.add("is-swapping");
        }
      }
      return key;
    }

    chips.forEach(function (chip, i) {
      chip.addEventListener("click", function () {
        select(chip.getAttribute("data-offer-key"), false);
      });
      chip.addEventListener("keydown", function (event) {
        var next = nextChipIndex(i, event.key, chips.length);
        if (next !== i) {
          event.preventDefault();
          select(chips[next].getAttribute("data-offer-key"), true);
        }
      });
    });
    select("web", false);

    /* Offer Prism gestures: tap a card to pick it, swipe the deck to cycle */
    cards.forEach(function (card) {
      card.addEventListener("click", function (event) {
        if (event.target.closest && event.target.closest("a")) return;
        select(card.getAttribute("data-offer"), false);
      });
    });
    var swipeStart = null;
    section.addEventListener("touchstart", function (event) {
      var t = event.changedTouches[0];
      swipeStart = { x: t.clientX, y: t.clientY };
    }, { passive: true });
    section.addEventListener("touchend", function (event) {
      if (!swipeStart) return;
      var t = event.changedTouches[0];
      var dx = t.clientX - swipeStart.x, dy = t.clientY - swipeStart.y;
      swipeStart = null;
      if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
      if (event.target.closest && event.target.closest("a,button")) return;
      var cur = KEYS.indexOf(section.getAttribute("data-picked"));
      var next = (cur + (dx < 0 ? 1 : -1) + KEYS.length) % KEYS.length;
      select(KEYS[next], false);
    }, { passive: true });

    /* Copy the brief starter */
    var copyBtn = section.querySelector(".offer-copy");
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        var text = briefFor(section.getAttribute("data-picked"));
        function done(ok) {
          if (status) status.textContent = ok
            ? "Brief starter copied — paste it into the contact form or an email."
            : "Copy blocked by the browser — the text above is yours to copy by hand.";
        }
        if (win.navigator && win.navigator.clipboard && win.navigator.clipboard.writeText) {
          win.navigator.clipboard.writeText(text).then(function () { done(true); },
            function () { done(false); });
        } else { done(false); }
      });
    }

    /* Flip-in reveals */
    var reveals = Array.prototype.slice.call(section.querySelectorAll(".of-reveal"));
    if (reduced || !("IntersectionObserver" in win)) {
      reveals.forEach(function (el) { el.classList.add("of-in"); });
    } else {
      var io = new win.IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("of-in");
          io.unobserve(entry.target);
        });
      }, { threshold: 0.15 });
      reveals.forEach(function (el) { io.observe(el); });
    }

    /* 3D tilt + glare tracking on the glass cards (fine pointer only) */
    if (!reduced && finePointer) {
      cards.forEach(function (card) {
        card.addEventListener("pointermove", function (event) {
          var rect = card.getBoundingClientRect();
          var x = (event.clientX - rect.left) / rect.width;
          var y = (event.clientY - rect.top) / rect.height;
          var tilt = tiltFor(x, y, 6);
          card.style.setProperty("--of-rx", tilt.rotateX + "deg");
          card.style.setProperty("--of-ry", tilt.rotateY + "deg");
          card.style.setProperty("--of-mx", (x * 100).toFixed(1) + "%");
          card.style.setProperty("--of-my", (y * 100).toFixed(1) + "%");
        });
        card.addEventListener("pointerleave", function () {
          card.style.setProperty("--of-rx", "0deg");
          card.style.setProperty("--of-ry", "0deg");
        });
      });
    }
  }

  return {
    OFFERS: OFFERS,
    KEYS: KEYS,
    isValidKey: isValidKey,
    briefFor: briefFor,
    proofFor: proofFor,
    tiltFor: tiltFor,
    nextChipIndex: nextChipIndex,
    init: init
  };
});
