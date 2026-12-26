/* Reroute — the 404 mini-game. A packet races down the line; stop it inside
   the station window. Pure core is UMD so it can be unit-tested in Node;
   DOM wiring is guarded. No network, no storage of anything but best score. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RerouteGame = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var START_LIVES = 3;
  var PERFECT_POINTS = 150;
  var HIT_POINTS = 100;
  var PERFECT_WINDOW = 2; /* percent either side of the station centre */

  function hash01(n) {
    var x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  /* Station window for a round: deterministic per seed, narrower each round. */
  function zoneForRound(round, seed) {
    var width = Math.max(9, 19 - round * 1.4);
    var centre = 16 + hash01((seed || 404) + round * 17) * 68;
    var start = Math.min(100 - width, Math.max(0, centre - width / 2));
    return { start: start, end: start + width, centre: start + width / 2, width: width };
  }

  /* Packet speed in percent of track per second; ramps, then caps. */
  function speedForRound(round) {
    return Math.min(72, 24 + round * 5);
  }

  function judge(position, zone) {
    if (Math.abs(position - zone.centre) <= PERFECT_WINDOW) return 'perfect';
    if (position >= zone.start && position <= zone.end) return 'hit';
    return 'miss';
  }

  function createGame(seed) {
    return {
      seed: seed || 404, round: 0, score: 0, streak: 0,
      lives: START_LIVES, over: false, last: null
    };
  }

  function applyResult(state, result) {
    var next = {
      seed: state.seed, round: state.round + 1, score: state.score,
      streak: state.streak, lives: state.lives, over: false, last: result
    };
    if (result === 'perfect') { next.score += PERFECT_POINTS; next.streak += 1; }
    else if (result === 'hit') { next.score += HIT_POINTS; next.streak += 1; }
    else { next.lives -= 1; next.streak = 0; }
    next.over = next.lives <= 0;
    return next;
  }

  var api = {
    START_LIVES: START_LIVES,
    PERFECT_POINTS: PERFECT_POINTS,
    HIT_POINTS: HIT_POINTS,
    zoneForRound: zoneForRound,
    speedForRound: speedForRound,
    judge: judge,
    createGame: createGame,
    applyResult: applyResult
  };

  if (typeof document === 'undefined') return api;

  var track = document.getElementById('rerouteTrack');
  if (!track) return api;
  var packet = document.getElementById('reroutePacket');
  var zoneEl = document.getElementById('rerouteZone');
  var stopBtn = document.getElementById('rerouteStop');
  var pauseBtn = document.getElementById('reroutePause');
  var status = document.getElementById('rerouteStatus');
  var scoreEl = document.getElementById('rerouteScore');
  var livesEl = document.getElementById('rerouteLives');
  var roundEl = document.getElementById('rerouteRound');
  var bestEl = document.getElementById('rerouteBest');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var best = 0;
  try { best = Number(localStorage.getItem('reroute-best')) || 0; } catch (e) { best = 0; }

  var game = createGame(404 + Math.floor(Math.random() * 1000));
  var zone = zoneForRound(game.round, game.seed);
  var position = 0;
  var running = true;
  var paused = false;
  var lastTime = null;
  var flashTimer = null;

  function render() {
    var shown = reduced ? Math.round(position / 2.5) * 2.5 : position;
    packet.style.left = shown + '%';
    zoneEl.style.left = zone.start + '%';
    zoneEl.style.width = zone.width + '%';
    scoreEl.textContent = String(game.score);
    livesEl.textContent = '●'.repeat(Math.max(0, game.lives)) + '○'.repeat(START_LIVES - Math.max(0, game.lives));
    roundEl.textContent = String(game.round + 1);
    bestEl.textContent = String(Math.max(best, game.score));
  }

  function say(message) { status.textContent = message; }

  function settle(result) {
    game = applyResult(game, result);
    track.dataset.result = result;
    if (flashTimer) window.clearTimeout(flashTimer);
    flashTimer = window.setTimeout(function () { delete track.dataset.result; }, 650);
    if (game.over) {
      running = false;
      if (game.score > best) {
        best = game.score;
        try { localStorage.setItem('reroute-best', String(best)); } catch (e) { /* private mode */ }
      }
      say('End of the line. Final score ' + game.score + '. Press restart to ride again — or take a real station below.');
      stopBtn.textContent = 'Restart the line';
    } else {
      if (result === 'perfect') say('Perfect stop, dead centre. +' + PERFECT_POINTS + ' — next station is narrower.');
      else if (result === 'hit') say('Stopped at the station. +' + HIT_POINTS + ' — the packet runs faster now.');
      else say('Missed the station. ' + game.lives + (game.lives === 1 ? ' life' : ' lives') + ' left.');
      zone = zoneForRound(game.round, game.seed);
      position = 0;
    }
    render();
  }

  function frame(now) {
    if (lastTime === null) lastTime = now;
    var dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (running && !paused) {
      var speed = speedForRound(game.round) * (reduced ? 0.45 : 1);
      position += speed * dt;
      if (position >= 100) { position = 100; render(); settle('miss'); }
      else render();
    }
    window.requestAnimationFrame(frame);
  }

  stopBtn.addEventListener('click', function () {
    if (game.over) {
      game = createGame(404 + Math.floor(Math.random() * 1000));
      zone = zoneForRound(game.round, game.seed);
      position = 0;
      running = true;
      paused = false;
      pauseBtn.textContent = 'Pause';
      stopBtn.textContent = 'Stop the packet';
      say('New line, fresh packet. Stop it inside the station window.');
      render();
      return;
    }
    if (paused) { say('Paused. Resume the line first.'); return; }
    settle(judge(position, zone));
  });

  pauseBtn.addEventListener('click', function () {
    paused = !paused;
    pauseBtn.textContent = paused ? 'Resume' : 'Pause';
    pauseBtn.setAttribute('aria-pressed', String(paused));
    say(paused ? 'Line paused.' : 'Line resumed.');
  });

  document.addEventListener('visibilitychange', function () { lastTime = null; });

  say('A packet is racing the line. Stop it inside the station window.');
  render();
  window.requestAnimationFrame(frame);

  return api;
});
