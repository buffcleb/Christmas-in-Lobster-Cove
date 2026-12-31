// ui/taskSign.js — the small sign of an activity: how many parcels are
// delivered and the label in hand, or hits, accuracy and the clock.
export function createTaskSign({ delivery, snow, onKey }) {
  const box = document.getElementById('task'), dots = box.querySelector('.dots'), count = box.querySelector('span'), label = box.querySelector('p'), [main, end] = box.querySelectorAll('button');
  const keys = window.matchMedia('(pointer: coarse)').matches ? '' : ' (G)';
  main.addEventListener('click', () => { onKey(); main.blur(); });
  end.textContent = 'Stop'; end.addEventListener('click', () => { snow.stop(snow.landed ? snow.summary() : null); end.blur(); });
  const lamps = delivery.items.map((it) => { const i = document.createElement('i'); i.style.setProperty('--c', it.dot); dots.append(i); return i; });
  const hitsOf = (n) => `${n} ${n === 1 ? 'hit' : 'hits'}`, clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  return {
    show(on, hit = false) {
      const throwing = Boolean(snow.kind), carrying = delivery.active;
      box.hidden = !on || !(throwing || carrying);
      if (box.hidden) return;
      dots.hidden = throwing; end.hidden = !throwing; label.hidden = throwing && !snow.best() && (snow.kind === 'practice' || snow.running);
      if (throwing) {
        main.textContent = `Start over${keys}`;
        count.textContent = `${snow.kind === 'challenge' ? `${clock(snow.seconds)}   ` : ''}${snow.hits} of ${snow.landed} hit, ${snow.accuracy()}%`;
        label.textContent = snow.best() ? `Your best minute: ${hitsOf(snow.best())}` : 'The clock starts with your first throw.';
        if (hit) { box.classList.remove('hit'); void box.offsetWidth; box.classList.add('hit'); }
        return;
      }
      const { run, shown } = delivery, words = `${delivery.done()} of ${delivery.total} delivered`;
      lamps.forEach((l, i) => { l.classList.toggle('on', run[i].done); l.classList.toggle('now', i === shown); });
      dots.setAttribute('aria-label', words); count.textContent = words;
      main.textContent = `Next label${keys}`; main.hidden = false;
      label.textContent = `${delivery.items[shown].name.replace(/^the (.)/, (_, c) => c.toUpperCase())}: ${delivery.label(shown)}`;
    },
  };
}
