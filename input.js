// MONSTER BATTLEGROUNDS - input
// Touch:    left side = floating joystick, anywhere else = drag to turn the camera,
//           JUMP and DASH buttons.
// Keyboard: WASD / arrows move, Space jump, Shift (or F) dash, Q / E turn the camera.
// Mouse:    drag to turn the camera.

import { CONFIG } from './config.js';

const STICK_RADIUS = 56; // px

export class Input {
  constructor(els) {
    this.els = els; // { layer, stickBase, stickKnob, jumpBtn, dashBtn }
    this.enabled = false;
    this.keys = new Set();
    this.stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
    this.look = { id: null, lx: 0, ly: 0, touch: true };
    this.lookYaw = 0;   // camera turn requested this frame (radians)
    this.lookPitch = 0;
    this.jumpQueued = false;
    this.dashQueued = false;
    this._bind();
  }

  // direction the player wants to move, relative to the camera. x = right, y = forward. Length 0..1.
  getMove(out) {
    const k = this.keys;
    let x = 0, y = 0;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (x || y) { const m = Math.hypot(x, y); x /= m; y /= m; }
    if (this.stick.id !== null) {
      const sx = this.stick.x, sy = -this.stick.y;
      const m = Math.hypot(sx, sy);
      if (m > 0.12) {
        const s = Math.min(1, (m - 0.12) / 0.88);
        x = (sx / m) * s;
        y = (sy / m) * s;
      }
    }
    out.x = x; out.y = y;
  }

  get keyTurn() {
    return (this.keys.has('KeyQ') ? 1 : 0) - (this.keys.has('KeyE') ? 1 : 0);
  }

  endFrame() {
    this.lookYaw = 0;
    this.lookPitch = 0;
    this.jumpQueued = false;
    this.dashQueued = false;
  }

  reset() {
    this.keys.clear();
    this._releaseStick();
    this.look.id = null;
    this.endFrame();
  }

  _releaseStick() {
    this.stick.id = null; this.stick.x = 0; this.stick.y = 0;
    this.els.stickBase.classList.remove('on');
  }

  _bind() {
    const { layer, stickBase, stickKnob, jumpBtn, dashBtn } = this.els;
    const st = this.stick, lk = this.look;

    layer.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      const isTouch = e.pointerType !== 'mouse';
      if (isTouch && st.id === null && e.clientX < innerWidth * 0.45 && e.clientY > innerHeight * 0.3) {
        st.id = e.pointerId; st.ox = e.clientX; st.oy = e.clientY; st.x = 0; st.y = 0;
        stickBase.style.transform = 'translate(' + (st.ox - STICK_RADIUS) + 'px,' + (st.oy - STICK_RADIUS) + 'px)';
        stickKnob.style.transform = 'translate(0px,0px)';
        stickBase.classList.add('on');
      } else if (lk.id === null) {
        lk.id = e.pointerId; lk.lx = e.clientX; lk.ly = e.clientY; lk.touch = isTouch;
      } else {
        return;
      }
      try { layer.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    });

    layer.addEventListener('pointermove', (e) => {
      if (e.pointerId === st.id) {
        let dx = e.clientX - st.ox, dy = e.clientY - st.oy;
        const m = Math.hypot(dx, dy);
        if (m > STICK_RADIUS) { dx = (dx / m) * STICK_RADIUS; dy = (dy / m) * STICK_RADIUS; }
        st.x = dx / STICK_RADIUS; st.y = dy / STICK_RADIUS;
        stickKnob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      } else if (e.pointerId === lk.id) {
        const s = lk.touch ? CONFIG.camera.touchSens : CONFIG.camera.mouseSens;
        this.lookYaw += (e.clientX - lk.lx) * s;
        this.lookPitch += (e.clientY - lk.ly) * s;
        lk.lx = e.clientX; lk.ly = e.clientY;
      }
    });

    const up = (e) => {
      if (e.pointerId === st.id) this._releaseStick();
      if (e.pointerId === lk.id) lk.id = null;
    };
    layer.addEventListener('pointerup', up);
    layer.addEventListener('pointercancel', up);
    layer.addEventListener('contextmenu', (e) => e.preventDefault());

    const hold = (btn, onDown) => {
      btn.addEventListener('pointerdown', (e) => {
        if (!this.enabled) return;
        e.preventDefault();
        btn.classList.add('down');
        onDown();
      });
      const off = (e) => { e.preventDefault(); btn.classList.remove('down'); };
      btn.addEventListener('pointerup', off);
      btn.addEventListener('pointercancel', off);
      btn.addEventListener('pointerleave', off);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    hold(jumpBtn, () => { this.jumpQueued = true; });
    hold(dashBtn, () => { this.dashQueued = true; });

    addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'Space') this.jumpQueued = true;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyF') this.dashQueued = true;
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.reset());

    // stop the phone browser from zooming / scrolling while playing
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('touchmove', (e) => { if (this.enabled) e.preventDefault(); }, { passive: false });
  }
}
