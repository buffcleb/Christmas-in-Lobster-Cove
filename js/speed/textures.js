// speed/textures.js — smaller copies of the painted textures for the lower
// quality levels; the originals are kept and come back.
const SLOTS = ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'bumpMap', 'alphaMap'];

export function createTextureSizes(scene) {
  const all = new Map(); // texture -> its full-size canvas
  scene.traverse((o) => {
    for (const mat of [].concat(o.material || [])) for (const slot of SLOTS) {
      const t = mat[slot];
      if (t && t.isTexture && typeof HTMLCanvasElement !== 'undefined' && t.image instanceof HTMLCanvasElement) all.set(t, t.image);
    }
  });
  let now = Infinity;
  return {
    count: all.size,
    setQuality({ texture }) { // the longest side allowed, in pixels
      if (texture === now) return;
      now = texture;
      for (const [t, full] of all) {
        const k = Math.min(1, texture / Math.max(full.width, full.height));
        let image = full;
        if (k < 1) {
          image = document.createElement('canvas');
          image.width = Math.max(1, Math.round(full.width * k)); image.height = Math.max(1, Math.round(full.height * k));
          image.getContext('2d').drawImage(full, 0, 0, image.width, image.height);
        }
        if (t.image === image) continue;
        t.dispose(); // the size on the graphics card cannot change in place
        t.image = image; t.needsUpdate = true;
      }
    },
  };
}
