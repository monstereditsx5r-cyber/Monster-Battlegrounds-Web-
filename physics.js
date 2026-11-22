// MONSTER BATTLEGROUNDS - collision and movement (no graphics code here)
// Obstacles are simple boxes that go from the floor up to a "top" height.
// You can walk up steps lower than STEP_HEIGHT, jump onto taller ones, and
// get pushed out of the sides of boxes you cannot climb.

export const STEP_HEIGHT = 0.35;

export class World {
  constructor(half) {
    this.half = half;
    this.boxes = [];
  }

  addBox(cx, cz, w, d, top) {
    const b = { minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, top };
    this.boxes.push(b);
    return b;
  }

  // Height of the surface a body can stand on at (x, z), given where its feet are.
  groundHeight(x, z, feetY, r) {
    const m = r * 0.5;
    let h = 0;
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (b.top <= h || b.top > feetY + STEP_HEIGHT) continue;
      if (x > b.minX - m && x < b.maxX + m && z > b.minZ - m && z < b.maxZ + m) h = b.top;
    }
    return h;
  }

  // Highest surface exactly at a point (used to place pickups).
  surfaceHeight(x, z) {
    let h = 0;
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (b.top > h && x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) h = b.top;
    }
    return h;
  }

  // Is this 3D point inside an obstacle? (used to keep the camera out of walls)
  isSolid(x, y, z, margin) {
    const m = margin || 0;
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (y < b.top + m && x > b.minX - m && x < b.maxX + m && z > b.minZ - m && z < b.maxZ + m) return true;
    }
    return false;
  }

  // Push a circle (p.x, p.z, radius r) out of any box it cannot climb, and keep it inside the arena.
  pushOut(p, r) {
    for (let i = 0; i < this.boxes.length; i++) {
      const b = this.boxes[i];
      if (p.y >= b.top - STEP_HEIGHT) continue; // feet are high enough: not a wall for us
      const cx = p.x < b.minX ? b.minX : p.x > b.maxX ? b.maxX : p.x;
      const cz = p.z < b.minZ ? b.minZ : p.z > b.maxZ ? b.maxZ : p.z;
      const dx = p.x - cx;
      const dz = p.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        const k = (r - d) / d;
        p.x += dx * k;
        p.z += dz * k;
      } else {
        // centre is inside the box: leave through the nearest face
        const l = p.x - b.minX, rt = b.maxX - p.x, t = p.z - b.minZ, bt = b.maxZ - p.z;
        const m = Math.min(l, rt, t, bt);
        if (m === l) p.x = b.minX - r;
        else if (m === rt) p.x = b.maxX + r;
        else if (m === t) p.z = b.minZ - r;
        else p.z = b.maxZ + r;
      }
    }
    const lim = this.half - r;
    if (p.x > lim) p.x = lim; else if (p.x < -lim) p.x = -lim;
    if (p.z > lim) p.z = lim; else if (p.z < -lim) p.z = -lim;
  }
}

// A character that walks, jumps (with double jump) and dashes.
export class Body {
  constructor(world, cfg) {
    this.world = world;
    this.cfg = cfg;
    this.pos = { x: 0, y: 0, z: 0 };
    this.vel = { x: 0, y: 0, z: 0 };
    this.grounded = true;
    this.airJumps = cfg.airJumps;
    this.coyote = 0;
    this.jumpBuf = 0;
    this.dashT = 0;
    this.dashCd = 0;
    this.dashX = 0;
    this.dashZ = 1;
    this.landImpact = 0; // > 0 on the frame we land hard
    this.jumped = false; // true on the frame we jump
  }

  respawn(x, z) {
    this.pos.x = x; this.pos.y = 0; this.pos.z = z;
    this.vel.x = this.vel.y = this.vel.z = 0;
    this.grounded = true;
    this.airJumps = this.cfg.airJumps;
    this.dashT = 0;
    this.dashCd = 0;
    this.coyote = 0;
    this.jumpBuf = 0;
  }

  get dashing() { return this.dashT > 0; }
  get dashReady() { return this.dashCd <= 0 ? 1 : 1 - this.dashCd / this.cfg.dashCooldown; }

  // wx, wz: wanted direction in world space (length 0..1)
  // fx, fz: the way the character is facing (used if you dash while standing still)
  step(dt, wx, wz, jumpPressed, dashPressed, fx, fz) {
    const c = this.cfg, w = this.world, p = this.pos, v = this.vel;
    this.landImpact = 0;
    this.jumped = false;

    if (this.dashCd > 0) this.dashCd -= dt;
    if (dashPressed && this.dashCd <= 0) {
      const m = Math.hypot(wx, wz);
      if (m > 0.1) { this.dashX = wx / m; this.dashZ = wz / m; }
      else { this.dashX = fx; this.dashZ = fz; }
      this.dashT = c.dashTime;
      this.dashCd = c.dashCooldown;
    }

    const dashing = this.dashT > 0;
    if (dashing) {
      v.x = this.dashX * c.dashSpeed;
      v.z = this.dashZ * c.dashSpeed;
      this.dashT -= dt;
    } else {
      const k = 1 - Math.exp(-(this.grounded ? c.accelGround : c.accelAir) * dt);
      v.x += (wx * c.walkSpeed - v.x) * k;
      v.z += (wz * c.walkSpeed - v.z) * k;
    }

    // jumping (with a short "remember the press" buffer and edge forgiveness)
    if (jumpPressed) this.jumpBuf = c.jumpBuffer;
    else if (this.jumpBuf > 0) this.jumpBuf -= dt;
    if (this.jumpBuf > 0) {
      if (this.grounded || this.coyote > 0) {
        v.y = c.jumpSpeed; this.grounded = false; this.coyote = 0; this.jumpBuf = 0; this.jumped = true;
      } else if (this.airJumps > 0) {
        this.airJumps--; v.y = c.jumpSpeed * 0.95; this.jumpBuf = 0; this.jumped = true;
      }
    }

    // horizontal move + wall collision
    p.x += v.x * dt;
    p.z += v.z * dt;
    w.pushOut(p, c.radius);

    // vertical move + landing
    const prevY = p.y;
    v.y -= (dashing ? c.gravity * 0.25 : c.gravity) * dt;
    if (v.y < -32) v.y = -32;
    p.y += v.y * dt;
    const gh = w.groundHeight(p.x, p.z, prevY, c.radius);
    const was = this.grounded;
    if (p.y <= gh && v.y <= 0) {
      if (!was && v.y < -6) this.landImpact = -v.y;
      p.y = gh; v.y = 0; this.grounded = true; this.airJumps = c.airJumps;
    } else {
      this.grounded = false;
    }
    this.coyote = this.grounded ? c.coyote : Math.max(0, this.coyote - dt);
  }
}
