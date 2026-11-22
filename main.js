// MONSTER BATTLEGROUNDS - main game file
// Sets up the renderer, camera, game loop and HUD.

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { Input } from './input.js';
import { buildArena } from './world.js';
import { Player } from './player.js';

window.__mbStarted = true; // tells index.html that the scripts loaded

const $ = (id) => document.getElementById(id);

function fail(msg) {
  const box = $('error');
  box.querySelector('p').textContent = msg;
  box.hidden = false;
  $('startBtn').disabled = true;
  $('statusText').textContent = '';
}

try {
  boot();
} catch (err) {
  console.error(err);
  fail('The game could not start: ' + (err && err.message ? err.message : err));
}

function boot() {
  const cfg = CONFIG;
  const dpr = window.devicePixelRatio || 1;

  // ---------- renderer ----------
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  } catch (e) {
    fail('This browser could not start WebGL (3D graphics). Update Chrome and try again.');
    return;
  }
  renderer.setPixelRatio(Math.min(dpr, cfg.quality.autoStart));
  renderer.setSize(innerWidth, innerHeight);
  $('game').appendChild(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    fail('The graphics context was lost. Reload the page.');
  });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(cfg.camera.fov, innerWidth / innerHeight, 0.1, 400);

  const arena = buildArena(scene);
  const world = arena.world;
  const player = new Player(scene, world);

  const input = new Input({
    layer: $('touch-layer'),
    stickBase: $('stickBase'),
    stickKnob: $('stickKnob'),
    jumpBtn: $('jumpBtn'),
    dashBtn: $('dashBtn'),
  });

  // ---------- state ----------
  let started = false;
  let time = 0;
  let cores = 0;
  let camYaw = 0;
  let camPitch = cfg.camera.startPitch;
  let camDist = cfg.camera.distance;
  const camTarget = new THREE.Vector3(player.pos.x, player.pos.y + cfg.camera.height, player.pos.z);

  // ---------- quality ----------
  const Q = { mode: 'auto', pr: 1, cap: Math.min(dpr, cfg.quality.autoMax), ok: 0 };
  function applyPR(pr) {
    Q.pr = pr;
    renderer.setPixelRatio(pr);
    renderer.setSize(innerWidth, innerHeight);
  }
  function setQuality(mode) {
    Q.mode = mode;
    Q.ok = 0;
    if (mode === 'low') { applyPR(cfg.quality.lowScale); arena.setDetail(false); }
    else if (mode === 'high') { applyPR(Math.min(dpr, 2)); arena.setDetail(true); }
    else { applyPR(Math.min(dpr, cfg.quality.autoStart)); arena.setDetail(true); }
    $('qualityBtn').textContent = 'Quality: ' + mode;
  }
  setQuality('auto');
  $('qualityBtn').addEventListener('click', () => {
    setQuality(Q.mode === 'auto' ? 'low' : Q.mode === 'low' ? 'high' : 'auto');
  });

  // ---------- HUD ----------
  const coresEl = $('coresVal'), fpsEl = $('fpsVal'), dashFill = $('dashFill'), toast = $('toast');
  let lastDash = -1, toastTimer = 0;
  function showToast(text) {
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 900);
  }

  // ---------- start / pause ----------
  function setPlaying(on) {
    started = on;
    input.enabled = on;
    if (!on) input.reset();
    document.body.classList.toggle('playing', on);
    $('overlay').hidden = on;
  }
  $('startBtn').addEventListener('click', () => {
    $('startBtn').textContent = 'Resume';
    setPlaying(true);
  });
  $('pauseBtn').addEventListener('click', () => setPlaying(false));
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && started) setPlaying(false); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && started) setPlaying(false); });

  const fsBtn = $('fsBtn');
  if (document.documentElement.requestFullscreen) {
    fsBtn.addEventListener('click', async () => {
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
          if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
        } else {
          await document.exitFullscreen();
        }
      } catch (_) { /* some browsers refuse; ignore */ }
    });
  } else {
    fsBtn.hidden = true;
  }

  // ---------- resize ----------
  function onResize() {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = baseFov();
    camera.updateProjectionMatrix();
  }
  function baseFov() { return innerWidth / innerHeight < 1 ? cfg.camera.fovPortrait : cfg.camera.fov; }
  addEventListener('resize', onResize);
  addEventListener('orientationchange', () => setTimeout(onResize, 200));
  onResize();

  // ---------- camera ----------
  function updateCamera(dt) {
    const c = cfg.camera;
    const follow = 1 - Math.exp(-c.follow * dt);
    camTarget.x += (player.pos.x - camTarget.x) * follow;
    camTarget.y += (player.pos.y + c.height - camTarget.y) * follow;
    camTarget.z += (player.pos.z - camTarget.z) * follow;

    const cp = Math.cos(camPitch), sp = Math.sin(camPitch);
    const dx = Math.sin(camYaw) * cp, dy = sp, dz = Math.cos(camYaw) * cp;

    // pull the camera closer if an obstacle is in the way
    let allowed = c.distance;
    for (let i = 1; i <= 8; i++) {
      const f = (i / 8) * c.distance;
      if (world.isSolid(camTarget.x + dx * f, camTarget.y + dy * f, camTarget.z + dz * f, 0.3)) {
        allowed = Math.max(c.minDistance, ((i - 1) / 8) * c.distance);
        break;
      }
    }
    if (allowed < camDist) camDist = allowed;
    else camDist += (allowed - camDist) * (1 - Math.exp(-4 * dt));

    const lim = cfg.arenaHalf - 0.6;
    let cx = camTarget.x + dx * camDist, cy = camTarget.y + dy * camDist, cz = camTarget.z + dz * camDist;
    cx = Math.max(-lim, Math.min(lim, cx));
    cz = Math.max(-lim, Math.min(lim, cz));
    cy = Math.max(0.5, cy);
    camera.position.set(cx, cy, cz);
    camera.lookAt(camTarget);

    const wantFov = baseFov() + (player.dashing ? c.fovDash : 0);
    if (Math.abs(camera.fov - wantFov) > 0.05) {
      camera.fov += (wantFov - camera.fov) * (1 - Math.exp(-12 * dt));
      camera.updateProjectionMatrix();
    }
  }

  // ---------- main loop ----------
  let last = performance.now();
  let fpsFrames = 0, fpsTime = 0, warm = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000;
    last = now;
    if (raw <= 0) return;
    const dt = Math.min(raw, 0.05);

    if (started) {
      time += dt;
      const c = cfg.camera;
      camYaw -= input.lookYaw + input.keyTurn * c.keyTurnSpeed * dt;
      camPitch = Math.max(c.minPitch, Math.min(c.maxPitch, camPitch + input.lookPitch));
    } else {
      camYaw += dt * 0.12; // slow orbit behind the menu
    }

    player.update(dt, input, camYaw, started);
    arena.update(time);

    if (started) {
      const got = arena.pickups.collect(player.pos.x, player.pos.y, player.pos.z, time);
      if (got) { cores += got; coresEl.textContent = cores; showToast('+' + got + ' core'); }
    }

    updateCamera(dt);
    renderer.render(scene, camera);

    // dash button fill
    const dr = Math.round(player.dashReady * 20) / 20;
    if (dr !== lastDash) {
      lastDash = dr;
      dashFill.style.transform = 'scaleY(' + (1 - dr) + ')';
      $('dashBtn').classList.toggle('ready', dr >= 1);
    }

    input.endFrame();

    // FPS counter + automatic resolution control
    if (raw > 0.5) { fpsFrames = 0; fpsTime = 0; return; } // tab was asleep
    fpsFrames++;
    fpsTime += raw;
    if (fpsTime >= 1) {
      const fps = fpsFrames / fpsTime;
      fpsFrames = 0; fpsTime = 0;
      fpsEl.textContent = Math.round(fps) + ' fps';
      if (started) warm += 1;
      if (Q.mode === 'auto' && started && warm > 3) {
        if (fps < 40 && Q.pr > cfg.quality.autoMin + 0.01) {
          applyPR(Math.max(cfg.quality.autoMin, Q.pr * 0.85));
          Q.ok = 0;
        } else if (fps < 35 && Q.pr <= cfg.quality.autoMin + 0.01) {
          arena.setDetail(false); // last resort: hide distant scenery
        } else if (fps >= 58) {
          if (++Q.ok >= 4 && Q.pr < Q.cap - 0.01) { applyPR(Math.min(Q.cap, Q.pr * 1.12)); Q.ok = 0; }
        } else {
          Q.ok = 0;
        }
      }
    }
  }

  $('statusText').textContent = 'Arena ready';
  $('startBtn').disabled = false;
  requestAnimationFrame(frame);
}
