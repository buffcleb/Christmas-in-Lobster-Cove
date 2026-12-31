// people/figure.js — one bundled-up townsfolk, built from primitives with
// baked vertex colours. Local frame: feet at y 0, facing −z. Adult height
// h (1.7 default; children 1.1–1.3), coat tapers at the waist and flares at
// the hem, separate legs + boots, arms + mittens, scarf. The head (shape +
// face + hair + hat + neck) comes from head.js. split=true keeps legs/arms
// separate (pivot at hip/shoulder) for the walkers; split=false merges the
// body into one geometry and returns the head as its own geometry.
import * as THREE from 'three';
import { colorize, bake, merge, plaidBands, densifyProfile, COATS, COAT_W, coatProfile } from './defs.js';
import { buildHead } from './head.js';
import { armGeo, walkerArm } from './arms.js';
import { bootGeo } from './boots.js';
import { lantern } from './props.js';
import { applyFolds, coatDetails, scarfFringe } from './details.js';

export function buildPerson(o, split = false) {
  const s = o.h / 1.7;            // height scale
  const b = o.build;              // build scale (radii)
  const kid = o.h < 1.4;          // children: bigger heads, shorter legs
  const R = (r) => r * b * COAT_W * s; // radius helper (winter-coat width)
  const coatHex = COATS[o.coat];

  // ---- coat: lathe over the shared profile, tapered waist, flared hem ----
  const profile = coatProfile(o.coat, R, s);
  const prof = o.coat === 'plaid' ? densifyProfile(profile, 0.15) : profile;
  // 36 segments around (round 18: the folds need the resolution); plaid keeps
  // 12 checks around with three segments per check. Below the waist the folds
  // displace the radius, then the coat is scaled broader sideways / narrow
  // front-to-back, and the surface details sit on it via coatPoint.
  const coat = new THREE.LatheGeometry(prof, 36);
  applyFolds(coat, profile[0].y, 0.98 * s);
  coat.scale(1.06, 1, 0.76);
  // round 19 step 1: walkers only — below the waist the coat deepens
  // front-to-back from 0.76 at the waist to dHem at the hem in a straight
  // line so the stride cannot poke the trouser legs through; standers 0.76
  const dHem = split ? 1.0 : 0.76;
  if (dHem > 0.76) {
    const p = coat.attributes.position, top = 0.98 * s, hem = profile[0].y;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < top) p.setZ(i, p.getZ(i) * (0.76 + (dHem - 0.76) * (top - y) / (top - hem)) / 0.76);
    }
  }
  const bodyParts = [o.coat === 'plaid' ? plaidBands(coat, prof.length - 1, 3) : colorize(coat, coatHex),
    ...coatDetails(o, profile, R, s, coatHex, dHem)];

  // ---- scarf: two wrapped metre loops under the jaw + two flat ends ----
  for (const [y, tilt] of [[1.43 * s, 0], [1.455 * s, 0.16]]) {
    const ring = new THREE.TorusGeometry(0.088 * s, 0.034 * s, 12, 20);
    bodyParts.push(colorize(bake(ring, [0, y, 0], [Math.PI / 2 + tilt, 0, 0.08]), o.scarf));
  }
  // flat ends on the coat front: the front lies at −0.76 × the lathe radius,
  // so tilt the ends to that slope with 0.004 of clearance
  const frontZ = (y) => {
    for (let k = 0; k < profile.length - 1; k++) {
      const a = profile[k], c = profile[k + 1];
      if (y >= a.y && y <= c.y) return -0.76 * (a.x + (c.x - a.x) * (y - a.y) / (c.y - a.y));
    }
    return -0.76 * profile[profile.length - 1].x;
  };
  const yTop = 1.42 * s, yBot = 1.18 * s;
  // both ends sit 0.004 clear of the modelled coat front (+0.009 half thickness);
  // the top one still overlaps the scarf ring tube (front ≈ −0.122)
  const zTop = frontZ(yTop) - 0.013, zBot = frontZ(yBot) - 0.013;
  const tiltE = Math.atan2(zTop - zBot, yTop - yBot);
  for (const sx of [-0.03, 0.03]) {
    const end = new THREE.BoxGeometry(0.075 * s, 0.24 * s, 0.018 * s);
    end.rotateX(tiltE);
    bodyParts.push(colorize(bake(end, [sx * s, (yTop + yBot) / 2, (zTop + zBot) / 2]), o.scarf));
  }
  // fringe hangs from the tilted ends' bottom faces (centre at yBotFace, zBot)
  const yBotFace = (yTop + yBot) / 2 - 0.12 * s * Math.cos(tiltE);
  for (const g of scarfFringe(s, zBot, yBotFace)) bodyParts.push(colorize(g, o.scarf));

  // ---- arms + mittens: shoulder→elbow→forearm per pose (arms.js) ----
  const plaid = o.coat === 'plaid';
  const armFor = (sx, pose) => armGeo(sx, pose, R, s, coatHex, plaid, o);

  // ---- legs + boots (statics): sturdier than before; children's legs are
  // shorter for their height ----
  const legGeo = (sx) => {
    const len = (kid ? 0.40 : 0.52) * s;
    return [
      colorize(bake(new THREE.CylinderGeometry(R(0.078), R(0.074), len, 12),
        [sx * R(0.095), 0.10 * s + len / 2, 0]), o.pants),
      bootGeo(sx, R, s, o),
    ];
  };

  // ---- head: the merged sculpted head (shape + face + hair + hat + neck),
  // origin at head centre; children ride ×1.12 inside buildHead ----
  const headY = 1.573 * s;
  const headGeo = buildHead(o);
  const hs = s * (kid ? 1 : 1.08); // buildHead works in adult metres
  headGeo.scale(hs, hs, hs);

  const meta = { s, b, headY, hipY: 0.86 * s, shoulderY: 1.32 * s };

  if (!split) {
    // 'raise' lifts one hand mid-talk (right); 'shoulder' reaches to the
    // child's side (left); every other pose uses both arms
    const POSE = { book: 'hold', lantern: 'hold', crouch: 'down' };
    const poseFor = (sx) => {
      let p = o.pose;
      if ((p === 'raise' && sx < 0) || (p === 'shoulder' && sx > 0)) p = 'down';
      return POSE[p] || p;
    };
    const arms = [...armFor(-1, poseFor(-1)), ...armFor(1, poseFor(1))];
    const props = o.pose === 'book'
      ? [colorize(bake(new THREE.BoxGeometry(R(0.17), 0.05 * s, R(0.23)), [0, 1.06 * s, -R(0.24)]), 0x3a2a20),
         colorize(bake(new THREE.BoxGeometry(R(0.15), 0.025 * s, R(0.20)), [0, 1.095 * s, -R(0.24)]), 0xe8e0cc)]
      : o.pose === 'lantern'
        ? lantern(R, s)
        : [];
    const body = merge([...bodyParts, ...arms, ...legGeo(-1), ...legGeo(1), ...props]);
    if (o.pose === 'crouch') { // squatting at the snowman: squashed torso,
      body.scale(1.10, 0.72, 1.10); // lower head, same hat on top
      meta.headY *= 0.72;
    }
    return { body, head: headGeo, meta };
  }

  // split: walker pieces — thigh pivots at the hip, shin at the knee, and the
  // boot rides the ankle level (yaw only) so its sole stays flat on the ground;
  // head + hat ride the body
  const legParts = () => ({
    // thigh: hip 0.86·s down to the knee at 0.47·s, pivot at the hip
    thigh: colorize(bake(new THREE.CylinderGeometry(R(0.078), R(0.076), 0.39 * s, 12),
      [0, 0.665 * s - meta.hipY, 0]), o.pants),
    // shin: knee 0.47·s down to the ankle at 0.20·s, pivot at the knee
    shin: colorize(bake(new THREE.CylinderGeometry(R(0.076), R(0.074), 0.27 * s, 12),
      [0, 0.335 * s - 0.47 * s, 0]), o.pants),
    knee: colorize(bake(new THREE.SphereGeometry(R(0.078), 12, 9), [0, 0, 0]), o.pants),
    // boot: ankle (shaft top, 0.20·s above the sole) at the instance origin
    boot: (() => { const g = bootGeo(0, R, s, o); g.translate(0, -0.20 * s, 0); return g; })(),
  });
  const arm = (sx) => walkerArm(sx, R, s, coatHex, plaid, o, meta.shoulderY);
  // the head rides the body: lift it from the head-centre origin up to the
  // neck before merging (it used to lie between the feet)
  if (split) headGeo.translate(0, meta.headY, 0);
  const body = merge([...bodyParts, headGeo]);
  return { body, ...legParts(), armL: arm(-1), armR: arm(1), meta };
}

