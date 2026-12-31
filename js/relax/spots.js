// relax/spots.js — places to sit and look. eye and look in metres, fov is the
// picture's height in degrees, drift the way the eye wanders, over a minute.
export const SPOTS = [
  { id: 'panorama', name: 'Village from the water', eye: [-8, 7, -62], look: [4, 7.2, -4], fov: 40, drift: [3, 0.5, 0] },
  { id: 'bench', name: 'Harbor bench', eye: [-5.2, 2.35, -6.9], look: [-9.5, 1.2, -24], fov: 48, drift: [0.35, 0.05, 0.1] },
  { id: 'lighthouse', name: 'Lighthouse grounds', eye: [24.6, 2.5, -12.8], look: [35.4, 5.9, -21.8], fov: 50, drift: [0.4, 0.1, 0.2] },
  { id: 'waterfront', name: 'Waterfront', eye: [15, 2.6, -13.4], look: [-20, 2.6, -14.4], fov: 46, drift: [0.6, 0.1, 0.1] },
  { id: 'dock', name: 'Fishing dock', eye: [-18.6, 2.6, -34.4], look: [-7, 4.4, 2], fov: 50, drift: [0.5, 0.1, 0.3] },
  { id: 'church', name: 'Christmas Eve at the church', eye: [0.2, 2.1, -3.6], look: [0, 6.6, 18], fov: 50, drift: [0.4, 0.1, 0.4] },
];
