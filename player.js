// MONSTER BATTLEGROUNDS - Shadow Hunter character upgrade
// Visual-only replacement. Movement, camera, physics and touch controls remain unchanged.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { Body } from './physics.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

function lerpAngle(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function makeShadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grd.addColorStop(0, 'rgba(0,0,0,0.68)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class Player {
  constructor(scene, world) {
    this.cfg = CONFIG.player;
    this.body = new Body(world, this.cfg);
    this.world = world;
    this.facing = this.cfg.spawnYaw;
    this.phase = 0;
    this.squash = 0;
    this._move = { x: 0, y: 0 };

    this.group = new THREE.Group();
    this.model = new THREE.Group();
    this.group.add(this.model);
    scene.add(this.group);

    // Screenshot-matched default: Shadow Hunter (black + violet street-tactical look).
    const mat = (color, roughness = 0.82, metalness = 0.08) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness });
    const jacket = mat(0x171522, 0.72, 0.16);
    const jacketDark = mat(0x090a12, 0.78, 0.12);
    const pants = mat(0x10111b, 0.9, 0.04);
    const purple = mat(0x7b25f5, 0.5, 0.22);
    const purpleBright = mat(0xb15cff, 0.42, 0.25);
    const skin = mat(0xd9a98d, 0.82, 0.02);
    const hair = mat(0x17131f, 0.65, 0.06);
    const sole = mat(0x292333, 0.88, 0.04);
    const eye = new THREE.MeshBasicMaterial({ color: 0x17121d });

    const add = (geo, material, parent, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, material);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.rotation.set(rx, ry, rz);
      m.castShadow = false;
      m.receiveShadow = false;
      parent.add(m);
      return m;
    };
    const box = (parent, material, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) =>
      add(new THREE.BoxGeometry(sx, sy, sz), material, parent, x, y, z, 1, 1, 1, rx, ry, rz);
    const cyl = (parent, material, x, y, z, rTop, rBottom, h, segments = 8, rx = 0, rz = 0) =>
      add(new THREE.CylinderGeometry(rTop, rBottom, h, segments), material, parent, x, y, z, 1, 1, 1, rx, 0, rz);

    // Legs: articulated dark cargo trousers and high-top boots.
    const makeLeg = (x) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.82, 0);
      this.model.add(pivot);
      cyl(pivot, pants, 0, -0.24, 0, 0.19, 0.22, 0.53, 8);
      cyl(pivot, jacketDark, 0, -0.57, 0.015, 0.16, 0.17, 0.34, 8);
      box(pivot, jacket, 0, -0.44, 0.09, 0.32, 0.12, 0.24);
      // Purple side seam and cargo pocket.
      box(pivot, purple, x < 0 ? -0.17 : 0.17, -0.34, 0.025, 0.035, 0.42, 0.045);
      box(pivot, jacket, x < 0 ? -0.19 : 0.19, -0.42, 0.13, 0.12, 0.18, 0.1);
      // Boot upper, toe and bright violet sole.
      box(pivot, jacketDark, 0, -0.75, 0.105, 0.31, 0.2, 0.42);
      box(pivot, purple, 0, -0.86, 0.12, 0.33, 0.055, 0.45);
      box(pivot, sole, 0, -0.895, 0.12, 0.34, 0.035, 0.46);
      for (let i = 0; i < 3; i++) box(pivot, purpleBright, 0, -0.69 - i * 0.035, 0.32, 0.11, 0.018, 0.025);
      return pivot;
    };
    this.legL = makeLeg(-0.22);
    this.legR = makeLeg(0.22);

    // Torso and layered street jacket.
    box(this.model, jacket, 0, 1.36, 0, 0.78, 0.78, 0.42);
    box(this.model, jacketDark, 0, 1.12, 0.015, 0.72, 0.27, 0.43);
    // Front zipper, violet piping and jacket panels.
    box(this.model, purpleBright, 0, 1.38, 0.222, 0.035, 0.68, 0.025);
    box(this.model, purple, -0.29, 1.43, 0.226, 0.18, 0.48, 0.035, 0, 0, -0.08);
    box(this.model, purple, 0.29, 1.43, 0.226, 0.18, 0.48, 0.035, 0, 0, 0.08);
    box(this.model, jacketDark, 0, 1.77, 0.02, 0.8, 0.18, 0.46);
    // Raised collar framing the neck.
    box(this.model, jacketDark, -0.22, 1.82, 0.19, 0.22, 0.28, 0.18, 0, 0, -0.2);
    box(this.model, jacketDark, 0.22, 1.82, 0.19, 0.22, 0.28, 0.18, 0, 0, 0.2);
    box(this.model, purple, -0.31, 1.79, 0.205, 0.1, 0.16, 0.035);
    box(this.model, purple, 0.31, 1.79, 0.205, 0.1, 0.16, 0.035);
    // Belt and compact utility details.
    box(this.model, jacketDark, 0, 0.98, 0.025, 0.75, 0.13, 0.46);
    box(this.model, purpleBright, 0, 0.98, 0.26, 0.14, 0.09, 0.035);
    box(this.model, jacket, -0.38, 1.02, 0.13, 0.16, 0.25, 0.16);
    box(this.model, purple, -0.38, 1.02, 0.22, 0.08, 0.08, 0.025);
    box(this.model, jacket, 0.38, 1.02, 0.13, 0.16, 0.25, 0.16);
    box(this.model, purple, 0.38, 1.02, 0.22, 0.08, 0.08, 0.025);

    // Arms are pivots so the original run/jump animation still works.
    const makeArm = (x, side) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 1.62, 0);
      this.model.add(pivot);
      cyl(pivot, jacket, 0, -0.2, 0, 0.17, 0.2, 0.43, 8, 0, side * -0.05);
      cyl(pivot, jacketDark, 0, -0.48, 0.025, 0.13, 0.15, 0.27, 8);
      // Purple shoulder plate and sleeve stripe.
      box(pivot, purple, 0, -0.08, 0.06, 0.34, 0.2, 0.28, 0, 0, side * 0.12);
      box(pivot, purpleBright, side * -0.13, -0.32, 0.145, 0.045, 0.28, 0.035);
      box(pivot, jacketDark, 0, -0.64, 0.045, 0.2, 0.16, 0.19);
      add(new THREE.SphereGeometry(0.105, 8, 6), skin, pivot, 0, -0.72, 0.08);
      return pivot;
    };
    this.armL = makeArm(-0.49, -1);
    this.armR = makeArm(0.49, 1);

    // Neck and natural face.
    cyl(this.model, skin, 0, 1.91, 0, 0.13, 0.14, 0.22, 8);
    add(new THREE.SphereGeometry(0.31, 12, 10), skin, this.model, 0, 2.12, 0.025, 0.9, 1.08, 0.9);
    // Hair cap, back hair and layered fringe (dark, tousled silhouette).
    add(new THREE.SphereGeometry(0.32, 12, 8), hair, this.model, 0, 2.29, -0.035, 1.05, 0.7, 1.02);
    add(new THREE.SphereGeometry(0.27, 10, 8), hair, this.model, 0, 2.08, -0.19, 1.05, 0.95, 0.72);
    const fringe = [
      [-0.2, 2.31, 0.17, -0.2], [-0.08, 2.36, 0.2, 0.08],
      [0.08, 2.34, 0.2, 0.15], [0.2, 2.28, 0.16, 0.28],
      [-0.27, 2.24, 0.12, -0.38]
    ];
    fringe.forEach(([x, y, z, rz]) => add(new THREE.ConeGeometry(0.105, 0.27, 5), hair, this.model, x, y, z, 1, 1, 1, 0.2, 0, rz));
    // Brows, eyes, nose and subtle mouth; face points toward +Z.
    box(this.model, hair, -0.115, 2.15, 0.292, 0.105, 0.025, 0.025, 0, 0, -0.08);
    box(this.model, hair, 0.115, 2.15, 0.292, 0.105, 0.025, 0.025, 0, 0, 0.08);
    box(this.model, eye, -0.105, 2.105, 0.298, 0.055, 0.035, 0.025);
    box(this.model, eye, 0.105, 2.105, 0.298, 0.055, 0.035, 0.025);
    box(this.model, skin, 0, 2.055, 0.31, 0.035, 0.07, 0.035);
    box(this.model, jacketDark, 0, 2.005, 0.298, 0.09, 0.018, 0.018);

    // Small violet shoulder emblem.
    box(this.model, purpleBright, -0.34, 1.62, 0.19, 0.12, 0.12, 0.035, 0, 0, 0.15);

    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 1.6),
      new THREE.MeshBasicMaterial({ map: makeShadowTexture(), transparent: true, depthWrite: false })
    );
    this.shadow.rotation.x = -Math.PI / 2;
    scene.add(this.shadow);
    this.respawn();

    // Load the supplied textured Shadow Hunter GLB asynchronously.
    // The procedural character remains visible as a fallback until the model is ready.
    const loader = new GLTFLoader();
    const modelUrl = new URL('./assets/shadow-hunter.glb.gz', import.meta.url).href;
    fetch(modelUrl).then(async (response) => {
      if (!response.ok) throw new Error(`Model download failed: ${response.status}`);
      if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot decompress the optimized character file.');
      const stream = response.body.pipeThrough(new DecompressionStream('gzip'));
      return await new Response(stream).arrayBuffer();
    }).then((arrayBuffer) => new Promise((resolve, reject) => {
      loader.parse(arrayBuffer, new URL('./assets/', import.meta.url).href, resolve, reject);
    })).then((gltf) => {
      const imported = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(imported);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      bounds.getSize(size);
      bounds.getCenter(center);
      if (!Number.isFinite(size.y) || size.y <= 0) return;

      // Fit the imported model to the existing player height and ground origin.
      const targetHeight = 2.35;
      const scale = targetHeight / size.y;
      imported.scale.setScalar(scale);
      imported.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
      imported.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = false;
          obj.receiveShadow = false;
          obj.frustumCulled = true;
        }
      });

      // Keep the original movement/physics/camera code intact. This GLB has no rig,
      // so it follows the player and bobs/leans, but does not have limb animation.
      for (const child of this.model.children) child.visible = false;
      this.model.add(imported);
      this.importedModel = imported;
    }).catch((error) => {
      console.error('Shadow Hunter compressed GLB could not be loaded; using fallback model.', error);
    });
  }

  get pos() { return this.body.pos; }
  get dashing() { return this.body.dashing; }
  get dashReady() { return this.body.dashReady; }

  respawn() {
    this.body.respawn(this.cfg.spawnX, this.cfg.spawnZ);
    this.facing = this.cfg.spawnYaw;
    this._sync();
  }

  update(dt, input, camYaw, active) {
    const b = this.body;
    let wx = 0, wz = 0, jump = false, dash = false;
    if (active) {
      input.getMove(this._move);
      const sy = Math.sin(camYaw), cy = Math.cos(camYaw);
      wx = this._move.x * cy - this._move.y * sy;
      wz = -this._move.x * sy - this._move.y * cy;
      jump = input.jumpQueued;
      dash = input.dashQueued;
    }
    const m = Math.hypot(wx, wz);
    b.step(dt, wx, wz, jump, dash, Math.sin(this.facing), Math.cos(this.facing));
    let target = this.facing;
    if (b.dashing) target = Math.atan2(b.dashX, b.dashZ);
    else if (m > 0.1) target = Math.atan2(wx, wz);
    this.facing = lerpAngle(this.facing, target, 1 - Math.exp(-14 * dt));

    const speed = Math.hypot(b.vel.x, b.vel.z);
    const run = Math.min(1, speed / this.cfg.walkSpeed);
    if (b.grounded) this.phase += dt * (3 + speed * 1.4);
    const swing = Math.sin(this.phase) * run * 0.72;
    const air = b.grounded ? 0 : 1;
    this.legL.rotation.x = swing * (1 - air) + air * 0.45;
    this.legR.rotation.x = -swing * (1 - air) - air * 0.18;
    this.armL.rotation.x = -swing * (1 - air) - air * 1.0;
    this.armR.rotation.x = swing * (1 - air) - air * 1.0;
    if (b.landImpact > 0) this.squash = Math.min(1, b.landImpact / 18 + 0.3);
    this.squash *= Math.exp(-10 * dt);
    const stretchY = !b.grounded && b.vel.y > 0 ? 0.04 : 0;
    this.model.scale.set(1 + this.squash * 0.05, 1 - this.squash * 0.08 + stretchY, b.dashing ? 1.12 : 1);
    this.model.position.y = b.grounded ? Math.abs(Math.sin(this.phase)) * 0.045 * run : 0;
    this.model.rotation.x = b.dashing ? 0.35 : run * 0.08;
    this._sync();
  }

  _sync() {
    const p = this.body.pos;
    this.group.position.set(p.x, p.y, p.z);
    this.group.rotation.y = this.facing;
    const gy = this.world.groundHeight(p.x, p.z, p.y, this.cfg.radius);
    const h = Math.max(0, p.y - gy);
    this.shadow.position.set(p.x, gy + 0.03, p.z);
    this.shadow.scale.setScalar(1 / (1 + h * 0.3));
    this.shadow.material.opacity = 1 / (1 + h * 0.4);
  }
}
