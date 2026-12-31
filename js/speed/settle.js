// speed/settle.js — two things that make three.js set a material up again and
// again while the show runs, put right once after everything is built.
export function settle(scene) {
  const plain = new Set(), many = new Map();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
      // a flat see-through sheet needs one draw, not its back and then its front
      if (mat.transparent && mat.side === 2) mat.forceSinglePass = true;
      if (!o.isInstancedMesh) plain.add(mat);
      else if (o.material === mat) (many.get(mat) || many.set(mat, []).get(mat)).push(o);
    }
  });
  // one material on single and on instanced meshes flips between two shaders
  for (const [mat, meshes] of many) {
    if (!plain.has(mat)) continue;
    const own = mat.clone();
    own.onBeforeCompile = mat.onBeforeCompile;
    own.customProgramCacheKey = mat.customProgramCacheKey;
    for (const mesh of meshes) mesh.material = own;
  }
}
