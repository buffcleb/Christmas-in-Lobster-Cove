// Song bar (round 26): the row along the bottom of the screen — prev/pause/
// next buttons, title, a string of Christmas bulbs as the seek bar (one bulb
// every ~9 px in ~110 px swags; radius 1.1..3.8 px follows score.loud at
// that bulb's moment; played gold, unplayed blue-grey, a bright bulb marks
// the position), time readout, camera and sound buttons. An invisible range
// input lies over the canvas: dragging moves only marker and time, the jump
// happens on release. Hover shows the time under the pointer. The row fades
// out 3.5 s after the last input; it stays while paused, hovered, or holding
// keyboard focus. In synth mode the bar and its buttons are hidden.
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const SWAG = 110, STEP = 9, TOP = 3, SAG = 6, H = 30;

export function createSongBar({ hud, player, onPrev, onNext, onTogglePause, onSeek, wakes = () => true }) {
  const $ = (id) => document.getElementById(id);
  const prevBtn = $('prevBtn'), playBtn = $('playBtn'), nextBtn = $('nextBtn');
  const timeEl = $('barTime'), wrap = $('barWrap'), range = $('barRange'), label = $('barLabel');
  const g = $('bulbBar').getContext('2d');

  let active = false; // a show is running: the row is shown at all
  let hover = false, dragging = false; // pointer held on the range
  let justDragged = false; // released, the change event is coming
  let preview = null; // fraction while dragging, else null
  let lastActivity = 0;
  let lastDraw = 0;
  let W = 0;

  const dur = () => (player.analysis && player.analysis.duration) || 0;
  const frac = () => {
    if (preview != null) return preview;
    const d = dur();
    const t = player.playing ? Math.max(0, player.time()) : 0;
    return d > 0 ? Math.min(1, t / d) : 0;
  };
  // loudness at fraction f of the song, from the score's 20-per-second curve
  const loudAt = (f) => {
    const s = player.score;
    if (!s || !s.loud || !s.loud.length) return 0.4;
    const x = Math.max(0, Math.min(s.loud.length - 1, f * dur() * (s.fps || 20)));
    const i = Math.floor(x), fr = x - i;
    return i + 1 < s.loud.length ? s.loud[i] + (s.loud[i + 1] - s.loud[i]) * fr : s.loud[i];
  };

  // a mouse or touch click must not leave focus (keyboard clicks have detail 0)
  const blurClick = (fn) => (ev) => { if (ev.detail > 0) ev.currentTarget.blur(); fn(); };
  prevBtn.addEventListener('click', blurClick(onPrev));
  nextBtn.addEventListener('click', blurClick(onNext));
  playBtn.addEventListener('click', blurClick(onTogglePause));
  hud.addEventListener('pointerenter', () => { hover = true; });
  hud.addEventListener('pointerleave', () => { hover = false; });

  // ---- the bulb string ----
  // the swag's parabola: y of the wire at x
  const wireY = (x) => { const u = (x - Math.floor(x / SWAG) * SWAG) / SWAG; return TOP + 4 * SAG * u * (1 - u); };
  const bulb = (x, y, r, played, marker) => {
    if (played) {
      const gr = g.createRadialGradient(x, y, 0, x, y, r * 3.2);
      gr.addColorStop(0, marker ? 'rgba(255,240,200,0.95)' : 'rgba(255,214,130,0.8)');
      gr.addColorStop(0.4, marker ? 'rgba(255,220,140,0.45)' : 'rgba(255,190,90,0.3)');
      gr.addColorStop(1, 'rgba(255,180,80,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(x, y, r * 3.2, 0, 7); g.fill();
      g.fillStyle = marker ? '#fff6d8' : '#ffd98a';
    } else {
      g.fillStyle = '#4b5673';
    }
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  };
  const draw = () => {
    if (!W) return;
    const f = frac();
    g.clearRect(0, 0, W, H);
    g.strokeStyle = 'rgba(190,205,235,0.3)';
    g.lineWidth = 1;
    for (let x0 = 0; x0 < W; x0 += SWAG) {
      g.beginPath();
      g.moveTo(x0, TOP);
      g.quadraticCurveTo(x0 + SWAG / 2, TOP + SAG * 2, Math.min(x0 + SWAG, W), TOP);
      g.stroke();
    }
    for (let x = 5; x <= W - 4; x += STEP) {
      const bf = x / W;
      bulb(x, wireY(x) + 4, 1.1 + 2.7 * Math.max(0, Math.min(1, loudAt(bf))), bf <= f, false);
    }
    bulb(f * W, wireY(f * W) + 4, 4.6, true, true); // the current position
  };
  const fit = () => {
    W = Math.max(50, wrap.clientWidth);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    g.canvas.width = Math.round(W * dpr);
    g.canvas.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  };
  new ResizeObserver(fit).observe(wrap);

  // ---- seek: click/drag on the invisible range ----
  range.addEventListener('pointerdown', () => { dragging = true; });
  window.addEventListener('pointerup', () => {
    if (!dragging) return;
    dragging = false;
    justDragged = true; // the change event lands right after the release
    setTimeout(() => { justDragged = false; }, 0);
  });
  range.addEventListener('input', () => {
    const f = range.value / 1000;
    if (dragging) { preview = f; return; } // only the marker and time move
    preview = null;
    onSeek(f * dur()); // keyboard: seek on every press
  });
  range.addEventListener('change', () => {
    if (justDragged) { preview = null; onSeek(range.value / 1000 * dur()); range.blur(); } // the jump on release; a mouse click must not leave focus on the range
  });
  wrap.addEventListener('pointermove', (ev) => {
    const r = wrap.getBoundingClientRect();
    const f = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
    label.textContent = fmt(f * dur());
    label.style.left = `${ev.clientX - r.left}px`;
    label.classList.add('on');
  });
  wrap.addEventListener('pointerleave', () => label.classList.remove('on'));

  // any mouse, touch or key input wakes the row (and restarts the 3.5 s idle)
  for (const ev of ['pointermove', 'pointerdown', 'touchstart', 'keydown']) {
    window.addEventListener(ev, (e) => { if (wakes(e)) lastActivity = performance.now(); }, { passive: true });
  }

  // Called from the animation loop; all timed work is capped at 10 Hz.
  function update() {
    const now = performance.now();
    // idle fade: hidden 3.5 s after the last input unless it must stay —
    // paused, pointer on the row, or a control in it holds keyboard focus
    const keep = player.paused || hover || !!hud.querySelector(':focus-visible');
    hud.classList.toggle('visible', active && (keep || now - lastActivity < 3500));
    if (now - lastDraw < 100) return;
    lastDraw = now;
    const d = dur();
    const f = frac();
    timeEl.textContent = `${fmt(f * d)} / ${fmt(d)}`;
    const paused = !player.playing || !!player.paused;
    playBtn.classList.toggle('paused', paused);
    playBtn.setAttribute('aria-label', paused ? 'Play' : 'Pause');
    draw();
    if (!dragging && preview == null) range.value = String(Math.round(f * 1000));
  }

  function setActive(on) { active = on; lastActivity = performance.now(); }
  function setSynth(on) { hud.classList.toggle('synth', on); }

  return { update, setActive, setSynth, wake() { lastActivity = performance.now(); }, get awake() { return hud.classList.contains('visible'); } };
}
