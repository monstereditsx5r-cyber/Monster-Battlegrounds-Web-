// MONSTER BATTLEGROUNDS - the futuristic arena
// Built for weak phones: no shadows, no real-time point lights, and all static
// pieces are merged into a handful of meshes (very few draw calls).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CONFIG } from './config.js';
import { World } from './physics.js';

const COL = {
  sky: 0x0b0a22,
  cyan: 0x00eaff,
  violet: 0xa45cff,
  pink: 0xff4fd8,
  wall: 0x2a2545,
  crate: 0x3b3260,
};

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeFloorTexture(repeat) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#1b1738'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#231d4a'; g.fillRect(7, 7, 114, 114);
  g.strokeStyle = '#00eaff'; g.lineWidth = 2; g.strokeRect(1, 1, 126, 126);
  g.fillStyle = '#a45cff';
  g.fillRect(10, 10, 8, 8); g.fillRect(110, 10, 8, 8); g.fillRect(10, 110, 8, 8); g.fillRect(110, 110, 8, 8);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 2;
  return t;
}

class Pickups {
  constructor(scene, world) {
    this.world = world;
    this.items = [];
    const geo = new THREE.OctahedronGeometry(0.38, 0);
    const mat = new THREE.MeshBasicMaterial({ color: COL.cyan });
    // [x, z] spots: ziggurat tops, cover walls, reactor platform
    const spots = [
      [15, 15], [-15, 15], [15, -15], [-15, -15],
      [0, 14], [0, -14], [14, 0], [-14, 0],
      [3.2, 3.2], [-3.2, 3.2], [3.2, -3.2], [-3.2, -3.2],
    ];
    spots.forEach(([x, z], i) => {
      const mesh = new THREE.Mesh(geo, mat);
      const baseY = world.surfaceHeight(x, z) + 0.95;
      mesh.position.set(x, baseY, z);
      scene.add(mesh);
      this.items.push({ mesh, baseY, active: true, back: 0, phase: i * 0.7 });
    });
  }

  update(t) {
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (!it.active) {
        if (t >= it.back) { it.active = true; it.mesh.visible = true; }
        continue;
      }
      it.mesh.rotation.y = t * 2 + it.phase;
      it.mesh.position.y = it.baseY + Math.sin(t * 2.2 + it.phase) * 0.12;
    }
  }

  // returns how many cores were picked up this frame
  collect(px, py, pz, t) {
    const r = CONFIG.pickups.radius, r2 = r * r;
    let n = 0;
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (!it.active) continue;
      const dx = it.mesh.position.x - px, dy = it.mesh.position.y - (py + 1), dz = it.mesh.position.z - pz;
      if (dx * dx + dy * dy + dz * dz < r2) {
        it.active = false; it.mesh.visible = false; it.back = t + CONFIG.pickups.respawn; n++;
      }
    }
    return n;
  }
}

export function buildArena(scene) {
  const half = CONFIG.arenaHalf;
  const world = new World(half);

  scene.background = new THREE.Color(COL.sky);
  scene.fog = new THREE.Fog(COL.sky, 40, 140);

  scene.add(new THREE.HemisphereLight(0xb7c8ff, 0x2b1a55, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(-10, 20, 8);
  scene.add(sun);

  // ---- static geometry gets merged per material ----
  const batch = { wall: [], crate: [], cyan: [], violet: [] };
  const box = (b, w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); batch[b].push(g); };
  const cyl = (b, rt, rb, h, seg, x, y, z) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(x, y, z); batch[b].push(g); };

  // solid block with neon trim; also registers a collider
  const block = (cx, cz, w, d, h) => {
    box('crate', w, h, d, cx, h / 2, cz);
    box('cyan', w + 0.06, 0.1, d + 0.06, cx, h - 0.14, cz);
    box('violet', w - 0.3, 0.02, d - 0.3, cx, h + 0.01, cz);
    world.addBox(cx, cz, w, d, h);
  };

  // outer walls (visual only - the movement code keeps you inside)
  const L = half * 2 + 2;
  box('wall', L, 4, 1, 0, 2, half + 0.5);
  box('wall', L, 4, 1, 0, 2, -half - 0.5);
  box('wall', 1, 4, L, half + 0.5, 2, 0);
  box('wall', 1, 4, L, -half - 0.5, 2, 0);
  for (const s of [-1, 1]) {
    box('cyan', half * 2, 0.14, 0.06, 0, 3.4, s * (half - 0.03));
    box('cyan', 0.06, 0.14, half * 2, s * (half - 0.03), 3.4, 0);
    box('violet', half * 2, 0.12, 0.06, 0, 0.1, s * (half - 0.03));
    box('violet', 0.06, 0.12, half * 2, s * (half - 0.03), 0.1, 0);
    for (let i = -4; i <= 4; i++) {
      box('cyan', 0.14, 2.4, 0.06, i * 6.4, 1.9, s * (half - 0.03));
      box('cyan', 0.06, 2.4, 0.14, s * (half - 0.03), 1.9, i * 6.4);
    }
  }

  // corner pylons
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * 28.6, z = sz * 28.6;
    cyl('wall', 1.3, 1.5, 9, 8, x, 4.5, z);
    cyl('cyan', 1.45, 1.45, 0.25, 8, x, 7, z);
    cyl('violet', 1.0, 1.0, 0.3, 8, x, 9.15, z);
    world.addBox(x, z, 2.4, 2.4, 9);
  }

  // four tiered platforms (floor -> 1.0 -> 2.0): jump and double-jump up
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    block(sx * 15, sz * 15, 7, 7, 1.0);
    block(sx * 15, sz * 15, 3.6, 3.6, 2.0);
  }

  // low cover walls on the four sides (2 deep, so you can stand on them)
  block(0, 14, 10, 2, 1.2);
  block(0, -14, 10, 2, 1.2);
  block(14, 0, 2, 10, 1.2);
  block(-14, 0, 2, 10, 1.2);

  // tall pillars (reach them from a platform)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) block(sx * 8, sz * 8, 1.6, 1.6, 3);

  // central reactor: walkable plate + four columns around a glowing core
  cyl('crate', 4.4, 4.6, 0.3, 8, 0, 0.15, 0);
  world.addBox(0, 0, 7.4, 7.4, 0.3);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl('wall', 0.25, 0.3, 7, 6, sx * 0.9, 3.8, sz * 0.9);
  cyl('violet', 1.3, 1.3, 0.2, 8, 0, 7.4, 0);
  world.addBox(0, 0, 2.4, 2.4, 7.3);

  const mats = {
    wall: new THREE.MeshLambertMaterial({ color: COL.wall }),
    crate: new THREE.MeshLambertMaterial({ color: COL.crate }),
    cyan: new THREE.MeshBasicMaterial({ color: COL.cyan }),
    violet: new THREE.MeshBasicMaterial({ color: COL.violet }),
  };
  for (const k of Object.keys(batch)) {
    if (!batch[k].length) continue;
    const merged = mergeGeometries(batch[k], false);
    batch[k].forEach((g) => g.dispose());
    scene.add(new THREE.Mesh(merged, mats[k]));
  }

  // ---- floor ----
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(half * 2, half * 2),
    new THREE.MeshLambertMaterial({ map: makeFloorTexture(half * 2 / 4) })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(170, 24),
    new THREE.MeshBasicMaterial({ color: 0x0a0820 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.1;
  scene.add(ground);

  const ringMat1 = new THREE.MeshBasicMaterial({ color: COL.cyan });
  const ringMat2 = new THREE.MeshBasicMaterial({ color: COL.violet });
  const ringA = new THREE.Mesh(new THREE.RingGeometry(6.2, 6.45, 40), ringMat1);
  const ringB = new THREE.Mesh(new THREE.RingGeometry(20, 20.2, 48), ringMat2);
  for (const r of [ringA, ringB]) { r.rotation.x = -Math.PI / 2; r.position.y = 0.03; scene.add(r); }

  // ---- animated reactor core ----
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 6.4, 10), new THREE.MeshBasicMaterial({ color: COL.cyan }));
  core.position.y = 3.8;
  scene.add(core);
  const torusGeo = new THREE.TorusGeometry(1.9, 0.07, 6, 20);
  const orbitA = new THREE.Mesh(torusGeo, new THREE.MeshBasicMaterial({ color: COL.violet }));
  const orbitB = new THREE.Mesh(torusGeo, new THREE.MeshBasicMaterial({ color: COL.pink }));
  orbitA.position.y = 4.4; orbitB.position.y = 5.6; orbitB.scale.setScalar(1.2);
  scene.add(orbitA, orbitB);

  // ---- distant scenery (hidden in LOW quality) ----
  const scenery = new THREE.Group();
  scene.add(scenery);

  const rnd = mulberry32(1234);
  const N = 70;
  const towers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), N);
  const lights = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + rnd() * 0.1;
    const rad = 52 + rnd() * 45;
    const w = 4 + rnd() * 6, d = 4 + rnd() * 6, h = 10 + rnd() * 38;
    pos.set(Math.cos(a) * rad, h / 2 - 0.1, Math.sin(a) * rad);
    m4.compose(pos, q, sc.set(w, h, d));
    towers.setMatrixAt(i, m4);
    towers.setColorAt(i, col.setHSL(0.68 + rnd() * 0.12, 0.5, 0.12 + rnd() * 0.1));
    pos.y = h;
    m4.compose(pos, q, sc.set(w * 1.03, 0.4, d * 1.03));
    lights.setMatrixAt(i, m4);
    lights.setColorAt(i, col.set(rnd() > 0.5 ? COL.cyan : COL.pink));
  }
  scenery.add(towers, lights);

  const starPos = new Float32Array(300 * 3);
  for (let i = 0; i < 300; i++) {
    const a = rnd() * Math.PI * 2, e = 0.15 + rnd() * 1.2, r = 220;
    starPos[i * 3] = Math.cos(a) * Math.cos(e) * r;
    starPos[i * 3 + 1] = Math.sin(e) * r;
    starPos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scenery.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xcfd8ff, size: 2, sizeAttenuation: false, fog: false })));

  const moon = new THREE.Mesh(new THREE.SphereGeometry(14, 16, 12), new THREE.MeshBasicMaterial({ color: 0x7b4dff, fog: false }));
  moon.position.set(-90, 70, -130);
  const moonRing = new THREE.Mesh(new THREE.TorusGeometry(22, 0.6, 6, 40), new THREE.MeshBasicMaterial({ color: COL.cyan, fog: false }));
  moonRing.position.copy(moon.position);
  moonRing.rotation.set(1.2, 0.3, 0);
  scenery.add(moon, moonRing);

  const pickups = new Pickups(scene, world);

  return {
    world,
    pickups,
    update(t) {
      const s = 1 + Math.sin(t * 3) * 0.12;
      core.scale.set(s, 1, s);
      orbitA.rotation.set(Math.PI / 2 + Math.sin(t) * 0.3, t * 1.2, 0);
      orbitB.rotation.set(Math.PI / 2 + Math.cos(t * 0.8) * 0.3, -t * 0.9, 0);
      moonRing.rotation.z = t * 0.05;
      pickups.update(t);
    },
    setDetail(on) { scenery.visible = on; },
  };
}
