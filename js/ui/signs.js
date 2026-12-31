// ui/signs.js — the few words that come and go in the picture: a short
// introduction the first time, the name of a place, what E would do here, and
// the ring under a thumb.
const COARSE = () => window.matchMedia('(pointer: coarse)').matches;
const GUIDES = {
  explore: () => (COARSE() ? 'Left thumb walks, right thumb looks around. Tap for the menu. By the shops are parcels to deliver, near the truck snowballs to throw.'
    : 'Walk with W A S D or the arrow keys, look with the mouse. Shift walks faster, Esc frees the pointer. By the shops are parcels to deliver, near the truck snowballs to throw.'),
  adventure: () => (COARSE() ? 'The wind took twelve ornaments off the trap tree. Walk with the left thumb, look with the right, and bring them home.'
    : 'The wind took twelve ornaments off the trap tree on the wharf. Walk with W A S D, look with the mouse, take them with E. G gives a clue.'),
  houses: () => (COARSE() ? 'Tonight ten doors stand open. Walk up to one and tap the words, or let the button take you to the next.'
    : 'Tonight ten doors stand open: eight houses, the church and the lighthouse. Walk up and press E, or let G take you to the next door.'),
  relax: () => (COARSE() ? 'Sit back. Options has other views, softer lights and the sound of the waves.'
    : 'Sit back. The arrow keys change the view, H hides everything. Options has softer lights and more.'),
};

export function createSigns({ prefs, onPrompt }) {
  const $ = (id) => document.getElementById(id);
  const guide = $('guide'), text = guide.querySelector('span'), place = $('place'), prompt = $('prompt'), ring = $('stick'), thumb = ring.firstElementChild;
  let guideFor = null, guideTimer = 0, placeTimer = 0;

  function endGuide(read) {
    clearTimeout(guideTimer);
    if (read && guideFor) prefs.set('seen', [...new Set([...prefs.get('seen').split(' '), guideFor])].join(' ').trim());
    guide.hidden = true; guideFor = null;
  }
  guide.querySelector('button').addEventListener('click', () => endGuide(true));
  prompt.addEventListener('click', onPrompt);
  return {
    introduce(mode) {
      endGuide(false);
      if (!GUIDES[mode] || prefs.get('seen').split(' ').includes(mode)) return;
      guideFor = mode; text.textContent = GUIDES[mode](); guide.hidden = false;
      guide.querySelector('button').hidden = mode !== 'relax' && !COARSE(); // the mouse is busy looking: it goes by itself
      guideTimer = setTimeout(() => endGuide(true), 14000);
    },
    // a sentence that comes and goes by itself
    tell(words, ms = 6000) {
      endGuide(true);
      if (!words) return;
      text.textContent = words; guide.hidden = false; guide.querySelector('button').hidden = true;
      guideTimer = setTimeout(() => endGuide(false), ms);
    },
    place(name) {
      clearTimeout(placeTimer);
      if (!name) { place.classList.remove('on'); return; }
      place.textContent = name; place.classList.add('on');
      placeTimer = setTimeout(() => place.classList.remove('on'), 3200);
    },
    prompt(words) { prompt.hidden = !words; prompt.textContent = words ? (COARSE() ? words : `E  ${words}`) : ''; },
    stick(s) {
      ring.hidden = !s;
      if (!s) return;
      ring.style.left = `${s.x}px`; ring.style.top = `${s.y}px`;
      thumb.style.transform = `translate(${s.dx * 40}px, ${s.dy * 40}px)`;
    },
  };
}
