// MONSTER BATTLEGROUNDS - settings
// Change numbers here to tune how the game feels. No other file needs editing.

export const CONFIG = {
  arenaHalf: 30, // arena is 60 x 60 units (half-size = 30)

  player: {
    radius: 0.5,
    walkSpeed: 6.5,
    accelGround: 16, // higher = snappier start/stop on the ground
    accelAir: 5,     // lower = floatier steering in the air
    jumpSpeed: 9.5,
    gravity: 26,
    airJumps: 1,     // 1 = double jump
    dashSpeed: 17,
    dashTime: 0.18,
    dashCooldown: 1.3,
    coyote: 0.1,     // seconds you can still jump after walking off an edge
    jumpBuffer: 0.12,// seconds a jump press is remembered before landing
    spawnX: 0,
    spawnZ: 20,
    spawnYaw: Math.PI, // model faces +Z at 0, so PI = facing the arena centre
  },

  camera: {
    distance: 7.5,
    minDistance: 2.2,
    height: 1.7,
    startPitch: 0.38,
    minPitch: 0.08,
    maxPitch: 1.25,
    touchSens: 0.0055,
    mouseSens: 0.004,
    keyTurnSpeed: 2.2,
    follow: 12,       // camera follow smoothing
    fov: 62,
    fovPortrait: 78,  // wider view when the phone is held upright
    fovDash: 8,       // extra FOV while dashing
  },

  pickups: {
    radius: 1.3,
    respawn: 15, // seconds
  },

  quality: {
    lowScale: 0.7,   // render resolution multiplier in LOW
    autoStart: 1.25, // starting resolution multiplier in AUTO (capped by screen)
    autoMax: 1.5,
    autoMin: 0.6,
  },
};
