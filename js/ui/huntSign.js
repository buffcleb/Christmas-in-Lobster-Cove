// ui/huntSign.js — twelve small dots that fill with colour, how many are
// found, and a button for a clue (key G).
export function createHuntSign({ hunt, onHint }) {
  const box = document.getElementById('hunt'), dots = document.getElementById('huntDots'), count = document.getElementById('huntCount'), clue = box.querySelector('button');
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  clue.textContent = coarse ? 'Clue' : 'Clue (G)';
  clue.addEventListener('click', () => { onHint(); clue.blur(); });
  const lamps = hunt.items.map((it) => { const i = document.createElement('i'); i.style.setProperty('--c', it.dot); dots.append(i); return i; });
  return {
    show(on = !box.hidden) {
      box.hidden = !on;
      hunt.items.forEach((it, i) => lamps[i].classList.toggle('on', hunt.has(it.id)));
      const words = `${hunt.count()} of ${hunt.total}`;
      count.textContent = words; dots.setAttribute('aria-label', `${words} ornaments found`);
      clue.hidden = hunt.count() === hunt.total;
    },
  };
}
