// rooms.js — a room with real depth behind every lit pane, worked out in the
// window's own shader: the view ray enters a box behind the glass and lands
// on a wall, the floor or the ceiling, passing curtains, furniture and a
// candle on the way. No extra geometry, no lights. surfaces.js compiles it
// only at detail 1 and 2; at quality low the canvas drawing stays.
// Each pane carries aRoom = (width, height, seed, level): level is how bright
// the room is (0.3 a candle only .. 1 everybody home; 2 the church).
import * as THREE from 'three';

// give a pane its room; UVs become 0..1 across the pane, whatever the shape
export function room(geo, w, h, seed, level = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeBoundingBox();
  const { min } = g.boundingBox, p = g.attributes.position, uv = g.attributes.uv;
  const a = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    uv.setXY(i, (p.getX(i) - min.x) / w, (p.getY(i) - min.y) / h);
    a.set([w, h, seed, level], i * 4);
  }
  g.setAttribute('aRoom', new THREE.BufferAttribute(a, 4));
  return g;
}

export const roomClock = { value: 0 }; // seconds, for the people inside
const ROOM = /* glsl */`
uniform float uRoomT;
varying vec4 vRoom; varying vec2 vPane; varying vec3 vRoomP, vRoomN;
float rHash(float n) { return fract(sin(n * 91.345 + 4.7) * 47453.5453); }
float box2(vec2 p, vec2 c, vec2 s) { vec2 q = abs(p - c) - s; return max(q.x, q.y); }
vec3 roomLight() {
  float w = vRoom.x, h = vRoom.y, k = vRoom.z, lev = vRoom.w;
  float r1 = rHash(k), r2 = rHash(k + 1.3), r3 = rHash(k + 2.6), r4 = rHash(k + 3.9);
  bool hall = lev > 1.5;
  vec3 N = normalize(vRoomN), R = normalize(cross(vec3(0.0, 1.0, 0.0), N));
  vec3 V = normalize(vRoomP - cameraPosition);
  // old glass: every pane bends the view a little
  vec2 wave = 0.004 * vec2(sin(vPane.y * 23.0 + k * 9.0), sin(vPane.x * 17.0 + k * 5.0));
  vec3 d = vec3(dot(V, R) + wave.x, V.y + wave.y, max(-dot(V, N), 0.08)); // z goes into the room
  vec2 o = vec2((vPane.x - 0.5) * w, (vPane.y - 0.5) * h);
  float px = max(length(dFdx(o)), length(dFdy(o))) + 0.002;
  // the box: floor below the sill, ceiling above the head, one wall nearer than the other
  float lo = -0.5 * h - (hall ? 1.6 : 0.75), hi = 0.5 * h + (hall ? 2.0 : 0.32);
  float xa = -0.9 - 1.3 * r1, xb = 0.9 + 1.3 * r2, D = hall ? 5.0 : 2.1 + 1.2 * r3;
  float tx = (d.x > 0.0 ? xb - o.x : xa - o.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x);
  float ty = (d.y > 0.0 ? hi - o.y : lo - o.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y);
  float tz = D / d.z, t = min(tx, min(ty, tz));
  vec3 p = vec3(o, 0.0) + d * t;
  vec3 warm = mix(vec3(1.0, 0.48, 0.15), vec3(1.0, 0.66, 0.34), r4);
  vec3 paint = r3 < 0.33 ? vec3(0.80, 0.70, 0.52) : r3 < 0.66 ? vec3(0.58, 0.68, 0.60) : vec3(0.82, 0.58, 0.46);
  if (hall) { warm = vec3(1.0, 0.76, 0.48); paint = vec3(0.95, 0.92, 0.86); }
  vec3 lamp = hall ? vec3(0.0, hi - 1.2, 2.4) : vec3(mix(xa, xb, 0.25 + 0.5 * r2), 0.1 + 0.3 * r1, D * 0.62);
  float dist = length(p - lamp);
  vec3 c;
  if (t == ty) c = d.y > 0.0 ? vec3(0.85, 0.80, 0.70) : vec3(0.26, 0.15, 0.08);
  else {
    c = paint;
    float along = t == tz ? p.x : p.z;
    if (p.y < lo + 0.85) c = vec3(0.80, 0.76, 0.66) * (0.86 + 0.14 * smoothstep(0.02, 0.05, abs(fract(along * 3.0) - 0.5)));
    if (abs(p.y - lo - 0.87) < 0.03) c *= 0.6;
    if (t == tz && !hall) {                                        // a picture and a doorway on the back wall
      float pic = box2(p.xy, vec2(mix(xa, xb, r4), 0.22), vec2(0.24, 0.19));
      c = mix(c, vec3(0.20, 0.11, 0.05), 1.0 - smoothstep(0.0, px * 2.0, pic));
      c = mix(c, paint * vec3(0.35, 0.45, 0.6), 1.0 - smoothstep(0.0, px * 2.0, pic + 0.04));
      float way = box2(p.xy, vec2(mix(xb, xa, r4), lo + 1.0), vec2(0.36, 1.0));
      c = mix(c, vec3(0.10, 0.06, 0.04), 1.0 - smoothstep(0.0, px * 2.0, way));
    }
  }
  c *= warm * (hall ? 1.0 : 1.5 / (0.55 + 1.1 * dist * dist) + 0.16);
  // furniture standing in the room, as dark shapes in front of the lamp light
  if (!hall) {
    vec2 q = o + d.xy * (D * 0.45 / d.z); q.x -= mix(-0.35, 0.35, r2);
    float s = 9.0; q.y -= lo;
    if (r1 < 0.34) {                                               // an armchair and a table lamp
      s = min(box2(q, vec2(-0.25, 0.42), vec2(0.30, 0.42)) - 0.05, box2(q, vec2(0.42, 0.33), vec2(0.20, 0.33)));
      s = min(s, box2(q, vec2(0.42, 0.78), vec2(0.025, 0.14)));
      float shade = box2(vec2(abs(q.x - 0.42) + 0.35 * (q.y - 0.95), q.y), vec2(0.0, 0.98), vec2(0.13, 0.11));
      c = mix(c, warm * 0.10, 1.0 - smoothstep(0.0, px * 2.0, s));
      c = mix(c, warm * vec3(1.7, 1.55, 1.3), 1.0 - smoothstep(0.0, px * 2.0, shade));
    } else if (r1 < 0.67) {                                        // the Christmas tree
      float y = q.y / 1.75, half_ = 0.52 * (1.0 - y) * (0.80 + 0.20 * fract(y * 5.0 + 0.1));
      s = max(abs(q.x) - half_, max(-q.y + 0.2, y - 1.0));
      c = mix(c, vec3(0.014, 0.035, 0.018) + warm * 0.02, 1.0 - smoothstep(0.0, px * 2.0, s));
      vec2 g = q * 9.0, gi = floor(g); float hh = rHash(gi.x * 3.1 + gi.y * 7.7 + k);
      float dotd = length(fract(g) - 0.5 - 0.25 * vec2(hh - 0.5, fract(hh * 9.0) - 0.5)) / 9.0;
      vec3 bulb = hh < 0.3 ? vec3(1.0, 0.22, 0.10) : hh < 0.55 ? vec3(0.2, 0.7, 1.0) : hh < 0.8 ? vec3(1.0, 0.7, 0.2) : vec3(0.2, 0.9, 0.3);
      c += bulb * 1.5 * step(0.35, fract(hh * 5.0)) * (1.0 - smoothstep(0.010, 0.022 + px, dotd)) * step(s, -0.03);
    } else {                                                       // a table with ladder-back chairs
      s = box2(q, vec2(0.0, 0.70), vec2(0.62, 0.03));
      s = min(s, box2(vec2(abs(q.x), q.y), vec2(0.55, 0.35), vec2(0.03, 0.35)));
      vec2 ch = vec2(abs(abs(q.x) - 0.30), q.y);
      s = min(s, box2(ch, vec2(0.17, 0.55), vec2(0.018, 0.55)));
      s = min(s, max(box2(ch, vec2(0.0, 0.90), vec2(0.17, 0.17)), 0.03 - abs(mod(ch.y, 0.13) - 0.065)));
      c = mix(c, warm * 0.06, 1.0 - smoothstep(0.0, px * 2.0, s));
    }
  }
  // now and then someone walks through the room, a soft shape before the lamp
  if (!hall && r2 + r3 > 0.75) {
    float turn = uRoomT / 26.0 + 9.0 * r1, no = floor(turn), go = fract(turn) * 26.0 / 7.0;
    if (go < 1.0 && rHash(no + 5.0 * k) < 0.55) {
      vec2 q = o + d.xy * (D * 0.55 / d.z);
      q.x -= mix(xa, xb, rHash(no + k) < 0.5 ? go : 1.0 - go);
      q.y -= lo + 0.012 * abs(sin(go * 20.0));
      float body = length((q - vec2(0.0, 0.72)) / vec2(0.23, 0.74)) - 1.0, head = length((q - vec2(0.0, 1.58)) / vec2(0.105, 0.14)) - 1.0;
      c = mix(c, c * 0.16, 1.0 - smoothstep(-0.04, 0.10 + 3.0 * px, min(body, head * 0.5)));
    }
  }
  // curtains just behind the glass: tied back, sheer, or a half-drawn shade
  if (!hall) {
    vec2 q = o + d.xy * (0.07 / d.z); float ax = abs(q.x) / (0.5 * w), v = q.y / h + 0.5;
    float fold = 0.72 + 0.28 * sin(q.x * 95.0 + 3.0 * sin(v * 4.0 + k));
    vec3 cloth = (r4 < 0.4 ? vec3(0.50, 0.42, 0.32) : r4 < 0.7 ? vec3(0.34, 0.07, 0.05) : vec3(0.16, 0.21, 0.13)) * warm * 0.75 * fold;
    float edge = r2 < 0.55 ? mix(0.78, 0.42, smoothstep(0.35, 1.0, v)) + 0.22 * (1.0 - smoothstep(0.0, 0.35, v)) : 0.70;
    c = mix(c, cloth, 0.94 * smoothstep(edge, edge + 0.03 + 2.0 * px / w, ax));
    if (r2 > 0.55 && r2 < 0.80) c = mix(c, warm * vec3(0.52, 0.45, 0.34) * fold, 0.55);   // sheers
    float drop = r2 > 0.80 ? 0.52 + 0.2 * r1 : 0.90;                                      // shade or valance
    c = mix(c, warm * vec3(0.46, 0.37, 0.24), smoothstep(drop - px, drop + px, v) * 0.9);
  }
  if (hall) {                                                      // a chandelier of candles over the pews
    vec2 q = o + d.xy * (2.4 / d.z) - vec2(0.0, 0.45);
    c = mix(c, vec3(0.12, 0.07, 0.03), 0.8 * (1.0 - smoothstep(0.0, px * 2.0, min(box2(q, vec2(0.0, 1.5), vec2(0.012, 1.5)), box2(q, vec2(0.0, 0.0), vec2(0.62, 0.02))))));
    vec2 e = vec2(abs(mod(q.x + 0.6, 0.24) - 0.12), q.y - 0.12);
    if (abs(q.x) < 0.62) c += vec3(1.0, 0.75, 0.4) * (0.9 * exp(-length(e * vec2(1.4, 1.0)) * 26.0));
  }
  c *= hall ? 1.0 : lev * 1.7;
  // the candle on the sill, in most windows
  if (!hall && r3 > 0.25 && h > 0.7) {
    vec2 q = o + d.xy * (0.05 / d.z) - vec2((r1 - 0.5) * 0.3 * w, -0.5 * h);
    c = mix(c, vec3(0.75, 0.62, 0.42), 1.0 - smoothstep(0.0, px, box2(q, vec2(0.0, 0.10), vec2(0.013, 0.10))));
    float f = length((q - vec2(0.0, 0.235)) * vec2(1.7, 1.0));
    c += vec3(1.0, 0.62, 0.24) * (1.6 * (1.0 - smoothstep(0.012, 0.030 + px, f)) + 0.30 * exp(-f * 9.0));
  }
  // the glass itself: frost in the corners and the cold sky at a flat angle
  vec2 cor = abs(vPane - 0.5) * 2.0;
  float frost = smoothstep(1.25, 1.9, cor.x + cor.y + 0.5 * sNoise(vec3(o * 26.0, k)) * 0.8);
  c = mix(c, vec3(0.30, 0.36, 0.46) * (0.5 + c), (hall ? 0.0 : 0.45) * frost);
  float fres = pow(1.0 - clamp(-dot(V, N), 0.0, 1.0), 4.0);
  return mix(c, vec3(0.045, 0.075, 0.15), 0.75 * fres);
}
`;

export function roomPatch(parameters, basic, helpers) {
  parameters.uniforms.uRoomT = roomClock;
  parameters.vertexShader = parameters.vertexShader
    .replace('#include <common>', `#include <common>
attribute vec4 aRoom;
varying vec4 vRoom; varying vec2 vPane; varying vec3 vRoomP, vRoomN;`)
    .replace('#include <project_vertex>', `#include <project_vertex>
vRoom = aRoom; vPane = uv;
vRoomP = (modelMatrix * vec4(position, 1.0)).xyz; vRoomN = mat3(modelMatrix) * normal;`);
  parameters.fragmentShader = parameters.fragmentShader
    .replace('#include <common>', `#include <common>\n${helpers}\n${ROOM}`)
    .replace(basic ? '#include <map_fragment>' : '#include <emissivemap_fragment>',
      basic ? 'diffuseColor.rgb *= roomLight();' : 'totalEmissiveRadiance *= roomLight();');
}
