// ui/menu.js — the choice of five ways to visit, and the few options of the
// one that is on. Knows the preferences and the manager, not the village.
import { SHOT_NAMES } from '../camera.js';
import { SPOTS } from '../relax/spots.js';

const NAMES = { show: 'Christmas Light Show', explore: 'Explore the Village', relax: 'Relax and Enjoy', adventure: 'Christmas Adventure', houses: 'Visit the Houses' };
const VIEWS = { auto: 'Follows the music', free: 'Free, drag to move', postcard: 'Village from the harbor', row: 'Along the houses', coast: 'Promenade', lighthouse: 'Lighthouse', hero: 'The gold house', street: 'Main Street', dock: 'Town wharf' };
// which options, for which way of visiting: key, words, kind, more
const OPTIONS = [
  ['view', 'Camera', 'list', Object.entries(VIEWS).filter(([k]) => k === 'auto' || k === 'free' || SHOT_NAMES.includes(k)), 'show'],
  ['spot', 'View', 'list', SPOTS.map((s) => [s.id, s.name]), 'relax'],
  ['drift', 'Slow camera movement', 'tick', null, 'relax'],
  ['cycle', 'Change the view by itself', 'tick', null, 'relax'],
  ['steady', 'Steady, soft lights', 'tick', null, 'relax'],
  ['lookSpeed', 'Look speed', 'slide', [0.3, 2.5], 'explore adventure houses'],
  ['headMove', 'Head movement', 'tick', null, 'explore adventure houses'],
  ['music', 'Music', 'slide', [0, 1], null],
  ['sounds', 'Waves and wind', 'slide', [0, 1], null],
];

export function createMenu({ experience, prefs, onHide, onFullscreen, onHuntAgain, onParcelsBack }) {
  const nav = document.getElementById('modes'), box = document.getElementById('options');
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const buttons = {}, rows = [], fields = {};
  for (const id of experience.shown) {
    buttons[id] = el('button', { type: 'button', textContent: NAMES[id] });
    buttons[id].addEventListener('click', (ev) => { if (ev.detail) ev.currentTarget.blur(); open(false); experience.go(id); });
    nav.append(buttons[id]);
  }
  const more = el('button', { type: 'button', id: 'optionsBtn', textContent: 'Options' });
  more.setAttribute('aria-expanded', 'false'); more.setAttribute('aria-controls', 'options');
  more.addEventListener('click', () => open(box.hidden));
  nav.append(more);

  for (const [key, words, kind, range, mode] of OPTIONS) {
    let field;
    if (kind === 'list') field = el('select', {}, ...range.map(([value, text]) => el('option', { value, textContent: text })));
    else if (kind === 'tick') field = el('input', { type: 'checkbox' });
    else field = el('input', { type: 'range', min: range[0], max: range[1], step: 0.05 });
    const read = () => (kind === 'tick' ? field.checked : kind === 'slide' ? Number(field.value) : field.value);
    field.addEventListener(kind === 'slide' ? 'input' : 'change', () => prefs.set(key, read()));
    fields[key] = (v) => { if (kind === 'tick') field.checked = v; else field.value = v; };
    const row = el('label', {}, el('span', { textContent: words }), field);
    rows.push([row, mode]); box.append(row);
  }
  const act = (text, fn) => { const b = el('button', { type: 'button', className: 'hudBtn', textContent: text }); b.addEventListener('click', () => { open(false); fn(); }); return b; };
  const again = el('div', { className: 'row' }, act('Hide the ornaments again', onHuntAgain));
  const back = el('div', { className: 'row' }, act('Put the parcels back', onParcelsBack));
  rows.push([again, 'adventure'], [back, 'explore']); box.append(again, back);
  box.append(el('div', { className: 'row' }, act('Hide everything (H)', onHide), act('Full screen (F)', onFullscreen)));

  function sync() { for (const k of Object.keys(fields)) fields[k](prefs.get(k)); }
  function open(on) {
    if (on) sync();
    box.hidden = !on; more.setAttribute('aria-expanded', String(on));
  }
  prefs.onChange(() => { if (!box.hidden) sync(); });
  experience.onChange((name) => {
    document.body.dataset.mode = name;
    for (const id of Object.keys(buttons)) buttons[id].setAttribute('aria-pressed', String(id === name));
    for (const [row, mode] of rows) row.hidden = Boolean(mode) && !mode.split(' ').includes(name);
  });
  // a click beside it, or Escape, closes the options
  window.addEventListener('pointerdown', (ev) => { if (!box.hidden && !box.contains(ev.target) && !nav.contains(ev.target)) open(false); });
  window.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !box.hidden) { open(false); more.focus(); } });
  // a mouse click leaves the button, so Space is the song's again
  nav.addEventListener('click', (ev) => { if (ev.detail) document.activeElement.blur(); });
  // keys the menu needs itself: all in the options but H and F, on the buttons only the two that press them
  const owns = (ev) => (box.contains(ev.target) && !['h', 'H', 'f', 'F'].includes(ev.key))
    || (nav.contains(ev.target) && (ev.key === ' ' || ev.key === 'Enter'));
  return { open, get opened() { return !box.hidden; }, owns };
}
