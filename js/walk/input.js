// walk/input.js — keys, mouse, touch and gamepad, all turned into the same
// wishes for walk/player.js. Listens only between start() and stop().
export const MOVE_KEYS = { KeyW: [1, 0], ArrowUp: [1, 0], KeyS: [-1, 0], ArrowDown: [-1, 0], KeyA: [0, -1], ArrowLeft: [0, -1], KeyD: [0, 1], ArrowRight: [0, 1] };
const MOUSE = 0.0021, TOUCH = 0.0052, PAD = 2.4, STICK = 56; // radians per pixel, per second; pixels
const dead = (v) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84);

export function createInput(canvas, { onUse = () => {}, onThrow = () => {}, onLock = () => {}, onStick = () => {} } = {}) {
  const held = new Set(), wish = { forward: 0, side: 0, turn: 0, look: 0, brisk: false };
  let turn = 0, look = 0, off = null, stick = null, eye = null, drag = null, padUse = false, speed = 1;
  const locked = () => document.pointerLockElement === canvas;
  const typing = (ev) => ev.target instanceof Element && ev.target.closest('input, select, textarea');

  function lock() {
    if (locked() || !canvas.requestPointerLock) return;
    try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* dragging still looks around */ }
  }
  function start() {
    if (off) return;
    off = new AbortController();
    const on = (target, name, fn, more = {}) => target.addEventListener(name, fn, { signal: off.signal, ...more });
    on(window, 'keydown', (ev) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey || typing(ev)) return;
      if (MOVE_KEYS[ev.code]) { held.add(ev.code); ev.preventDefault(); }
      if (ev.key === 'Shift') held.add('Shift');
      if (ev.code === 'KeyE' && !ev.repeat) onUse();
    });
    on(window, 'keyup', (ev) => { held.delete(ev.code); if (ev.key === 'Shift') held.delete('Shift'); });
    on(window, 'blur', () => held.clear());
    on(document, 'pointerlockchange', () => { if (!locked()) drag = null; onLock(locked()); });
    on(canvas, 'pointerdown', (ev) => {
      if (ev.pointerType === 'touch') {
        if (!stick && ev.clientX < window.innerWidth * 0.45) { stick = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, dx: 0, dy: 0 }; onStick(stick); }
        else if (!eye) eye = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, t: ev.timeStamp };
      } else if (locked()) { if (ev.button === 0) onThrow(); } else { drag = { x: ev.clientX, y: ev.clientY }; lock(); }
    });
    on(window, 'pointermove', (ev) => {
      if (stick && ev.pointerId === stick.id) {
        const dx = ev.clientX - stick.x, dy = ev.clientY - stick.y, l = Math.max(STICK, Math.hypot(dx, dy));
        stick.dx = dx / l; stick.dy = dy / l; onStick(stick);
      } else if (eye && ev.pointerId === eye.id) {
        turn -= (ev.clientX - eye.x) * TOUCH; look -= (ev.clientY - eye.y) * TOUCH; eye.x = ev.clientX; eye.y = ev.clientY;
      } else if (locked()) { // a browser hiccup can report a jump of half the screen
        if (Math.abs(ev.movementX) + Math.abs(ev.movementY) < 400) { turn -= ev.movementX * MOUSE; look -= ev.movementY * MOUSE; }
      } else if (drag && ev.buttons) {
        turn -= (ev.clientX - drag.x) * MOUSE * 1.5; look -= (ev.clientY - drag.y) * MOUSE * 1.5; drag.x = ev.clientX; drag.y = ev.clientY;
      }
    });
    const up = (ev) => {
      if (stick && ev.pointerId === stick.id) { stick = null; onStick(null); }
      if (eye && ev.pointerId === eye.id) { // a short tap that did not look around
        if (ev.type === 'pointerup' && ev.timeStamp - eye.t < 260 && Math.hypot(ev.clientX - eye.x0, ev.clientY - eye.y0) < 10) onThrow();
        eye = null;
      }
      if (ev.pointerType !== 'touch') drag = null;
    };
    on(window, 'pointerup', up); on(window, 'pointercancel', up);
  }
  function stop() {
    if (!off) return;
    off.abort(); off = null; held.clear(); turn = look = 0;
    if (stick) onStick(null);
    stick = eye = drag = null;
    if (locked()) document.exitPointerLock();
  }
  // the wishes of this frame; what was looked is used up
  function read(dt) {
    let f = 0, s = 0, brisk = held.has('Shift');
    for (const k of held) if (MOVE_KEYS[k]) { f += MOVE_KEYS[k][0]; s += MOVE_KEYS[k][1]; }
    if (stick) { f -= stick.dy; s += stick.dx; brisk = brisk || Math.hypot(stick.dx, stick.dy) > 0.97; }
    const pad = navigator.getGamepads ? [...navigator.getGamepads()].find((p) => p && p.connected && p.axes.length >= 4) : null;
    if (pad) {
      s += dead(pad.axes[0]); f -= dead(pad.axes[1]);
      turn -= dead(pad.axes[2]) * PAD * dt; look -= dead(pad.axes[3]) * PAD * 0.7 * dt;
      brisk = brisk || Boolean(pad.buttons[7]?.pressed || pad.buttons[10]?.pressed);
      const use = Boolean(pad.buttons[0]?.pressed); if (use && !padUse) onUse(); padUse = use;
    }
    wish.forward = Math.max(-1, Math.min(1, f)); wish.side = Math.max(-1, Math.min(1, s)); wish.brisk = brisk;
    wish.turn = turn * speed; wish.look = look * speed; turn = look = 0;
    return wish;
  }
  return { start, stop, read, lock, get locked() { return locked(); }, get listening() { return Boolean(off); }, setSpeed(v) { speed = v; } };
}
