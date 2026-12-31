// westLane.js: the packed-snow lane
// that serves the three new west houses, two split-rail fences lining its
// field side, and a handful of common spruces. Built in the mainStreet.js
// language — a packed-snow slab a step brighter than the field (the lane runs
// in the houses' moon shadow, so the lamps' rig pools are NOT enough: the
// slab itself has to read), half-cylinder snowbanks, weathered split-rail
// with snow on the top rail — merged to four draw calls, no new lights, no
// new glow zone, no rig: the house lamps already pool on the porch steps the
// lane's spurs lead to. r14: fence A shortened out of houseW's footprint and
// three ray-tested lane-edge lamps added (two more draw calls, material glow
// only — still no new lights).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { painted } from './heroHouse.js';
import { snowBank } from './snowShapes.js';

// lane centre-line z 8.0, slab z 6.8..9.2 (r9 job 1: GR stepped 3 m back to
// z 0.1..6.3, so the lane now runs between GR's back wall and CW's porch at
// z 10.6; 0.5 m clear of GR, 1.4 m clear of the porch), x −3.2 (Main Street's
// west bank toe) to −25.8 (past CW's west end, fading into the common's field).
const LANE = { x0: -25.8, x1: -3.2, zc: 8.0, hw: 1.2 };

export function buildWestLane(scene) {
  const g = new THREE.Group();
  g.name = 'westLane';

  // job 3: the slab used to be a shade DARKER than the field (0xc7d2e6 vs
  // 0xc9d6ea), so from the postcard the lane read as a dark gap; packed snow
  // lit by the moon reads a step BRIGHTER than the field, like Main Street's.
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xd8e2f3, roughness: 0.78 });
  pathMat.name = 'packed';
  const bankMat = new THREE.MeshStandardMaterial({ color: 0xe6edf9, roughness: 0.6 });
  const woodMat = painted(0x4a4038, 0.92); // weathered split-rail grey-brown

  // ---- packed-snow slab + the two porch spurs (one mesh) -------------------
  const len = LANE.x1 - LANE.x0;
  const pathParts = [];
  // the edges run out flat into the snow: an upright edge drew a dark line
  const flat = (w, d) => {
    const g = new THREE.BoxGeometry(w, 0.06, d), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setXYZ(i, p.getX(i) * (1 + 0.8 / w), -0.03, p.getZ(i) * (1 + 0.8 / d));
    g.computeVertexNormals();
    return g;
  };
  const slab = flat(len, LANE.hw * 2);
  slab.translate((LANE.x0 + LANE.x1) / 2, 0.03, LANE.zc);
  pathParts.push(slab);
  // spurs: lane south edge (z 9.2) to each porch step — CW cx −22.7 (r12:
  // 1 m west; step z ~10.5), GM cx −15.1 (r9: 4 m back, r12: 1 m further
  // west; porch z 13.8..15.2, step z ~13.6), both 1.2 m wide
  const spurs = [[-22.7, 1.3, 9.85], [-15.1, 4.4, 11.4]];
  for (const [sx, sz, szc] of spurs) {
    const spur = flat(1.2, sz);
    spur.translate(sx, 0.03, szc);
    pathParts.push(spur);
  }
  const path = new THREE.Mesh(mergeGeometries(pathParts, false), pathMat);
  path.receiveShadow = true;
  g.add(path);

  // ---- snowbank along the lane's field side -------------------------------
  // ploughed bank (snowShapes snowBank) turned a quarter turn: axis along x,
  // lumpy crown, ends melting out on their own taper. z centre 6.7 so its toe
  // (6.2) laps GR's back wall base by 10 cm (snow banked against the house)
  // and clears fence B.
  // open at x -17, where the path from the quay comes through the gate
  const bankGeo = mergeGeometries([[LANE.x0, -18], [-16.1, LANE.x1]].map(([a, b], i) =>
    snowBank(b - a, 1.0, 0.5, 7 + i).rotateY(Math.PI / 2).translate((a + b) / 2, 0.02, 6.7)));
  const bank = new THREE.Mesh(bankGeo, bankMat);
  bank.castShadow = bank.receiveShadow = true;
  g.add(bank);

  // ---- two split-rail fence sections on the field side (z 4.55) -----------
  // A: x −14.3..−16.6 (r14: shortened — houseW's measured footprint
  // x −13.73..−4.67 z −0.06..8.74 swallowed A's east half; the east end now
  // clears the west roof edge by 0.53 m, post face included), B: x −17.4..−21.9
  // (r9: shortened — GR's new footprint x −29.5..−22.3 z 0.1..6.3 swallowed
  // B's west half). The gate between them is 1.8 m wide. Posts every
  // ~1.2–1.5 m, two rails, snow on the top rail.
  const woodParts = [];
  const snowParts = [];
  const sections = [[-16.1, -14.3], [-21.9, -17.9]];
  for (const [xa, xb] of sections) {
    const slen = xb - xa;
    const posts = slen > 3 ? 6 : 3; // B keeps its 6; the short A gets 3
    for (let i = 0; i < posts; i++) {
      const px = xa + (slen * i) / (posts - 1);
      const post = new THREE.BoxGeometry(0.09, 0.95, 0.09);
      post.translate(px, 0.475, 4.55);
      woodParts.push(post);
    }
    for (const ry of [0.32, 0.68]) {
      const rail = new THREE.BoxGeometry(slen, 0.14, 0.05);
      rail.translate((xa + xb) / 2, ry, 4.55);
      woodParts.push(rail);
    }
    const cap = new THREE.BoxGeometry(slen, 0.05, 0.07);
    cap.translate((xa + xb) / 2, 0.775, 4.55);
    snowParts.push(cap);
  }
  const fence = new THREE.Mesh(mergeGeometries(woodParts, false), woodMat);
  fence.castShadow = fence.receiveShadow = true;
  g.add(fence);

  // ---- three lane-edge lamps (r14 job 4) ------------------------------------
  // Main Street style (painted pole, box head, cap) but material glow only —
  // no PointLights, no rig slot. Spots ray-tested against every scene AABB
  // from the three postcard poses (e 0 / 0.5 / 1): those are the only
  // lane-edge spots with a clear sight line at ALL poses — the harbour boat
  // blocks the west end at shot start, houseW blocks the middle, and the
  // lane's own snowbank (z 6.2..7.2) rules out the north edge west of x −14.
  // Merged to TWO draw calls: painted pole+cap mesh, then one vertex-coloured
  // basic mesh carrying the warm heads.
  const lampPoleMat = painted(0x2a2e34, 0.8);
  const lampGlowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const tint = (geo, hex, alpha = 1) => {
    const c = new THREE.Color(hex);
    const n = geo.attributes.position.count;
    const arr = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      arr[i * 4] = c.r; arr[i * 4 + 1] = c.g; arr[i * 4 + 2] = c.b; arr[i * 4 + 3] = alpha;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 4));
    return geo;
  };
  const LAMPS = [[-16, 5.95], [-17, 9.55], [-4, 9.55]];
  const poleParts = [], glowParts = [];
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.09, 2.7, 8);
  const headGeo = new THREE.BoxGeometry(0.16, 0.22, 0.16);
  const capGeo = new THREE.BoxGeometry(0.24, 0.05, 0.24);
  for (const [lx, lz] of LAMPS) {
    const pole = poleGeo.clone(); pole.translate(lx, 1.35, lz); poleParts.push(pole);
    const cap = capGeo.clone(); cap.translate(lx, 2.94, lz); poleParts.push(cap);
    const head = headGeo.clone(); head.translate(lx, 2.8, lz);
    glowParts.push(tint(head, 0xffd9a0));
  }
  const lampPoles = new THREE.Mesh(mergeGeometries(poleParts, false), lampPoleMat);
  lampPoles.castShadow = true;
  g.add(lampPoles);
  const lampGlow = new THREE.Mesh(mergeGeometries(glowParts, false), lampGlowMat);
  g.add(lampGlow);

  scene.add(g);
  return { group: g };
}
