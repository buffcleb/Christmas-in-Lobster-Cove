// harborMirror.js — the harbour (round 32, rebuilt round 56).
//
// A real Reflector (three/addons) draws the scene from below the waterline
// into a picture; the shader here (water/surface.js) decides how the moving
// surface throws it back: Fresnel, dark water underneath, slush in the
// sheltered corners, the lighthouse beam. uTime is written by environment's
// update(t). Layers: snowfall, smoke and the beam sit on layer 1, which the
// mirror's camera does not have.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { BANK_GLSL } from './air/haze.js';
import { WATER_Y } from './water/waves.js';
import { WATER_VERT, SURFACE_GLSL } from './water/surface.js';

const shader = {
  name: 'HarborMirror',
  uniforms: {
    color: { value: null },        // the three Reflector needs to assign
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTime: { value: 0 },
    uShore: { value: null },       // water/shoreMap.js
    uLens: { value: new THREE.Vector3(0, 12, 0) },   // lighthouse/beam.js fills these three
    uBeamDir: { value: new THREE.Vector3(1, 0, 0) },
    uBeamCol: { value: new THREE.Color(0, 0, 0) },
  },
  vertexShader: WATER_VERT,
  fragmentShader: /* glsl */`
    ${SURFACE_GLSL}
    ${BANK_GLSL}
    uniform vec3 uLens, uBeamDir, uBeamCol;

    // The beam seen in the water: follow the mirrored line of sight up and
    // measure how closely it passes the beam's axis. The waves tilt the
    // mirror, so the streak breaks up into glints and drifts with them.
    float beamInWater(vec3 p, vec3 view, vec2 tilt) {
      vec3 r = reflect(-view, normalize(vec3(tilt.x, 1.0, tilt.y)));
      vec3 w = p - uLens;
      float b = dot(r, uBeamDir), k = max(1e-3, 1.0 - b * b);
      float along = clamp((dot(w, uBeamDir) - b * dot(w, r)) / k, 0.0, 70.0);
      float up = max(0.0, dot(uLens + uBeamDir * along - p, r));
      float miss = length(p + r * up - uLens - uBeamDir * along);
      float wide = 0.35 + 0.11 * along; // the beam opens as it goes
      return exp(-miss * miss / (wide * wide)) / (1.0 + 0.10 * along) * (1.0 - along / 70.0);
    }

    void main() {
      vec3 p = vWorld;
      float t = uTime, away = length(cameraPosition - p);
      vec3 view = (cameraPosition - p) / away;
      vec2 to = normalize(view.xz + 1e-4);
      float d = shore(p.xz), rough;
      float far = away * 0.0011 / max(view.y, 0.06);
      vec2 slope = slopeAt(p.xz, t, d, far, rough);
      // seen flat, only the sides of the waves that lean toward you show
      float flatten = mix(0.35, 1.0, smoothstep(0.02, 0.35, view.y));
      vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));

      // Fresnel: water throws back little from above, nearly all at a glance
      float c = clamp(dot(n, view), 0.0, 1.0);
      float fres = 0.03 + 0.97 * pow(1.0 - c, 3.5) / (1.0 + 3.0 * rough);

      // a rough surface throws back a tall narrow patch, not a point
      float reach = mix(0.8, 26.0, smoothstep(0.0, 9.0, d));
      vec3 back = vec3(0.0);
      float sum = 0.0;
      for (int i = 0; i < 9; i++) {
        float k = (float(i) - 4.0) / 4.0, w = exp(-1.6 * k * k);
        vec2 s = slope * flatten + rough * (to * k * 1.7 + vec2(-to.y, to.x) * 0.35 * sin(float(i) * 2.4));
        vec3 r = reflect(-view, normalize(vec3(-s.x, 1.0, -s.y)));
        r.y = abs(r.y) + 0.004;
        back += w * mirror(p, r, reach);
        sum += w;
      }
      back /= sum;

      // underneath: light dies fast in the cold water. Green-black over the
      // shallows, blue-black outside, with slow clouds of paler water
      float cloud = vnoise(0.07 * p.xz + 0.01 * t) - 0.5 + 0.4 * (vnoise(0.23 * p.xz) - 0.5);
      vec3 body = mix(vec3(0.0044, 0.0118, 0.0158), vec3(0.0024, 0.0066, 0.0148), smoothstep(0.5, 14.0, d + 6.0 * cloud));
      body *= (1.0 + 0.7 * cloud) * (0.7 + 0.6 * view.y) * (1.0 + 2.5 * dot(slope, vec2(0.15, 1.0)));
      vec3 col = mix(body, back * vec3(0.90, 0.96, 1.0), fres);

      // close to a hull or a post the sky is hidden; the lapping edge shines
      col *= 0.45 + 0.55 * smoothstep(0.0, 0.55, d);
      float lapEdge = (1.0 - smoothstep(0.03, 0.10 + 0.07 * vnoise(3.0 * p.xz + t), d)) * vnoise(7.0 * p.xz - 0.6 * t);
      col += vec3(0.030, 0.042, 0.060) * lapEdge;

      vec2 ice = iceAt(p.xz, t, d, far);
      col = mix(col, vec3(0.050, 0.068, 0.105) * ice.y + 0.35 * fres * back, ice.x);

      float beam = 0.0;
      for (int i = 0; i < 4; i++)
        beam += beamInWater(p, view, -slope * 1.2 + to * 0.07 * (float(i) - 1.5));
      col += uBeamCol * beam / 4.0 * (0.25 + 0.75 * fres) * (0.8 + 4.0 * dot(slope, to));
      // and the edge of the beam that brushes the water under it: a band of
      // glinting ripples that sweeps round the harbour with the lamp
      vec2 rel = p.xz - uLens.xz;
      float along = dot(rel, uBeamDir.xz);
      float off = dot(rel, vec2(-uBeamDir.z, uBeamDir.x)) / (1.0 + 0.085 * max(along, 0.0));
      float band = exp(-off * off) * smoothstep(4.0, 14.0, along) / (1.0 + 0.022 * along) * (1.0 - smoothstep(60.0, 95.0, along));
      float g1 = vnoise(vec2(p.x * 2.6 + t * 0.7, p.z * 6.5 - t * 1.1)), g2 = vnoise(vec2(p.x * 6.1 - t * 0.9, p.z * 15.0 + t * 1.7));
      float glint = mix(0.13, pow(g1 * g2, 2.0) * 1.9, exp(-away * 0.012)); // far away the glints melt together
      col += uBeamCol * band * (0.05 + 0.75 * glint);
      gl_FragColor = vec4(mix(col, bankColour(-view), bankAt(p)), 1.0);
    }
  `,
};

export function buildHarborMirror(scene) {
  const water = new Reflector(new THREE.PlaneGeometry(400, 320), {
    shader,
    textureWidth: 960,
    textureHeight: 540,
    clipBias: 0.002,
    multisample: 0,
  });
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, WATER_Y, -176);
  water.name = 'water';
  scene.add(water);
  return water;
}
