// The lobster boats. Shape in boat/hull.js, wheelhouse and gear in
// boat/wheelhouse.js and boat/rig.js; harbor/kit.js folds it all into one
// mesh per material. No PointLights: lamps are emissive fakes, and the bulb
// strings live in the light show's boat zones (boatLights.js) and ride the
// hull every frame. Local frame: waterline y 0, bow -z, stern +z, starboard +x.
import * as THREE from 'three';
import { WATER_Y, waveHeight } from './water/waves.js';
import { snowNoise } from './snowShapes.js';
import { createKit, snowField } from './harbor/kit.js';
import { netMaterial } from './harbor/net.js';
import { BOW, DECK, STERN, WALL, band, deck, hullShell, inside, lining, rail, sheer, shell, transom } from './boat/hull.js';
import { HOUSE, wheelhouse } from './boat/wheelhouse.js';
import { MAST_TOP, rigging } from './boat/rig.js';

function nameBoardTexture(name, port) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 144;
  const g = c.getContext('2d');
  g.fillStyle = '#152238'; g.fillRect(0, 0, 512, 144);
  g.strokeStyle = '#c8b98a'; g.lineWidth = 5; g.strokeRect(9, 9, 494, 126);
  g.fillStyle = '#e8e2d0';
  g.font = 'bold 52px Georgia, serif'; g.textAlign = 'center';
  g.fillText(name, 256, 70);
  g.font = '30px Georgia, serif'; g.fillStyle = '#b9c4d6';
  g.fillText(port, 256, 116);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// opts: { name, port, hull, trim, cabin, deck, scale, hauler, traps, colours, seed }
export function buildLobsterBoat(opts) {
  const {
    name = 'KATHLEEN ROSE', port = 'GULL HAVEN',
    hull = 0x8a2318, trim = 0x1e3a2c, cabin = 0xe9e4d6, deck: wood = 0x7d5f3a,
    scale = 1, hauler = true, traps = 0x5b6a3a, colours = [0xd8d2c0, 0xc8501e], seed = 1,
  } = opts;
  const group = new THREE.Group(), kit = createKit();
  group.name = `boat:${name}`;

  // ---- hull: shell, white boot stripe, thickness, gunwale, rub rail ----
  const white = 0xffffff, bulwark = 0x9a9a8c;
  kit.add('hull', hullShell(), white);
  kit.add('hull', transom(), white);
  const plankTop = (z) => sheer(z) - 0.02;
  for (const s of [-1, 1]) {
    kit.add('paint', band(STERN, BOW, () => 0.15, () => 0.26, 0.012, s, 34), 0xd9d5c8);
    kit.add('paint', lining(s), bulwark);
    kit.add('paint', rail(0.035, WALL + 0.07, -0.01, 0.045, s), trim);
    kit.add('paint', rail(0.055, 0.0, -0.2, -0.13, s), trim);
    kit.add('board', band(-1.8, -3.0, (z) => plankTop(z) - 0.56, (z) => plankTop(z) - 0.24, 0.03, s, 8), white);
  }
  const aft = new THREE.BoxGeometry(2 * shell(STERN, sheer(STERN))[0] + 0.06, 0.055, 0.2);
  kit.add('paint', aft, trim, 0, sheer(STERN) + 0.0175, STERN - 0.07);
  kit.add('paint', new THREE.BoxGeometry(2 * inside(STERN), sheer(STERN) - DECK, 0.04), bulwark, 0, (sheer(STERN) + DECK) / 2, STERN - 0.05);
  kit.add('paint', new THREE.BoxGeometry(0.07, 1.42, 0.09), trim, 0, 0.76, BOW + 0.03, -0.16);
  kit.add('board', new THREE.PlaneGeometry(1.45, 0.41), white, 0, 0.55, STERN + 0.02);

  // ---- decks: the working deck, the closed foredeck with its hatch ----
  const fore = HOUSE.z - HOUSE.d / 2 - 0.02;
  kit.add('deck', deck(STERN - 0.05, fore - 0.05, DECK), wood);
  kit.add('deck', deck(fore, BOW + 0.12, (z) => sheer(z) - 0.09, 0.05), wood);
  kit.add('paint', new THREE.BoxGeometry(2 * inside(fore, DECK + 0.06), 0.46, 0.05), cabin, 0, sheer(fore) - 0.32, fore + 0.01);
  kit.add('paint', new THREE.BoxGeometry(0.5, 0.09, 0.44), cabin, 0, sheer(-3.5) - 0.01, -3.45, 0.06);

  wheelhouse(kit, { cabin, trim });
  rigging(kit, { hasHauler: hauler, trapHex: traps, colours, seed });

  // ---- snow the crew has not shovelled: along the bulwarks, round the gear, on the bow ----
  const n = (x, z) => snowNoise(x * 1.7 + seed * 9.1, z * 1.7 + seed * 3.7);
  kit.add('snow', snowField(0, (z) => inside(z, DECK + 0.05) + 0.02, -0.9, STERN - 0.1, 0.13, (x, z) => {
    const edge = Math.max(0, inside(z, DECK + 0.05) - Math.abs(x));
    return 0.24 * n(x, z) + 0.09 * snowNoise(6.1 * x, 6.1 * z) - 0.17 + 0.13 * Math.exp(-edge * 4.5) - 0.12 * Math.exp(-((x / 0.5) ** 2));
  }), white, 0, DECK + 0.02);
  const bowTop = (z) => sheer(z) - 0.06;
  kit.add('snow', snowField(0, (z) => inside(z, bowTop(z)) + 0.02, BOW + 0.2, fore - 0.02, 0.1, (x, z) =>
    0.10 * n(x, z) + 0.06 * snowNoise(6.1 * x, 6.1 * z) + 0.05 * Math.exp(-(((z - fore) / 0.3) ** 2)) + (bowTop(z) - bowTop(-4))), white, 0, bowTop(-4));

  // ---- one mesh per material ----
  // A low emissive in the hull's own colour keeps the paint legible at night.
  const hullMat = new THREE.MeshStandardMaterial({ color: hull, emissive: hull, emissiveIntensity: 0.42, roughness: 0.62 });
  const lamp = () => new THREE.MeshBasicMaterial({ vertexColors: true });
  const vc = (rough) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough });
  const names = nameBoardTexture(name, port);
  const mats = {
    hull: hullMat, paint: vc(0.72), deck: vc(0.88), cabin: lamp(), glow: lamp(), net: netMaterial(),
    glass: new THREE.MeshStandardMaterial({ color: 0x1a2836, roughness: 0.08, transparent: true, opacity: 0.22, depthWrite: false }),
    snow: new THREE.MeshStandardMaterial({ color: 0xdfe9f7, roughness: 0.92 }),
    board: new THREE.MeshStandardMaterial({ map: names, emissive: 0xffffff, emissiveMap: names, emissiveIntensity: 0.18, roughness: 0.8 }),
  };
  hullMat.name = 'hull'; mats.paint.name = 'boatPaint'; mats.deck.name = 'boatDeck'; mats.snow.name = 'boatSnow';
  kit.build(group, mats, name);

  // ---- standing rigging ----
  const top = new THREE.Vector3(...MAST_TOP), roof = HOUSE.roof + 0.1, lines = [];
  for (const [x, y, z] of [[0, sheer(-4.6) + 0.05, -4.6], [0, 1.05, 4.5], [-0.95, roof, -1.1], [0.95, roof, -1.1]]) lines.push(...top.toArray(), x, y, z);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  group.add(new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0x39404c, transparent: true, opacity: 0.85 })));

  group.scale.setScalar(scale);
  group.position.y = WATER_Y;
  group.rotation.order = 'YXZ'; // heading first, so pitch and roll are the hull's own

  let home = null; // where her moorings hold her: x, z, heading
  return {
    group, scale,
    // She rides the same waves the water shows (water/waves.js): their height
    // under bow, stern and both sides sets bob, pitch and roll. give: how far
    // her lines let her range from her place { x, z, turn } — see mooring.js.
    update(t, rollScale = 1, give = null) {
      home ??= [group.position.x, group.position.z, group.rotation.y];
      if (give) {
        group.position.x = home[0] + give.x; group.position.z = home[1] + give.z; group.rotation.y = home[2] + give.turn;
      }
      const { x, z } = group.position, c = Math.cos(group.rotation.y), s = Math.sin(group.rotation.y);
      const at = (side, along) => waveHeight(x + side * c + along * s, z - side * s + along * c, t);
      const L = 3.2 * scale, B = 1.3 * scale;
      const bow = at(0, -L), stern = at(0, L), left = at(-B, 0), right = at(B, 0);
      group.position.y = WATER_Y + (bow + stern + left + right) / 4;
      group.rotation.x = (bow - stern) / (2 * L);
      // roll grows with the score's bass (round 28): rollScale 1 = free sway, up to 2
      group.rotation.z = (right - left) / (2 * B) * 0.8 * rollScale;
    },
  };
}
