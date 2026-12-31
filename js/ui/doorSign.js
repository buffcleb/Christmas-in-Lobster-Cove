// ui/doorSign.js — ten small windows that light up when a house has been
// visited, and a button: to the next door, or out again (key G).
export function createDoorSign({ houses, seen, here, onKey }) {
  const box = document.getElementById('doors'), row = box.querySelector('.dots'), count = box.querySelector('span'), button = box.querySelector('button');
  const key = window.matchMedia('(pointer: coarse)').matches ? '' : ' (G)';
  button.addEventListener('click', () => { onKey(); button.blur(); });
  const lamps = houses.map((h) => { const i = document.createElement('i'); i.title = h.address; i.style.setProperty('--c', '#ffc46b'); row.append(i); return i; });
  return {
    show(on) {
      box.hidden = !on;
      const inside = here(), words = `${seen.size} of ${houses.length} visited`;
      lamps.forEach((l, i) => { l.classList.toggle('on', seen.has(houses[i].id)); l.classList.toggle('now', inside === houses[i]); });
      row.setAttribute('aria-label', words); count.textContent = inside ? inside.name : words;
      button.textContent = (inside ? 'Leave' : 'Next door') + key;
    },
  };
}
