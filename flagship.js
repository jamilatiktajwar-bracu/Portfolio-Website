/* THE NEXA CORE — flagship layer deck. Real system layers, mouse parallax,
   slow reactor spin. No fake telemetry: every line is a shipped fact. */
(() => {
  'use strict';
  const deck = document.querySelector('.flagship');
  if (!deck) return;
  const layers = {
    kernel: {
      title: 'The kernel, <em>simulated honestly.</em>',
      body: 'Nexa Machine is a C++20 virtual machine with an OS-kernel simulator at its heart — processes, protection and accounting modelled the way real kernels enforce them, not the way slides describe them.'
    },
    memory: {
      title: 'Memory that <em>pages, faults, swaps.</em>',
      body: 'Demand paging with swap, per-process memory limits and page-fault accounting. When a process exceeds its budget, the machine says so — with numbers.'
    },
    scheduler: {
      title: 'A scheduler with <em>quotas, not hopes.</em>',
      body: 'Processes are scheduled under explicit limits, and IPC mailboxes carry quotas — one noisy process cannot starve or flood the rest of the system.'
    },
    abi: {
      title: 'One core, <em>every front door.</em>',
      body: 'The portable nexa_vm_core ships behind a C ABI, with Qt, SwiftUI and Compose frontends — the same engine, wearing three native faces, verified by CMake/CTest in cross-platform CI.'
    }
  };
  const buttons = Array.from(deck.querySelectorAll('.flag-layer'));
  const title = deck.querySelector('#flagDetailTitle');
  const body = deck.querySelector('#flagDetailBody');
  const activate = (button, focus = false) => {
    const item = layers[button.dataset.layer];
    if (!item) return;
    buttons.forEach(other => {
      const active = other === button;
      other.classList.toggle('is-active', active);
      other.setAttribute('aria-pressed', String(active));
      other.tabIndex = active ? 0 : -1;
    });
    if (title) title.innerHTML = item.title;
    if (body) body.textContent = item.body;
    deck.dataset.activeLayer = button.dataset.layer;
    if (focus) button.focus();
  };
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => activate(button));
    button.addEventListener('keydown', event => {
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
        : (index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
      activate(buttons[next], true);
    });
  });
  if (buttons.length) activate(buttons[0]);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reactor = deck.querySelector('.flag-reactor');
  let spin = 0;
  let frame = 0;
  let visible = true;
  const tick = () => {
    spin = (spin + 0.12) % 360;
    if (reactor) reactor.style.setProperty('--spin', spin.toFixed(2) + 'deg');
    frame = visible && !reduced.matches ? window.requestAnimationFrame(tick) : 0;
  };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible && !frame && !reduced.matches) frame = window.requestAnimationFrame(tick);
    }).observe(deck);
  } else if (!reduced.matches) {
    frame = window.requestAnimationFrame(tick);
  }

  // Pointer parallax: the monolith leans a few degrees toward the cursor.
  deck.addEventListener('pointermove', event => {
    if (reduced.matches || event.pointerType === 'touch') return;
    const rect = deck.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    deck.style.setProperty('--fy', (x * 5).toFixed(2) + 'deg');
    deck.style.setProperty('--fx', (-y * 4).toFixed(2) + 'deg');
  }, { passive: true });
  deck.addEventListener('pointerleave', () => {
    deck.style.setProperty('--fx', '0deg');
    deck.style.setProperty('--fy', '0deg');
  });
})();
