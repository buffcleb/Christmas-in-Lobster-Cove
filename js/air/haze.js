// air/haze.js — the cold air between here and there. Replaces three.js's fog
// chunks, so every material with fog gets it: haze that is thickest low down,
// paler towards the moon, and distance that takes colour before it takes
// light. Round the village lies a bank of it (BANK_GLSL): land, sea and the
// feet of the hills end in the very colour of the sky behind them, so the
// world has no edge. Import it before any material is compiled.
import * as THREE from 'three';

export const BANK_GLSL = /* glsl */`
// the haze on the horizon, looking along d; how much of it lies over a point
vec3 bankColour(vec3 d) {
  float m = max(0.0, dot(d, vec3(0.139, 0.352, 0.926)));
  return vec3(0.0265, 0.0540, 0.1290) * (1.0 + 0.55 * m * m * m);
}
float bankAt(vec3 p) {
  float r = length((p.xz - vec2(3.0, 0.0)) * vec2(1.0, p.z > 0.0 ? 0.62 : 0.95));
  return smoothstep(72.0, 172.0, r + 14.0 * sin(0.021 * p.x + 1.3) * sin(0.027 * p.z)) * exp(-max(0.0, p.y) / 13.0);
}`;

const C = THREE.ShaderChunk;
C.fog_pars_vertex = /* glsl */`
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vHaze; // from the eye to the point, world axes
#endif`;
C.fog_vertex = /* glsl */`
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vHaze = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;
#endif`;
C.fog_pars_fragment = /* glsl */`
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vHaze;
  ${BANK_GLSL}
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif`;
C.fog_fragment = /* glsl */`
#ifdef USE_FOG
  vec3 hazeDir = normalize(vHaze);
  #ifndef HAZE_BANK_ONLY // the far hills are painted with their distance
  #ifdef FOG_EXP2
    // the mean thickness of the air on the way there: half as thick every 11 m up
    float hazeA = exp(-max(0.0, cameraPosition.y) / 16.0), hazeB = exp(-max(0.0, cameraPosition.y + vHaze.y) / 16.0);
    float hazeK = mix(0.50, 1.15, 0.5 * (hazeA + hazeB)) * fogDensity * vFogDepth;
    float fogFactor = 1.0 - exp(-hazeK * hazeK - 0.18 * hazeK);
  #else
    float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  float hazeGrey = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeGrey * vec3(0.86, 0.98, 1.16), 0.60 * smoothstep(35.0, 170.0, vFogDepth));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * (1.0 + 0.9 * pow(max(0.0, dot(hazeDir, vec3(0.139, 0.352, 0.926))), 5.0)), fogFactor);
  #endif
  gl_FragColor.rgb = mix(gl_FragColor.rgb, bankColour(hazeDir), bankAt(cameraPosition + vHaze));
#endif`;
