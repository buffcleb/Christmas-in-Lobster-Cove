// Pure check, no browser: the groundwork for a later adventure keeps its
// books right, and the preferences survive a visit. Run with: npm run check
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdventureKit } from '../js/adventure/kit.js';
import { createInteractions } from '../js/interact/registry.js';
import { createPrefs } from '../js/experience/prefs.js';

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };

test('quests, inventory and saving', () => {
  const store = memory(), quest = { id: 'q', steps: [{ id: 'find', needs: (k) => k.inventory.count('bell') > 0 }, { id: 'bring' }] };
  const a = createAdventureKit({ store }), heard = [];
  a.bus.on('quest', (e) => heard.push(e.step));
  a.quests.add(quest);
  assert.equal(a.quests.advance('q'), false);
  a.inventory.add('bell', 2);
  assert.equal(a.quests.advance('q'), true);
  assert.equal(a.inventory.take('bell', 3), false);
  a.flag.set('met', true); a.save();
  const b = createAdventureKit({ store });
  b.quests.add(quest);
  assert.equal(b.load(), true);
  assert.equal(b.quests.step('q').id, 'bring');
  assert.equal(b.inventory.count('bell'), 2);
  assert.equal(b.flag.get('met'), true);
  assert.equal(b.quests.advance('q'), true);
  assert.equal(b.quests.finished('q'), true);
  assert.deepEqual(heard, ['find']);
});

test('things to do: the nearest in front, not behind', () => {
  const said = [], i = createInteractions({ onPrompt: (p) => said.push(p) });
  let used = 0;
  i.add({ id: 'a', x: 0, z: -1, prompt: 'ahead', use: () => used++ });
  i.add({ id: 'b', x: 0, z: 0.9, prompt: 'behind' });
  i.update({ x: 0, z: 0, yaw: 0 }); i.use();
  i.update({ x: 0, z: 0, yaw: Math.PI });
  i.update({ x: 9, z: 9, yaw: 0 }); i.use();
  assert.deepEqual(said, ['ahead', 'behind', null]);
  assert.equal(used, 1);
});

test('preferences are kept, spoilt ones ignored', () => {
  const store = memory();
  createPrefs(store).set('lookSpeed', 1.7);
  assert.equal(createPrefs(store).get('lookSpeed'), 1.7);
  store.setItem('lobster-town-visit', '{"lookSpeed":"fast","drift":false');
  assert.equal(createPrefs(store).get('lookSpeed'), 1);
});
