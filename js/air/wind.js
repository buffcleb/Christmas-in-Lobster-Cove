// air/wind.js — one wind for everything the air carries: snow, chimney smoke
// and harbour mist. A cold north-westerly: off the land, east and out to sea.
export const WIND = [0.95, -0.28]; // metres a second towards x and z

// drift(t): how far the wind has carried the air since the start, in metres.
// The gusts are swings about the steady drift, so nothing ever jumps back.
export const WIND_GLSL = /* glsl */`
const vec2 WIND = vec2(${WIND[0].toFixed(3)}, ${WIND[1].toFixed(3)});
vec2 drift(float t) {
  return WIND * (t + 1.9 * sin(0.21 * t) + 0.7 * sin(0.53 * t + 1.3));
}
// how hard it blows just now, about 1; at: a place, so a gust crosses the town
float gust(float t, vec2 at) {
  float s = t - dot(at, WIND) * 0.11;
  return 1.0 + 0.40 * cos(0.21 * s) + 0.37 * cos(0.53 * s + 1.3);
}
// small eddies: metres off the straight path at a place p
vec3 eddy(vec3 p, float t) {
  return vec3(sin(0.55 * p.z + 0.9 * t) + 0.5 * sin(1.3 * p.y - 0.7 * t),
              0.4 * sin(0.7 * p.x + 0.6 * p.z + 0.8 * t),
              cos(0.5 * p.x - 0.8 * t) + 0.5 * sin(1.1 * p.y + 0.9 * t));
}
`;
