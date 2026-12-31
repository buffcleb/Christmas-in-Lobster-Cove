// ui/info.js — the window that explains the village: how to visit, the keys,
// how the music makes the light. The text is in index.html (#info), the look in
// info.css. Opened by the button on the start screen, "Info" at the top, key I.
const LAMPS = ['#ff5a44', '#ffc65a', '#52e07a', '#74c8ff']; // the houses' colours (melodyShow.js), twice

export function createInfo({ player, menu, onOpen = () => {}, onClose = () => {} }) {
  const box = document.getElementById('info'), text = box.querySelector('.text'), row = document.getElementById('infoTune');
  const lamps = Array.from({ length: 8 }, (_, i) => {
    const lamp = document.createElement('i'); lamp.style.setProperty('--c', LAMPS[i % 4]); row.append(lamp); return lamp;
  });

  // how brightly each house sings at song time t: full on a note, gone soon after
  function levels(t) {
    const out = new Array(8).fill(0), tune = player.playing && player.score?.melody;
    if (tune) for (const [start, long, house] of tune) {
      if (start > t) break;
      if (t < start + long + 0.6) out[house] = Math.max(out[house], t < start + long ? 1 : Math.exp((start + long - t) / 0.13));
    }
    return out;
  }
  function draw() {
    if (!box.open) return;
    levels(player.playing ? player.time() : 0).forEach((v, i) => lamps[i].style.setProperty('--v', v.toFixed(2)));
    requestAnimationFrame(draw);
  }

  function open() {
    if (box.open) return;
    if (document.pointerLockElement) document.exitPointerLock();
    onOpen(); box.showModal(); text.scrollTop = 0; text.focus({ preventScroll: true }); draw();
  }
  document.getElementById('infoBtn').addEventListener('click', open);
  const top = document.createElement('button');
  top.type = 'button'; top.id = 'infoTop'; top.textContent = 'Info'; top.setAttribute('aria-haspopup', 'dialog');
  top.addEventListener('click', (ev) => { ev.stopPropagation(); if (ev.detail) top.blur(); open(); }); // a mouse click leaves Space to the song
  menu.append(top);
  box.querySelector('.shut').addEventListener('click', () => box.close());
  box.addEventListener('click', (ev) => { if (ev.target === box) box.close(); }); // anywhere beside it
  box.addEventListener('close', onClose);

  // While it is open the keys belong to the text (Space and the arrows scroll,
  // Escape closes by itself); only M still reaches the show.
  window.addEventListener('keydown', (ev) => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const key = ev.key.toLowerCase();
    if (box.open) {
      if (key === 'i') box.close();
      if (key !== 'm') ev.stopImmediatePropagation();
    } else if (key === 'i' && !ev.repeat && !ev.target.closest?.('input, select')) { ev.stopImmediatePropagation(); open(); }
  }, true);
  return { open, close: () => box.close(), get opened() { return box.open; } };
}
