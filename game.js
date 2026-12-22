"use strict";

/* ==========================================================================
   G1286: OBSIDIAN POLARISCOPE
   --------------------------------------------------------------------------
   HOW TO PLAY
   Operate vitric-edge polariscope stations inside a volcanic glass quarry.
   Cross the polarizer and analyzer filters (near 90° apart) and match each
   bridge's hidden stress angle to reveal its spectral fringe lines. Bridges
   only fill their scan ring while illuminated by the rotating overhead
   spotlight cone. In Level 2, watch for flickering cleavage plane warnings
   and reposition before cracks shatter a station base.

   CONTROLS (KEYBOARD & MOUSE)
   - ← / → or A / D or Click station   : Select polariscope station
   - Q / E or Drag polarizer disc        : Rotate polarizer filter
   - Z / C or Wheel or Drag analyzer disc: Rotate analyzer filter
   - P / Esc                             : Pause / resume game
   - K or Speaker icon                   : Mute / unmute audio
   - R                                   : Instant restart level
   - N                                   : Next level (on win screen)
   - M                                   : Return to main menu
   - Enter / Space                       : Start / dismiss intro card
   - 1 / 2                               : Switch between Level 1 & Level 2

   WIN / LOSE CONDITIONS
   - WIN : Scan all bridges before the level timer runs out.
           (Clearing Level 1 unlocks Level 2.)
   - LOSE: Stability reaches 0% or the timer expires.

   SCOPE
   Two levels, keyboard & mouse input, procedural Web Audio & Canvas art
   (zero libraries, zero external assets), clear win/lose states, instant
   restart.
   ========================================================================== */

/* ==========================================================================
   CONFIG
   ========================================================================== */
const GAME_STATES = Object.freeze({
  MENU: "MENU",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  WIN: "WIN",
  LOSE: "LOSE"
});

const CONFIG = Object.freeze({
  WIDTH: 960,
  HEIGHT: 640,
  MAX_DT_MS: 50,
  MAX_DT: 0.05,
  HORIZON_Y: 430,
  FLOOR_Y: 454,
  PARALLAX_MARGIN: 64,
  EMBER_COUNT: 42,
  DUST_COUNT: 34,
  PILLAR_WIDTH: 44,
  LEVELS: Object.freeze([
    Object.freeze({
      id: 1,
      name: "LEVEL 1 • GUIDED CALIBRATION",
      objective: "Scan all bridges",
      timeLimit: 120,
      hasCleavagePlanes: false,
      spotlight: Object.freeze({
        angularSpeed: 0.18,
        halfAngleRad: 0.42,
        sweepAmpRad: 0.56
      }),
      bridges: Object.freeze([
        Object.freeze({ x: 168, y: 266, w: 244, h: 24, targetAngle: 32, tolerance: 28 }),
        Object.freeze({ x: 548, y: 288, w: 244, h: 24, targetAngle: 122, tolerance: 28 })
      ]),
      stations: Object.freeze([
        Object.freeze({ x: 290, y: 500, polarizerAngle: 0, analyzerAngle: 90, bridgeIndex: 0 }),
        Object.freeze({ x: 670, y: 500, polarizerAngle: 18, analyzerAngle: 108, bridgeIndex: 1 })
      ]),
      guidedHints: Object.freeze([
        "Select a station",
        "Rotate the filters until the lines glow",
        "Wait for the light to reach the bridge"
      ])
    }),
    Object.freeze({
      id: 2,
      name: "LEVEL 2 • SHATTERED FRACTURE",
      objective: "Scan all 5 bridges",
      timeLimit: 150,
      hasCleavagePlanes: true,
      spotlight: Object.freeze({
        angularSpeed: 0.32,
        halfAngleRad: 0.30,
        sweepAmpRad: 0.72
      }),
      bridges: Object.freeze([
        Object.freeze({ x: 70, y: 230, w: 156, h: 22, targetAngle: 24, tolerance: 18 }),
        Object.freeze({ x: 248, y: 318, w: 156, h: 22, targetAngle: 68, tolerance: 17 }),
        Object.freeze({ x: 402, y: 214, w: 156, h: 22, targetAngle: 112, tolerance: 16 }),
        Object.freeze({ x: 556, y: 318, w: 156, h: 22, targetAngle: 146, tolerance: 17 }),
        Object.freeze({ x: 734, y: 230, w: 156, h: 22, targetAngle: 42, tolerance: 18 })
      ]),
      stations: Object.freeze([
        Object.freeze({ x: 148, y: 500, polarizerAngle: 0, analyzerAngle: 90, bridgeIndices: Object.freeze([0]) }),
        Object.freeze({ x: 348, y: 516, polarizerAngle: 25, analyzerAngle: 115, bridgeIndices: Object.freeze([1, 2]) }),
        Object.freeze({ x: 612, y: 516, polarizerAngle: 50, analyzerAngle: 140, bridgeIndices: Object.freeze([3]) }),
        Object.freeze({ x: 812, y: 500, polarizerAngle: 10, analyzerAngle: 100, bridgeIndices: Object.freeze([4]) })
      ]),
      cleavageSchedule: Object.freeze({
        seed: 202612,
        count: 10,
        firstWarnAt: 8.0,
        interval: 14.0,
        warningDuration: 3.0,
        shatterDuration: 1.35
      })
    })
  ]),
  BRIDGES: Object.freeze([
    Object.freeze({ x: 112, y: 238, w: 224, h: 24, targetAngle: 28, tolerance: 12 }),
    Object.freeze({ x: 368, y: 312, w: 224, h: 24, targetAngle: 74, tolerance: 12 }),
    Object.freeze({ x: 624, y: 256, w: 224, h: 24, targetAngle: 128, tolerance: 12 })
  ]),
  STATIONS: Object.freeze([
    Object.freeze({ x: 224, y: 492, polarizerAngle: 0, analyzerAngle: 90, bridgeIndex: 0 }),
    Object.freeze({ x: 480, y: 516, polarizerAngle: 20, analyzerAngle: 110, bridgeIndex: 1 }),
    Object.freeze({ x: 736, y: 492, polarizerAngle: 45, analyzerAngle: 135, bridgeIndex: 2 })
  ]),
  STATION_DISC_RADIUS: 22,
  STATION_ANALYZER_OFFSET_X: 34,
  STATION_POLARIZER_OFFSET_X: -34,
  FILTER_ROTATE_ACCEL: 540,
  FILTER_MAX_SPEED: 150,
  FILTER_DAMPING: 9.5,
  WHEEL_IMPULSE: 88,
  DISC_HIT_PADDING: 8,
  ALIGNMENT_FALLOFF_DEG: 48,
  ALIGNMENT_CLOSE_THRESHOLD: 0.32,
  ALIGNMENT_PERFECT_THRESHOLD: 0.72,
  REVEAL_LERP_SPEED: 8.0,
  BRIDGE_CONE_SAMPLES: 7,
  BRIDGE_SCAN_RATE: 0.85,
  BRIDGE_SCAN_DECAY_RATE: 0.04,
  BRIDGE_FLASH_DECAY_RATE: 1.5,
  BRIDGE_MIN_LIT_RATIO: 0.25,
  CLEAVAGE: Object.freeze({
    segments: 10,
    jitter: 9,
    shardCountPerStep: 4,
    burstShards: 12,
    maxShards: 180,
    shardGravity: 420,
    damageRadius: 32,
    fadeDuration: 2.6,
    warningCore: "#ffd1b3",
    warningLine: "#ff6b4a",
    warningGlow: "rgba(255, 92, 64, 0.85)",
    warningBand: "rgba(255, 86, 56, 0.14)",
    shatterCore: "#fff5ec",
    shatterEdge: "#5ce1e6"
  }),
  STABILITY: Object.freeze({
    max: 100,
    drainPerSec: 16,
    probeRadius: 18,
    stationBaseOffsetY: 18,
    stationBaseRadius: 36,
    stationDisableDuration: 2.8,
    stationRepairDuration: 4.5,
    repositionAlertDuration: 3.4,
    shakeIntensity: 9,
    shakeDecay: 24,
    hudFlashDecay: 2.8,
    sparkRate: 18
  }),
  PROBE_SLIDE_SPEED: 11,
  PROBE_OFFSET_Y: -78,
  STATION_HIT_RADIUS_X: 64,
  STATION_HIT_RADIUS_Y: 56,
  SPOTLIGHT: Object.freeze({
    pivotX: 480,
    pivotY: 36,
    sweepCenterRad: Math.PI / 2,
    sweepAmpRad: 0.78,
    angularSpeed: 0.42,
    halfAngleRad: 0.25,
    length: 760,
    darknessAlpha: 0.84
  }),
  FONTS: Object.freeze({
    title: '600 28px "Segoe UI", system-ui, sans-serif',
    subtitle: '400 14px "Segoe UI", system-ui, sans-serif',
    hudTitle: '600 13px ui-monospace, "Cascadia Mono", Consolas, monospace',
    hudValue: '600 12px ui-monospace, "Cascadia Mono", Consolas, monospace',
    hudLabel: '500 10px ui-monospace, "Cascadia Mono", Consolas, monospace',
    hudHint: '500 11px ui-monospace, "Cascadia Mono", Consolas, monospace',
    debug: '600 13px ui-monospace, "Cascadia Mono", Consolas, monospace'
  }),
  HUD: Object.freeze({
    margin: 14,
    pad: 12,
    levelName: "LEVEL 1 • VITRIC QUARRY",
    objective: "Scan all bridges",
    topLeftW: 268,
    topLeftH: 108,
    topRightW: 296,
    topRightH: 108,
    meterH: 10,
    gaugeRadius: 34,
    gaugeCenterOffsetX: 236,
    gaugeCenterOffsetY: 76,
    gaugeNeedleSmooth: 10,
    hintBarY: 604,
    hintBarH: 24,
    hintText: "←/→ or A/D: Station   •   Q/E: Polarizer   •   Z/C / Wheel / Drag: Analyzer   •   P/ESC: Pause   •   K: Mute",
    panelBg: "rgba(6, 10, 18, 0.84)",
    panelBorder: "rgba(148, 178, 212, 0.34)",
    trackBg: "rgba(255, 255, 255, 0.08)"
  }),
  COLORS: Object.freeze({
    skyTop: "#05060a",
    skyMid: "#0d0f18",
    skyLow: "#1e1218",
    volcanicCore: "rgba(255, 112, 48, 0.34)",
    volcanicMid: "rgba(184, 52, 28, 0.16)",
    volcanicFade: "rgba(20, 10, 16, 0)",
    cliffFarTop: "#131622",
    cliffFarBottom: "#090a10",
    cliffMidTop: "#0f121b",
    cliffMidBottom: "#07080d",
    cliffNearTop: "#0a0c12",
    cliffNearBottom: "#040508",
    cliffEdgeFar: "rgba(255, 130, 82, 0.12)",
    cliffEdgeMid: "rgba(140, 165, 210, 0.14)",
    cliffEdgeNear: "rgba(92, 225, 230, 0.18)",
    floorTop: "#090b10",
    floorBottom: "#040508",
    floorGrid: "rgba(110, 135, 175, 0.08)",
    frameStroke: "#262d3d",
    pillarTop: "#1a1f2d",
    pillarMid: "#10131c",
    pillarBottom: "#06070b",
    pillarEdge: "rgba(130, 175, 220, 0.24)",
    glassTop: "rgba(148, 226, 245, 0.22)",
    glassMid: "rgba(86, 162, 206, 0.13)",
    glassBottom: "rgba(42, 92, 138, 0.20)",
    glassEdgeBright: "rgba(210, 248, 255, 0.78)",
    glassEdgeBottom: "rgba(92, 225, 230, 0.42)",
    stationBody: "#161b26",
    stationEdge: "rgba(182, 236, 255, 0.55)",
    polarizerTint: "rgba(92, 225, 230, 0.24)",
    polarizerAccent: "#5ce1e6",
    analyzerTint: "rgba(192, 132, 252, 0.22)",
    analyzerAccent: "#c084fc",
    textPrimary: "#e6e9f0",
    textMuted: "#8d98ad",
    accentCyan: "#5ce1e6",
    accentAmber: "#f4b942",
    accentDanger: "#ff5c77",
    accentSuccess: "#5eead4"
  })
});

/* ==========================================================================
   CANVAS & STATE
   ========================================================================== */
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const state = {
  gameState: GAME_STATES.MENU,
  previousState: null,
  time: 0,
  ambientTime: 0,
  stateTime: 0,
  frameCount: 0,
  lastTimestamp: 0,
  rafId: null,
  parallaxTargetX: 0,
  parallaxX: 0,
  activeStationIndex: 0,
  probe: {
    x: CONFIG.STATIONS[0].x,
    y: CONFIG.STATIONS[0].y + CONFIG.PROBE_OFFSET_Y
  },
  spotlight: {
    phase: -0.35,
    angle: CONFIG.SPOTLIGHT.sweepCenterRad
  },
  level: 1,
  levelIndex: 0,
  selectedMenuLevel: 0,
  unlockedLevel: 1,
  showHowToPlay: false,
  levelIntro: {
    active: false,
    timer: 0
  },
  uiButtons: [],
  hoveredButtonId: null,
  loseReason: "",
  levelTimeRemaining: 90,
  hasSelectedStation: false,
  hasAdjustedFilter: false,
  stability: 100,
  screenShake: 0,
  hudFlash: 0,
  transitionFade: 0,
  hudNeedle: 0,
  mustReposition: false,
  repositionAlert: {
    timer: 0,
    damagedStationIndex: -1
  },
  cleavagePlanes: [],
  shards: [],
  embers: [],
  dust: []
};

/* Procedural Web Audio engine (no external assets) */
const audio = {
  ctx: null,
  masterGain: null,
  noiseBuffer: null,
  humOsc: null,
  humHarmonic: null,
  humGain: null,
  muted: false,
  tickCooldown: 0,
  alarmCooldown: 0
};

function initAudio() {
  if (audio.ctx) return true;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return false;

  try {
    const actx = new AudioCtx();
    const master = actx.createGain();
    master.gain.value = audio.muted ? 0 : 0.55;
    master.connect(actx.destination);

    /* Cached white noise buffer for filtered glass/rock shatter bursts */
    const sampleRate = actx.sampleRate;
    const len = Math.floor(sampleRate * 1.2);
    const buffer = actx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    /* Continuous soft alignment hum (fundamental + quiet harmonic) */
    const humGain = actx.createGain();
    humGain.gain.value = 0;
    humGain.connect(master);

    const humOsc = actx.createOscillator();
    humOsc.type = "sine";
    humOsc.frequency.value = 110;
    humOsc.connect(humGain);
    humOsc.start();

    const humHarmGain = actx.createGain();
    humHarmGain.gain.value = 0.28;
    humHarmGain.connect(humGain);

    const humHarmonic = actx.createOscillator();
    humHarmonic.type = "triangle";
    humHarmonic.frequency.value = 165;
    humHarmonic.connect(humHarmGain);
    humHarmonic.start();

    audio.ctx = actx;
    audio.masterGain = master;
    audio.noiseBuffer = buffer;
    audio.humOsc = humOsc;
    audio.humHarmonic = humHarmonic;
    audio.humGain = humGain;
    return true;
  } catch (_) {
    return false;
  }
}

function resumeAudio() {
  if (!initAudio()) return;
  if (audio.ctx && audio.ctx.state === "suspended") {
    audio.ctx.resume().catch(() => {});
  }
}

function toggleMute() {
  resumeAudio();
  audio.muted = !audio.muted;
  if (audio.ctx && audio.masterGain) {
    const now = audio.ctx.currentTime;
    audio.masterGain.gain.cancelScheduledValues(now);
    audio.masterGain.gain.setTargetAtTime(audio.muted ? 0 : 0.55, now, 0.03);
  }
}

function playGlassChime() {
  if (!audio.ctx || audio.muted || audio.ctx.state !== "running") return;
  const now = audio.ctx.currentTime;
  const notes = [1046.5, 1318.5, 1568.0, 2093.0];
  notes.forEach((freq, i) => {
    const t = now + i * 0.055;
    const osc = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.14 - i * 0.02, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
    osc.connect(g);
    g.connect(audio.masterGain);
    osc.start(t);
    osc.stop(t + 0.7);
  });
}

function playCrackTick(urgency = 0.5) {
  if (!audio.ctx || audio.muted || audio.ctx.state !== "running") return;
  const now = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const g = audio.ctx.createGain();
  osc.type = "triangle";
  const baseFreq = 680 + urgency * 760;
  osc.frequency.setValueAtTime(baseFreq, now);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.6, now + 0.045);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(0.08 + urgency * 0.05, now + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
  osc.connect(g);
  g.connect(audio.masterGain);
  osc.start(now);
  osc.stop(now + 0.065);
}

function playShatterNoise() {
  if (!audio.ctx || !audio.noiseBuffer || audio.muted || audio.ctx.state !== "running") return;
  const now = audio.ctx.currentTime;

  /* Filtered white noise crack burst */
  const src = audio.ctx.createBufferSource();
  src.buffer = audio.noiseBuffer;

  const filter = audio.ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(2400, now);
  filter.frequency.exponentialRampToValueAtTime(420, now + 0.42);
  filter.Q.value = 1.4;

  const g = audio.ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.exponentialRampToValueAtTime(0.32, now + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);

  src.connect(filter);
  filter.connect(g);
  g.connect(audio.masterGain);
  src.start(now);
  src.stop(now + 0.48);

  /* High glassy shard tinkles */
  for (let i = 0; i < 3; i++) {
    const t = now + i * 0.045;
    const osc = audio.ctx.createOscillator();
    const og = audio.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(2200 + Math.random() * 1400, t);
    og.gain.setValueAtTime(0.001, t);
    og.gain.exponentialRampToValueAtTime(0.055, t + 0.006);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    osc.connect(og);
    og.connect(audio.masterGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }
}

function playLowAlarm() {
  if (!audio.ctx || audio.muted || audio.ctx.state !== "running") return;
  const now = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const filter = audio.ctx.createBiquadFilter();
  const g = audio.ctx.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(146.8, now);
  osc.frequency.linearRampToValueAtTime(110, now + 0.24);
  filter.type = "lowpass";
  filter.frequency.value = 420;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(0.11, now + 0.025);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
  osc.connect(filter);
  filter.connect(g);
  g.connect(audio.masterGain);
  osc.start(now);
  osc.stop(now + 0.28);
}

function playWinJingle() {
  if (!audio.ctx || audio.muted || audio.ctx.state !== "running") return;
  const now = audio.ctx.currentTime;
  const chord = [523.25, 659.25, 783.99, 1046.5];
  chord.forEach((freq, i) => {
    const t = now + i * 0.09;
    const osc = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
    osc.connect(g);
    g.connect(audio.masterGain);
    osc.start(t);
    osc.stop(t + 0.76);
  });
}

function playLoseJingle() {
  if (!audio.ctx || audio.muted || audio.ctx.state !== "running") return;
  const now = audio.ctx.currentTime;
  const notes = [293.66, 261.63, 220.0, 174.61];
  notes.forEach((freq, i) => {
    const t = now + i * 0.13;
    const osc = audio.ctx.createOscillator();
    const filter = audio.ctx.createBiquadFilter();
    const g = audio.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, t);
    filter.type = "lowpass";
    filter.frequency.value = 520 - i * 80;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    osc.connect(filter);
    filter.connect(g);
    g.connect(audio.masterGain);
    osc.start(t);
    osc.stop(t + 0.45);
  });
}

function updateAudio(dt) {
  if (!audio.ctx || !audio.humGain || !audio.humOsc || !audio.humHarmonic) return;
  const now = audio.ctx.currentTime;
  const activePlay = state.gameState === GAME_STATES.PLAYING && !state.levelIntro.active;

  if (!activePlay || audio.muted || audio.ctx.state !== "running") {
    audio.humGain.gain.setTargetAtTime(0, now, 0.08);
    audio.tickCooldown = 0;
    audio.alarmCooldown = 0;
    return;
  }

  /* Continuous hum rises in pitch & presence with active station alignment */
  const active = stations[state.activeStationIndex];
  const align = active ? Math.max(0, Math.min(1, active.alignment)) : 0;
  const humFreq = 108 + align * 224;
  const targetGain = 0.015 + align * 0.085;
  audio.humOsc.frequency.setTargetAtTime(humFreq, now, 0.05);
  audio.humHarmonic.frequency.setTargetAtTime(humFreq * 1.5, now, 0.05);
  audio.humGain.gain.setTargetAtTime(targetGain, now, 0.06);

  /* Crack warning tick accelerating toward shatter */
  let maxUrgency = -1;
  for (const plane of state.cleavagePlanes) {
    if (plane.phase === "warning") {
      const u = Math.max(0, Math.min(1, plane.timer / Math.max(0.05, plane.warningDuration)));
      if (u > maxUrgency) maxUrgency = u;
    }
  }
  if (maxUrgency >= 0) {
    audio.tickCooldown -= dt;
    if (audio.tickCooldown <= 0) {
      playCrackTick(maxUrgency);
      audio.tickCooldown = Math.max(0.14, 0.56 - maxUrgency * 0.4);
    }
  } else {
    audio.tickCooldown = 0;
  }

  /* Low stability warning alarm pulse */
  if (state.stability > 0 && state.stability <= 30) {
    audio.alarmCooldown -= dt;
    if (audio.alarmCooldown <= 0) {
      playLowAlarm();
      audio.alarmCooldown = state.stability <= 15 ? 0.65 : 1.15;
    }
  } else {
    audio.alarmCooldown = 0;
  }
}

/* Offscreen caches for static background layers */
const bgCache = {
  sky: null,
  floor: null,
  cliffs: [],
  lightMask: null
};

/* Transparent obsidian-glass bridges spanning between rock pillars */
let bridges = [];

/* Vitric-edge polariscope stations near each bridge */
let stations = [];

function wrapAngle(deg) {
  return ((deg % 360) + 360) % 360;
}

function shortestAngleDelta(fromDeg, toDeg) {
  let diff = (toDeg - fromDeg) % 360;
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  return diff;
}

function axialAngleDiff(aDeg, bDeg) {
  const mod = ((aDeg - bDeg) % 180 + 180) % 180;
  return Math.min(mod, 180 - mod);
}

function computeStationAlignment(station, bridge) {
  if (!bridge) {
    return { extinction: 0, targetMatch: 0, alignment: 0, angleError: 180, withinTolerance: false };
  }

  /* Crossed polarizers (≈ 90° difference) maximize photoelastic extinction */
  const crossDeltaRad = ((station.analyzerAngle - station.polarizerAngle) * Math.PI) / 180;
  const sinVal = Math.sin(crossDeltaRad);
  const extinction = sinVal * sinVal; // 1.0 at 90° / 270°, 0.0 at 0° / 180°

  /* Match polarizer axis to bridge targetAngle (180°-periodic) within tolerance */
  const angleError = axialAngleDiff(station.polarizerAngle, bridge.targetAngle);
  const withinTolerance = angleError <= bridge.tolerance;

  let targetMatch = 0;
  if (withinTolerance) {
    /* Smoothly approach 1.0 inside tolerance window */
    const normalized = angleError / Math.max(1, bridge.tolerance);
    targetMatch = 0.72 + (1 - normalized * normalized) * 0.28;
  } else {
    /* Gradual falloff outside tolerance so player gets live visual feedback */
    const over = angleError - bridge.tolerance;
    const falloff = Math.max(0, 1 - over / CONFIG.ALIGNMENT_FALLOFF_DEG);
    targetMatch = falloff * falloff * 0.72;
  }

  const alignment = Math.max(0, Math.min(1, extinction * targetMatch));
  let alignmentTier = "wrong";
  if (alignment >= CONFIG.ALIGNMENT_PERFECT_THRESHOLD) {
    alignmentTier = "perfect";
  } else if (alignment >= CONFIG.ALIGNMENT_CLOSE_THRESHOLD) {
    alignmentTier = "close";
  }

  return { extinction, targetMatch, alignment, angleError, withinTolerance, alignmentTier };
}

function getTierColor(tier) {
  if (tier === "perfect") return CONFIG.COLORS.accentSuccess;
  if (tier === "close") return CONFIG.COLORS.accentAmber;
  return "#64748b";
}

function getCurrentLevel() {
  return CONFIG.LEVELS[state.levelIndex] || CONFIG.LEVELS[0];
}

function getSpotlightConfig() {
  const lvl = getCurrentLevel();
  const ov = lvl && lvl.spotlight ? lvl.spotlight : null;
  if (!ov) return CONFIG.SPOTLIGHT;
  return {
    pivotX: CONFIG.SPOTLIGHT.pivotX,
    pivotY: CONFIG.SPOTLIGHT.pivotY,
    sweepCenterRad: CONFIG.SPOTLIGHT.sweepCenterRad,
    sweepAmpRad: ov.sweepAmpRad !== undefined ? ov.sweepAmpRad : CONFIG.SPOTLIGHT.sweepAmpRad,
    angularSpeed: ov.angularSpeed !== undefined ? ov.angularSpeed : CONFIG.SPOTLIGHT.angularSpeed,
    halfAngleRad: ov.halfAngleRad !== undefined ? ov.halfAngleRad : CONFIG.SPOTLIGHT.halfAngleRad,
    length: CONFIG.SPOTLIGHT.length,
    darknessAlpha: CONFIG.SPOTLIGHT.darknessAlpha
  };
}

function initStations(stationDefs) {
  const defs = stationDefs || getCurrentLevel().stations || CONFIG.STATIONS;
  stations = defs.map((def) => {
    const indices =
      def.bridgeIndices && def.bridgeIndices.length > 0
        ? Array.from(def.bridgeIndices)
        : [def.bridgeIndex !== undefined ? def.bridgeIndex : 0];
    return {
      x: def.x,
      y: def.y,
      polarizerAngle: wrapAngle(def.polarizerAngle),
      analyzerAngle: wrapAngle(def.analyzerAngle),
      polarizerVel: 0,
      analyzerVel: 0,
      bridgeIndex: indices[0],
      bridgeIndices: indices,
      extinction: 0,
      targetMatch: 0,
      alignment: 0,
      angleError: 0,
      withinTolerance: false,
      alignmentTier: "wrong",
      disabledTimer: 0,
      damaged: false,
      sparkAccum: 0
    };
  });
}

function generateStressPattern(bridge, seed) {
  const rng = createSeededRng(seed);
  const w = bridge.w;
  const h = bridge.h;
  const bands = [];
  const lines = [];

  /* Stress concentration focal nodes along the bridge span */
  const focusCount = 2 + Math.floor(rng() * 2);
  const foci = [];
  for (let i = 0; i < focusCount; i++) {
    const seg = w / focusCount;
    foci.push({
      x: seg * i + seg * (0.28 + rng() * 0.44),
      y: h * (0.22 + rng() * 0.56),
      rx: 28 + rng() * 44,
      ry: 10 + rng() * 16,
      phase: rng() * Math.PI * 2
    });
  }

  /* Soft curved photoelastic fringe bands between focal stress nodes */
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const x0 = w * (0.04 + t * 0.12);
    const x1 = w * (0.86 + (rng() - 0.5) * 0.08);
    const yBase = h * (0.18 + t * 0.64);
    const amp = 4 + rng() * 8;
    const freq = 1.4 + rng() * 1.8;
    const phase = rng() * Math.PI * 2;
    const pts = [];
    const steps = 18;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const px = x0 + (x1 - x0) * u;
      const py = yBase + Math.sin(u * Math.PI * freq + phase) * amp;
      pts.push({ x: px, y: py });
    }
    bands.push({
      points: pts,
      thickness: 3.5 + rng() * 4.5,
      hueOffset: (i * 58 + seed * 7) % 360
    });
  }

  /* Crisp curved isochromatic fringe contours wrapping around focal points */
  for (const focus of foci) {
    const ringCount = 3 + Math.floor(rng() * 2);
    for (let r = 0; r < ringCount; r++) {
      const scale = 0.42 + r * 0.28;
      lines.push({
        cx: focus.x,
        cy: focus.y,
        rx: focus.rx * scale,
        ry: focus.ry * scale,
        tilt: (rng() - 0.5) * 0.35,
        hueOffset: (r * 74 + Math.round(focus.phase * 57)) % 360,
        lineWidth: 1.2 + (r === 0 ? 0.5 : 0)
      });
    }
  }

  return { foci, bands, lines };
}

function initBridges(bridgeDefs, levelSeedOffset = 0) {
  const defs = bridgeDefs || getCurrentLevel().bridges || CONFIG.BRIDGES;
  bridges = defs.map((def, idx) => {
    const bridge = {
      x: def.x,
      y: def.y,
      w: def.w,
      h: def.h,
      targetAngle: def.targetAngle,
      tolerance: def.tolerance,
      revealAmount: 0,
      litRatio: 0,
      inLight: false,
      scanProgress: 0,
      scanned: false,
      scanFlash: 0,
      stressPattern: null
    };
    bridge.stressPattern = generateStressPattern(bridge, 128800 + levelSeedOffset + idx * 97);
    return bridge;
  });
}

function buildCleavagePath(startX, startY, dirX, dirY, length, seed) {
  const rng = createSeededRng(seed);
  const mag = Math.hypot(dirX, dirY) || 1;
  const nx = dirX / mag;
  const ny = dirY / mag;
  const px = -ny;
  const py = nx;
  const segs = CONFIG.CLEAVAGE.segments;
  const points = [{ x: startX, y: startY, branches: [] }];

  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const isEnd = i === segs;
    const offset = isEnd ? 0 : (rng() - 0.5) * 2 * CONFIG.CLEAVAGE.jitter;
    const bx = startX + nx * length * t + px * offset;
    const by = startY + ny * length * t + py * offset;
    const branches = [];

    if (!isEnd && rng() < 0.65) {
      const side = rng() < 0.5 ? -1 : 1;
      const bLen = 14 + rng() * 24;
      const bSpread = (0.35 + rng() * 0.55) * side;
      branches.push({
        x: bx + (nx * Math.cos(bSpread) - ny * Math.sin(bSpread)) * bLen,
        y: by + (nx * Math.sin(bSpread) + ny * Math.cos(bSpread)) * bLen
      });
    }

    points.push({ x: bx, y: by, branches });
  }

  return { points, nx, ny, px, py };
}

function initCleavagePlanes(defs, levelSeedOffset = 0) {
  state.shards = [];
  if (!defs || defs.length === 0) {
    state.cleavagePlanes = [];
    return;
  }

  state.cleavagePlanes = defs.map((def, idx) => {
    const length = def.length || 220;
    const built = buildCleavagePath(
      def.startX,
      def.startY,
      def.dirX,
      def.dirY,
      length,
      129100 + levelSeedOffset + idx * 131
    );
    return {
      startX: def.startX,
      startY: def.startY,
      dirX: built.nx,
      dirY: built.ny,
      perpX: built.px,
      perpY: built.py,
      length,
      warnAt: def.warnAt !== undefined ? def.warnAt : 3,
      warningDuration: def.warningDuration !== undefined ? def.warningDuration : 2.2,
      shatterDuration: def.shatterDuration !== undefined ? def.shatterDuration : 1.1,
      repeatEvery: def.repeatEvery || 0,
      points: built.points,
      phase: "idle", // "idle" | "warning" | "shattering" | "done"
      timer: 0,
      progress: 0,
      lastSpawnedSeg: 0,
      alpha: 1,
      damaged: false,
      hitActiveStation: false
    };
  });
}

function spawnShards(x, y, count, dirX, dirY) {
  const palette = ["#e2fbff", "#5ce1e6", "#ffb088", "#94a3b8", "#c4b5fd"];
  for (let i = 0; i < count; i++) {
    if (state.shards.length >= CONFIG.CLEAVAGE.maxShards) {
      state.shards.shift();
    }
    const spread = (Math.random() - 0.5) * Math.PI * 1.4;
    const baseAngle = Math.atan2(dirY, dirX) + spread;
    const speed = 70 + Math.random() * 190;
    state.shards.push({
      x,
      y,
      vx: Math.cos(baseAngle) * speed,
      vy: Math.sin(baseAngle) * speed - 90 - Math.random() * 110,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 14,
      size: 2.5 + Math.random() * 5,
      life: 0,
      maxLife: 0.55 + Math.random() * 0.65,
      color: palette[Math.floor(Math.random() * palette.length)]
    });
  }
}

function distPointToSegmentSq(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) {
    const ex = px - x1;
    const ey = py - y1;
    return ex * ex + ey * ey;
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  const ex = px - cx;
  const ey = py - cy;
  return ex * ex + ey * ey;
}

function circleHitsActivePlane(cx, cy, radius, plane) {
  if (plane.phase !== "shattering") return false;
  const pts = plane.points;
  if (!pts || pts.length < 2) return false;

  const rSq = radius * radius;
  const segFloat = Math.max(0, Math.min(1, plane.progress)) * (pts.length - 1);
  const fullIdx = Math.floor(segFloat);
  const frac = segFloat - fullIdx;

  for (let i = 0; i < fullIdx && i < pts.length - 1; i++) {
    if (distPointToSegmentSq(cx, cy, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y) <= rSq) {
      return true;
    }
  }

  if (fullIdx < pts.length - 1 && frac > 0) {
    const a = pts[fullIdx];
    const b = pts[fullIdx + 1];
    const hx = a.x + (b.x - a.x) * frac;
    const hy = a.y + (b.y - a.y) * frac;
    if (distPointToSegmentSq(cx, cy, a.x, a.y, hx, hy) <= rSq) {
      return true;
    }
  }

  return false;
}

function spawnElectricSparks(x, y, count) {
  const colors = ["#fef08a", "#5ce1e6", "#ff9b71", "#ffffff"];
  for (let i = 0; i < count; i++) {
    if (state.shards.length >= CONFIG.CLEAVAGE.maxShards) {
      state.shards.shift();
    }
    const angle = -Math.PI * Math.random();
    const speed = 55 + Math.random() * 145;
    state.shards.push({
      x: x + (Math.random() - 0.5) * 34,
      y: y + (Math.random() - 0.5) * 10,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 20,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 18,
      size: 1.8 + Math.random() * 2.8,
      life: 0,
      maxLife: 0.25 + Math.random() * 0.3,
      color: colors[Math.floor(Math.random() * colors.length)]
    });
  }
}

function updateCleavagePlanes(dt) {
  const isPlaying = state.gameState === GAME_STATES.PLAYING;
  const stabCfg = CONFIG.STABILITY;

  /* Decay screen shake and HUD flash smoothly */
  if (state.screenShake > 0) {
    state.screenShake = Math.max(0, state.screenShake - stabCfg.shakeDecay * dt);
  }
  if (state.hudFlash > 0) {
    state.hudFlash = Math.max(0, state.hudFlash - stabCfg.hudFlashDecay * dt);
  }
  if (state.transitionFade > 0) {
    state.transitionFade = Math.max(0, state.transitionFade - 2.35 * dt);
  }
  if (state.repositionAlert.timer > 0) {
    state.repositionAlert.timer = Math.max(0, state.repositionAlert.timer - dt);
  }

  if (!isPlaying || state.levelIntro.active) return;

  let probeHitThisFrame = false;
  const activeStation = stations[state.activeStationIndex];

  for (const plane of state.cleavagePlanes) {
    plane.timer += dt;

    if (plane.phase === "idle") {
      if (plane.timer >= plane.warnAt) {
        plane.phase = "warning";
        plane.timer = 0;
        plane.progress = 0;
        plane.alpha = 1;
        plane.damaged = false;
        plane.hitActiveStation = false;
      }
    } else if (plane.phase === "warning") {
      if (plane.timer >= plane.warningDuration) {
        plane.phase = "shattering";
        plane.timer = 0;
        plane.progress = 0;
        plane.lastSpawnedSeg = 0;
        plane.alpha = 1;
        plane.hitActiveStation = false;
        state.screenShake = Math.max(state.screenShake, stabCfg.shakeIntensity * 0.72);
        playShatterNoise();
        spawnShards(plane.startX, plane.startY, CONFIG.CLEAVAGE.burstShards, plane.dirX, plane.dirY);
      }
    } else if (plane.phase === "shattering") {
      plane.progress = Math.min(1, plane.timer / Math.max(0.05, plane.shatterDuration));
      const segFloat = plane.progress * (plane.points.length - 1);
      const segIdx = Math.floor(segFloat);

      while (plane.lastSpawnedSeg < segIdx) {
        plane.lastSpawnedSeg += 1;
        const pt = plane.points[plane.lastSpawnedSeg];
        if (pt) {
          spawnShards(pt.x, pt.y, CONFIG.CLEAVAGE.shardCountPerStep, plane.dirX, plane.dirY);
        }
      }

      /* Line vs. circle collision test: player probe vs active crack */
      if (circleHitsActivePlane(state.probe.x, state.probe.y, stabCfg.probeRadius, plane)) {
        probeHitThisFrame = true;
      }

      /* Line vs. circle collision test: active station base vs active crack */
      if (
        activeStation &&
        !plane.hitActiveStation &&
        circleHitsActivePlane(
          activeStation.x,
          activeStation.y + stabCfg.stationBaseOffsetY,
          stabCfg.stationBaseRadius,
          plane
        )
      ) {
        plane.hitActiveStation = true;
        const repairTime =
          stabCfg.stationRepairDuration > 0
            ? stabCfg.stationRepairDuration
            : stabCfg.stationDisableDuration;
        activeStation.disabledTimer = Math.max(activeStation.disabledTimer, repairTime);
        activeStation.damaged = true;
        state.mustReposition = true;
        state.repositionAlert.timer = stabCfg.repositionAlertDuration;
        state.repositionAlert.damagedStationIndex = state.activeStationIndex;
        state.screenShake = Math.max(state.screenShake, stabCfg.shakeIntensity * 1.15);
        state.hudFlash = 1;
        spawnElectricSparks(activeStation.x, activeStation.y + stabCfg.stationBaseOffsetY, 18);
      }

      if (plane.progress >= 1) {
        plane.phase = "done";
        plane.timer = 0;
      }
    } else if (plane.phase === "done") {
      plane.alpha = Math.max(0, 1 - plane.timer / CONFIG.CLEAVAGE.fadeDuration);
      if (plane.repeatEvery > 0 && plane.timer >= plane.repeatEvery) {
        plane.phase = "warning";
        plane.timer = 0;
        plane.progress = 0;
        plane.alpha = 1;
        plane.damaged = false;
        plane.hitActiveStation = false;
      }
    }
  }

  /* Drain stability, shake screen, and flash HUD while probe touches an active crack */
  if (probeHitThisFrame) {
    state.stability = Math.max(0, state.stability - stabCfg.drainPerSec * dt);
    state.screenShake = Math.max(state.screenShake, stabCfg.shakeIntensity);
    state.hudFlash = Math.min(1, state.hudFlash + 0.65);
    if (Math.random() < 0.45) {
      spawnElectricSparks(state.probe.x, state.probe.y, 2);
    }
  }

  /* Update flying glass/obsidian shard particles */
  for (let i = state.shards.length - 1; i >= 0; i--) {
    const sh = state.shards[i];
    sh.life += dt;
    if (sh.life >= sh.maxLife) {
      state.shards.splice(i, 1);
      continue;
    }
    sh.vy += CONFIG.CLEAVAGE.shardGravity * dt;
    sh.x += sh.vx * dt;
    sh.y += sh.vy * dt;
    sh.rot += sh.vRot * dt;

    /* Subtle floor bounce */
    if (sh.y > CONFIG.HEIGHT - 6 && sh.vy > 0) {
      sh.y = CONFIG.HEIGHT - 6;
      sh.vy *= -0.35;
      sh.vx *= 0.72;
    }
  }
}

function generateSeededCleavageSchedule(lvl) {
  const sched = lvl && lvl.cleavageSchedule;
  if (!sched || !sched.count) return [];

  const rng = createSeededRng(sched.seed || 202612);
  const defs = [];
  const stationList = lvl.stations || [];

  for (let i = 0; i < sched.count; i++) {
    const warnAt = sched.firstWarnAt + i * sched.interval + (rng() - 0.5) * 1.4;
    const aimStation = stationList.length > 0 && rng() < 0.72;
    let startX;
    let startY;
    let dirX;
    let dirY;
    const length = 210 + rng() * 140;

    if (aimStation) {
      const target = stationList[Math.floor(rng() * stationList.length)];
      const angle = rng() * Math.PI * 2;
      dirX = Math.cos(angle);
      dirY = Math.sin(angle);
      /* Start well clear of the station so the warning telegraph gives fair reaction time */
      const back = 95 + rng() * 65;
      startX = Math.max(48, Math.min(CONFIG.WIDTH - 48, target.x - dirX * back));
      startY = Math.max(190, Math.min(CONFIG.HEIGHT - 36, target.y + 18 - dirY * back));
    } else {
      startX = 90 + rng() * (CONFIG.WIDTH - 180);
      startY = 230 + rng() * 290;
      const angle = (rng() < 0.5 ? 0 : Math.PI) + (rng() - 0.5) * 0.9;
      dirX = Math.cos(angle);
      dirY = Math.sin(angle);
    }

    defs.push({
      startX,
      startY,
      dirX,
      dirY,
      length,
      warnAt: Math.max(1.5, warnAt),
      warningDuration: sched.warningDuration || 2.3,
      shatterDuration: sched.shatterDuration || 1.15,
      repeatEvery: 0
    });
  }

  return defs;
}

function loadLevel(index) {
  const clampedIndex = Math.max(0, Math.min(CONFIG.LEVELS.length - 1, index));
  const lvl = CONFIG.LEVELS[clampedIndex];
  state.levelIndex = clampedIndex;
  state.level = lvl.id;
  state.time = 0;
  state.levelTimeRemaining = lvl.timeLimit;
  state.stability = CONFIG.STABILITY.max;
  state.screenShake = 0;
  state.hudFlash = 0;
  state.transitionFade = 0;
  state.hudNeedle = 0;
  state.loseReason = "";
  state.mustReposition = false;
  state.repositionAlert.timer = 0;
  state.repositionAlert.damagedStationIndex = -1;
  state.hasSelectedStation = false;
  state.hasAdjustedFilter = false;
  state.levelIntro.timer = 0;
  state.stateTime = 0;
  state.lastTimestamp = 0;

  audio.tickCooldown = 0;
  audio.alarmCooldown = 0;

  input.keys.clear();
  input.mouse.down = false;
  input.drag.active = false;
  input.drag.stationIndex = -1;
  input.drag.disc = null;

  state.shards.length = 0;
  state.cleavagePlanes.length = 0;
  initEmbers();
  initDust();
  initBridges(lvl.bridges, clampedIndex * 503);
  initStations(lvl.stations);
  const planeDefs = lvl.hasCleavagePlanes
    ? (lvl.cleavagePlanes && lvl.cleavagePlanes.length > 0
        ? lvl.cleavagePlanes
        : generateSeededCleavageSchedule(lvl))
    : [];
  initCleavagePlanes(planeDefs, clampedIndex * 317);

  state.activeStationIndex = 0;
  if (stations[0]) {
    state.probe.x = stations[0].x;
    state.probe.y = stations[0].y + CONFIG.PROBE_OFFSET_Y;
  }

  const sp = getSpotlightConfig();
  state.spotlight.phase = -0.35;
  state.spotlight.angle = sp.sweepCenterRad + Math.sin(state.spotlight.phase) * sp.sweepAmpRad;
}

function loadUnlockedLevel() {
  try {
    const saved = Number(window.localStorage.getItem("obsidian_polariscope_unlocked"));
    if (saved >= 1) return Math.min(CONFIG.LEVELS.length, Math.floor(saved));
  } catch (_) {
    /* ignore storage errors */
  }
  return 1;
}

function saveUnlockedLevel(lvl) {
  state.unlockedLevel = Math.max(state.unlockedLevel, Math.min(CONFIG.LEVELS.length, lvl));
  try {
    window.localStorage.setItem("obsidian_polariscope_unlocked", String(state.unlockedLevel));
  } catch (_) {
    /* ignore storage errors */
  }
}

function startLevel(index, showIntro = true) {
  const clamped = Math.max(0, Math.min(CONFIG.LEVELS.length - 1, index));
  if (clamped + 1 > state.unlockedLevel) return false;
  state.selectedMenuLevel = clamped;
  state.showHowToPlay = false;
  loadLevel(clamped);
  state.levelIntro.active = Boolean(showIntro);
  state.levelIntro.timer = 0;
  setGameState(GAME_STATES.PLAYING);
  return true;
}

function resetLevel() {
  loadLevel(state.levelIndex);
  state.levelIntro.active = false;
  state.levelIntro.timer = 0;
}

function setGameState(nextState) {
  if (!Object.values(GAME_STATES).includes(nextState)) {
    console.warn(`Invalid game state: ${nextState}`);
    return false;
  }

  if (state.gameState === nextState) {
    return false;
  }

  state.previousState = state.gameState;
  state.gameState = nextState;
  state.stateTime = 0;
  state.transitionFade = 0.68;
  return true;
}

/* ==========================================================================
   DETERMINISTIC RNG
   ========================================================================== */
function createSeededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ==========================================================================
   OFFSCREEN BACKGROUND PRE-RENDERING
   ========================================================================== */
function createOffscreenCanvas(width, height) {
  const off = document.createElement("canvas");
  off.width = width;
  off.height = height;
  return off;
}

function buildSkyLayer() {
  const off = createOffscreenCanvas(CONFIG.WIDTH, CONFIG.HEIGHT);
  const g = off.getContext("2d");

  const skyGrad = g.createLinearGradient(0, 0, 0, CONFIG.HORIZON_Y + 30);
  skyGrad.addColorStop(0, CONFIG.COLORS.skyTop);
  skyGrad.addColorStop(0.58, CONFIG.COLORS.skyMid);
  skyGrad.addColorStop(1, CONFIG.COLORS.skyLow);
  g.fillStyle = skyGrad;
  g.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

  /* Subtle volcanic horizon glow (left-center, center, right ridges) */
  const glows = [
    { x: CONFIG.WIDTH * 0.24, y: CONFIG.HORIZON_Y + 6, r: 260, alpha: 0.55 },
    { x: CONFIG.WIDTH * 0.54, y: CONFIG.HORIZON_Y + 12, r: 340, alpha: 0.9 },
    { x: CONFIG.WIDTH * 0.82, y: CONFIG.HORIZON_Y + 4, r: 220, alpha: 0.45 }
  ];

  for (const glow of glows) {
    const rad = g.createRadialGradient(glow.x, glow.y, 10, glow.x, glow.y, glow.r);
    rad.addColorStop(0, CONFIG.COLORS.volcanicCore);
    rad.addColorStop(0.45, CONFIG.COLORS.volcanicMid);
    rad.addColorStop(1, CONFIG.COLORS.volcanicFade);

    g.save();
    g.globalAlpha = glow.alpha;
    g.fillStyle = rad;
    g.fillRect(glow.x - glow.r, glow.y - glow.r, glow.r * 2, glow.r * 2);
    g.restore();
  }

  /* Faint upper atmospheric haze stars / volcanic dust motes */
  const rng = createSeededRng(128601);
  for (let i = 0; i < 65; i++) {
    const x = rng() * CONFIG.WIDTH;
    const y = rng() * (CONFIG.HORIZON_Y * 0.72);
    const size = rng() < 0.8 ? 1 : 1.6;
    const alpha = 0.08 + rng() * 0.22;
    g.fillStyle = `rgba(210, 224, 255, ${alpha.toFixed(3)})`;
    g.fillRect(x, y, size, size);
  }

  return off;
}

function generateCliffRidge(width, baseY, minPeakH, maxPeakH, segments, seed) {
  const rng = createSeededRng(seed);
  const points = [{ x: -20, y: baseY }];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = -20 + t * (width + 40);
    /* Frame the quarry with taller walls near the edges and a volcanic saddle in the center */
    const edgeFactor = Math.pow(Math.abs(t - 0.5) * 2, 1.35);
    const jagged = rng();
    const peak = minPeakH + (maxPeakH - minPeakH) * (0.25 + 0.55 * edgeFactor + 0.35 * jagged);
    const stepCut = i % 3 === 1 ? -14 * rng() : 0;
    points.push({
      x,
      y: baseY - Math.max(24, peak + stepCut)
    });
  }

  points.push({ x: width + 20, y: baseY });
  return points;
}

function buildCliffLayer(options) {
  const layerW = CONFIG.WIDTH + CONFIG.PARALLAX_MARGIN * 2;
  const off = createOffscreenCanvas(layerW, CONFIG.HEIGHT);
  const g = off.getContext("2d");

  const points = generateCliffRidge(
    layerW,
    options.baseY,
    options.minPeakH,
    options.maxPeakH,
    options.segments,
    options.seed
  );

  /* Main jagged silhouette */
  const grad = g.createLinearGradient(0, options.baseY - options.maxPeakH, 0, options.baseY);
  grad.addColorStop(0, options.topColor);
  grad.addColorStop(1, options.bottomColor);

  g.beginPath();
  g.moveTo(points[0].x, CONFIG.HEIGHT);
  for (const pt of points) {
    g.lineTo(pt.x, pt.y);
  }
  g.lineTo(points[points.length - 1].x, CONFIG.HEIGHT);
  g.closePath();
  g.fillStyle = grad;
  g.fill();

  /* Internal obsidian facet planes for glassy volcanic rock texture */
  const rng = createSeededRng(options.seed + 77);
  for (let i = 1; i < points.length - 2; i += 2) {
    const a = points[i];
    const b = points[i + 1];
    const midX = (a.x + b.x) * 0.5 + (rng() - 0.5) * 18;
    const dropY = Math.min(options.baseY, Math.max(a.y, b.y) + 36 + rng() * 90);

    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
    g.lineTo(midX, dropY);
    g.closePath();
    g.fillStyle = rng() > 0.45
      ? `rgba(255, 255, 255, ${(0.015 + rng() * 0.025).toFixed(3)})`
      : `rgba(0, 0, 0, ${(0.14 + rng() * 0.16).toFixed(3)})`;
    g.fill();
  }

  /* Vitric rim highlight catching horizon glow / moonlight */
  g.beginPath();
  for (let i = 1; i < points.length - 1; i++) {
    const pt = points[i];
    if (i === 1) {
      g.moveTo(pt.x, pt.y);
    } else {
      g.lineTo(pt.x, pt.y);
    }
  }
  g.strokeStyle = options.edgeColor;
  g.lineWidth = options.edgeWidth;
  g.stroke();

  return {
    canvas: off,
    parallax: options.parallax,
    points
  };
}

function buildFloorLayer() {
  const off = createOffscreenCanvas(CONFIG.WIDTH, CONFIG.HEIGHT);
  const g = off.getContext("2d");
  const floorTop = CONFIG.HORIZON_Y;
  const floorH = CONFIG.HEIGHT - floorTop;

  /* Base volcanic glass floor gradient */
  const floorGrad = g.createLinearGradient(0, floorTop, 0, CONFIG.HEIGHT);
  floorGrad.addColorStop(0, "#141016");
  floorGrad.addColorStop(0.14, CONFIG.COLORS.floorTop);
  floorGrad.addColorStop(1, CONFIG.COLORS.floorBottom);
  g.fillStyle = floorGrad;
  g.fillRect(0, floorTop, CONFIG.WIDTH, floorH);

  /* Reflected horizon volcanic glow */
  const reflGrad = g.createRadialGradient(
    CONFIG.WIDTH * 0.54,
    floorTop + 8,
    12,
    CONFIG.WIDTH * 0.54,
    floorTop + 42,
    380
  );
  reflGrad.addColorStop(0, "rgba(255, 112, 48, 0.22)");
  reflGrad.addColorStop(0.45, "rgba(184, 52, 28, 0.09)");
  reflGrad.addColorStop(1, "rgba(8, 10, 14, 0)");
  g.fillStyle = reflGrad;
  g.fillRect(0, floorTop, CONFIG.WIDTH, floorH);

  /* Subtle reflected silhouette from mid/near cliff ridges */
  g.save();
  g.beginPath();
  g.rect(0, floorTop, CONFIG.WIDTH, floorH);
  g.clip();
  g.translate(0, floorTop * 2);
  g.scale(1, -0.34);
  g.globalAlpha = 0.22;
  if (bgCache.cliffs[1]) {
    g.drawImage(bgCache.cliffs[1].canvas, -CONFIG.PARALLAX_MARGIN, 0);
  }
  g.restore();

  /* Perspective glass slab seams across the quarry floor */
  g.save();
  g.strokeStyle = CONFIG.COLORS.floorGrid;
  g.lineWidth = 1;
  const vpX = CONFIG.WIDTH / 2;
  const vpY = floorTop - 90;

  for (let i = -8; i <= 8; i++) {
    const bottomX = vpX + i * 110;
    g.beginPath();
    g.moveTo(vpX + i * 24, floorTop);
    g.lineTo(bottomX, CONFIG.HEIGHT);
    g.stroke();
  }

  for (let row = 0; row < 7; row++) {
    const t = Math.pow(row / 6, 1.7);
    const y = floorTop + t * floorH;
    g.beginPath();
    g.moveTo(0, y + 0.5);
    g.lineTo(CONFIG.WIDTH, y + 0.5);
    g.stroke();
  }

  /* Glossy diagonal reflection streaks */
  const sheen = g.createLinearGradient(0, floorTop, CONFIG.WIDTH, CONFIG.HEIGHT);
  sheen.addColorStop(0, "rgba(130, 175, 220, 0)");
  sheen.addColorStop(0.28, "rgba(130, 175, 220, 0.05)");
  sheen.addColorStop(0.36, "rgba(130, 175, 220, 0)");
  sheen.addColorStop(0.68, "rgba(255, 145, 92, 0.045)");
  sheen.addColorStop(0.76, "rgba(255, 145, 92, 0)");
  sheen.addColorStop(1, "rgba(92, 225, 230, 0.03)");
  g.fillStyle = sheen;
  g.fillRect(0, floorTop, CONFIG.WIDTH, floorH);

  /* Crisp horizon glass edge */
  const horizonLine = g.createLinearGradient(0, 0, CONFIG.WIDTH, 0);
  horizonLine.addColorStop(0, "rgba(92, 225, 230, 0.04)");
  horizonLine.addColorStop(0.54, "rgba(255, 138, 82, 0.34)");
  horizonLine.addColorStop(1, "rgba(92, 225, 230, 0.04)");
  g.strokeStyle = horizonLine;
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(0, floorTop + 0.5);
  g.lineTo(CONFIG.WIDTH, floorTop + 0.5);
  g.stroke();

  g.restore();

  return off;
}

function initBackgroundCaches() {
  bgCache.sky = buildSkyLayer();
  bgCache.cliffs = [
    buildCliffLayer({
      baseY: CONFIG.HORIZON_Y + 6,
      minPeakH: 85,
      maxPeakH: 215,
      segments: 26,
      seed: 128611,
      topColor: CONFIG.COLORS.cliffFarTop,
      bottomColor: CONFIG.COLORS.cliffFarBottom,
      edgeColor: CONFIG.COLORS.cliffEdgeFar,
      edgeWidth: 1.2,
      parallax: 0.28
    }),
    buildCliffLayer({
      baseY: CONFIG.HORIZON_Y + 14,
      minPeakH: 60,
      maxPeakH: 185,
      segments: 22,
      seed: 128623,
      topColor: CONFIG.COLORS.cliffMidTop,
      bottomColor: CONFIG.COLORS.cliffMidBottom,
      edgeColor: CONFIG.COLORS.cliffEdgeMid,
      edgeWidth: 1.5,
      parallax: 0.58
    }),
    buildCliffLayer({
      baseY: CONFIG.HORIZON_Y + 24,
      minPeakH: 28,
      maxPeakH: 138,
      segments: 18,
      seed: 128647,
      topColor: CONFIG.COLORS.cliffNearTop,
      bottomColor: CONFIG.COLORS.cliffNearBottom,
      edgeColor: CONFIG.COLORS.cliffEdgeNear,
      edgeWidth: 1.6,
      parallax: 0.95
    })
  ];
  bgCache.floor = buildFloorLayer();
  bgCache.lightMask = createOffscreenCanvas(CONFIG.WIDTH, CONFIG.HEIGHT);
}

/* ==========================================================================
   EMBERS
   ========================================================================== */
function createEmber(randomY) {
  return {
    x: Math.random() * CONFIG.WIDTH,
    y: randomY ? Math.random() * CONFIG.HORIZON_Y : CONFIG.HORIZON_Y + Math.random() * 18,
    vy: 10 + Math.random() * 24,
    driftAmp: 6 + Math.random() * 16,
    driftSpeed: 0.5 + Math.random() * 1.1,
    phase: Math.random() * Math.PI * 2,
    size: 0.9 + Math.random() * 1.6,
    baseAlpha: 0.14 + Math.random() * 0.34,
    hue: Math.random() < 0.7 ? "255, 138, 76" : "255, 200, 120"
  };
}

function initEmbers() {
  state.embers = [];
  for (let i = 0; i < CONFIG.EMBER_COUNT; i++) {
    state.embers.push(createEmber(true));
  }
}

function initDust() {
  state.dust = [];
  for (let i = 0; i < CONFIG.DUST_COUNT; i++) {
    state.dust.push({
      x: Math.random() * CONFIG.WIDTH,
      y: 72 + Math.random() * (CONFIG.HEIGHT - 96),
      vx: 8 + Math.random() * 14,
      vy: -3 + Math.random() * 6,
      phase: Math.random() * Math.PI * 2,
      size: 1 + Math.random() * 1.5,
      alpha: 0.08 + Math.random() * 0.16
    });
  }
}

function updateDust(dt) {
  for (const d of state.dust) {
    d.phase += dt * 0.9;
    d.x += (d.vx + Math.sin(d.phase) * 5) * dt;
    d.y += (d.vy + Math.cos(d.phase * 0.8) * 3) * dt;
    if (d.x > CONFIG.WIDTH + 8) d.x = -8;
    if (d.y < 60) d.y = CONFIG.HEIGHT - 20;
    else if (d.y > CONFIG.HEIGHT - 16) d.y = 64;
  }
}

function easeOutCubic(t) {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function updateEmbers(dt) {
  for (let i = 0; i < state.embers.length; i++) {
    const e = state.embers[i];
    e.y -= e.vy * dt;
    e.phase += e.driftSpeed * dt;
    e.x += Math.sin(e.phase) * e.driftAmp * dt;

    if (e.y < -12) {
      state.embers[i] = createEmber(false);
    } else if (e.x < -12) {
      e.x = CONFIG.WIDTH + 10;
    } else if (e.x > CONFIG.WIDTH + 12) {
      e.x = -10;
    }
  }
}

/* ==========================================================================
   INPUT
   ========================================================================== */
const input = {
  keys: new Set(),
  mouse: {
    x: CONFIG.WIDTH / 2,
    y: CONFIG.HEIGHT / 2,
    down: false,
    inside: false
  },
  drag: {
    active: false,
    stationIndex: -1,
    disc: null, // "polarizer" | "analyzer"
    lastPointerAngle: 0
  }
};

function updateMousePosition(event) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;

  input.mouse.x = ((event.clientX - rect.left) / rect.width) * CONFIG.WIDTH;
  input.mouse.y = ((event.clientY - rect.top) / rect.height) * CONFIG.HEIGHT;
}

function handleKeyDown(event) {
  resumeAudio();

  if (event.code === "KeyK" && !event.repeat) {
    toggleMute();
    return;
  }

  input.keys.add(event.code);

  if (event.repeat) return;

  if (event.code === "Enter" || event.code === "Space") {
    if (state.gameState === GAME_STATES.MENU && !state.showHowToPlay) {
      startLevel(state.selectedMenuLevel, true);
      return;
    }
    if (state.gameState === GAME_STATES.PLAYING && state.levelIntro.active) {
      state.levelIntro.active = false;
      return;
    }
  }

  if (event.code === "Escape") {
    if (state.gameState === GAME_STATES.MENU && state.showHowToPlay) {
      state.showHowToPlay = false;
      return;
    }
    if (state.gameState === GAME_STATES.PLAYING && state.levelIntro.active) {
      state.levelIntro.active = false;
      return;
    }
  }

  if (event.code === "Escape" || event.code === "KeyP") {
    if (state.gameState === GAME_STATES.PLAYING) {
      setGameState(GAME_STATES.PAUSED);
    } else if (state.gameState === GAME_STATES.PAUSED) {
      setGameState(GAME_STATES.PLAYING);
    }
  } else if (event.code === "KeyR") {
    if (
      state.gameState === GAME_STATES.WIN ||
      state.gameState === GAME_STATES.LOSE ||
      state.gameState === GAME_STATES.PAUSED
    ) {
      resetLevel();
      setGameState(GAME_STATES.PLAYING);
    }
  } else if (event.code === "KeyN") {
    if (state.gameState === GAME_STATES.WIN && state.levelIndex + 1 < CONFIG.LEVELS.length) {
      startLevel(state.levelIndex + 1, true);
    }
  } else if (event.code === "KeyM") {
    if (
      state.gameState === GAME_STATES.WIN ||
      state.gameState === GAME_STATES.LOSE ||
      state.gameState === GAME_STATES.PAUSED
    ) {
      loadLevel(state.levelIndex);
      state.levelIntro.active = false;
      setGameState(GAME_STATES.MENU);
    }
  } else if (
    (event.code === "ArrowLeft" || event.code === "KeyA") &&
    state.gameState === GAME_STATES.PLAYING &&
    !state.levelIntro.active
  ) {
    selectStation(state.activeStationIndex - 1);
  } else if (
    (event.code === "ArrowRight" || event.code === "KeyD") &&
    state.gameState === GAME_STATES.PLAYING &&
    !state.levelIntro.active
  ) {
    selectStation(state.activeStationIndex + 1);
  } else if (event.code === "Digit1" && CONFIG.LEVELS[0]) {
    startLevel(0, state.gameState === GAME_STATES.MENU);
  } else if (event.code === "Digit2" && CONFIG.LEVELS[1] && state.unlockedLevel >= 2) {
    startLevel(1, state.gameState === GAME_STATES.MENU);
  }
}

function selectStation(index) {
  if (stations.length === 0) return;
  const clamped = Math.max(0, Math.min(stations.length - 1, index));
  const changed = clamped !== state.activeStationIndex;
  state.activeStationIndex = clamped;
  if (state.gameState === GAME_STATES.PLAYING) {
    state.hasSelectedStation = true;
    const target = stations[clamped];
    if (changed && target && target.disabledTimer <= 0) {
      state.mustReposition = false;
      state.repositionAlert.timer = 0;
      /* Snap needle toward the new station's alignment so player re-aligns cleanly */
      state.hudNeedle = target.alignment;
    }
  }
}

function getDiscCenter(station, discType) {
  const offsetX =
    discType === "polarizer"
      ? CONFIG.STATION_POLARIZER_OFFSET_X
      : CONFIG.STATION_ANALYZER_OFFSET_X;
  return {
    x: station.x + offsetX,
    y: station.y - 16
  };
}

function findFilterDiscAtPoint(x, y) {
  const hitR = CONFIG.STATION_DISC_RADIUS + CONFIG.DISC_HIT_PADDING;
  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    for (const disc of ["polarizer", "analyzer"]) {
      const c = getDiscCenter(s, disc);
      const dx = x - c.x;
      const dy = y - c.y;
      if (dx * dx + dy * dy <= hitR * hitR) {
        return { stationIndex: i, disc, cx: c.x, cy: c.y };
      }
    }
  }
  return null;
}

function findStationAtPoint(x, y) {
  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    const dx = Math.abs(x - s.x);
    const dy = Math.abs(y - (s.y - 6));
    if (dx <= CONFIG.STATION_HIT_RADIUS_X && dy <= CONFIG.STATION_HIT_RADIUS_Y) {
      return i;
    }
  }
  return -1;
}

function findUiButtonAtPoint(x, y) {
  for (let i = state.uiButtons.length - 1; i >= 0; i--) {
    const btn = state.uiButtons[i];
    if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
      return btn;
    }
  }
  return null;
}

function updateHoveredUiButton() {
  const hit = findUiButtonAtPoint(input.mouse.x, input.mouse.y);
  state.hoveredButtonId = hit && !hit.disabled ? hit.id : null;
  canvas.classList.toggle("ui-hover", Boolean(state.hoveredButtonId));
}

function bindInput() {
  window.addEventListener("keydown", handleKeyDown);

  window.addEventListener("keyup", (event) => {
    input.keys.delete(event.code);
  });

  window.addEventListener("blur", () => {
    input.keys.clear();
    input.mouse.down = false;
    input.drag.active = false;
    input.drag.stationIndex = -1;
    input.drag.disc = null;
    for (const s of stations) {
      s.polarizerVel = 0;
      s.analyzerVel = 0;
    }
    state.lastTimestamp = 0;
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      input.keys.clear();
      input.mouse.down = false;
      input.drag.active = false;
      input.drag.stationIndex = -1;
      input.drag.disc = null;
      for (const s of stations) {
        s.polarizerVel = 0;
        s.analyzerVel = 0;
      }
      state.lastTimestamp = 0;
      if (state.gameState === GAME_STATES.PLAYING && !state.levelIntro.active) {
        setGameState(GAME_STATES.PAUSED);
      }
    }
  });

  window.addEventListener("resize", () => {
    input.drag.active = false;
    input.drag.stationIndex = -1;
    input.drag.disc = null;
    updateHoveredUiButton();
  });

  canvas.addEventListener("pointermove", (event) => {
    input.mouse.inside = true;
    updateMousePosition(event);
    updateHoveredUiButton();

    if (input.drag.active && state.gameState === GAME_STATES.PLAYING && !state.levelIntro.active) {
      const s = stations[input.drag.stationIndex];
      if (s && s.disabledTimer <= 0) {
        const c = getDiscCenter(s, input.drag.disc);
        const pointerAngle = (Math.atan2(input.mouse.y - c.y, input.mouse.x - c.x) * 180) / Math.PI;
        const delta = shortestAngleDelta(input.drag.lastPointerAngle, pointerAngle);
        input.drag.lastPointerAngle = pointerAngle;

        if (input.drag.disc === "polarizer") {
          s.polarizerAngle = wrapAngle(s.polarizerAngle + delta);
          s.polarizerVel = Math.max(-CONFIG.FILTER_MAX_SPEED, Math.min(CONFIG.FILTER_MAX_SPEED, delta * 22));
        } else {
          s.analyzerAngle = wrapAngle(s.analyzerAngle + delta);
          s.analyzerVel = Math.max(-CONFIG.FILTER_MAX_SPEED, Math.min(CONFIG.FILTER_MAX_SPEED, delta * 22));
        }
        state.hasAdjustedFilter = true;
      }
    }
  });

  canvas.addEventListener("pointerdown", (event) => {
    resumeAudio();
    input.mouse.inside = true;
    input.mouse.down = true;
    updateMousePosition(event);

    const uiHit = findUiButtonAtPoint(input.mouse.x, input.mouse.y);
    if (uiHit && !uiHit.disabled && typeof uiHit.onClick === "function") {
      uiHit.onClick();
      updateHoveredUiButton();
      return;
    }

    if (state.gameState === GAME_STATES.PLAYING && !state.levelIntro.active) {
      const discHit = findFilterDiscAtPoint(input.mouse.x, input.mouse.y);
      if (discHit) {
        selectStation(discHit.stationIndex);
        input.drag.active = true;
        input.drag.stationIndex = discHit.stationIndex;
        input.drag.disc = discHit.disc;
        input.drag.lastPointerAngle =
          (Math.atan2(input.mouse.y - discHit.cy, input.mouse.x - discHit.cx) * 180) / Math.PI;
        return;
      }

      const hitIndex = findStationAtPoint(input.mouse.x, input.mouse.y);
      if (hitIndex !== -1) {
        selectStation(hitIndex);
      }
    }
  });

  window.addEventListener("pointerup", () => {
    input.mouse.down = false;
    input.drag.active = false;
    input.drag.stationIndex = -1;
    input.drag.disc = null;
  });

  canvas.addEventListener(
    "wheel",
    (event) => {
      if (state.gameState !== GAME_STATES.PLAYING || state.levelIntro.active) return;
      const active = stations[state.activeStationIndex];
      if (!active || active.disabledTimer > 0) return;

      event.preventDefault();
      const dir = Math.sign(event.deltaY);
      active.analyzerVel = Math.max(
        -CONFIG.FILTER_MAX_SPEED * 1.4,
        Math.min(CONFIG.FILTER_MAX_SPEED * 1.4, active.analyzerVel + dir * CONFIG.WHEEL_IMPULSE)
      );
      state.hasAdjustedFilter = true;
    },
    { passive: false }
  );

  canvas.addEventListener("pointerleave", () => {
    input.mouse.inside = false;
  });
}

/* ==========================================================================
   UPDATE
   ========================================================================== */
function updateParallax(dt) {
  const mouseNorm = (input.mouse.x / CONFIG.WIDTH) * 2 - 1;
  const ambientDrift = Math.sin(state.ambientTime * 0.22) * 0.28;
  const target = (input.mouse.inside ? mouseNorm : ambientDrift) * CONFIG.PARALLAX_MARGIN * 0.72;
  state.parallaxTargetX = Math.max(-CONFIG.PARALLAX_MARGIN, Math.min(CONFIG.PARALLAX_MARGIN, target));

  const smoothing = 1 - Math.exp(-3.5 * dt);
  state.parallaxX += (state.parallaxTargetX - state.parallaxX) * smoothing;
}

function updateProbe(dt) {
  const active = stations[state.activeStationIndex];
  if (!active) return;

  const targetX = active.x;
  const targetY = active.y + CONFIG.PROBE_OFFSET_Y;
  const smoothing = 1 - Math.exp(-CONFIG.PROBE_SLIDE_SPEED * dt);

  state.probe.x += (targetX - state.probe.x) * smoothing;
  state.probe.y += (targetY - state.probe.y) * smoothing;
}

function isPointInSpotlight(x, y, marginRad = 0) {
  const cfg = getSpotlightConfig();
  const dx = x - cfg.pivotX;
  const dy = y - cfg.pivotY;
  const distSq = dx * dx + dy * dy;
  if (distSq > cfg.length * cfg.length) return false;

  /* Exact angular difference in radians, safe across the 0/360° (±π) boundary */
  const pointAngle = Math.atan2(dy, dx);
  const diffRad = Math.abs(
    Math.atan2(
      Math.sin(pointAngle - state.spotlight.angle),
      Math.cos(pointAngle - state.spotlight.angle)
    )
  );
  return diffRad <= cfg.halfAngleRad + marginRad;
}

function getBridgeLitRatio(bridge) {
  const samples = CONFIG.BRIDGE_CONE_SAMPLES;
  if (samples <= 1) {
    return isPointInSpotlight(bridge.x + bridge.w * 0.5, bridge.y + bridge.h * 0.5) ? 1 : 0;
  }

  let lit = 0;
  const cy = bridge.y + bridge.h * 0.5;
  for (let i = 0; i < samples; i++) {
    const t = i / (samples - 1);
    const sx = bridge.x + bridge.w * (0.06 + t * 0.88);
    if (isPointInSpotlight(sx, cy)) {
      lit += 1;
    }
  }
  return lit / samples;
}

function clipToSpotlightCone(targetCtx, extraHalfAngleRad = 0) {
  const cfg = getSpotlightConfig();
  const px = cfg.pivotX;
  const py = cfg.pivotY;
  const angle = state.spotlight.angle;
  const half = cfg.halfAngleRad + extraHalfAngleRad;
  const len = cfg.length;

  targetCtx.beginPath();
  targetCtx.moveTo(px, py);
  targetCtx.lineTo(px + Math.cos(angle - half) * len, py + Math.sin(angle - half) * len);
  targetCtx.lineTo(px + Math.cos(angle + half) * len, py + Math.sin(angle + half) * len);
  targetCtx.closePath();
  targetCtx.clip();
}

function updateStations(dt) {
  const isPlaying = state.gameState === GAME_STATES.PLAYING && !state.levelIntro.active;
  const damp = Math.exp(-CONFIG.FILTER_DAMPING * dt);
  const revealSmoothing = 1 - Math.exp(-CONFIG.REVEAL_LERP_SPEED * dt);

  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    if (isPlaying && s.disabledTimer > 0) {
      s.disabledTimer = Math.max(0, s.disabledTimer - dt);
      s.sparkAccum += dt * CONFIG.STABILITY.sparkRate;
      if (s.sparkAccum >= 1) {
        const count = Math.floor(s.sparkAccum);
        s.sparkAccum -= count;
        spawnElectricSparks(s.x, s.y + CONFIG.STABILITY.stationBaseOffsetY, count);
      }
      if (s.disabledTimer <= 0) {
        s.sparkAccum = 0;
        s.damaged = false;
        if (i === state.activeStationIndex) {
          state.mustReposition = false;
        }
      }
    }

    const isDisabled = s.disabledTimer > 0;
    const isActive = isPlaying && i === state.activeStationIndex && !isDisabled;
    const draggingPol =
      !isDisabled && input.drag.active && input.drag.stationIndex === i && input.drag.disc === "polarizer";
    const draggingAna =
      !isDisabled && input.drag.active && input.drag.stationIndex === i && input.drag.disc === "analyzer";

    let polInput = 0;
    let anaInput = 0;
    if (isActive) {
      if (input.keys.has("KeyQ")) polInput -= 1;
      if (input.keys.has("KeyE")) polInput += 1;
      if (input.keys.has("KeyZ")) anaInput -= 1;
      if (input.keys.has("KeyC")) anaInput += 1;
    }

    if (isActive && (polInput !== 0 || anaInput !== 0)) {
      state.hasAdjustedFilter = true;
    }

    if (!draggingPol) {
      if (polInput !== 0) {
        s.polarizerVel += polInput * CONFIG.FILTER_ROTATE_ACCEL * dt;
        s.polarizerVel = Math.max(-CONFIG.FILTER_MAX_SPEED, Math.min(CONFIG.FILTER_MAX_SPEED, s.polarizerVel));
      } else {
        s.polarizerVel *= damp;
        if (Math.abs(s.polarizerVel) < 0.25) s.polarizerVel = 0;
      }
      s.polarizerAngle = wrapAngle(s.polarizerAngle + s.polarizerVel * dt);
    }

    if (!draggingAna) {
      if (anaInput !== 0) {
        s.analyzerVel += anaInput * CONFIG.FILTER_ROTATE_ACCEL * dt;
        s.analyzerVel = Math.max(-CONFIG.FILTER_MAX_SPEED, Math.min(CONFIG.FILTER_MAX_SPEED, s.analyzerVel));
      } else {
        s.analyzerVel *= damp;
        if (Math.abs(s.analyzerVel) < 0.25) s.analyzerVel = 0;
      }
      s.analyzerAngle = wrapAngle(s.analyzerAngle + s.analyzerVel * dt);
    }

    /* Update optical alignment metrics and drive every bridge served by this station */
    const served = s.bridgeIndices || [s.bridgeIndex];
    let bestMetric = null;

    for (let bi = 0; bi < served.length; bi++) {
      const bridge = bridges[served[bi]];
      if (!bridge) continue;

      const result = computeStationAlignment(s, bridge);
      if (
        !bestMetric ||
        (!bridge.scanned && bestMetric.scanned) ||
        (bridge.scanned === bestMetric.scanned && result.alignment > bestMetric.result.alignment)
      ) {
        bestMetric = { result, scanned: bridge.scanned, bridgeIndex: served[bi] };
      }

      bridge.litRatio = getBridgeLitRatio(bridge);
      bridge.inLight = bridge.litRatio >= CONFIG.BRIDGE_MIN_LIT_RATIO;

      /* Effective reveal still responds to alignment, but only shows inside the cone */
      const targetReveal = result.alignment;
      bridge.revealAmount += (targetReveal - bridge.revealAmount) * revealSmoothing;
      bridge.revealAmount = Math.max(0, Math.min(1, bridge.revealAmount));

      /* Bridge only counts as scanning while lit by the spotlight cone AND aligned */
      if (bridge.scanFlash > 0) {
        bridge.scanFlash = Math.max(0, bridge.scanFlash - CONFIG.BRIDGE_FLASH_DECAY_RATE * dt);
      }

      if (isPlaying && !bridge.scanned) {
        if (bridge.inLight && result.alignmentTier === "perfect") {
          bridge.scanProgress = Math.min(1, bridge.scanProgress + CONFIG.BRIDGE_SCAN_RATE * dt);
          if (bridge.scanProgress >= 1) {
            bridge.scanned = true;
            bridge.scanFlash = 1;
            playGlassChime();
          }
        } else if (bridge.scanProgress > 0) {
          bridge.scanProgress = Math.max(0, bridge.scanProgress - CONFIG.BRIDGE_SCAN_DECAY_RATE * dt);
        }
      }
    }

    if (bestMetric) {
      s.bridgeIndex = bestMetric.bridgeIndex;
      s.extinction = bestMetric.result.extinction;
      s.targetMatch = bestMetric.result.targetMatch;
      s.alignment = bestMetric.result.alignment;
      s.angleError = bestMetric.result.angleError;
      s.withinTolerance = bestMetric.result.withinTolerance;
      s.alignmentTier = bestMetric.result.alignmentTier;
    }
  }
}

function updateSpotlight(dt) {
  const cfg = getSpotlightConfig();
  if (state.gameState === GAME_STATES.PLAYING && !state.levelIntro.active) {
    state.spotlight.phase += cfg.angularSpeed * dt;
  } else if (state.gameState === GAME_STATES.MENU || state.levelIntro.active) {
    state.spotlight.phase += cfg.angularSpeed * 0.65 * dt;
  }

  state.spotlight.angle =
    cfg.sweepCenterRad + Math.sin(state.spotlight.phase) * cfg.sweepAmpRad;
}

function update(dt) {
  state.frameCount += 1;
  state.ambientTime += dt;
  state.stateTime += dt;
  updateParallax(dt);
  updateEmbers(dt);
  updateDust(dt);
  updateStations(dt);
  updateProbe(dt);
  updateSpotlight(dt);
  updateCleavagePlanes(dt);
  updateAudio(dt);

  if (state.gameState === GAME_STATES.PLAYING) {
    if (state.levelIntro.active) {
      state.levelIntro.timer += dt;
    } else {
      state.time += dt;
      state.levelTimeRemaining = Math.max(0, state.levelTimeRemaining - dt);

      const totalBridges = bridges.length;
      const scannedCount = bridges.reduce((acc, b) => acc + (b.scanned ? 1 : 0), 0);
      if (totalBridges > 0 && scannedCount >= totalBridges) {
        if (state.levelIndex + 1 < CONFIG.LEVELS.length) {
          saveUnlockedLevel(state.levelIndex + 2);
        }
        playWinJingle();
        setGameState(GAME_STATES.WIN);
      } else if (state.stability <= 0) {
        state.stability = 0;
        state.loseReason = "STABILITY DEPLETED";
        playLoseJingle();
        setGameState(GAME_STATES.LOSE);
      } else if (state.levelTimeRemaining <= 0) {
        state.levelTimeRemaining = 0;
        state.loseReason = "TIMER EXPIRED";
        playLoseJingle();
        setGameState(GAME_STATES.LOSE);
      }
    }
    const active = stations[state.activeStationIndex];
    const targetNeedle = active ? active.alignment : 0;
    const needleEase = 1 - Math.exp(-CONFIG.HUD.gaugeNeedleSmooth * dt);
    state.hudNeedle += (targetNeedle - state.hudNeedle) * needleEase;
  }
}

/* ==========================================================================
   RENDER
   ========================================================================== */
function renderDustMotes() {
  if (state.dust.length === 0) return;

  ctx.save();
  for (const d of state.dust) {
    const inCone = isPointInSpotlight(d.x, d.y, 0.04);
    const twinkle = 0.7 + 0.3 * Math.sin(d.phase * 1.8);
    const alpha = d.alpha * twinkle * (inCone ? 2.6 : 0.75);
    if (alpha <= 0.015) continue;

    ctx.fillStyle = inCone
      ? `rgba(215, 246, 255, ${Math.min(0.65, alpha).toFixed(3)})`
      : `rgba(170, 195, 225, ${Math.min(0.32, alpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, inCone ? d.size * 1.25 : d.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function renderEmbers() {
  for (const e of state.embers) {
    const heightRatio = 1 - Math.max(0, Math.min(1, e.y / CONFIG.HORIZON_Y));
    const flicker = 0.7 + 0.3 * Math.sin(e.phase * 2.4);
    const alpha = e.baseAlpha * (1 - heightRatio * 0.65) * flicker;
    if (alpha <= 0.01) continue;

    ctx.fillStyle = `rgba(${e.hue}, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderFloorShimmer() {
  const floorTop = CONFIG.HORIZON_Y;
  const floorH = CONFIG.HEIGHT - floorTop;
  const pulse = 0.5 + 0.5 * Math.sin(state.ambientTime * 1.1);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, floorTop, CONFIG.WIDTH, floorH);
  ctx.clip();

  /* Gentle breathing volcanic reflection along the center of the glass floor */
  const shimmerAlpha = 0.05 + pulse * 0.05;
  const shimmerX = CONFIG.WIDTH * 0.54 - state.parallaxX * 0.25;
  const rad = ctx.createRadialGradient(shimmerX, floorTop + 12, 8, shimmerX, floorTop + 26, 260);
  rad.addColorStop(0, `rgba(255, 128, 66, ${shimmerAlpha.toFixed(3)})`);
  rad.addColorStop(1, "rgba(255, 128, 66, 0)");
  ctx.fillStyle = rad;
  ctx.fillRect(0, floorTop, CONFIG.WIDTH, 130);

  /* Fine horizontal glass ripples */
  for (let i = 0; i < 6; i++) {
    const y = floorTop + 18 + i * 28 + Math.sin(state.ambientTime * 0.7 + i) * 2;
    const w = 130 + i * 38;
    const x = shimmerX - w * 0.5 + Math.sin(state.ambientTime * 0.9 + i * 1.7) * 18;
    ctx.fillStyle = `rgba(255, 162, 108, ${(0.045 - i * 0.005).toFixed(3)})`;
    ctx.fillRect(x, y, w, 1.5);
  }
  ctx.restore();
}

function renderBackground() {
  /* Pre-rendered dark sky + volcanic horizon glow */
  ctx.drawImage(bgCache.sky, 0, 0);

  /* Animated faint embers behind/around distant ridges */
  renderEmbers();

  /* 3 parallax jagged obsidian cliff layers (pre-rendered offscreen) */
  for (const layer of bgCache.cliffs) {
    const offsetX = -CONFIG.PARALLAX_MARGIN - state.parallaxX * layer.parallax;
    ctx.drawImage(layer.canvas, offsetX, 0);
  }

  /* Pre-rendered glassy quarry floor + dynamic volcanic shimmer */
  ctx.drawImage(bgCache.floor, 0, 0);
  renderFloorShimmer();

  /* Outer canvas frame */
  ctx.strokeStyle = CONFIG.COLORS.frameStroke;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, CONFIG.WIDTH - 2, CONFIG.HEIGHT - 2);
}

/* ==========================================================================
   ROCK PILLARS & GLASS BRIDGES
   ========================================================================== */
function drawRockPillar(x, topY, width, seed) {
  const bottomY = CONFIG.HEIGHT;
  const rng = createSeededRng(seed);
  const half = width / 2;
  const cx = x;

  const leftTop = cx - half + 2;
  const rightTop = cx + half - 2;
  const leftBot = cx - half - 10;
  const rightBot = cx + half + 10;

  /* Base obsidian column silhouette */
  const grad = ctx.createLinearGradient(cx - half, topY, cx + half, topY);
  grad.addColorStop(0, CONFIG.COLORS.pillarBottom);
  grad.addColorStop(0.32, CONFIG.COLORS.pillarTop);
  grad.addColorStop(0.7, CONFIG.COLORS.pillarMid);
  grad.addColorStop(1, CONFIG.COLORS.pillarBottom);

  ctx.beginPath();
  ctx.moveTo(leftTop - 2, topY + 6);
  ctx.lineTo(leftTop + 6, topY - 8);
  ctx.lineTo(cx, topY - 12);
  ctx.lineTo(rightTop - 6, topY - 6);
  ctx.lineTo(rightTop + 2, topY + 6);
  ctx.lineTo(rightBot, bottomY);
  ctx.lineTo(leftBot, bottomY);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  /* Vertical facet planes for fractured basalt/obsidian look */
  for (let i = 0; i < 3; i++) {
    const t0 = 0.14 + i * 0.28 + (rng() - 0.5) * 0.06;
    const t1 = t0 + 0.18 + rng() * 0.08;
    ctx.beginPath();
    ctx.moveTo(leftTop + width * t0, topY + 2);
    ctx.lineTo(leftTop + width * t1, topY + 4);
    ctx.lineTo(leftBot + (rightBot - leftBot) * (t1 + 0.04), bottomY);
    ctx.lineTo(leftBot + (rightBot - leftBot) * (t0 - 0.02), bottomY);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0
      ? "rgba(255, 255, 255, 0.032)"
      : "rgba(0, 0, 0, 0.18)";
    ctx.fill();
  }

  /* Cap ledge where glass bridge seats */
  ctx.fillStyle = "#22293a";
  ctx.fillRect(leftTop - 4, topY - 2, width + 4, 8);
  ctx.fillStyle = "rgba(200, 232, 255, 0.24)";
  ctx.fillRect(leftTop - 4, topY - 2, width + 4, 2);

  /* Side rim highlights */
  ctx.strokeStyle = CONFIG.COLORS.pillarEdge;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(leftTop - 2, topY + 6);
  ctx.lineTo(leftBot, bottomY);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 138, 82, 0.16)";
  ctx.beginPath();
  ctx.moveTo(rightTop + 2, topY + 6);
  ctx.lineTo(rightBot, bottomY);
  ctx.stroke();
}

function getFringeColor(hueOffset, reveal, alphaScale) {
  const r = Math.max(0, Math.min(1, reveal));
  /* Blend from monochrome pale cyan-white at low reveal to rich spectral rainbow fringes at high reveal */
  const spectralHue = (hueOffset + state.ambientTime * 18) % 360;
  const sat = 18 + r * 80;
  const light = 76 - r * 14;
  const alpha = r * alphaScale;
  return `hsla(${spectralHue.toFixed(1)}, ${sat.toFixed(0)}%, ${light.toFixed(0)}%, ${alpha.toFixed(3)})`;
}

function renderBridgeStressPattern(bridge) {
  const reveal = Math.max(0, Math.min(1, bridge.revealAmount));
  if (reveal <= 0.001 || !bridge.stressPattern) return;

  const { bands, lines } = bridge.stressPattern;

  ctx.save();
  /* Stress lines only reveal where the rotating spotlight cone illuminates the glass */
  clipToSpotlightCone(ctx, 0.03);
  ctx.beginPath();
  ctx.rect(bridge.x + 1, bridge.y + 1, bridge.w - 2, bridge.h - 2);
  ctx.clip();
  ctx.translate(bridge.x, bridge.y);

  /* Broad spectral stress bands */
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const band of bands) {
    ctx.beginPath();
    band.points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.strokeStyle = getFringeColor(band.hueOffset, reveal, 0.34);
    ctx.lineWidth = band.thickness;
    ctx.stroke();
  }

  /* Crisp curved isochromatic contour loops */
  if (reveal >= CONFIG.ALIGNMENT_PERFECT_THRESHOLD) {
    ctx.shadowColor = "rgba(130, 250, 255, 0.85)";
    ctx.shadowBlur = 10;
  } else if (reveal >= CONFIG.ALIGNMENT_CLOSE_THRESHOLD) {
    ctx.shadowColor = "rgba(244, 185, 66, 0.45)";
    ctx.shadowBlur = 5;
  }

  for (const loop of lines) {
    ctx.save();
    ctx.translate(loop.cx, loop.cy);
    ctx.rotate(loop.tilt);
    ctx.beginPath();
    ctx.ellipse(0, 0, loop.rx, loop.ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = getFringeColor(loop.hueOffset, reveal, 0.9);
    ctx.lineWidth = loop.lineWidth + (reveal >= CONFIG.ALIGNMENT_PERFECT_THRESHOLD ? 0.55 : 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.shadowBlur = 0;

  /* Subtle luminous wash + spectral shimmer sweep at high reveal */
  if (reveal > 0.35) {
    const washAlpha = (reveal - 0.35) * 0.24;
    const wash = ctx.createLinearGradient(0, 0, bridge.w, 0);
    wash.addColorStop(0, `hsla(195, 95%, 64%, ${washAlpha.toFixed(3)})`);
    wash.addColorStop(0.25, `hsla(290, 90%, 66%, ${washAlpha.toFixed(3)})`);
    wash.addColorStop(0.5, `hsla(35, 98%, 62%, ${washAlpha.toFixed(3)})`);
    wash.addColorStop(0.75, `hsla(155, 90%, 58%, ${washAlpha.toFixed(3)})`);
    wash.addColorStop(1, `hsla(210, 95%, 64%, ${washAlpha.toFixed(3)})`);
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, bridge.w, bridge.h);

    /* Animated iridescent spectral shimmer band glinting across aligned glass */
    const isPerf = reveal >= CONFIG.ALIGNMENT_PERFECT_THRESHOLD;
    const speed = isPerf ? 0.65 : 0.38;
    const sweep = ((state.ambientTime * speed + bridge.targetAngle * 0.01) % 1.4) - 0.2;
    const sx = sweep * bridge.w;
    const shimGrad = ctx.createLinearGradient(sx - 44, 0, sx + 44, bridge.h);
    const sa = (isPerf ? 0.42 : 0.22) * reveal;
    const baseHue = (state.ambientTime * 68 + bridge.targetAngle) % 360;
    shimGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
    shimGrad.addColorStop(0.35, `hsla(${baseHue.toFixed(0)}, 96%, 72%, ${sa.toFixed(3)})`);
    shimGrad.addColorStop(0.5, `rgba(255, 255, 255, ${(sa * 0.95).toFixed(3)})`);
    shimGrad.addColorStop(0.65, `hsla(${((baseHue + 110) % 360).toFixed(0)}, 96%, 70%, ${sa.toFixed(3)})`);
    shimGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = shimGrad;
    ctx.fillRect(0, 0, bridge.w, bridge.h);
    ctx.globalCompositeOperation = "source-over";
  }

  ctx.restore();
}

function renderBridgesAndPillars() {
  /* Collect unique pillar anchor positions from bridge endpoints */
  const pillars = new Map();
  bridges.forEach((b, idx) => {
    const leftKey = Math.round(b.x / 20);
    const rightKey = Math.round((b.x + b.w) / 20);
    const existingL = pillars.get(leftKey);
    if (!existingL || b.y < existingL.topY) {
      pillars.set(leftKey, { x: b.x, topY: b.y, seed: 128700 + idx * 31 });
    }
    const existingR = pillars.get(rightKey);
    if (!existingR || b.y < existingR.topY) {
      pillars.set(rightKey, { x: b.x + b.w, topY: b.y, seed: 128717 + idx * 31 });
    }
  });

  /* Draw pillars behind bridge glass caps */
  for (const pillar of pillars.values()) {
    drawRockPillar(pillar.x, pillar.topY, CONFIG.PILLAR_WIDTH, pillar.seed);
  }

  /* Draw each transparent glass bridge span */
  bridges.forEach((b, idx) => {
    ctx.save();

    /* Soft under-glow beneath glass span (permanent soft glow once scanned) */
    const underGlow = ctx.createLinearGradient(0, b.y + b.h, 0, b.y + b.h + (b.scanned ? 34 : 20));
    underGlow.addColorStop(0, b.scanned ? "rgba(94, 234, 212, 0.34)" : "rgba(92, 225, 230, 0.12)");
    underGlow.addColorStop(1, "rgba(92, 225, 230, 0)");
    ctx.fillStyle = underGlow;
    ctx.fillRect(b.x, b.y + b.h, b.w, b.scanned ? 34 : 20);

    if (b.scanned) {
      /* Permanent soft outer halo around scanned bridge */
      ctx.save();
      ctx.strokeStyle = "rgba(94, 234, 212, 0.52)";
      ctx.lineWidth = 2.5;
      ctx.shadowColor = CONFIG.COLORS.accentSuccess;
      ctx.shadowBlur = 16;
      ctx.strokeRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2);
      ctx.restore();
    }

    /* Semi-transparent glass body */
    const glassGrad = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
    glassGrad.addColorStop(0, CONFIG.COLORS.glassTop);
    glassGrad.addColorStop(0.48, CONFIG.COLORS.glassMid);
    glassGrad.addColorStop(1, CONFIG.COLORS.glassBottom);
    ctx.fillStyle = glassGrad;
    ctx.fillRect(b.x, b.y, b.w, b.h);

    /* Subtle internal structural glass bevels */
    ctx.strokeStyle = "rgba(180, 238, 255, 0.14)";
    ctx.lineWidth = 1;
    const panelW = b.w / 4;
    ctx.beginPath();
    for (let i = 1; i < 4; i++) {
      const px = b.x + panelW * i;
      ctx.moveTo(px + 0.5, b.y + 2);
      ctx.lineTo(px + 0.5, b.y + b.h - 2);
    }
    ctx.stroke();

    /* Subtle animated refraction shimmer sweeping diagonally across the glass */
    ctx.save();
    ctx.beginPath();
    ctx.rect(b.x, b.y, b.w, b.h);
    ctx.clip();

    const cycle = (state.ambientTime * 0.28 + idx * 0.31) % 1.4;
    const shimmerCenter = b.x - 60 + cycle * (b.w + 120);
    const shimmerGrad = ctx.createLinearGradient(shimmerCenter - 36, b.y, shimmerCenter + 36, b.y + b.h);
    shimmerGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
    shimmerGrad.addColorStop(0.45, "rgba(175, 240, 255, 0.22)");
    shimmerGrad.addColorStop(0.55, "rgba(255, 255, 255, 0.28)");
    shimmerGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = shimmerGrad;
    ctx.beginPath();
    ctx.moveTo(shimmerCenter - 30, b.y + b.h);
    ctx.lineTo(shimmerCenter - 12, b.y);
    ctx.lineTo(shimmerCenter + 36, b.y);
    ctx.lineTo(shimmerCenter + 18, b.y + b.h);
    ctx.closePath();
    ctx.fill();

    /* Faint second counter-refraction tint */
    const tintGrad = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
    tintGrad.addColorStop(0, "rgba(92, 225, 230, 0.08)");
    tintGrad.addColorStop(0.5, "rgba(255, 162, 108, 0.06)");
    tintGrad.addColorStop(1, "rgba(168, 120, 255, 0.07)");
    ctx.fillStyle = tintGrad;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.restore();

    /* Hidden photoelastic stress-line pattern (0 opacity until revealAmount > 0) */
    renderBridgeStressPattern(b);

    /* Bright top edge highlight */
    ctx.strokeStyle = CONFIG.COLORS.glassEdgeBright;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y + 1);
    ctx.lineTo(b.x + b.w, b.y + 1);
    ctx.stroke();

    /* Crisp lower refractive edge */
    ctx.strokeStyle = CONFIG.COLORS.glassEdgeBottom;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y + b.h - 0.75);
    ctx.lineTo(b.x + b.w, b.y + b.h - 0.75);
    ctx.stroke();

    /* Thin end-frame brackets anchoring glass to rock pillars */
    ctx.fillStyle = "#3a455e";
    ctx.fillRect(b.x - 2, b.y - 2, 7, b.h + 4);
    ctx.fillRect(b.x + b.w - 5, b.y - 2, 7, b.h + 4);
    ctx.fillStyle = "rgba(210, 248, 255, 0.55)";
    ctx.fillRect(b.x - 1, b.y - 1, 5, 2);
    ctx.fillRect(b.x + b.w - 4, b.y - 1, 5, 2);

    /* Subtle dimming over bridge outside the spotlight cone */
    if (!b.inLight && !b.scanned) {
      ctx.fillStyle = "rgba(4, 7, 14, 0.34)";
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }

    /* Success flash overlay when scan hits 100% */
    if (b.scanFlash > 0) {
      const f = b.scanFlash;
      ctx.save();
      ctx.fillStyle = `rgba(220, 255, 250, ${(f * 0.72).toFixed(3)})`;
      ctx.fillRect(b.x - 4 * (1 - f), b.y - 4 * (1 - f), b.w + 8 * (1 - f), b.h + 8 * (1 - f));
      ctx.strokeStyle = `rgba(94, 234, 212, ${f.toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.shadowColor = CONFIG.COLORS.accentSuccess;
      ctx.shadowBlur = 24 * f;
      ctx.strokeRect(b.x - 6 * (1 - f), b.y - 6 * (1 - f), b.w + 12 * (1 - f), b.h + 12 * (1 - f));
      ctx.restore();
    }

    ctx.restore();
  });
}

function findStationForBridge(bridgeIndex) {
  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    if ((s.bridgeIndices || [s.bridgeIndex]).includes(bridgeIndex)) {
      return s;
    }
  }
  return null;
}

function renderBridgeStatusLabels() {
  if (state.gameState !== GAME_STATES.PLAYING || state.levelIntro.active) return;

  for (let i = 0; i < bridges.length; i++) {
    const b = bridges[i];
    if (!b) continue;
    const s = findStationForBridge(i);
    const alignTier = s ? computeStationAlignment(s, b).alignmentTier : "wrong";

    const cx = b.x + b.w * 0.5;
    const ringY = b.y - 24;
    const ringR = 12;

    /* Progress ring above each bridge */
    ctx.save();
    ctx.fillStyle = "rgba(6, 10, 18, 0.86)";
    ctx.beginPath();
    ctx.arc(cx, ringY, ringR + 2, 0, Math.PI * 2);
    ctx.fill();

    /* Track ring */
    ctx.strokeStyle = "rgba(148, 178, 212, 0.24)";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(cx, ringY, ringR, 0, Math.PI * 2);
    ctx.stroke();

    /* Filled progress arc */
    if (b.scanProgress > 0 || b.scanned) {
      const pct = b.scanned ? 1 : b.scanProgress;
      ctx.strokeStyle = b.scanned
        ? CONFIG.COLORS.accentSuccess
        : b.inLight && alignTier === "perfect"
          ? "#5ce1e6"
          : CONFIG.COLORS.accentAmber;
      ctx.lineWidth = 2.8;
      if (b.scanned) {
        ctx.shadowColor = CONFIG.COLORS.accentSuccess;
        ctx.shadowBlur = 8;
      }
      ctx.beginPath();
      ctx.arc(cx, ringY, ringR, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    /* Inner ring indicator: checkmark when scanned, percentage otherwise */
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (b.scanned) {
      ctx.strokeStyle = CONFIG.COLORS.accentSuccess;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 4.5, ringY + 0.5);
      ctx.lineTo(cx - 1, ringY + 4);
      ctx.lineTo(cx + 5, ringY - 3.5);
      ctx.stroke();

      ctx.font = '600 9px ui-monospace, "Cascadia Mono", Consolas, monospace';
      ctx.fillStyle = CONFIG.COLORS.accentSuccess;
      ctx.fillText("SCANNED", cx, ringY - ringR - 9);
    } else {
      ctx.font = '600 9px ui-monospace, "Cascadia Mono", Consolas, monospace';
      ctx.fillStyle = b.scanProgress > 0 ? CONFIG.COLORS.textPrimary : CONFIG.COLORS.textMuted;
      ctx.fillText(`${Math.round(b.scanProgress * 100)}`, cx, ringY + 0.5);
    }
    ctx.restore();

    /* "OUT OF LIGHT" indicator when aligned (close or perfect) but outside the spotlight cone */
    if (!b.inLight && !b.scanned && (alignTier === "close" || alignTier === "perfect")) {
      const text = "OUT OF LIGHT";
      const pulse = 0.72 + 0.28 * Math.sin(state.ambientTime * 6);
      ctx.save();
      ctx.font = '600 10px ui-monospace, "Cascadia Mono", Consolas, monospace';
      const tw = ctx.measureText(text).width;
      const pw = tw + 14;
      const ph = 18;
      const px = cx - pw / 2;
      const py = ringY - ringR - ph - 8;

      ctx.globalAlpha = pulse;
      ctx.fillStyle = "rgba(18, 12, 6, 0.9)";
      ctx.strokeStyle = CONFIG.COLORS.accentAmber;
      ctx.lineWidth = 1;
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);

      ctx.fillStyle = CONFIG.COLORS.accentAmber;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, cx, py + ph / 2 + 0.5);
      ctx.restore();
    }
  }
}

/* ==========================================================================
   POLARISCOPE STATIONS
   ========================================================================== */
function drawFilterDisc(cx, cy, radius, angleDeg, tint, accentColor, label, isHighlighted, pulseStrength) {
  const rad = (angleDeg * Math.PI) / 180;
  const glowPulse = pulseStrength ? 0.5 + 0.5 * Math.sin(state.ambientTime * 5.2) : 0;

  ctx.save();
  ctx.translate(cx, cy);

  /* Soft pulsing aura when station is close/perfectly aligned */
  if (pulseStrength > 0) {
    ctx.beginPath();
    ctx.arc(0, 0, radius + 6 + glowPulse * 4, 0, Math.PI * 2);
    ctx.strokeStyle = pulseStrength > 0.7
      ? `rgba(94, 234, 212, ${(0.28 + glowPulse * 0.42).toFixed(3)})`
      : `rgba(244, 185, 66, ${(0.20 + glowPulse * 0.28).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  /* Outer vitric housing shadow & rim */
  ctx.beginPath();
  ctx.arc(0, 0, radius + 3, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(6, 9, 14, 0.85)";
  ctx.fill();
  ctx.strokeStyle = isHighlighted ? accentColor : CONFIG.COLORS.stationEdge;
  ctx.lineWidth = isHighlighted ? 2 : 1.5;
  if (isHighlighted || pulseStrength > 0) {
    ctx.shadowColor = pulseStrength > 0.7 ? CONFIG.COLORS.accentSuccess : pulseStrength > 0 ? CONFIG.COLORS.accentAmber : accentColor;
    ctx.shadowBlur = 10 + glowPulse * 8;
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  /* Translucent optical glass lens */
  const lensGrad = ctx.createRadialGradient(-radius * 0.3, -radius * 0.3, 2, 0, 0, radius);
  lensGrad.addColorStop(0, "rgba(255, 255, 255, 0.22)");
  lensGrad.addColorStop(0.55, tint);
  lensGrad.addColorStop(1, "rgba(8, 14, 24, 0.68)");
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = lensGrad;
  ctx.fill();

  /* Angle tick marks around the bezel (every 30 deg, longer at 90 deg) */
  for (let deg = 0; deg < 360; deg += 30) {
    const a = (deg * Math.PI) / 180;
    const isMajor = deg % 90 === 0;
    const inner = radius - (isMajor ? 6 : 3.5);
    const outer = radius - 0.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
    ctx.strokeStyle = isMajor ? "rgba(226, 244, 255, 0.82)" : "rgba(180, 210, 235, 0.38)";
    ctx.lineWidth = isMajor ? 1.4 : 1;
    ctx.stroke();
  }

  /* Polarization grating lines inside disc, rotated by angleDeg */
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius - 3, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(rad);

  ctx.strokeStyle = accentColor;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1;
  for (let y = -radius; y <= radius; y += 5) {
    ctx.beginPath();
    ctx.moveTo(-radius, y);
    ctx.lineTo(radius, y);
    ctx.stroke();
  }

  /* Crisp primary polarization axis indicator */
  ctx.globalAlpha = 0.95;
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-(radius - 3), 0);
  ctx.lineTo(radius - 3, 0);
  ctx.stroke();

  /* Small notch dot at positive axis tip */
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(radius - 5, 0, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  /* Center brass/vitric spindle pin */
  ctx.fillStyle = "#d8f1ff";
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();

  /* Label beneath disc */
  ctx.fillStyle = accentColor;
  ctx.font = '600 10px ui-monospace, "Cascadia Mono", Consolas, monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(label, 0, radius + 7);

  ctx.restore();
}

function renderStations() {
  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    const bridge = bridges[s.bridgeIndex];
    const r = CONFIG.STATION_DISC_RADIUS;
    const polX = s.x + CONFIG.STATION_POLARIZER_OFFSET_X;
    const anaX = s.x + CONFIG.STATION_ANALYZER_OFFSET_X;
    const discY = s.y - 16;

    ctx.save();

    /* Ground contact glow on glassy quarry floor */
    const floorGlow = ctx.createRadialGradient(s.x, s.y + 30, 4, s.x, s.y + 30, 66);
    floorGlow.addColorStop(0, "rgba(92, 225, 230, 0.22)");
    floorGlow.addColorStop(0.55, "rgba(192, 132, 252, 0.08)");
    floorGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = floorGlow;
    ctx.fillRect(s.x - 68, s.y + 10, 136, 40);

    /* Optical light beam path(s): polarizer → bridge center(s) → analyzer */
    const pulse = 0.78 + 0.22 * Math.sin(state.ambientTime * 2.4 + i * 1.1);
    const tier = s.alignmentTier;
    const isPerfect = tier === "perfect";
    const isClose = tier === "close";
    const servedBridges = s.bridgeIndices || [s.bridgeIndex];

    for (let bi = 0; bi < servedBridges.length; bi++) {
      const servedBridge = bridges[servedBridges[bi]];
      const targetX = servedBridge ? servedBridge.x + servedBridge.w * 0.5 : s.x;
      const targetY = servedBridge ? servedBridge.y + servedBridge.h * 0.5 : discY - 120;
      const bm = servedBridge ? computeStationAlignment(s, servedBridge) : { alignment: s.alignment, alignmentTier: tier };
      const bPerf = bm.alignmentTier === "perfect";
      const bClose = bm.alignmentTier === "close";

      /* Beam from polarizer to bridge */
      const beamPol = ctx.createLinearGradient(polX, discY, targetX, targetY);
      const beamBoost = 0.5 + s.extinction * 0.55 + (bPerf ? 0.55 : bClose ? 0.25 : 0);
      const beamRgb = bPerf ? "94, 234, 212" : bClose ? "244, 185, 66" : "100, 145, 185";
      beamPol.addColorStop(0, `rgba(${beamRgb}, ${Math.min(0.95, 0.36 * pulse * beamBoost).toFixed(3)})`);
      beamPol.addColorStop(0.65, `rgba(${beamRgb}, ${Math.min(0.65, 0.14 * pulse * beamBoost).toFixed(3)})`);
      beamPol.addColorStop(1, `rgba(${beamRgb}, ${(0.04 + bm.alignment * 0.34).toFixed(3)})`);
      ctx.strokeStyle = beamPol;
      ctx.lineWidth = bPerf ? 6.5 : bClose ? 4.8 : 3.2;
      if (bPerf) {
        ctx.shadowColor = CONFIG.COLORS.accentSuccess;
        ctx.shadowBlur = 14;
      }
      ctx.beginPath();
      ctx.moveTo(polX, discY - r * 0.25);
      ctx.lineTo(targetX, targetY);
      ctx.stroke();

      /* Core filament */
      ctx.strokeStyle = `rgba(240, 255, 255, ${(bPerf ? 0.72 : bClose ? 0.42 : 0.18) * pulse})`;
      ctx.lineWidth = bPerf ? 1.8 : 1;
      ctx.stroke();
      ctx.shadowBlur = 0;

      /* Beam from bridge to analyzer */
      const beamAna = ctx.createLinearGradient(targetX, targetY, anaX, discY);
      const anaRgb = bPerf ? "160, 244, 255" : bClose ? "244, 198, 120" : "148, 118, 188";
      beamAna.addColorStop(0, `rgba(${anaRgb}, ${(0.04 + bm.alignment * 0.28).toFixed(3)})`);
      beamAna.addColorStop(0.35, `rgba(${anaRgb}, ${(0.12 * pulse * beamBoost).toFixed(3)})`);
      beamAna.addColorStop(1, `rgba(${anaRgb}, ${(0.34 * pulse * beamBoost).toFixed(3)})`);
      ctx.strokeStyle = beamAna;
      ctx.lineWidth = bPerf ? 6 : bClose ? 4.5 : 3.2;
      if (bPerf) {
        ctx.shadowColor = CONFIG.COLORS.accentCyan;
        ctx.shadowBlur = 12;
      }
      ctx.beginPath();
      ctx.moveTo(targetX, targetY);
      ctx.lineTo(anaX, discY - r * 0.25);
      ctx.stroke();

      ctx.strokeStyle = `rgba(244, 240, 255, ${(bPerf ? 0.65 : bClose ? 0.36 : 0.16) * pulse})`;
      ctx.lineWidth = bPerf ? 1.6 : 1;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    /* Direct horizontal cross-filter beam linking polarizer & analyzer discs */
    const crossGrad = ctx.createLinearGradient(polX, discY, anaX, discY);
    crossGrad.addColorStop(0, `rgba(92, 225, 230, ${(0.55 * pulse).toFixed(3)})`);
    crossGrad.addColorStop(0.5, `rgba(255, 255, 255, ${(0.42 * pulse).toFixed(3)})`);
    crossGrad.addColorStop(1, `rgba(192, 132, 252, ${(0.55 * pulse).toFixed(3)})`);
    ctx.strokeStyle = crossGrad;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(polX + r, discY);
    ctx.lineTo(anaX - r, discY);
    ctx.stroke();

    /* Vitric-edge pedestal base */
    const baseW = 108;
    const baseH = 26;
    const baseX = s.x - baseW / 2;
    const baseY = s.y + 8;

    const baseGrad = ctx.createLinearGradient(baseX, baseY, baseX, baseY + baseH);
    baseGrad.addColorStop(0, "#242c3e");
    baseGrad.addColorStop(0.45, CONFIG.COLORS.stationBody);
    baseGrad.addColorStop(1, "#090c12");

    ctx.beginPath();
    ctx.moveTo(baseX + 8, baseY);
    ctx.lineTo(baseX + baseW - 8, baseY);
    ctx.lineTo(baseX + baseW, baseY + baseH);
    ctx.lineTo(baseX, baseY + baseH);
    ctx.closePath();
    ctx.fillStyle = baseGrad;
    ctx.fill();
    ctx.strokeStyle = CONFIG.COLORS.stationEdge;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    /* Bright top rail on pedestal */
    ctx.strokeStyle = "rgba(210, 248, 255, 0.72)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(baseX + 10, baseY + 1);
    ctx.lineTo(baseX + baseW - 10, baseY + 1);
    ctx.stroke();

    /* Support stems up to polarizer and analyzer discs */
    ctx.fillStyle = "#2b354c";
    ctx.fillRect(polX - 3, discY + r - 1, 6, baseY - (discY + r) + 3);
    ctx.fillRect(anaX - 3, discY + r - 1, 6, baseY - (discY + r) + 3);

    /* Center station emitter node */
    ctx.fillStyle = getTierColor(tier);
    ctx.beginPath();
    ctx.arc(s.x, baseY + 13, isPerfect ? 4.4 : 3.2, 0, Math.PI * 2);
    ctx.fill();

    /* Polarizer & Analyzer rotating filter discs */
    const draggingPol = input.drag.active && input.drag.stationIndex === i && input.drag.disc === "polarizer";
    const draggingAna = input.drag.active && input.drag.stationIndex === i && input.drag.disc === "analyzer";
    const isActive = i === state.activeStationIndex;
    const pulseStrength = isPerfect ? 1 : isClose ? 0.45 : 0;

    drawFilterDisc(
      polX,
      discY,
      r,
      s.polarizerAngle,
      CONFIG.COLORS.polarizerTint,
      CONFIG.COLORS.polarizerAccent,
      `P ${Math.round(wrapAngle(s.polarizerAngle))}°`,
      draggingPol || (isActive && Math.abs(s.polarizerVel) > 1),
      pulseStrength
    );
    drawFilterDisc(
      anaX,
      discY,
      r,
      s.analyzerAngle,
      CONFIG.COLORS.analyzerTint,
      CONFIG.COLORS.analyzerAccent,
      `A ${Math.round(wrapAngle(s.analyzerAngle))}°`,
      draggingAna || (isActive && Math.abs(s.analyzerVel) > 1),
      pulseStrength
    );

    /* Active station glowing ring & label */
    if (i === state.activeStationIndex) {
      const ringPulse = 0.55 + 0.45 * Math.sin(state.ambientTime * 4.2);

      /* Elliptical glowing floor halo around active station */
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + 34, 66 + ringPulse * 5, 13 + ringPulse * 2, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(92, 225, 230, ${(0.42 + ringPulse * 0.44).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.shadowColor = CONFIG.COLORS.accentCyan;
      ctx.shadowBlur = 14;
      ctx.stroke();

      /* Secondary inner halo ring */
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + 34, 54, 9, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(210, 248, 255, ${(0.28 + ringPulse * 0.25).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      /* Station label pill beneath base */
      const label = `ST-0${i + 1} ACTIVE`;
      ctx.save();
      ctx.font = '600 11px ui-monospace, "Cascadia Mono", Consolas, monospace';
      const tw = ctx.measureText(label).width;
      const pw = tw + 18;
      const ph = 20;
      const px = s.x - pw / 2;
      const py = s.y + 52;

      ctx.fillStyle = "rgba(8, 16, 26, 0.88)";
      ctx.strokeStyle = CONFIG.COLORS.accentCyan;
      ctx.lineWidth = 1;
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);

      ctx.fillStyle = CONFIG.COLORS.accentCyan;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, s.x, py + ph / 2 + 0.5);
      ctx.restore();
    }

    /* Disabled station sparking arcs & countdown badge */
    if (s.disabledTimer > 0) {
      const baseY = s.y + CONFIG.STABILITY.stationBaseOffsetY;
      ctx.save();
      /* Crackling electrical arcs around the pedestal base */
      ctx.strokeStyle = Math.sin(state.ambientTime * 42 + i) > 0 ? "#fef08a" : "#ff6b4a";
      ctx.lineWidth = 1.6;
      ctx.shadowColor = "#ff9b71";
      ctx.shadowBlur = 8;
      for (let a = 0; a < 3; a++) {
        const ax = s.x + (Math.random() - 0.5) * 76;
        const ay = baseY + (Math.random() - 0.5) * 18;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax + (Math.random() - 0.5) * 20, ay - 6 - Math.random() * 14);
        ctx.lineTo(ax + (Math.random() - 0.5) * 28, ay - 12 - Math.random() * 16);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;

      /* Disabled / repair countdown pill */
      const dLabel =
        CONFIG.STABILITY.stationRepairDuration > 0
          ? `REPAIRING ${s.disabledTimer.toFixed(1)}s`
          : "OFFLINE";
      ctx.font = CONFIG.FONTS.hudLabel;
      const dw = ctx.measureText(dLabel).width + 16;
      const dh = 18;
      const dx = s.x - dw / 2;
      const dy = s.y - 68;
      ctx.fillStyle = "rgba(32, 8, 10, 0.92)";
      ctx.strokeStyle = CONFIG.COLORS.accentDanger;
      ctx.lineWidth = 1.2;
      ctx.fillRect(dx, dy, dw, dh);
      ctx.strokeRect(dx + 0.5, dy + 0.5, dw - 1, dh - 1);

      ctx.fillStyle = CONFIG.COLORS.accentDanger;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(dLabel, s.x, dy + dh / 2 + 0.5);
      ctx.restore();
    }

    ctx.restore();
  }
}

function renderProbe() {
  const active = stations[state.activeStationIndex];
  const bob = Math.sin(state.ambientTime * 3.2) * 4;
  const px = state.probe.x;
  const py = state.probe.y + bob;

  ctx.save();

  /* Faint vertical guide tether down to active station center */
  if (active) {
    const tetherGrad = ctx.createLinearGradient(px, py + 12, active.x, active.y - 24);
    tetherGrad.addColorStop(0, "rgba(92, 225, 230, 0.5)");
    tetherGrad.addColorStop(1, "rgba(92, 225, 230, 0.06)");
    ctx.strokeStyle = tetherGrad;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(px, py + 14);
    ctx.lineTo(px, active.y - 26);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /* Outer probe halo */
  const halo = ctx.createRadialGradient(px, py, 2, px, py, 24);
  halo.addColorStop(0, "rgba(92, 225, 230, 0.42)");
  halo.addColorStop(0.55, "rgba(92, 225, 230, 0.12)");
  halo.addColorStop(1, "rgba(92, 225, 230, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(px, py, 24, 0, Math.PI * 2);
  ctx.fill();

  /* Hovering vitric diamond probe sprite */
  ctx.translate(px, py);

  /* Side chevron wings */
  ctx.strokeStyle = "rgba(210, 248, 255, 0.72)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-18, -3);
  ctx.lineTo(-12, 0);
  ctx.lineTo(-18, 3);
  ctx.moveTo(18, -3);
  ctx.lineTo(12, 0);
  ctx.lineTo(18, 3);
  ctx.stroke();

  /* Main faceted diamond body */
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(10, 0);
  ctx.lineTo(0, 14);
  ctx.lineTo(-10, 0);
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(-10, -14, 10, 14);
  bodyGrad.addColorStop(0, "#e2fbff");
  bodyGrad.addColorStop(0.45, "#5ce1e6");
  bodyGrad.addColorStop(1, "#1e6f8c");
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  /* Inner core glint */
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
  ctx.fill();

  /* Downward pointer chevron */
  ctx.fillStyle = CONFIG.COLORS.accentCyan;
  ctx.beginPath();
  ctx.moveTo(-5, 19);
  ctx.lineTo(5, 19);
  ctx.lineTo(0, 26);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawUiButton(id, x, y, w, h, label, options = {}) {
  const disabled = Boolean(options.disabled);
  const hovered = !disabled && state.hoveredButtonId === id;
  const accent = options.accent || CONFIG.COLORS.accentCyan;
  const primary = Boolean(options.primary);

  state.uiButtons.push({ id, x, y, w, h, disabled, onClick: options.onClick });

  ctx.save();
  if (disabled) {
    ctx.fillStyle = "rgba(14, 18, 28, 0.72)";
    ctx.strokeStyle = "rgba(100, 116, 139, 0.35)";
  } else if (primary) {
    ctx.fillStyle = hovered ? "rgba(92, 225, 230, 0.28)" : "rgba(16, 48, 60, 0.9)";
    ctx.strokeStyle = accent;
  } else {
    ctx.fillStyle = hovered ? "rgba(32, 48, 68, 0.92)" : "rgba(10, 16, 28, 0.88)";
    ctx.strokeStyle = hovered ? accent : "rgba(148, 178, 212, 0.42)";
  }

  ctx.lineWidth = hovered || primary ? 1.8 : 1.2;
  if (hovered) {
    ctx.shadowColor = accent;
    ctx.shadowBlur = 12;
  }
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.shadowBlur = 0;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = options.font || CONFIG.FONTS.hudValue;
  ctx.fillStyle = disabled
    ? "rgba(141, 152, 173, 0.55)"
    : primary
      ? "#e6fbff"
      : hovered
        ? accent
        : CONFIG.COLORS.textPrimary;
  ctx.fillText(label, x + w / 2, y + h / 2 - (options.sublabel ? 6 : 0));

  if (options.sublabel) {
    ctx.font = CONFIG.FONTS.hudLabel;
    ctx.fillStyle = disabled ? "rgba(141, 152, 173, 0.45)" : CONFIG.COLORS.textMuted;
    ctx.fillText(options.sublabel, x + w / 2, y + h / 2 + 10);
  }
  ctx.restore();
}

function renderTitleScreen() {
  const cx = CONFIG.WIDTH / 2;

  /* Subtle dark scrim so title card pops over the sweeping quarry spotlight */
  ctx.save();
  ctx.fillStyle = "rgba(4, 6, 12, 0.56)";
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

  /* Main title header */
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
  ctx.shadowBlur = 18;
  ctx.font = CONFIG.FONTS.title;
  ctx.fillStyle = CONFIG.COLORS.accentCyan;
  ctx.fillText("G1286: OBSIDIAN POLARISCOPE", cx, 134);

  ctx.shadowBlur = 8;
  ctx.font = CONFIG.FONTS.subtitle;
  ctx.fillStyle = CONFIG.COLORS.textMuted;
  ctx.fillText("Volcanic Glass Stress Calibration  •  Crossed-Filter Simulation", cx, 168);
  ctx.restore();

  if (state.showHowToPlay) {
    /* How-To-Play Modal Panel */
    const pw = 540;
    const ph = 304;
    const px = cx - pw / 2;
    const py = 204;

    ctx.save();
    drawHudPanel(px, py, pw, ph, CONFIG.COLORS.accentCyan);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";

    ctx.font = CONFIG.FONTS.hudTitle;
    ctx.fillStyle = CONFIG.COLORS.accentCyan;
    ctx.fillText("HOW TO PLAY", px + 26, py + 22);

    const lines = [
      ["STATIONS", "Move between polariscope stations with ←/→, A/D, or click."],
      ["FILTERS", "Rotate Polarizer (Q/E) and Analyzer (Z/C, wheel, or drag disc)."],
      ["ALIGNMENT", "Cross filters near 90° and match the bridge's target angle."],
      ["SPOTLIGHT", "Bridges only reveal & scan while illuminated by the rotating cone."],
      ["LEVEL 2", "Watch for flickering cracks! Reposition before cleavage planes hit."]
    ];

    let ly = py + 58;
    for (const [tag, text] of lines) {
      ctx.font = CONFIG.FONTS.hudLabel;
      ctx.fillStyle = CONFIG.COLORS.accentAmber;
      ctx.fillText(tag, px + 26, ly);

      ctx.font = CONFIG.FONTS.hudHint;
      ctx.fillStyle = CONFIG.COLORS.textPrimary;
      ctx.fillText(text, px + 114, ly);
      ly += 34;
    }
    ctx.restore();

    drawUiButton("htp-close", cx - 80, py + ph - 52, 160, 34, "CLOSE", {
      primary: true,
      onClick: () => {
        state.showHowToPlay = false;
      }
    });
    return;
  }

  /* Primary Start button */
  drawUiButton("btn-start", cx - 120, 224, 240, 48, "START", {
    primary: true,
    font: CONFIG.FONTS.hudTitle,
    onClick: () => startLevel(state.selectedMenuLevel, true)
  });

  /* Level Select cards (Level 2 unlocks after clearing Level 1) */
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = CONFIG.FONTS.hudLabel;
  ctx.fillStyle = CONFIG.COLORS.textMuted;
  ctx.fillText("LEVEL SELECT", cx, 304);
  ctx.restore();

  const cardW = 196;
  const cardH = 62;
  const gap = 22;
  const startX = cx - cardW - gap / 2;
  const cardY = 322;

  CONFIG.LEVELS.forEach((lvl, idx) => {
    const unlocked = idx + 1 <= state.unlockedLevel;
    const isSelected = state.selectedMenuLevel === idx;
    const sub = unlocked
      ? `${lvl.bridges.length} bridges • ${lvl.timeLimit}s`
      : "LOCKED • Clear Level 1";
    drawUiButton(
      `btn-lvl-${idx}`,
      startX + idx * (cardW + gap),
      cardY,
      cardW,
      cardH,
      unlocked ? `LEVEL ${lvl.id}` : `🔒 LEVEL ${lvl.id}`,
      {
        disabled: !unlocked,
        primary: unlocked && isSelected,
        accent: isSelected ? CONFIG.COLORS.accentSuccess : CONFIG.COLORS.accentCyan,
        sublabel: sub,
        onClick: () => {
          state.selectedMenuLevel = idx;
          startLevel(idx, true);
        }
      }
    );
  });

  /* How To Play button */
  drawUiButton("btn-htp", cx - 105, 412, 210, 38, "HOW TO PLAY", {
    onClick: () => {
      state.showHowToPlay = true;
    }
  });
}

function renderLevelIntroCard() {
  if (!state.levelIntro.active) return;

  const lvl = getCurrentLevel();
  const ease = easeOutCubic(state.levelIntro.timer / 0.3);
  const slideY = (1 - ease) * 18;
  const cx = CONFIG.WIDTH / 2;
  const pw = 500;
  const ph = 248;
  const px = cx - pw / 2;
  const py = (CONFIG.HEIGHT - ph) / 2 - 12 + slideY;

  ctx.save();
  ctx.globalAlpha = 0.25 + ease * 0.75;
  ctx.fillStyle = "rgba(4, 6, 12, 0.62)";
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

  drawHudPanel(px, py, pw, ph, CONFIG.COLORS.accentCyan);

  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  ctx.font = CONFIG.FONTS.hudTitle;
  ctx.fillStyle = CONFIG.COLORS.accentCyan;
  ctx.fillText(lvl.name, cx, py + 24);

  ctx.font = CONFIG.FONTS.hudValue;
  ctx.fillStyle = CONFIG.COLORS.textPrimary;
  ctx.fillText(`OBJECTIVE: ${lvl.objective.toUpperCase()}`, cx, py + 54);

  const tips =
    lvl.id === 1
      ? [
          "• Select a station with ←/→, A/D, or click.",
          "• Rotate polarizer (Q/E) & analyzer (Z/C / wheel / drag).",
          "• Wait for the wide spotlight cone to illuminate the glass."
        ]
      : [
          "• Station 2 serves TWO bridges — re-align for each span.",
          "• Tighter tolerances & a faster, narrower spotlight cone.",
          "• Watch for flickering crack warnings and reposition fast!"
        ];

  ctx.textAlign = "left";
  ctx.font = CONFIG.FONTS.hudHint;
  ctx.fillStyle = CONFIG.COLORS.textMuted;
  tips.forEach((tip, i) => {
    ctx.fillText(tip, px + 44, py + 94 + i * 24);
  });

  ctx.textAlign = "center";
  ctx.font = CONFIG.FONTS.hudLabel;
  ctx.fillStyle = CONFIG.COLORS.accentAmber;
  ctx.fillText(
    `${lvl.bridges.length} Bridges  •  ${lvl.stations.length} Stations  •  ${lvl.timeLimit}s Timer`,
    cx,
    py + 174
  );
  ctx.restore();

  drawUiButton("btn-intro-begin", cx - 92, py + ph - 50, 184, 34, "BEGIN (ENTER)", {
    primary: true,
    onClick: () => {
      state.levelIntro.active = false;
    }
  });
}

function computeStarRating() {
  if (state.gameState !== GAME_STATES.WIN) return 0;
  const lvl = getCurrentLevel();
  const timeRatio = lvl.timeLimit > 0 ? state.levelTimeRemaining / lvl.timeLimit : 0;
  let stars = 1;
  if (state.stability >= 60) stars += 1;
  if (timeRatio >= 0.35) stars += 1;
  return stars;
}

function drawStarIcon(cx, cy, outerR, filled, fillColor) {
  const innerR = outerR * 0.45;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = fillColor;
    ctx.shadowColor = fillColor;
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#fff7d6";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else {
    ctx.fillStyle = "rgba(148, 178, 212, 0.14)";
    ctx.fill();
    ctx.strokeStyle = "rgba(148, 178, 212, 0.4)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
}

function renderEndOverlay() {
  const ease = easeOutCubic(state.stateTime / 0.26);
  const cx = CONFIG.WIDTH / 2;
  const isWin = state.gameState === GAME_STATES.WIN;
  const title = isWin ? "QUARRY STABILIZED — WIN" : "FRACTURE CASCADE — LOSE";
  const accent = isWin ? CONFIG.COLORS.accentSuccess : CONFIG.COLORS.accentDanger;
  const hasNext = isWin && state.levelIndex + 1 < CONFIG.LEVELS.length;
  const subtitle = isWin
    ? hasNext
      ? "Level 2 Unlocked! Proceed or replay."
      : "All fracture zones calibrated."
    : state.loseReason || "Bridge calibration failed.";

  const totalBridges = bridges.length;
  const scannedCount = bridges.reduce((acc, b) => acc + (b.scanned ? 1 : 0), 0);
  const stabilityLeft = Math.round(Math.max(0, Math.min(CONFIG.STABILITY.max, state.stability)));
  const stars = computeStarRating();

  const pw = 432;
  const ph = hasNext ? 356 : 312;
  const px = cx - pw / 2;
  const py = (CONFIG.HEIGHT - ph) / 2 + (1 - ease) * 20;

  ctx.save();
  ctx.globalAlpha = 0.2 + ease * 0.8;
  drawHudPanel(px, py, pw, ph, accent);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
  ctx.shadowBlur = 10;
  ctx.fillStyle = accent;
  ctx.font = CONFIG.FONTS.title;
  ctx.fillText(title, cx, py + 42);
  ctx.shadowBlur = 0;

  ctx.fillStyle = CONFIG.COLORS.textMuted;
  ctx.font = CONFIG.FONTS.subtitle;
  ctx.fillText(subtitle, cx, py + 72);

  /* Star rating row */
  const starY = py + 114;
  for (let i = 0; i < 3; i++) {
    drawStarIcon(cx + (i - 1) * 44, starY, 15, i < stars, "#fbbf24");
  }

  /* Stats grid */
  const stats = [
    ["TIME", formatTimer(state.time)],
    ["BRIDGES", `${scannedCount}/${totalBridges}`],
    ["STABILITY", `${stabilityLeft}%`],
    ["RATING", `${stars}/3 ★`]
  ];
  const cellW = (pw - 48) / 2;
  const startY = py + 148;
  stats.forEach(([label, val], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const sx = px + 24 + col * cellW;
    const sy = startY + row * 40;

    ctx.fillStyle = "rgba(12, 18, 30, 0.72)";
    ctx.strokeStyle = "rgba(148, 178, 212, 0.2)";
    ctx.lineWidth = 1;
    ctx.fillRect(sx + 4, sy, cellW - 8, 32);
    ctx.strokeRect(sx + 4.5, sy + 0.5, cellW - 9, 31);

    ctx.textAlign = "left";
    ctx.font = CONFIG.FONTS.hudLabel;
    ctx.fillStyle = CONFIG.COLORS.textMuted;
    ctx.fillText(label, sx + 14, sy + 16);

    ctx.textAlign = "right";
    ctx.font = CONFIG.FONTS.hudValue;
    ctx.fillStyle = CONFIG.COLORS.textPrimary;
    ctx.fillText(val, sx + cellW - 14, sy + 16);
  });
  ctx.restore();

  let btnY = py + 240;
  if (hasNext) {
    drawUiButton("btn-next", cx - 115, btnY, 230, 36, "NEXT LEVEL (N)", {
      primary: true,
      accent: CONFIG.COLORS.accentSuccess,
      onClick: () => startLevel(state.levelIndex + 1, true)
    });
    btnY += 44;
  }

  drawUiButton("btn-end-restart", cx - 115, btnY, 110, 34, "RESTART (R)", {
    primary: !isWin,
    onClick: () => {
      resetLevel();
      setGameState(GAME_STATES.PLAYING);
    }
  });
  drawUiButton("btn-end-menu", cx + 5, btnY, 110, 34, "MENU (M)", {
    onClick: () => {
      loadLevel(state.levelIndex);
      state.levelIntro.active = false;
      setGameState(GAME_STATES.MENU);
    }
  });
}

function renderStateView() {
  /* Active gameplay uses HUD panels (plus optional level-intro card) */
  if (state.gameState === GAME_STATES.PLAYING) {
    renderLevelIntroCard();
    return;
  }

  if (state.gameState === GAME_STATES.MENU) {
    renderTitleScreen();
    return;
  }

  const cx = CONFIG.WIDTH / 2;

  ctx.save();
  ctx.fillStyle = "rgba(4, 6, 12, 0.58)";
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  ctx.restore();

  if (state.gameState === GAME_STATES.PAUSED) {
    const pw = 340;
    const ph = 228;
    const px = cx - pw / 2;
    const py = (CONFIG.HEIGHT - ph) / 2;

    ctx.save();
    drawHudPanel(px, py, pw, ph, CONFIG.COLORS.accentAmber);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = CONFIG.FONTS.title;
    ctx.fillStyle = CONFIG.COLORS.accentAmber;
    ctx.fillText("PAUSED", cx, py + 44);
    ctx.restore();

    drawUiButton("btn-resume", cx - 105, py + 84, 210, 36, "RESUME (P / ESC)", {
      primary: true,
      accent: CONFIG.COLORS.accentAmber,
      onClick: () => setGameState(GAME_STATES.PLAYING)
    });
    drawUiButton("btn-restart", cx - 105, py + 130, 210, 34, "RESTART LEVEL (R)", {
      onClick: () => {
        resetLevel();
        setGameState(GAME_STATES.PLAYING);
      }
    });
    drawUiButton("btn-menu", cx - 105, py + 174, 210, 34, "MAIN MENU (M)", {
      onClick: () => {
        loadLevel(state.levelIndex);
        state.levelIntro.active = false;
        setGameState(GAME_STATES.MENU);
      }
    });
    return;
  }

  renderEndOverlay();
}

function formatTimer(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function drawHudPanel(x, y, w, h, borderColor) {
  ctx.fillStyle = CONFIG.HUD.panelBg;
  ctx.strokeStyle = borderColor || CONFIG.HUD.panelBorder;
  ctx.lineWidth = 1.2;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  /* Crisp top vitric bevel accent */
  ctx.fillStyle = "rgba(210, 248, 255, 0.18)";
  ctx.fillRect(x + 1, y + 1, w - 2, 1.5);
}

function renderAlignmentNeedleGauge(cx, cy, radius, value, tier) {
  const startAngle = Math.PI;
  const endAngle = Math.PI * 2;
  const clamped = Math.max(0, Math.min(1, value));
  const closeEnd = startAngle + CONFIG.ALIGNMENT_CLOSE_THRESHOLD * Math.PI;
  const perfectStart = startAngle + CONFIG.ALIGNMENT_PERFECT_THRESHOLD * Math.PI;

  ctx.save();

  /* Recessed gauge backing disc */
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 6, startAngle, endAngle);
  ctx.lineTo(cx + radius + 6, cy + 4);
  ctx.lineTo(cx - radius - 6, cy + 4);
  ctx.closePath();
  ctx.fillStyle = "rgba(4, 7, 14, 0.72)";
  ctx.fill();

  /* Zone arcs: wrong (slate), close (amber), perfect (teal) */
  ctx.lineWidth = 6;
  ctx.lineCap = "butt";

  ctx.strokeStyle = "rgba(100, 116, 139, 0.52)";
  ctx.beginPath();
  ctx.arc(cx, cy, radius, startAngle, closeEnd);
  ctx.stroke();

  ctx.strokeStyle = "rgba(244, 185, 66, 0.72)";
  ctx.beginPath();
  ctx.arc(cx, cy, radius, closeEnd, perfectStart);
  ctx.stroke();

  ctx.strokeStyle = "rgba(94, 234, 212, 0.85)";
  ctx.beginPath();
  ctx.arc(cx, cy, radius, perfectStart, endAngle);
  ctx.stroke();

  /* Minor calibration ticks */
  ctx.strokeStyle = "rgba(226, 244, 255, 0.5)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 8; i++) {
    const a = startAngle + (i / 8) * Math.PI;
    const isMajor = i % 2 === 0;
    const r0 = radius - (isMajor ? 9 : 6);
    const r1 = radius - 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  /* Animated needle */
  const needleAngle = startAngle + clamped * Math.PI;
  const needleLen = radius - 2;
  const tierColor = getTierColor(tier);
  ctx.strokeStyle = tier === "wrong" ? CONFIG.COLORS.textPrimary : tierColor;
  ctx.lineWidth = 2.2;
  if (tier === "perfect") {
    ctx.shadowColor = CONFIG.COLORS.accentSuccess;
    ctx.shadowBlur = 8;
  }
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needleAngle) * needleLen, cy + Math.sin(needleAngle) * needleLen);
  ctx.stroke();
  ctx.shadowBlur = 0;

  /* Needle pivot cap */
  ctx.fillStyle = "#e6f6ff";
  ctx.beginPath();
  ctx.arc(cx, cy, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#0a101b";
  ctx.lineWidth = 1;
  ctx.stroke();

  /* Numeric percentage & label */
  ctx.font = CONFIG.FONTS.hudValue;
  ctx.fillStyle = tier === "wrong" ? CONFIG.COLORS.textMuted : tierColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(`${Math.round(clamped * 100)}%`, cx, cy + 7);

  ctx.font = CONFIG.FONTS.hudLabel;
  ctx.fillStyle = CONFIG.COLORS.textMuted;
  ctx.textBaseline = "bottom";
  ctx.fillText("ALIGN", cx, cy - radius - 9);

  ctx.restore();
}

function renderHud() {
  if (state.gameState !== GAME_STATES.PLAYING || state.levelIntro.active) return;

  const hud = CONFIG.HUD;
  const pad = hud.pad;
  const active = stations[state.activeStationIndex];
  const bridge = active ? bridges[active.bridgeIndex] : null;

  /* ----------------------------------------------------------------------
     TOP-LEFT PANEL: Level name, objective, bridges scanned, timer, stability
     ---------------------------------------------------------------------- */
  const lx = hud.margin;
  const ly = hud.margin;
  const lw = hud.topLeftW;
  const lh = hud.topLeftH;

  ctx.save();
  const flash = state.hudFlash;
  const leftBorder =
    flash > 0.05
      ? `rgba(255, 92, 119, ${(0.55 + flash * 0.45).toFixed(3)})`
      : hud.panelBorder;
  drawHudPanel(lx, ly, lw, lh, leftBorder);
  if (flash > 0.02) {
    ctx.fillStyle = `rgba(255, 72, 92, ${(flash * 0.24).toFixed(3)})`;
    ctx.fillRect(lx, ly, lw, lh);
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "top";

  const lvl = getCurrentLevel();

  /* Level name */
  ctx.font = CONFIG.FONTS.hudTitle;
  ctx.fillStyle = CONFIG.COLORS.accentCyan;
  ctx.fillText(lvl.name, lx + pad, ly + 10);

  /* Countdown timer (top-right inside left panel) */
  const timeLow = state.levelTimeRemaining <= 10;
  const timeWarn = state.levelTimeRemaining <= 20;
  ctx.font = CONFIG.FONTS.hudValue;
  ctx.fillStyle = timeLow
    ? CONFIG.COLORS.accentDanger
    : timeWarn
      ? CONFIG.COLORS.accentAmber
      : CONFIG.COLORS.textPrimary;
  ctx.textAlign = "right";
  ctx.fillText(formatTimer(state.levelTimeRemaining), lx + lw - pad, ly + 11);

  /* Objective */
  ctx.textAlign = "left";
  ctx.font = CONFIG.FONTS.hudLabel;
  ctx.fillStyle = CONFIG.COLORS.textMuted;
  ctx.fillText(`OBJ: ${lvl.objective}`, lx + pad, ly + 31);

  /* Bridges scanned x/y + compact HUD progress rings for every bridge */
  const totalBridges = bridges.length;
  const scannedCount = bridges.reduce((acc, b) => acc + (b.scanned ? 1 : 0), 0);
  ctx.font = CONFIG.FONTS.hudValue;
  ctx.fillStyle = scannedCount === totalBridges ? CONFIG.COLORS.accentSuccess : CONFIG.COLORS.textPrimary;
  ctx.fillText(`BRIDGES ${scannedCount}/${totalBridges}`, lx + pad, ly + 49);

  const ringSpacing = 22;
  const hudRingR = 7.5;
  for (let i = 0; i < totalBridges; i++) {
    const rcx = lx + lw - pad - (totalBridges - 1 - i) * ringSpacing - hudRingR;
    const rcy = ly + 55;
    const b = bridges[i];
    const pct = b.scanned ? 1 : b.scanProgress;

    /* Track ring */
    ctx.strokeStyle = "rgba(148, 178, 212, 0.26)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(rcx, rcy, hudRingR, 0, Math.PI * 2);
    ctx.stroke();

    /* Progress arc */
    if (pct > 0) {
      ctx.strokeStyle = b.scanned
        ? CONFIG.COLORS.accentSuccess
        : b.inLight
          ? "#5ce1e6"
          : CONFIG.COLORS.accentAmber;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.arc(rcx, rcy, hudRingR, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
      ctx.stroke();
    }

    /* Checkmark or bridge index inside ring */
    if (b.scanned) {
      ctx.strokeStyle = CONFIG.COLORS.accentSuccess;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(rcx - 3, rcy + 0.2);
      ctx.lineTo(rcx - 0.6, rcy + 2.6);
      ctx.lineTo(rcx + 3.2, rcy - 2.4);
      ctx.stroke();
    } else {
      ctx.font = '600 8px ui-monospace, "Cascadia Mono", Consolas, monospace';
      ctx.fillStyle = b.scanProgress > 0 ? CONFIG.COLORS.textPrimary : CONFIG.COLORS.textMuted;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${i + 1}`, rcx, rcy + 0.4);
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
    }
  }

  /* Stability meter (0–100) */
  const stabVal = Math.max(0, Math.min(CONFIG.STABILITY.max, state.stability));
  const stabNorm = stabVal / CONFIG.STABILITY.max;
  const stabPct = Math.round(stabVal);
  const stabColor =
    stabNorm > 0.6
      ? CONFIG.COLORS.accentSuccess
      : stabNorm > 0.3
        ? CONFIG.COLORS.accentAmber
        : CONFIG.COLORS.accentDanger;

  ctx.font = CONFIG.FONTS.hudLabel;
  ctx.fillStyle = CONFIG.COLORS.textMuted;
  ctx.fillText("STABILITY", lx + pad, ly + 71);

  ctx.textAlign = "right";
  ctx.fillStyle = stabColor;
  ctx.fillText(`${stabPct}%`, lx + lw - pad, ly + 71);

  const barX = lx + pad;
  const barY = ly + 86;
  const barW = lw - pad * 2;
  const barH = hud.meterH;

  ctx.fillStyle = hud.trackBg;
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = stabColor;
  ctx.fillRect(barX, barY, barW * stabNorm, barH);
  ctx.strokeStyle = "rgba(210, 248, 255, 0.3)";
  ctx.lineWidth = 1;
  ctx.strokeRect(barX + 0.5, barY + 0.5, barW - 1, barH - 1);
  ctx.restore();

  /* ----------------------------------------------------------------------
     TOP-RIGHT PANEL: Active station info, angle readouts, needle gauge
     ---------------------------------------------------------------------- */
  if (active && bridge) {
    const rw = hud.topRightW;
    const rh = hud.topRightH;
    const rx = CONFIG.WIDTH - rw - hud.margin;
    const ry = hud.margin;

    const tierColor = getTierColor(active.alignmentTier);
    const tierLabel = active.alignmentTier.toUpperCase();
    const borderCol = active.alignmentTier === "wrong" ? hud.panelBorder : tierColor;
    const polDeg = Math.round(wrapAngle(active.polarizerAngle));
    const anaDeg = Math.round(wrapAngle(active.analyzerAngle));
    const crossDeg = Math.round(axialAngleDiff(active.analyzerAngle, active.polarizerAngle));
    const lightTag = bridge.inLight ? "LIT" : "OUT OF LIGHT";

    ctx.save();
    drawHudPanel(rx, ry, rw, rh, borderCol);

    /* Station header */
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = CONFIG.FONTS.hudTitle;
    ctx.fillStyle = CONFIG.COLORS.textPrimary;
    ctx.fillText(`ST-0${state.activeStationIndex + 1}`, rx + pad, ry + 10);

    ctx.font = CONFIG.FONTS.hudLabel;
    ctx.fillStyle = active.alignmentTier === "wrong" ? CONFIG.COLORS.textMuted : tierColor;
    ctx.fillText(`• ${tierLabel}`, rx + pad + 44, ry + 12);

    ctx.fillStyle = bridge.inLight ? CONFIG.COLORS.accentSuccess : CONFIG.COLORS.accentAmber;
    ctx.fillText(lightTag, rx + pad, ry + 30);

    /* Angle readouts */
    ctx.font = CONFIG.FONTS.hudValue;
    ctx.fillStyle = CONFIG.COLORS.polarizerAccent;
    ctx.fillText(`P: ${String(polDeg).padStart(3, " ")}°`, rx + pad, ry + 50);

    ctx.fillStyle = CONFIG.COLORS.analyzerAccent;
    ctx.fillText(`A: ${String(anaDeg).padStart(3, " ")}°`, rx + pad + 82, ry + 50);

    ctx.font = CONFIG.FONTS.hudLabel;
    ctx.fillStyle = CONFIG.COLORS.textMuted;
    ctx.fillText(
      `CROSS Δ: ${crossDeg}°  •  ERR: ${Math.round(active.angleError)}°`,
      rx + pad,
      ry + 71
    );

    ctx.fillText(
      `EXT: ${Math.round(active.extinction * 100)}%  •  TGT: ${bridge.targetAngle}° ±${bridge.tolerance}°`,
      rx + pad,
      ry + 87
    );

    /* Semicircular alignment needle gauge */
    renderAlignmentNeedleGauge(
      rx + hud.gaugeCenterOffsetX,
      ry + hud.gaugeCenterOffsetY,
      hud.gaugeRadius,
      state.hudNeedle,
      active.alignmentTier
    );

    ctx.restore();
  }

  /* ----------------------------------------------------------------------
     BOTTOM CONTROL HINTS STRIP
     ---------------------------------------------------------------------- */
  ctx.save();
  ctx.font = CONFIG.FONTS.hudHint;
  const textW = ctx.measureText(hud.hintText).width;
  const hintW = Math.min(CONFIG.WIDTH - hud.margin * 2, textW + 28);
  const hintH = hud.hintBarH;
  const hintX = (CONFIG.WIDTH - hintW) / 2;
  const hintY = hud.hintBarY;

  ctx.fillStyle = "rgba(6, 10, 18, 0.78)";
  ctx.strokeStyle = "rgba(148, 178, 212, 0.28)";
  ctx.lineWidth = 1;
  ctx.fillRect(hintX, hintY, hintW, hintH);
  ctx.strokeRect(hintX + 0.5, hintY + 0.5, hintW - 1, hintH - 1);

  ctx.fillStyle = CONFIG.COLORS.textMuted;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(hud.hintText, CONFIG.WIDTH / 2, hintY + hintH / 2 + 0.5);
  ctx.restore();

  renderGuidedHints();
  renderRepositionAlert();
}

function renderRepositionAlert() {
  if (!state.mustReposition && state.repositionAlert.timer <= 0) return;

  const pulse = 0.72 + 0.28 * Math.sin(state.ambientTime * 9.5);
  const title = "STATION DAMAGED, REPOSITION!";
  const sub = "Switch to another station (←/→, A/D, or click)";

  ctx.save();
  const pw = 368;
  const ph = 52;
  const px = (CONFIG.WIDTH - pw) / 2;
  const py = 148;

  ctx.fillStyle = "rgba(38, 8, 12, 0.92)";
  ctx.strokeStyle = `rgba(255, 92, 119, ${(0.55 + pulse * 0.45).toFixed(3)})`;
  ctx.lineWidth = 2;
  ctx.shadowColor = "rgba(255, 72, 92, 0.55)";
  ctx.shadowBlur = 16;
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
  ctx.shadowBlur = 0;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = CONFIG.FONTS.hudTitle;
  ctx.fillStyle = "#ff8fa3";
  ctx.fillText(title, CONFIG.WIDTH / 2, py + 19);

  ctx.font = CONFIG.FONTS.hudLabel;
  ctx.fillStyle = "#ffd6de";
  ctx.fillText(sub, CONFIG.WIDTH / 2, py + 38);

  /* Blinking downward chevron cue above every operational alternative station */
  for (let i = 0; i < stations.length; i++) {
    const s = stations[i];
    if (i === state.activeStationIndex || s.disabledTimer > 0) continue;
    const bob = Math.sin(state.ambientTime * 7 + i) * 4;
    const ax = s.x;
    const ay = s.y - 84 + bob;
    ctx.fillStyle = `rgba(92, 225, 230, ${(0.55 + pulse * 0.45).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(ax - 7, ay - 6);
    ctx.lineTo(ax + 7, ay - 6);
    ctx.lineTo(ax, ay + 4);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function renderGuidedHints() {
  const lvl = getCurrentLevel();
  const hints = lvl && lvl.guidedHints;
  if (!hints || hints.length === 0) return;

  const totalBridges = bridges.length;
  const scannedCount = bridges.reduce((acc, b) => acc + (b.scanned ? 1 : 0), 0);
  if (scannedCount >= totalBridges && totalBridges > 0) return;

  const active = stations[state.activeStationIndex];
  const activeBridge = active ? bridges[active.bridgeIndex] : null;
  const anyAligned = stations.some((s) => s.alignmentTier === "close" || s.alignmentTier === "perfect");

  let stepIdx = 0;
  if (!state.hasSelectedStation && !anyAligned && scannedCount === 0) {
    stepIdx = 0; // "Select a station"
  } else if (!activeBridge || activeBridge.scanned || !anyAligned) {
    stepIdx = 1; // "Rotate the filters until the lines glow"
  } else {
    stepIdx = 2; // "Wait for the light to reach the bridge"
  }

  const hintText = hints[Math.min(stepIdx, hints.length - 1)];
  const badge = `STEP ${stepIdx + 1}/${hints.length}`;
  const fullText = `${badge}  •  ${hintText}`;
  const pulse = 0.78 + 0.22 * Math.sin(state.ambientTime * 3.6);

  ctx.save();
  ctx.font = CONFIG.FONTS.hudValue;
  const tw = ctx.measureText(fullText).width;
  const pw = tw + 30;
  const ph = 28;
  const px = (CONFIG.WIDTH - pw) / 2;
  const py = 136;

  ctx.fillStyle = "rgba(6, 12, 22, 0.86)";
  ctx.strokeStyle = `rgba(92, 225, 230, ${(0.45 + pulse * 0.35).toFixed(3)})`;
  ctx.lineWidth = 1.2;
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);

  ctx.fillStyle = CONFIG.COLORS.accentCyan;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(fullText, CONFIG.WIDTH / 2, py + ph / 2 + 0.5);
  ctx.restore();
}

function renderSpotlightAndMask() {
  const maskCanvas = bgCache.lightMask;
  if (!maskCanvas) return;

  const cfg = getSpotlightConfig();
  const px = cfg.pivotX;
  const py = cfg.pivotY;
  const angle = state.spotlight.angle;
  const half = cfg.halfAngleRad;
  const len = cfg.length;

  const leftX = px + Math.cos(angle - half) * len;
  const leftY = py + Math.sin(angle - half) * len;
  const rightX = px + Math.cos(angle + half) * len;
  const rightY = py + Math.sin(angle + half) * len;
  const endX = px + Math.cos(angle) * len;
  const endY = py + Math.sin(angle) * len;

  /* 1. Build darkness mask on offscreen canvas and cut out the spotlight cone */
  const mctx = maskCanvas.getContext("2d");
  mctx.globalCompositeOperation = "source-over";
  mctx.clearRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  mctx.fillStyle = `rgba(3, 5, 10, ${cfg.darknessAlpha})`;
  mctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

  mctx.globalCompositeOperation = "destination-out";

  /* Soft radial cutout along the rotating cone */
  const coneGrad = mctx.createRadialGradient(px, py, 16, px, py, len);
  coneGrad.addColorStop(0, "rgba(0, 0, 0, 1)");
  coneGrad.addColorStop(0.58, "rgba(0, 0, 0, 0.96)");
  coneGrad.addColorStop(0.84, "rgba(0, 0, 0, 0.62)");
  coneGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

  /* Draw feathered outer + core cone for softer side edges */
  const outerHalf = half * 1.24;
  mctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  mctx.beginPath();
  mctx.moveTo(px, py);
  mctx.lineTo(px + Math.cos(angle - outerHalf) * len, py + Math.sin(angle - outerHalf) * len);
  mctx.lineTo(px + Math.cos(angle + outerHalf) * len, py + Math.sin(angle + outerHalf) * len);
  mctx.closePath();
  mctx.fill();

  mctx.fillStyle = coneGrad;
  mctx.beginPath();
  mctx.moveTo(px, py);
  mctx.lineTo(leftX, leftY);
  mctx.lineTo(rightX, rightY);
  mctx.closePath();
  mctx.fill();

  /* Small cutout halo around the overhead pivot lamp */
  const lampCut = mctx.createRadialGradient(px, py, 4, px, py, 74);
  lampCut.addColorStop(0, "rgba(0, 0, 0, 1)");
  lampCut.addColorStop(1, "rgba(0, 0, 0, 0)");
  mctx.fillStyle = lampCut;
  mctx.beginPath();
  mctx.arc(px, py, 74, 0, Math.PI * 2);
  mctx.fill();

  /* Faint local visibility glow around the active probe so controls remain readable */
  const probeCut = mctx.createRadialGradient(
    state.probe.x,
    state.probe.y + 42,
    10,
    state.probe.x,
    state.probe.y + 42,
    120
  );
  probeCut.addColorStop(0, "rgba(0, 0, 0, 0.48)");
  probeCut.addColorStop(0.6, "rgba(0, 0, 0, 0.2)");
  probeCut.addColorStop(1, "rgba(0, 0, 0, 0)");
  mctx.fillStyle = probeCut;
  mctx.beginPath();
  mctx.arc(state.probe.x, state.probe.y + 42, 120, 0, Math.PI * 2);
  mctx.fill();

  mctx.globalCompositeOperation = "source-over";

  /* Composite darkness mask over the quarry scene */
  ctx.drawImage(maskCanvas, 0, 0);

  /* 2. Draw soft additive volumetric light beam + spotlight bloom */
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  const beamGrad = ctx.createLinearGradient(px, py, endX, endY);
  beamGrad.addColorStop(0, "rgba(255, 240, 200, 0.34)");
  beamGrad.addColorStop(0.28, "rgba(180, 232, 255, 0.14)");
  beamGrad.addColorStop(0.75, "rgba(130, 210, 245, 0.06)");
  beamGrad.addColorStop(1, "rgba(92, 225, 230, 0)");

  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(leftX, leftY);
  ctx.lineTo(rightX, rightY);
  ctx.closePath();
  ctx.fill();

  /* Diffused atmospheric bloom around the cone aperture */
  const lampBloom = ctx.createRadialGradient(px, py + 12, 4, px, py + 12, 118);
  lampBloom.addColorStop(0, "rgba(255, 244, 206, 0.42)");
  lampBloom.addColorStop(0.32, "rgba(255, 206, 130, 0.16)");
  lampBloom.addColorStop(1, "rgba(255, 190, 100, 0)");
  ctx.fillStyle = lampBloom;
  ctx.beginPath();
  ctx.arc(px, py + 12, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  /* 3. Draw overhead pivot lamp assembly */
  ctx.save();
  /* Mounting strut from top edge */
  ctx.fillStyle = "#1f2636";
  ctx.fillRect(px - 6, 0, 12, py - 8);
  ctx.fillStyle = "#34415c";
  ctx.fillRect(px - 18, 0, 36, 6);

  /* Rotating lamp housing */
  ctx.translate(px, py);
  ctx.rotate(angle - Math.PI / 2);

  ctx.fillStyle = "#151a26";
  ctx.strokeStyle = "#5c6d8e";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-12, -10);
  ctx.lineTo(12, -10);
  ctx.lineTo(18, 10);
  ctx.lineTo(-18, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  /* Warm glowing lens aperture */
  const lensGlow = ctx.createRadialGradient(0, 10, 1, 0, 10, 22);
  lensGlow.addColorStop(0, "rgba(255, 250, 226, 0.96)");
  lensGlow.addColorStop(0.4, "rgba(255, 210, 130, 0.65)");
  lensGlow.addColorStop(1, "rgba(255, 190, 90, 0)");
  ctx.fillStyle = lensGlow;
  ctx.beginPath();
  ctx.arc(0, 10, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fff8dc";
  ctx.fillRect(-13, 8, 26, 4);
  ctx.restore();
}

function renderCleavagePlanes() {
  const cfg = CONFIG.CLEAVAGE;

  for (const plane of state.cleavagePlanes) {
    if (plane.phase === "idle" || plane.alpha <= 0.01) continue;
    const pts = plane.points;
    if (pts.length < 2) continue;

    ctx.save();

    if (plane.phase === "warning") {
      const u = Math.max(0, Math.min(1, plane.timer / Math.max(0.05, plane.warningDuration)));
      const flickerFreq = 10 + u * 26;
      const flicker = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(state.ambientTime * flickerFreq));
      const endPt = pts[pts.length - 1];

      /* Danger corridor telegraph along the crack direction */
      ctx.strokeStyle = `rgba(255, 86, 56, ${(0.08 + u * 0.16 * flicker).toFixed(3)})`;
      ctx.lineWidth = 18 + u * 12;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(plane.startX, plane.startY);
      ctx.lineTo(endPt.x, endPt.y);
      ctx.stroke();

      /* Thin glowing jagged warning line + flicker */
      ctx.strokeStyle = cfg.warningLine;
      ctx.shadowColor = cfg.warningGlow;
      ctx.shadowBlur = 8 + u * 10;
      ctx.globalAlpha = 0.35 + flicker * 0.65;
      ctx.lineWidth = 1.4 + u * 1.4;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      pts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
      ctx.setLineDash([]);

      /* Bright inner hairline core */
      ctx.strokeStyle = cfg.warningCore;
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.shadowBlur = 0;

      /* Origin telegraph reticle with countdown arc to shatter */
      const ringR = 14 + (1 - u) * 6;
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = "rgba(255, 110, 72, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(plane.startX, plane.startY, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = cfg.warningLine;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(plane.startX, plane.startY, ringR, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2);
      ctx.stroke();

      if (u > 0.3) {
        ctx.font = CONFIG.FONTS.hudLabel;
        ctx.fillStyle = cfg.warningCore;
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText("!", plane.startX, plane.startY - ringR - 4);
      }
    } else if (plane.phase === "shattering" || plane.phase === "done") {
      const segFloat =
        plane.phase === "done"
          ? pts.length - 1
          : plane.progress * (pts.length - 1);
      const fullIdx = Math.floor(segFloat);
      const frac = segFloat - fullIdx;

      let headX = pts[Math.min(fullIdx, pts.length - 1)].x;
      let headY = pts[Math.min(fullIdx, pts.length - 1)].y;

      ctx.globalAlpha = plane.alpha;

      /* Glowing vitric crack halo */
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i <= fullIdx && i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      if (fullIdx < pts.length - 1 && frac > 0) {
        const a = pts[fullIdx];
        const b = pts[fullIdx + 1];
        headX = a.x + (b.x - a.x) * frac;
        headY = a.y + (b.y - a.y) * frac;
        ctx.lineTo(headX, headY);
      }

      ctx.strokeStyle = plane.phase === "shattering" ? cfg.warningLine : cfg.shatterEdge;
      ctx.shadowColor = plane.phase === "shattering" ? cfg.warningGlow : "rgba(92, 225, 230, 0.7)";
      ctx.shadowBlur = plane.phase === "shattering" ? 14 : 6;
      ctx.lineWidth = plane.phase === "shattering" ? 4.2 : 2.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();

      /* White-hot fracture core */
      ctx.shadowBlur = 0;
      ctx.strokeStyle = cfg.shatterCore;
      ctx.lineWidth = plane.phase === "shattering" ? 1.8 : 1.0;
      ctx.stroke();

      /* Branching micro-cracks */
      ctx.strokeStyle = "rgba(220, 248, 255, 0.75)";
      ctx.lineWidth = 1.1;
      for (let i = 1; i <= fullIdx && i < pts.length; i++) {
        const pt = pts[i];
        for (const br of pt.branches) {
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.lineTo(br.x, br.y);
          ctx.stroke();
        }
      }

      /* Active shatter head spark */
      if (plane.phase === "shattering") {
        const spark = ctx.createRadialGradient(headX, headY, 1, headX, headY, 20);
        spark.addColorStop(0, "rgba(255, 255, 255, 1)");
        spark.addColorStop(0.4, "rgba(255, 150, 90, 0.78)");
        spark.addColorStop(1, "rgba(255, 90, 50, 0)");
        ctx.fillStyle = spark;
        ctx.beginPath();
        ctx.arc(headX, headY, 20, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }
}

function renderShards() {
  if (state.shards.length === 0) return;

  ctx.save();
  for (const sh of state.shards) {
    const fade = 1 - sh.life / sh.maxLife;
    ctx.save();
    ctx.translate(sh.x, sh.y);
    ctx.rotate(sh.rot);
    ctx.globalAlpha = fade;
    ctx.fillStyle = sh.color;
    ctx.beginPath();
    ctx.moveTo(0, -sh.size);
    ctx.lineTo(sh.size * 0.72, sh.size * 0.45);
    ctx.lineTo(-sh.size * 0.58, sh.size * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function renderMuteButton() {
  const bw = 64;
  const bh = 24;
  const bx = CONFIG.WIDTH - CONFIG.HUD.margin - bw;
  const by = CONFIG.HUD.hintBarY;
  const hovered = state.hoveredButtonId === "btn-mute";
  const accent = audio.muted ? CONFIG.COLORS.accentDanger : CONFIG.COLORS.accentCyan;

  state.uiButtons.push({
    id: "btn-mute",
    x: bx,
    y: by,
    w: bw,
    h: bh,
    disabled: false,
    onClick: () => toggleMute()
  });

  ctx.save();
  ctx.fillStyle = hovered ? "rgba(24, 34, 52, 0.92)" : "rgba(6, 10, 18, 0.82)";
  ctx.strokeStyle = hovered ? accent : "rgba(148, 178, 212, 0.32)";
  ctx.lineWidth = 1;
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);

  /* Crisp vector speaker icon */
  const sx = bx + 11;
  const sy = by + bh / 2;
  ctx.fillStyle = audio.muted ? CONFIG.COLORS.textMuted : CONFIG.COLORS.accentCyan;
  ctx.beginPath();
  ctx.moveTo(sx, sy - 3);
  ctx.lineTo(sx + 4, sy - 3);
  ctx.lineTo(sx + 8, sy - 6.5);
  ctx.lineTo(sx + 8, sy + 6.5);
  ctx.lineTo(sx + 4, sy + 3);
  ctx.lineTo(sx, sy + 3);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = audio.muted ? CONFIG.COLORS.accentDanger : CONFIG.COLORS.accentCyan;
  ctx.lineWidth = 1.4;
  if (audio.muted) {
    ctx.beginPath();
    ctx.moveTo(sx + 11, sy - 3.5);
    ctx.lineTo(sx + 17, sy + 3.5);
    ctx.moveTo(sx + 17, sy - 3.5);
    ctx.lineTo(sx + 11, sy + 3.5);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(sx + 9.5, sy, 3.8, -0.75, 0.75);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx + 9.5, sy, 6.8, -0.65, 0.65);
    ctx.stroke();
  }

  ctx.font = CONFIG.FONTS.hudLabel;
  ctx.fillStyle = audio.muted ? CONFIG.COLORS.accentDanger : CONFIG.COLORS.textPrimary;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(audio.muted ? "OFF" : "K", bx + bw - 8, sy + 0.5);
  ctx.restore();
}

function render() {
  state.uiButtons = [];
  ctx.clearRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

  /* Apply screen shake to world layers while keeping the HUD crisp */
  ctx.save();
  if (state.screenShake > 0.1) {
    const sx = (Math.random() - 0.5) * 2 * state.screenShake;
    const sy = (Math.random() - 0.5) * 2 * state.screenShake;
    ctx.translate(sx, sy);
  }
  renderBackground();
  renderBridgesAndPillars();
  renderStations();
  renderProbe();
  renderSpotlightAndMask();
  renderDustMotes();
  renderCleavagePlanes();
  renderShards();
  renderBridgeStatusLabels();
  ctx.restore();

  /* Subtle screen-edge crimson flash on crack impact */
  if (state.hudFlash > 0.02) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 72, 92, ${(state.hudFlash * 0.65).toFixed(3)})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, CONFIG.WIDTH - 10, CONFIG.HEIGHT - 10);
    ctx.restore();
  }

  renderStateView();
  renderHud();
  renderMuteButton();

  /* Smooth dip-fade between game states */
  if (state.transitionFade > 0.01) {
    ctx.save();
    ctx.fillStyle = `rgba(5, 7, 12, ${state.transitionFade.toFixed(3)})`;
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
    ctx.restore();
  }
}

/* ==========================================================================
   MAIN LOOP
   ========================================================================== */
function loop(timestamp) {
  if (state.lastTimestamp === 0) {
    state.lastTimestamp = timestamp;
  }

  const rawDtMs = timestamp - state.lastTimestamp;
  const clampedDtMs = Math.min(Math.max(rawDtMs, 0), CONFIG.MAX_DT_MS);
  const dt = clampedDtMs / 1000;
  state.lastTimestamp = timestamp;

  update(dt);
  render();

  state.rafId = window.requestAnimationFrame(loop);
}

function init() {
  state.unlockedLevel = loadUnlockedLevel();
  initBackgroundCaches();
  initEmbers();
  initDust();
  loadLevel(0);
  bindInput();
  state.lastTimestamp = 0;
  state.rafId = window.requestAnimationFrame(loop);
}

init();
