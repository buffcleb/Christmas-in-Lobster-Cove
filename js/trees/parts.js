// parts.js — what every tree is made of: tapered tubes (wood) and folded
// strips cut out by the atlas (foliage and twigs). A point carries
//   aBranch: branch number 0..1 (-1 = trunk), height it leaves the trunk,
//            distance out along the branch, kind
//   aTone:   brightness (dark near the trunk), the branch's own shade
import * as THREE from 'three';

export const WOOD = 0, SPRAY = 1, TWIG = 2, SNOW = 3, BIRCH = 4, GRASS = 5, BERRY = 6;
const UP = new THREE.Vector3(0, 1, 0);

export class TreeParts {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.branch = []; this.tone = []; this.idx = []; }

  get points() { return this.pos.length / 3; }

  point(p, n, u, v, b, out, kind, tone) {
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(u, v);
    this.branch.push(b.id, b.y, out, kind); this.tone.push(tone, b.shade);
    return this.points - 1;
  }

  // a tube through path [Vector3], radius r0 to r1
  tube(path, r0, r1, sides, b, kind = WOOD, out0 = 0) {
    const side = new THREE.Vector3(), up2 = new THREE.Vector3(), dir = new THREE.Vector3();
    const p = new THREE.Vector3(), n = new THREE.Vector3();
    let along = 0; const first = this.points;
    path.forEach((c, i) => {
      dir.subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]).normalize();
      side.crossVectors(dir, Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP).normalize();
      up2.crossVectors(side, dir);
      if (i) along += c.distanceTo(path[i - 1]);
      const r = (r0 + (r1 - r0) * i / (path.length - 1)) * (b.id < 0 && i === 0 ? 1.22 : 1); // the trunk flares at the foot
      for (let k = 0; k <= sides; k++) {
        const a = k / sides * Math.PI * 2;
        n.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up2, Math.sin(a));
        this.point(p.copy(c).addScaledVector(n, r), n, k / sides, along, b, b.id < 0 ? 0 : out0 + along, kind, 0.8);
      }
    });
    for (let i = 0; i < path.length - 1; i++) for (let k = 0; k < sides; k++) {
      const q = first + i * (sides + 1) + k, r = q + sides + 1;
      this.idx.push(q, r, q + 1, q + 1, r, r + 1);
    }
  }

  // a strip along path, w metres to each side, its edges hanging by fold * w.
  // row = atlas row; t0..t1 = which part of the spray is used
  strip(path, w, fold, row, b, { out0 = 0, t0 = 0, t1 = 1, side = null, kind = SPRAY, dark = 0.4 } = {}) {
    const s = new THREE.Vector3(), dir = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3();
    let along = 0; const first = this.points, last = path.length - 1;
    path.forEach((c, i) => {
      dir.subVectors(path[Math.min(i + 1, last)], path[Math.max(i - 1, 0)]).normalize();
      if (side) s.copy(side); else s.crossVectors(dir, UP).normalize();
      n.crossVectors(s, dir).normalize();
      if (i) along += c.distanceTo(path[i - 1]);
      const u = t0 + (t1 - t0) * i / last, tone = dark + (1 - dark) * Math.min(1, (out0 + along) / (b.len * 0.8));
      const soft = new THREE.Vector3(c.x, 0, c.z).normalize().multiplyScalar(0.55).add(n).normalize();
      for (const e of [-1, 0, 1]) {
        p.copy(c).addScaledVector(s, e * w).addScaledVector(n, -Math.abs(e) * fold * w);
        const m = soft.clone().addScaledVector(s, e * 0.45).normalize();
        this.point(p, m, u, (row + 0.5 + e * 0.485) / 3, b, out0 + along, kind, tone);
      }
    });
    for (let i = 0; i < last; i++) for (const k of [0, 1]) {
      const q = first + i * 3 + k, r = q + 3;
      this.idx.push(q, q + 1, r, q + 1, r + 1, r);
    }
  }

  // a pad of snow lying along path: domed across, thin at both ends
  pad(path, w, h, b, out0) {
    const s = new THREE.Vector3(), dir = new THREE.Vector3(), p = new THREE.Vector3(), n = new THREE.Vector3();
    const first = this.points, last = path.length - 1; let along = 0;
    path.forEach((c, i) => {
      dir.subVectors(path[Math.min(i + 1, last)], path[Math.max(i - 1, 0)]).normalize();
      s.crossVectors(dir, UP).normalize();
      if (i) along += c.distanceTo(path[i - 1]);
      const e = Math.sin(Math.PI * (0.06 + 0.88 * i / last)) ** 0.7 * (0.7 + 0.6 * Math.abs(Math.sin(5.1 * i + 40 * b.id)));
      for (let k = 0; k <= 4; k++) {
        const a = Math.PI * k / 4, x = -Math.cos(a), y = Math.sin(a);
        p.copy(c).addScaledVector(s, x * w * e); p.y += y * h * e - 0.01;
        n.copy(s).multiplyScalar(x).addScaledVector(UP, 0.4 + y).addScaledVector(dir, (i / last - 0.5) * 0.8).normalize();
        this.point(p, n, 0, 0, b, out0 + along, SNOW, 1);
      }
    });
    for (let i = 0; i < last; i++) for (let k = 0; k < 4; k++) {
      const q = first + i * 5 + k, r = q + 5;
      this.idx.push(q, q + 1, r, q + 1, r + 1, r);
    }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aBranch', new THREE.Float32BufferAttribute(this.branch, 4));
    g.setAttribute('aTone', new THREE.Float32BufferAttribute(this.tone, 2));
    g.setIndex(this.idx);
    return g;
  }
}
