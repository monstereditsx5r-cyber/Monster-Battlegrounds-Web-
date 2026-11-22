// MONSTER BATTLEGROUNDS - the player monster (model + animation)
// The model faces +Z. Movement rules live in physics.js.

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { Body } from './physics.js';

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
  grd.addColorStop(0, 'rgba(0,0,0,0.7)');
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

    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x8c45ff });
    const bellyMat = new THREE.MeshLambertMaterial({ color: 0xc9a4ff });
    const limbMat = new THREE.MeshLambertMaterial({ color: 0x5a2bb8 });
    const hornMat = new THREE.MeshLambertMaterial({ color: 0xf2f0ff });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x00eaff });

    const add = (geo, mat, parent, x, y, z) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };

    const torso = add(new THREE.SphereGeometry(0.55, 12, 9), bodyMat, this.model, 0, 1.05, 0);
    torso.scale.set(1, 1.12, 0.95);
    const belly = add(new THREE.SphereGeometry(0.4, 10, 8), bellyMat, this.model, 0, 0.95, 0.3);
    belly.scale.set(1, 1.1, 0.5);
    add(new THREE.SphereGeometry(0.42, 12, 9), bodyMat, this.model, 0, 1.8, 0.05);

    const eyeGeo = new THREE.BoxGeometry(0.2, 0.08, 0.08);
    const eyeL = add(eyeGeo, eyeMat, this.model, -0.17, 1.88, 0.4); eyeL.rotation.z = -0.35;
    const eyeR = add(eyeGeo, eyeMat, this.model, 0.17, 1.88, 0.4); eyeR.rotation.z = 0.35;

    const hornGeo = new THREE.ConeGeometry(0.1, 0.42, 6);
    const hornL = add(hornGeo, hornMat, this.model, -0.24, 2.2, 0.02); hornL.rotation.z = 0.35;
    const hornR = add(hornGeo, hornMat, this.model, 0.24, 2.2, 0.02); hornR.rotation.z = -0.35;

    const spikeGeo = new THREE.ConeGeometry(0.1, 0.3, 5);
    [[1.45, -0.5], [1.15, -0.55], [0.85, -0.5]].forEach(([y, z]) => {
      const s = add(spikeGeo, hornMat, this.model, 0, y, z);
      s.rotation.x = -1.9;
    });

    const tail = add(new THREE.ConeGeometry(0.13, 0.7, 6), limbMat, this.model, 0, 0.85, -0.65);
    tail.rotation.x = -1.2;

    const armGeo = new THREE.SphereGeometry(0.17, 8, 6);
    const makeArm = (x) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 1.35, 0);
      this.model.add(pivot);
      const a = add(armGeo, limbMat, pivot, 0, -0.3, 0); a.scale.set(1, 2.2, 1);
      add(armGeo, hornMat, pivot, 0, -0.68, 0);
      return pivot;
    };
    this.armL = makeArm(-0.64);
    this.armR = makeArm(0.64);

    const legGeo = new THREE.CylinderGeometry(0.16, 0.14, 0.5, 6);
    const footGeo = new THREE.BoxGeometry(0.3, 0.15, 0.42);
    const makeLeg = (x) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.6, 0);
      this.model.add(pivot);
      add(legGeo, limbMat, pivot, 0, -0.25, 0);
      add(footGeo, bodyMat, pivot, 0, -0.52, 0.07);
      return pivot;
    };
    this.legL = makeLeg(-0.25);
    this.legR = makeLeg(0.25);

    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 1.6),
      new THREE.MeshBasicMaterial({ map: makeShadowTexture(), transparent: true, depthWrite: false })
    );
    this.shadow.rotation.x = -Math.PI / 2;
    scene.add(this.shadow);

    this.respawn();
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
      // camera-relative: forward = (-sin, -cos), right = (cos, -sin)
      const sy = Math.sin(camYaw), cy = Math.cos(camYaw);
      wx = this._move.x * cy - this._move.y * sy;
      wz = -this._move.x * sy - this._move.y * cy;
      jump = input.jumpQueued;
      dash = input.dashQueued;
    }

    const m = Math.hypot(wx, wz);
    b.step(dt, wx, wz, jump, dash, Math.sin(this.facing), Math.cos(this.facing));

    // turn to face where we're going
    let target = this.facing;
    if (b.dashing) target = Math.atan2(b.dashX, b.dashZ);
    else if (m > 0.1) target = Math.atan2(wx, wz);
    this.facing = lerpAngle(this.facing, target, 1 - Math.exp(-14 * dt));

    // animation
    const speed = Math.hypot(b.vel.x, b.vel.z);
    const run = Math.min(1, speed / this.cfg.walkSpeed);
    if (b.grounded) this.phase += dt * (3 + speed * 1.4);
    const swing = Math.sin(this.phase) * run * 0.85;
    const air = b.grounded ? 0 : 1;
    this.legL.rotation.x = swing * (1 - air) + air * 0.5;
    this.legR.rotation.x = -swing * (1 - air) - air * 0.2;
    this.armL.rotation.x = -swing * (1 - air) - air * 1.2;
    this.armR.rotation.x = swing * (1 - air) - air * 1.2;

    if (b.landImpact > 0) this.squash = Math.min(1, b.landImpact / 18 + 0.3);
    this.squash *= Math.exp(-10 * dt);

    const stretchY = !b.grounded && b.vel.y > 0 ? 0.06 : 0;
    this.model.scale.set(1 + this.squash * 0.12, 1 - this.squash * 0.2 + stretchY, b.dashing ? 1.25 : 1);
    this.model.position.y = b.grounded ? Math.abs(Math.sin(this.phase)) * 0.06 * run : 0;
    this.model.rotation.x = b.dashing ? 0.5 : run * 0.18;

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
