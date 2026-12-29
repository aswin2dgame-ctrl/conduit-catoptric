/**
 * Plasma Conduit: Shadow Relay
 * A 2D HTML5 Canvas catoptric beam-routing puzzle game.
 */

// ---------------------------------------------------------------------------
// Constants & State
// ---------------------------------------------------------------------------
const LOGICAL_WIDTH = 960;
const LOGICAL_HEIGHT = 580;
const MAX_BOUNCES = 14;
const MAX_RAY_DIST = 1400;
const MIRROR_HALF_LEN = 34;
const NODE_RADIUS = 22;
const RELAY_RADIUS = 18;
const RECEIVER_RADIUS = 24;
const FLOOR_Y = LOGICAL_HEIGHT - 44;
const HISTORY_DELAY_SEC = 3.0;
const HISTORY_CAPACITY = 256; // ~4.2s at 60 FPS, fixed-size ring buffer (zero GC churn)

const GAME_STATE = {
  MENU: "menu",
  PLAYING: "playing",
  PAUSED: "paused",
  LEVEL_CLEAR: "level_clear",
  GAME_OVER: "game_over",
  VICTORY: "victory",
};

const LEVELS = [
  {
    name: "First Bounce",
    emitter: { x: 160, y: 290, dir: 0 }, // pointing right
    receiver: { x: 640, y: 120 },
    relays: [],
    walls: [
      { x: 420, y: 220, w: 28, h: 140 },
    ],
    platforms: [
      { x: 140, y: 420, w: 180, h: 16 },
      { x: 370, y: 360, w: 160, h: 16 },
      { x: 580, y: 430, w: 210, h: 16 },
      { x: 540, y: 250, w: 170, h: 16 },
    ],
    surges: [], // Disabled in Level 1 tutorial
    mirrors: [
      { x: 640, y: 290, angle: 0 },
    ],
  },
  {
    name: "Relay Trench",
    emitter: { x: 110, y: 150, dir: 0 },
    receiver: { x: 820, y: 150 },
    receivers: [
      { x: 820, y: 150 },
      { x: 820, y: 410 },
    ],
    relays: [
      { x: 460, y: 150 },
      { x: 460, y: 410 },
    ],
    walls: [
      { x: 300, y: 245, w: 30, h: 120 },
      { x: 610, y: 245, w: 30, h: 120 },
    ],
    platforms: [
      // Upper split lane
      { x: 130, y: 225, w: 200, h: 16 },
      { x: 400, y: 225, w: 180, h: 16 },
      { x: 660, y: 225, w: 190, h: 16 },
      // Lower split lane
      { x: 130, y: 415, w: 200, h: 16 },
      { x: 400, y: 415, w: 180, h: 16 },
      { x: 660, y: 415, w: 190, h: 16 },
    ],
    surges: [
      { x: 250, y: FLOOR_Y - 14, w: 105, h: 14, period: 2.4, warnAt: 0.9, activeAt: 1.45, phase: 0.0 },
      { x: 520, y: FLOOR_Y - 14, w: 110, h: 14, period: 2.4, warnAt: 0.9, activeAt: 1.45, phase: 1.2 },
      { x: 425, y: 211, w: 90, h: 14, period: 2.6, warnAt: 1.0, activeAt: 1.6, phase: 0.6 },
    ],
    mirrors: [
      { x: 320, y: 150, angle: 0 },   // upper lane bounce / split
      { x: 320, y: 410, angle: 90 },  // lower lane route
      { x: 620, y: 150, angle: 45 },  // upper receiver feeder
      { x: 620, y: 410, angle: 135 }, // lower receiver feeder
    ],
  },
  {
    name: "Catoptric Fork",
    emitter: { x: 140, y: 440, dir: 0 },
    receiver: { x: 810, y: 150 },
    relays: [
      { x: 360, y: 295 },
      { x: 585, y: 150 },
    ],
    walls: [
      { x: 470, y: 260, w: 30, h: 240 },
    ],
    platforms: [
      { x: 110, y: 415, w: 180, h: 16 },
      { x: 260, y: 320, w: 170, h: 16 },
      { x: 540, y: 390, w: 170, h: 16 },
      { x: 640, y: 270, w: 190, h: 16 },
    ],
    surges: [
      { x: 270, y: FLOOR_Y - 14, w: 100, h: 14, period: 3.2, warnAt: 1.4, activeAt: 2.2, phase: 0.0 },
      { x: 610, y: FLOOR_Y - 14, w: 110, h: 14, period: 3.2, warnAt: 1.4, activeAt: 2.2, phase: 1.6 },
    ],
    mirrors: [
      { x: 360, y: 440, angle: 90 },
      { x: 360, y: 150, angle: 0 },
      { x: 700, y: 320, angle: 45 },
    ],
  },
  {
    name: "Shadow Matrix",
    emitter: { x: 130, y: 130, dir: 0 },
    receiver: { x: 130, y: 450 },
    relays: [
      { x: 510, y: 130 },
      { x: 510, y: 450 },
    ],
    walls: [
      { x: 290, y: 230, w: 320, h: 28 },
      { x: 290, y: 330, w: 320, h: 28 },
    ],
    platforms: [
      { x: 90, y: 430, w: 160, h: 16 },
      { x: 250, y: 330, w: 120, h: 16 },
      { x: 640, y: 420, w: 190, h: 16 },
      { x: 660, y: 270, w: 170, h: 16 },
    ],
    surges: [
      { x: 310, y: FLOOR_Y - 14, w: 110, h: 14, period: 3.0, warnAt: 1.3, activeAt: 2.0, phase: 0.0 },
      { x: 520, y: FLOOR_Y - 14, w: 110, h: 14, period: 3.0, warnAt: 1.3, activeAt: 2.0, phase: 1.5 },
    ],
    mirrors: [
      { x: 780, y: 130, angle: 0 },
      { x: 780, y: 450, angle: 90 },
      { x: 510, y: 290, angle: 135 },
      { x: 210, y: 290, angle: 45 },
    ],
  },
];

let canvas;
let ctx;
let ui = {};

let state = {
  mode: GAME_STATE.MENU,
  levelIndex: 0,
  moves: 0,
  time: 0,
  hoveredMirror: -1,
  selectedMirror: 0,
  draggingMirror: -1,
  dragMoved: false,
  dragStartX: 0,
  dragStartY: 0,
  receiverEnergized: false,
  allRelaysEnergized: false,
  beamSegments: [],
  sparks: [],
  emitter: null,
  receiver: null,
  receivers: [],
  relays: [],
  walls: [],
  platforms: [],
  surges: [],
  mirrors: [],
  clearTimer: 0,
  keys: { left: false, right: false, jump: false },
  playerHistory: {
    buffer: Array.from({ length: HISTORY_CAPACITY }, () => ({
      t: 0,
      x: 0,
      y: 0,
      facing: 1,
      animState: "idle",
      animTime: 0,
    })),
    head: 0,
    count: 0,
    lastRecordTime: -1,
  },
  player: {
    x: 90,
    y: FLOOR_Y - 46,
    w: 24,
    h: 46,
    vx: 0,
    vy: 0,
    ax: 0,
    ay: 0,
    accel: 1650,
    maxSpeed: 280,
    friction: 11,
    gravity: 1380,
    jumpForce: -560,
    grounded: true,
    coyoteTimer: 0,
    facing: 1,
    animTime: 0,
    animState: "idle",
  },
};

let lastTimestamp = 0;

// ---------------------------------------------------------------------------
// Canvas Setup
// ---------------------------------------------------------------------------
function setupCanvas() {
  canvas = document.getElementById("gameCanvas");
  ctx = canvas.getContext("2d");

  const dpr = window.devicePixelRatio || 1;
  canvas.width = LOGICAL_WIDTH * dpr;
  canvas.height = LOGICAL_HEIGHT * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ui = {
    levelDisplay: document.getElementById("levelDisplay"),
    playerStatusDisplay: document.getElementById("playerStatusDisplay"),
    relayDisplay: document.getElementById("relayDisplay"),
    receiverDisplay: document.getElementById("receiverDisplay"),
    angleDisplay: document.getElementById("angleDisplay"),
    shadowDisplay: document.getElementById("shadowDisplay"),
    surgeDisplay: document.getElementById("surgeDisplay"),
    movesDisplay: document.getElementById("movesDisplay"),
    statusText: document.getElementById("statusText"),
    resetBtn: document.getElementById("resetBtn"),
    pauseBtn: document.getElementById("pauseBtn"),
    howToPlayBtn: document.getElementById("howToPlayBtn"),
    overlayHelpBtn: document.getElementById("overlayHelpBtn"),
    tutorialModal: document.getElementById("tutorialModal"),
    closeTutorialBtn: document.getElementById("closeTutorialBtn"),
    overlay: document.getElementById("overlay"),
    overlayTitle: document.getElementById("overlayTitle"),
    overlayDesc: document.getElementById("overlayDesc"),
    overlayBtn: document.getElementById("overlayBtn"),
  };
}

// ---------------------------------------------------------------------------
// Initialization
// ---------------------------------------------------------------------------
function init() {
  setupCanvas();
  setupInput();
  loadLevel(0);
  setMode(GAME_STATE.MENU);
  lastTimestamp = performance.now();
  requestAnimationFrame(gameLoop);
}

function loadLevel(index) {
  const def = LEVELS[index];
  state.levelIndex = index;
  state.moves = 0;
  state.clearTimer = 0;
  state.hoveredMirror = -1;
  state.selectedMirror = 0;
  state.draggingMirror = -1;
  state.dragMoved = false;
  state.sparks = [];
  state.beamSegments = [];
  state.keys.left = false;
  state.keys.right = false;
  state.keys.jump = false;

  state.emitter = { ...def.emitter };
  state.receivers = (def.receivers ? def.receivers : [def.receiver]).map((r) => ({
    ...r,
    energized: false,
    charge: 0,
  }));
  state.receiver = state.receivers[0];
  state.relays = def.relays.map((r) => ({ x: r.x, y: r.y, energized: false, pulse: Math.random() * Math.PI * 2 }));
  state.walls = def.walls.map((w) => ({ ...w }));
  state.platforms = (def.platforms || []).map((pl) => ({ ...pl }));
  state.surges = (def.surges || []).map((sg) => ({ ...sg, timer: sg.phase || 0, mode: "idle" }));
  state.mirrors = def.mirrors.map((m) => ({
    x: m.x,
    y: m.y,
    angle: m.angle,
    targetAngle: m.angle,
  }));

  // Reset futuristic technician
  state.player.x = 90;
  state.player.y = FLOOR_Y - state.player.h;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.ax = 0;
  state.player.ay = 0;
  state.player.grounded = true;
  state.player.coyoteTimer = 0;
  state.player.facing = 1;
  state.player.animState = "idle";

  // Reset circular movement history buffer
  state.playerHistory.head = 0;
  state.playerHistory.count = 0;
  state.playerHistory.lastRecordTime = -1;
  recordPlayerHistory();

  recomputeBeams();
  updateHUD();
}

function setMode(newMode) {
  state.mode = newMode;

  if (newMode === GAME_STATE.MENU) {
    showOverlay(
      "PLASMA CONDUIT",
      "Route the plasma beam through all Shadow Relays and into the Core Receiver.",
      "Start Game"
    );
  } else if (newMode === GAME_STATE.PAUSED) {
    showOverlay(
      "PAUSED",
      "Simulation suspended. Adjust your focus and resume when ready.",
      "Resume"
    );
  } else if (newMode === GAME_STATE.LEVEL_CLEAR) {
    playSound("victory");
    if (state.levelIndex === 0) {
      showOverlay(
        "LEVEL 1 COMPLETE — VICTORY",
        "Solar receiver charged! Ahead in Level 2: Watch out for the 3-second Shadow Hazard and Voltage Surges.",
        "Continue to Level 2"
      );
    } else {
      showOverlay(
        `SECTOR ${state.levelIndex + 1} COMPLETE`,
        `All required solar receivers activated in ${state.moves} move${state.moves === 1 ? "" : "s"}.`,
        `Continue to Level ${state.levelIndex + 2}`
      );
    }
  } else if (newMode === GAME_STATE.GAME_OVER) {
    playSound("defeat");
    showOverlay(
      "SHADOW CAUGHT YOU",
      "Your trailing shadow closed the loop. Stay moving and outpace your 3-second echo.",
      "Restart"
    );
  } else if (newMode === GAME_STATE.VICTORY) {
    playSound("victory");
    showOverlay(
      "VICTORY — GRID STABILIZED",
      `All ${LEVELS.length} sectors and every solar receiver are online. Plasma Conduit: Shadow Relay complete!`,
      "Play Again"
    );
  } else {
    ui.overlay.classList.add("hidden");
  }

  ui.pauseBtn.textContent = newMode === GAME_STATE.PAUSED ? "Resume" : "Pause";
}

// ---------------------------------------------------------------------------
// Synthesized Web Audio Sound Effects (No External Assets Needed)
// ---------------------------------------------------------------------------
let audioCtx = null;

function ensureAudio() {
  if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioCtor();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
}

function playSound(type) {
  ensureAudio();
  if (!audioCtx) return;

  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);

  if (type === "jump") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.14);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.start(now);
    osc.stop(now + 0.17);
  } else if (type === "rotate") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.05);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.start(now);
    osc.stop(now + 0.07);
  } else if (type === "activate") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.25);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.start(now);
    osc.stop(now + 0.36);
  } else if (type === "surge") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.linearRampToValueAtTime(95, now + 0.12);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.start(now);
    osc.stop(now + 0.15);
  } else if (type === "victory") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(554.37, now + 0.1);
    osc.frequency.setValueAtTime(659.25, now + 0.2);
    osc.frequency.setValueAtTime(880, now + 0.32);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    osc.start(now);
    osc.stop(now + 0.6);
  } else if (type === "defeat") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.42);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.start(now);
    osc.stop(now + 0.46);
  }
}

function showOverlay(title, desc, btnText) {
  ui.overlayTitle.textContent = title;
  ui.overlayDesc.textContent = desc;
  ui.overlayBtn.textContent = btnText;
  ui.overlay.classList.remove("hidden");
}

// ---------------------------------------------------------------------------
// Input Handling
// ---------------------------------------------------------------------------
function getCanvasCoords(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((evt.clientX - rect.left) / rect.width) * LOGICAL_WIDTH,
    y: ((evt.clientY - rect.top) / rect.height) * LOGICAL_HEIGHT,
  };
}

function findMirrorAt(x, y) {
  for (let i = 0; i < state.mirrors.length; i++) {
    const m = state.mirrors[i];
    const dx = x - m.x;
    const dy = y - m.y;
    if (dx * dx + dy * dy <= (MIRROR_HALF_LEN + 8) * (MIRROR_HALF_LEN + 8)) {
      return i;
    }
  }
  return -1;
}

function rotateMirror(index, deltaDeg) {
  if (index < 0 || index >= state.mirrors.length) return;
  const m = state.mirrors[index];
  m.targetAngle = m.targetAngle + deltaDeg;
  m.angle = m.targetAngle; // snap immediately for crisp raycast feedback
  state.moves += 1;
  playSound("rotate");
  spawnSparks(m.x, m.y, "#00e5ff", 8);
  recomputeBeams();
  updateHUD();
}

function setupInput() {
  canvas.addEventListener("mousemove", (evt) => {
    const pos = getCanvasCoords(evt);

    if (state.draggingMirror >= 0 && state.mode === GAME_STATE.PLAYING) {
      const m = state.mirrors[state.draggingMirror];
      const movedDist = Math.hypot(pos.x - state.dragStartX, pos.y - state.dragStartY);
      if (movedDist > 5) {
        state.dragMoved = true;
        // Tilt reflector toward pointer angle (angle 0 = horizontal, positive = CCW)
        const angleRad = Math.atan2(-(pos.y - m.y), pos.x - m.x);
        const angleDeg = (angleRad * 180) / Math.PI;
        m.angle = angleDeg;
        m.targetAngle = angleDeg;
        recomputeBeams();
        updateHUD();
      }
      canvas.style.cursor = "grabbing";
      return;
    }

    state.hoveredMirror = findMirrorAt(pos.x, pos.y);
    canvas.style.cursor = state.hoveredMirror >= 0 && state.mode === GAME_STATE.PLAYING ? "grab" : "default";
  });

  canvas.addEventListener("mouseleave", () => {
    if (state.draggingMirror === -1) {
      state.hoveredMirror = -1;
    }
  });

  canvas.addEventListener("mousedown", (evt) => {
    if (state.mode !== GAME_STATE.PLAYING) return;
    const pos = getCanvasCoords(evt);
    const idx = findMirrorAt(pos.x, pos.y);
    if (idx >= 0) {
      if (evt.button === 2) {
        rotateMirror(idx, -45);
      } else {
        state.selectedMirror = idx;
        state.draggingMirror = idx;
        state.dragMoved = false;
        state.dragStartX = pos.x;
        state.dragStartY = pos.y;
        canvas.style.cursor = "grabbing";
      }
    }
  });

  window.addEventListener("mouseup", () => {
    if (state.draggingMirror >= 0) {
      if (!state.dragMoved) {
        rotateMirror(state.draggingMirror, 45);
      } else {
        // Count the drag adjustment as one move and emit a subtle spark
        const m = state.mirrors[state.draggingMirror];
        state.moves += 1;
        spawnSparks(m.x, m.y, "#ffea00", 6);
        updateHUD();
      }
      state.draggingMirror = -1;
      state.dragMoved = false;
      canvas.style.cursor = state.hoveredMirror >= 0 ? "grab" : "default";
    }
  });

  canvas.addEventListener("contextmenu", (evt) => {
    evt.preventDefault();
  });

  window.addEventListener("keydown", (evt) => {
    const key = evt.key;
    if (key === "a" || key === "A" || key === "ArrowLeft") {
      state.keys.left = true;
    } else if (key === "d" || key === "D" || key === "ArrowRight") {
      state.keys.right = true;
    } else if (key === "w" || key === "W" || key === "ArrowUp") {
      state.keys.jump = true;
      evt.preventDefault();
    } else if (key === " ") {
      if (state.mode === GAME_STATE.PLAYING) {
        state.keys.jump = true;
        evt.preventDefault();
      } else if (state.mode === GAME_STATE.MENU) {
        setMode(GAME_STATE.PLAYING);
      } else if (state.mode === GAME_STATE.LEVEL_CLEAR) {
        advanceLevel();
      } else if (state.mode === GAME_STATE.GAME_OVER) {
        loadLevel(state.levelIndex);
        setMode(GAME_STATE.PLAYING);
      } else if (state.mode === GAME_STATE.PAUSED) {
        setMode(GAME_STATE.PLAYING);
      }
    } else if (key === "q" || key === "Q") {
      if (state.mode === GAME_STATE.PLAYING) {
        const idx = state.hoveredMirror >= 0 ? state.hoveredMirror : state.selectedMirror;
        if (idx >= 0 && idx < state.mirrors.length) {
          state.selectedMirror = idx;
          rotateMirror(idx, 5); // counterclockwise
        }
      }
    } else if (key === "e" || key === "E") {
      if (state.mode === GAME_STATE.PLAYING) {
        const idx = state.hoveredMirror >= 0 ? state.hoveredMirror : state.selectedMirror;
        if (idx >= 0 && idx < state.mirrors.length) {
          state.selectedMirror = idx;
          rotateMirror(idx, -5); // clockwise
        }
      }
    } else if (key === "r" || key === "R") {
      if (state.mode === GAME_STATE.PLAYING || state.mode === GAME_STATE.PAUSED || state.mode === GAME_STATE.GAME_OVER) {
        loadLevel(state.levelIndex);
        setMode(GAME_STATE.PLAYING);
      }
    } else if (key === "p" || key === "P") {
      if (state.mode === GAME_STATE.PLAYING) {
        setMode(GAME_STATE.PAUSED);
      } else if (state.mode === GAME_STATE.PAUSED) {
        setMode(GAME_STATE.PLAYING);
      }
    } else if (key === "Enter") {
      if (state.mode === GAME_STATE.MENU) {
        setMode(GAME_STATE.PLAYING);
      } else if (state.mode === GAME_STATE.LEVEL_CLEAR) {
        advanceLevel();
      } else if (state.mode === GAME_STATE.GAME_OVER) {
        loadLevel(state.levelIndex);
        setMode(GAME_STATE.PLAYING);
      } else if (state.mode === GAME_STATE.PAUSED) {
        setMode(GAME_STATE.PLAYING);
      }
    }
  });

  window.addEventListener("keyup", (evt) => {
    const key = evt.key;
    if (key === "a" || key === "A" || key === "ArrowLeft") {
      state.keys.left = false;
    } else if (key === "d" || key === "D" || key === "ArrowRight") {
      state.keys.right = false;
    } else if (key === "w" || key === "W" || key === "ArrowUp" || key === " ") {
      state.keys.jump = false;
    }
  });

  ui.resetBtn.addEventListener("click", () => {
    loadLevel(state.levelIndex);
    setMode(GAME_STATE.PLAYING);
  });

  ui.pauseBtn.addEventListener("click", () => {
    if (state.mode === GAME_STATE.PLAYING) {
      setMode(GAME_STATE.PAUSED);
    } else if (state.mode === GAME_STATE.PAUSED) {
      setMode(GAME_STATE.PLAYING);
    }
  });

  ui.overlayBtn.addEventListener("click", () => {
    if (state.mode === GAME_STATE.MENU || state.mode === GAME_STATE.PAUSED) {
      setMode(GAME_STATE.PLAYING);
    } else if (state.mode === GAME_STATE.GAME_OVER) {
      loadLevel(state.levelIndex);
      setMode(GAME_STATE.PLAYING);
    } else if (state.mode === GAME_STATE.LEVEL_CLEAR || state.mode === GAME_STATE.VICTORY) {
      advanceLevel();
    }
  });

  // In-game How to Play tutorial modal
  let modeBeforeTutorial = null;
  const openTutorial = () => {
    if (!ui.tutorialModal) return;
    if (ui.tutorialModal.classList.contains("hidden")) {
      modeBeforeTutorial = state.mode;
      if (state.mode === GAME_STATE.PLAYING) {
        state.mode = GAME_STATE.PAUSED;
        ui.pauseBtn.textContent = "Resume";
      }
      ui.tutorialModal.classList.remove("hidden");
    }
  };
  const closeTutorial = () => {
    if (!ui.tutorialModal || ui.tutorialModal.classList.contains("hidden")) return;
    ui.tutorialModal.classList.add("hidden");
    if (modeBeforeTutorial === GAME_STATE.PLAYING) {
      state.mode = GAME_STATE.PLAYING;
      ui.pauseBtn.textContent = "Pause";
    }
    modeBeforeTutorial = null;
  };

  if (ui.howToPlayBtn) ui.howToPlayBtn.addEventListener("click", openTutorial);
  if (ui.overlayHelpBtn) ui.overlayHelpBtn.addEventListener("click", openTutorial);
  if (ui.closeTutorialBtn) ui.closeTutorialBtn.addEventListener("click", closeTutorial);

  window.addEventListener("keydown", (evt) => {
    if (evt.key === "h" || evt.key === "H") {
      if (ui.tutorialModal && ui.tutorialModal.classList.contains("hidden")) {
        openTutorial();
      } else {
        closeTutorial();
      }
    } else if (evt.key === "Escape") {
      closeTutorial();
    }
  });
}

function advanceLevel() {
  if (state.levelIndex >= LEVELS.length - 1) {
    loadLevel(0);
    setMode(GAME_STATE.PLAYING);
  } else {
    loadLevel(state.levelIndex + 1);
    setMode(GAME_STATE.PLAYING);
  }
}

// ---------------------------------------------------------------------------
// Physics / Raycasting
// ---------------------------------------------------------------------------
function intersectRaySegment(ox, oy, dx, dy, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const denom = dx * vy - dy * vx;
  if (Math.abs(denom) < 1e-6) return null;

  const t = ((x1 - ox) * vy - (y1 - oy) * vx) / denom;
  const u = ((x1 - ox) * dy - (y1 - oy) * dx) / denom;

  if (t > 1.5 && u >= 0 && u <= 1) {
    return { t, x: ox + dx * t, y: oy + dy * t };
  }
  return null;
}

function intersectRayCircle(ox, oy, dx, dy, cx, cy, r) {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  let disc = b * b - 4 * c;
  if (disc < 0) return null;
  disc = Math.sqrt(disc);
  const t1 = (-b - disc) / 2;
  if (t1 > 1.5) {
    return { t: t1, x: ox + dx * t1, y: oy + dy * t1 };
  }
  return null;
}

function distancePointToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function getMirrorEndpoints(mirror) {
  const rad = (mirror.angle * Math.PI) / 180;
  // Angle 0° is horizontal, 45° is '/' (bottom-left to top-right), 135° is '\'
  const tx = Math.cos(rad);
  const ty = -Math.sin(rad);
  return {
    x1: mirror.x - tx * MIRROR_HALF_LEN,
    y1: mirror.y - ty * MIRROR_HALF_LEN,
    x2: mirror.x + tx * MIRROR_HALF_LEN,
    y2: mirror.y + ty * MIRROR_HALF_LEN,
    nx: -ty,
    ny: tx,
  };
}

function recomputeBeams() {
  state.beamSegments = [];
  for (const r of state.relays) r.energized = false;
  for (const rec of state.receivers) rec.energized = false;

  const rad = (state.emitter.dir * Math.PI) / 180;
  let ox = state.emitter.x + Math.cos(rad) * (NODE_RADIUS - 2);
  let oy = state.emitter.y + Math.sin(rad) * (NODE_RADIUS - 2);
  let dx = Math.cos(rad);
  let dy = Math.sin(rad);

  for (let bounce = 0; bounce < MAX_BOUNCES; bounce++) {
    let closest = { t: MAX_RAY_DIST, type: "bounds", x: ox + dx * MAX_RAY_DIST, y: oy + dy * MAX_RAY_DIST };

    // Canvas boundaries
    const bounds = [
      [0, 0, LOGICAL_WIDTH, 0],
      [LOGICAL_WIDTH, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT],
      [LOGICAL_WIDTH, LOGICAL_HEIGHT, 0, LOGICAL_HEIGHT],
      [0, LOGICAL_HEIGHT, 0, 0],
    ];
    for (const [x1, y1, x2, y2] of bounds) {
      const hit = intersectRaySegment(ox, oy, dx, dy, x1, y1, x2, y2);
      if (hit && hit.t < closest.t) {
        closest = { ...hit, type: "bounds" };
      }
    }

    // Walls
    for (const w of state.walls) {
      const edges = [
        [w.x, w.y, w.x + w.w, w.y],
        [w.x + w.w, w.y, w.x + w.w, w.y + w.h],
        [w.x + w.w, w.y + w.h, w.x, w.y + w.h],
        [w.x, w.y + w.h, w.x, w.y],
      ];
      for (const [x1, y1, x2, y2] of edges) {
        const hit = intersectRaySegment(ox, oy, dx, dy, x1, y1, x2, y2);
        if (hit && hit.t < closest.t) {
          closest = { ...hit, type: "wall" };
        }
      }
    }

    // Mirrors
    for (let i = 0; i < state.mirrors.length; i++) {
      const ep = getMirrorEndpoints(state.mirrors[i]);
      const hit = intersectRaySegment(ox, oy, dx, dy, ep.x1, ep.y1, ep.x2, ep.y2);
      if (hit && hit.t < closest.t) {
        closest = { ...hit, type: "mirror", nx: ep.nx, ny: ep.ny, mirrorIndex: i };
      }
    }

    // Solar Receivers
    for (let ri = 0; ri < state.receivers.length; ri++) {
      const rec = state.receivers[ri];
      const recHit = intersectRayCircle(ox, oy, dx, dy, rec.x, rec.y, RECEIVER_RADIUS - 2);
      if (recHit && recHit.t < closest.t) {
        closest = { ...recHit, type: "receiver", receiverIndex: ri };
      }
    }

    state.beamSegments.push({ x1: ox, y1: oy, x2: closest.x, y2: closest.y });

    // Check which Shadow Relays this segment passes through
    for (const relay of state.relays) {
      if (distancePointToSegment(relay.x, relay.y, ox, oy, closest.x, closest.y) <= RELAY_RADIUS + 4) {
        relay.energized = true;
      }
    }

    if (closest.type === "mirror") {
      let nx = closest.nx;
      let ny = closest.ny;
      const dot = dx * nx + dy * ny;
      if (dot > 0) {
        nx = -nx;
        ny = -ny;
      }
      const d = dx * nx + dy * ny;
      dx = dx - 2 * d * nx;
      dy = dy - 2 * d * ny;
      ox = closest.x;
      oy = closest.y;
    } else if (closest.type === "receiver") {
      state.receivers[closest.receiverIndex].energized = true;
      break;
    } else {
      break;
    }
  }

  state.allRelaysEnergized = state.relays.every((r) => r.energized);
  state.receiverEnergized = state.receivers.some((r) => r.energized);
}

function spawnSparks(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 35 + Math.random() * 110;
    state.sparks.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.35 + Math.random() * 0.25,
      maxLife: 0.6,
      color,
    });
  }
}

function updateHUD() {
  const activeRelays = state.relays.filter((r) => r.energized).length;
  const totalReceivers = state.receivers.length || 1;
  const activeReceivers = state.receivers.filter((r) => r.charge >= 1).length;
  ui.levelDisplay.textContent = `${state.levelIndex + 1} / ${LEVELS.length}`;
  ui.relayDisplay.textContent = `${activeRelays} / ${state.relays.length}`;
  if (ui.receiverDisplay) {
    ui.receiverDisplay.textContent = `${activeReceivers} / ${totalReceivers}`;
    ui.receiverDisplay.style.color = activeReceivers === totalReceivers ? "#76ff03" : "#ffea00";
  }
  ui.movesDisplay.textContent = String(state.moves);

  // Player status
  if (ui.playerStatusDisplay) {
    if (state.mode === GAME_STATE.GAME_OVER) {
      ui.playerStatusDisplay.textContent = "OFFLINE";
      ui.playerStatusDisplay.style.color = "#ff4d6d";
    } else if (state.mode === GAME_STATE.PAUSED) {
      ui.playerStatusDisplay.textContent = "PAUSED";
      ui.playerStatusDisplay.style.color = "#ffb300";
    } else if (!state.player.grounded) {
      ui.playerStatusDisplay.textContent = "AIRBORNE";
      ui.playerStatusDisplay.style.color = "#00e5ff";
    } else {
      ui.playerStatusDisplay.textContent = "ONLINE";
      ui.playerStatusDisplay.style.color = "#76ff03";
    }
  }

  // Selected reflector angle
  if (ui.angleDisplay) {
    const idx = state.hoveredMirror >= 0 ? state.hoveredMirror : state.selectedMirror;
    const m = state.mirrors[idx];
    if (m) {
      const normAngle = Math.round(((m.angle % 360) + 360) % 360);
      ui.angleDisplay.textContent = `${normAngle}°`;
      ui.angleDisplay.style.color = "#00e5ff";
    } else {
      ui.angleDisplay.textContent = "--";
    }
  }

  // Shadow hazard status
  if (ui.shadowDisplay) {
    if (state.levelIndex === 0) {
      ui.shadowDisplay.textContent = "OFFLINE";
      ui.shadowDisplay.style.color = "#8b96b8";
    } else if (getPlayerStateAtDelay(HISTORY_DELAY_SEC)) {
      ui.shadowDisplay.textContent = "ACTIVE";
      ui.shadowDisplay.style.color = "#c77dff";
    } else {
      ui.shadowDisplay.textContent = "ARMING";
      ui.shadowDisplay.style.color = "#ff9100";
    }
  }

  // Voltage surge warning status
  if (ui.surgeDisplay) {
    const hasActive = state.surges.some((s) => s.mode === "active");
    const hasWarning = state.surges.some((s) => s.mode === "warning");
    if (state.surges.length === 0) {
      ui.surgeDisplay.textContent = "OFFLINE";
      ui.surgeDisplay.style.color = "#8b96b8";
    } else if (hasActive) {
      ui.surgeDisplay.textContent = "ACTIVE!";
      ui.surgeDisplay.style.color = "#ff4d6d";
    } else if (hasWarning) {
      ui.surgeDisplay.textContent = "WARNING";
      ui.surgeDisplay.style.color = "#ffea00";
    } else {
      ui.surgeDisplay.textContent = "CLEAR";
      ui.surgeDisplay.style.color = "#76ff03";
    }
  }

  if (state.receiverEnergized && !state.allRelaysEnergized) {
    ui.statusText.textContent = "OBJECTIVE: Receiver hit, but Shadow Relays are still offline! Route the beam through every relay.";
  } else if (activeReceivers === totalReceivers) {
    ui.statusText.textContent = "OBJECTIVE COMPLETE: All solar receivers activated!";
  } else if (state.allRelaysEnergized && state.receiverEnergized) {
    const charging = state.receivers.find((r) => r.energized);
    ui.statusText.textContent = `OBJECTIVE: Charging solar receiver (${Math.round(((charging && charging.charge) || 0) * 100)}%) — ${activeReceivers}/${totalReceivers} online`;
  } else {
    ui.statusText.textContent = `OBJECTIVE — Sector ${state.levelIndex + 1} (${LEVELS[state.levelIndex].name}): Energize all ${totalReceivers} solar receiver${totalReceivers === 1 ? "" : "s"}.`;
  }
}

// ---------------------------------------------------------------------------
// Update
// ---------------------------------------------------------------------------
function update(dt) {
  state.time += dt;

  if (state.mode === GAME_STATE.PAUSED) return;

  // Update player technician
  if (state.mode === GAME_STATE.PLAYING) {
    updatePlayer(dt);
    recordPlayerHistory();
    updateHUD();

    // Introduce the 3-second delayed shadow enemy starting after the Level 1 tutorial
    if (state.levelIndex > 0) {
      const shadow = getPlayerStateAtDelay(HISTORY_DELAY_SEC);
      if (shadow) {
        if (Math.random() < 0.38) {
          spawnSparks(
            shadow.x + state.player.w / 2 + (Math.random() - 0.5) * 14,
            shadow.y + state.player.h / 2 + (Math.random() - 0.5) * 28,
            Math.random() < 0.5 ? "#9d4edd" : "#5a189a",
            1
          );
        }

        // Forgiving hitbox shrink so grazing edges feels fair
        const p = state.player;
        const pad = 4;
        const overlaps =
          p.x + pad < shadow.x + p.w - pad &&
          p.x + p.w - pad > shadow.x + pad &&
          p.y + pad < shadow.y + p.h - pad &&
          p.y + p.h - pad > shadow.y + pad;

        if (overlaps) {
          spawnSparks(p.x + p.w / 2, p.y + p.h / 2, "#ff4d6d", 14);
          spawnSparks(shadow.x + p.w / 2, shadow.y + p.h / 2, "#c77dff", 14);
          setMode(GAME_STATE.GAME_OVER);
          return;
        }
      }
    }

    // Update electrical voltage surge hazards & check active collision
    for (const sg of state.surges) {
      sg.timer = (sg.timer + dt) % sg.period;
      if (sg.timer >= sg.activeAt) {
        if (sg.mode !== "active") playSound("surge");
        sg.mode = "active";
        if (Math.random() < 0.45) {
          spawnSparks(
            sg.x + Math.random() * sg.w,
            sg.y + Math.random() * sg.h,
            Math.random() < 0.5 ? "#00e5ff" : "#ffea00",
            1
          );
        }
        const p = state.player;
        const pad = 3;
        const hit =
          p.x + pad < sg.x + sg.w &&
          p.x + p.w - pad > sg.x &&
          p.y + pad < sg.y + sg.h &&
          p.y + p.h - pad > sg.y;
        if (hit) {
          spawnSparks(p.x + p.w / 2, p.y + p.h / 2, "#ffea00", 16);
          spawnSparks(p.x + p.w / 2, p.y + p.h / 2, "#00e5ff", 12);
          showOverlay(
            "HIGH VOLTAGE SURGE",
            "You contacted an active voltage surge. Wait for the warning cycle to clear or jump over it.",
            "Restart"
          );
          state.mode = GAME_STATE.GAME_OVER;
          return;
        }
      } else if (sg.timer >= sg.warnAt) {
        sg.mode = "warning";
      } else {
        sg.mode = "idle";
      }
    }
  }

  // Update relay pulses
  for (const r of state.relays) {
    r.pulse += dt * (r.energized ? 6 : 2.5);
  }

  // Update spark particles
  for (let i = state.sparks.length - 1; i >= 0; i--) {
    const p = state.sparks[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    p.life -= dt;
    if (p.life <= 0) {
      state.sparks.splice(i, 1);
    }
  }

  // Solar receiver charging progress & win condition
  if (state.mode === GAME_STATE.PLAYING) {
    let allCharged = true;
    for (const rec of state.receivers) {
      if (rec.energized && state.allRelaysEnergized) {
        const wasLocked = rec.charge >= 1;
        rec.charge = Math.min(1, rec.charge + dt * 0.9);
        if (!wasLocked && rec.charge >= 1) {
          playSound("activate");
          spawnSparks(rec.x, rec.y, "#00e5ff", 18);
          spawnSparks(rec.x, rec.y, "#ffea00", 14);
        } else if (Math.random() < 0.45) {
          spawnSparks(rec.x, rec.y, "#ffea00", 2);
        }
      } else if (rec.charge < 1) {
        // Slowly decay only while still charging; once locked at 100%, stay activated!
        rec.charge = Math.max(0, rec.charge - dt * 0.55);
      }
      if (rec.charge < 1) allCharged = false;
    }

    if (allCharged && state.receivers.length > 0) {
      updateHUD();
      state.clearTimer += dt;
      if (state.clearTimer >= 0.45) {
        const isLast = state.levelIndex >= LEVELS.length - 1;
        setMode(isLast ? GAME_STATE.VICTORY : GAME_STATE.LEVEL_CLEAR);
      }
    } else {
      state.clearTimer = 0;
    }
  }
}

// ---------------------------------------------------------------------------
// Render — Futuristic Electrical Substation Environment
// ---------------------------------------------------------------------------
function render() {
  drawSubstationBackground();
  drawRelayTrenches();
  drawWalls();
  drawPlatforms();
  drawBeams();
  drawRelays();
  drawEmitter();
  drawReceiver();
  drawMirrors();
  drawFloorDeck();
  drawSurges();
  drawShadowEnemy();
  drawPlayer();
  drawSparks();
  if (state.levelIndex === 0 && state.mode === GAME_STATE.PLAYING) {
    drawTutorialHints();
  }
}

function drawSubstationBackground() {
  // Deep dark industrial steel gradient
  const bgGrad = ctx.createRadialGradient(
    LOGICAL_WIDTH * 0.5,
    LOGICAL_HEIGHT * 0.45,
    60,
    LOGICAL_WIDTH * 0.5,
    LOGICAL_HEIGHT * 0.5,
    LOGICAL_WIDTH * 0.7
  );
  bgGrad.addColorStop(0, "#121526");
  bgGrad.addColorStop(0.55, "#090d16");
  bgGrad.addColorStop(1, "#04060b");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  ctx.save();

  // Industrial floor plate seams
  const plateW = 80;
  const plateH = 80;
  ctx.strokeStyle = "rgba(139, 150, 184, 0.12)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= LOGICAL_WIDTH; x += plateW) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, LOGICAL_HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y <= LOGICAL_HEIGHT; y += plateH) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(LOGICAL_WIDTH, y);
    ctx.stroke();
  }

  // Subtle corner rivets on floor plates
  ctx.fillStyle = "rgba(179, 136, 255, 0.18)";
  for (let x = 8; x < LOGICAL_WIDTH; x += plateW) {
    for (let y = 8; y < LOGICAL_HEIGHT; y += plateH) {
      ctx.fillRect(x, y, 2, 2);
      ctx.fillRect(x + plateW - 18, y, 2, 2);
    }
  }

  // Perimeter glowing plasma conduit rails (neon blue + purple)
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(0, 229, 255, 0.35)";
  ctx.shadowColor = "#00e5ff";
  ctx.shadowBlur = 10;
  ctx.strokeRect(10, 10, LOGICAL_WIDTH - 20, LOGICAL_HEIGHT - 20);

  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(179, 136, 255, 0.45)";
  ctx.shadowColor = "#b388ff";
  ctx.shadowBlur = 8;
  ctx.strokeRect(18, 18, LOGICAL_WIDTH - 36, LOGICAL_HEIGHT - 36);

  // Subtle ambient orange/purple substation glow pools
  const glowA = ctx.createRadialGradient(state.emitter.x, state.emitter.y, 10, state.emitter.x, state.emitter.y, 150);
  glowA.addColorStop(0, "rgba(0, 229, 255, 0.12)");
  glowA.addColorStop(1, "rgba(0, 229, 255, 0)");
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  const glowB = ctx.createRadialGradient(state.receiver.x, state.receiver.y, 10, state.receiver.x, state.receiver.y, 160);
  glowB.addColorStop(0, "rgba(255, 145, 0, 0.11)");
  glowB.addColorStop(1, "rgba(255, 145, 0, 0)");
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  ctx.restore();
}

function drawRelayTrenches() {
  ctx.save();

  // Horizontal & vertical metallic trench channels through key substation nodes
  const drawTrench = (x1, y1, x2, y2, energized) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;

    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(Math.atan2(dy, dx));

    // Recessed dark trench bed
    ctx.fillStyle = "#06080f";
    ctx.fillRect(0, -11, len, 22);

    // Metallic bevel edges
    ctx.strokeStyle = "#2b3550";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(len, -11);
    ctx.moveTo(0, 11);
    ctx.lineTo(len, 11);
    ctx.stroke();

    // Inner grating slats
    ctx.strokeStyle = energized ? "rgba(255, 234, 0, 0.28)" : "rgba(179, 136, 255, 0.14)";
    ctx.lineWidth = 1;
    for (let x = 8; x < len; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, -9);
      ctx.lineTo(x, 9);
      ctx.stroke();
    }

    // Center plasma conduit line inside trench
    ctx.strokeStyle = energized ? "rgba(255, 145, 0, 0.55)" : "rgba(0, 229, 255, 0.16)";
    ctx.lineWidth = energized ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();

    ctx.restore();
  };

  // Connect emitter to relays and relays to receiver with metallic trenches
  let prev = state.emitter;
  for (const r of state.relays) {
    drawTrench(prev.x, prev.y, r.x, r.y, r.energized);
    prev = r;
  }
  drawTrench(prev.x, prev.y, state.receiver.x, state.receiver.y, state.receiver.energized && state.allRelaysEnergized);

  ctx.restore();
}

function drawWalls() {
  ctx.save();
  for (const w of state.walls) {
    // Deep cast shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    ctx.fillRect(w.x + 8, w.y + 8, w.w, w.h);

    // Industrial bulkhead metal gradient
    const wallGrad = ctx.createLinearGradient(w.x, w.y, w.x + w.w, w.y + w.h);
    wallGrad.addColorStop(0, "#1c2235");
    wallGrad.addColorStop(0.5, "#121726");
    wallGrad.addColorStop(1, "#0d111d");
    ctx.fillStyle = wallGrad;
    ctx.fillRect(w.x, w.y, w.w, w.h);

    // Steel border with subtle purple/orange trim
    ctx.strokeStyle = "#3a4668";
    ctx.lineWidth = 2;
    ctx.strokeRect(w.x, w.y, w.w, w.h);

    // Diagonal orange/yellow substation hazard stripes along edges
    ctx.save();
    ctx.beginPath();
    ctx.rect(w.x + 2, w.y + 2, w.w - 4, w.h - 4);
    ctx.clip();
    ctx.strokeStyle = "rgba(255, 145, 0, 0.22)";
    ctx.lineWidth = 4;
    for (let i = -w.h; i < w.w + w.h; i += 16) {
      ctx.beginPath();
      ctx.moveTo(w.x + i, w.y);
      ctx.lineTo(w.x + i - 14, w.y + w.h);
      ctx.stroke();
    }
    ctx.restore();

    // Glowing corner bolts
    ctx.fillStyle = "#ff9100";
    ctx.fillRect(w.x + 3, w.y + 3, 3, 3);
    ctx.fillRect(w.x + w.w - 6, w.y + 3, 3, 3);
    ctx.fillRect(w.x + 3, w.y + w.h - 6, 3, 3);
    ctx.fillRect(w.x + w.w - 6, w.y + w.h - 6, 3, 3);
  }
  ctx.restore();
}

function drawPlatforms() {
  ctx.save();
  for (const pl of state.platforms) {
    // Drop shadow underneath catwalk
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.fillRect(pl.x + 4, pl.y + 6, pl.w, pl.h);

    // Metallic girder body
    const platGrad = ctx.createLinearGradient(pl.x, pl.y, pl.x, pl.y + pl.h);
    platGrad.addColorStop(0, "#1f2b45");
    platGrad.addColorStop(1, "#0e1424");
    ctx.fillStyle = platGrad;
    ctx.fillRect(pl.x, pl.y, pl.w, pl.h);

    // Purple side frame
    ctx.strokeStyle = "#b388ff";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(pl.x, pl.y, pl.w, pl.h);

    // Glowing neon blue landing edge on top
    ctx.strokeStyle = "#00e5ff";
    ctx.lineWidth = 2.5;
    ctx.shadowColor = "#00e5ff";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(pl.x + 2, pl.y + 1);
    ctx.lineTo(pl.x + pl.w - 2, pl.y + 1);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Orange rivets / support marks
    ctx.fillStyle = "#ff9100";
    for (let x = pl.x + 12; x < pl.x + pl.w - 8; x += 28) {
      ctx.fillRect(x, pl.y + pl.h - 6, 6, 3);
    }
  }
  ctx.restore();
}

function drawBeams() {
  if (state.beamSegments.length === 0) return;

  const isComplete = state.receiverEnergized && state.allRelaysEnergized;
  const outerColor = isComplete ? "#ffea00" : "#ff9100";
  const midColor = isComplete ? "#fff176" : "#ffea00";
  const flicker = 0.9 + Math.sin(state.time * 18) * 0.1;

  ctx.save();
  ctx.lineCap = "round";

  // Wide golden-orange solar glow
  ctx.strokeStyle = outerColor;
  ctx.globalAlpha = 0.22 * flicker;
  ctx.lineWidth = 20;
  ctx.beginPath();
  for (const seg of state.beamSegments) {
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
  }
  ctx.stroke();

  // Mid bright sunlight beam
  ctx.strokeStyle = midColor;
  ctx.globalAlpha = 0.65 * flicker;
  ctx.lineWidth = 7;
  ctx.stroke();

  // Crisp white-yellow directional core
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "#fffde7";
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Animated directional light pulses along each ray segment
  ctx.fillStyle = isComplete ? "#00e5ff" : "#fffde7";
  for (const seg of state.beamSegments) {
    const dx = seg.x2 - seg.x1;
    const dy = seg.y2 - seg.y1;
    const len = Math.hypot(dx, dy);
    if (len < 30) continue;
    const spacing = 52;
    const offset = (state.time * 140) % spacing;
    for (let d = offset; d < len; d += spacing) {
      const px = seg.x1 + (dx / len) * d;
      const py = seg.y1 + (dy / len) * d;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(px, py, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Impact flare at final hit point
  ctx.globalAlpha = 1;
  const last = state.beamSegments[state.beamSegments.length - 1];
  const grad = ctx.createRadialGradient(last.x2, last.y2, 1, last.x2, last.y2, 22);
  grad.addColorStop(0, "#fffde7");
  grad.addColorStop(0.35, "#ffea00");
  grad.addColorStop(0.7, "rgba(255, 145, 0, 0.45)");
  grad.addColorStop(1, "rgba(255, 145, 0, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(last.x2, last.y2, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawEmitter() {
  const e = state.emitter;
  ctx.save();
  ctx.translate(e.x, e.y);

  // Ambient sunlight corona halo
  const halo = ctx.createRadialGradient(0, 0, 10, 0, 0, 54);
  halo.addColorStop(0, "rgba(255, 234, 0, 0.42)");
  halo.addColorStop(0.5, "rgba(255, 145, 0, 0.16)");
  halo.addColorStop(1, "rgba(255, 145, 0, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 54, 0, Math.PI * 2);
  ctx.fill();

  // Rotating sun-ray spikes
  ctx.save();
  ctx.rotate(state.time * 0.45);
  ctx.strokeStyle = "#ffea00";
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.75;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    const r1 = NODE_RADIUS + 4;
    const r2 = NODE_RADIUS + (i % 2 === 0 ? 15 : 10);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
    ctx.stroke();
  }
  ctx.restore();

  // Solar emitter housing
  ctx.fillStyle = "#191206";
  ctx.strokeStyle = "#ff9100";
  ctx.lineWidth = 2.5;
  ctx.shadowColor = "#ff9100";
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(0, 0, NODE_RADIUS + 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing golden sun core
  const pulse = 11 + Math.sin(state.time * 6) * 1.8;
  const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, pulse);
  coreGrad.addColorStop(0, "#ffffff");
  coreGrad.addColorStop(0.55, "#ffea00");
  coreGrad.addColorStop(1, "#ff9100");
  ctx.fillStyle = coreGrad;
  ctx.shadowColor = "#ffea00";
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(0, 0, pulse, 0, Math.PI * 2);
  ctx.fill();

  // Direction emitter nozzle
  ctx.rotate((e.dir * Math.PI) / 180);
  ctx.fillStyle = "#fffde7";
  ctx.fillRect(NODE_RADIUS - 6, -4.5, 13, 9);

  ctx.restore();
}

function drawRelays() {
  for (const r of state.relays) {
    ctx.save();
    ctx.translate(r.x, r.y);

    const active = r.energized;
    const color = active ? "#ffea00" : "#ff9100";
    const ringColor = active ? "#00e5ff" : "#b388ff";

    // Outer recessed collar
    ctx.fillStyle = "#0b0f1b";
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 2;
    ctx.shadowColor = ringColor;
    ctx.shadowBlur = active ? 14 : 5;
    ctx.beginPath();
    ctx.arc(0, 0, RELAY_RADIUS + 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Diamond Shadow Relay node
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = color;
    ctx.shadowBlur = active ? 18 : 8;
    ctx.fillStyle = active ? "rgba(255, 234, 0, 0.22)" : "rgba(255, 145, 0, 0.12)";
    ctx.beginPath();
    ctx.moveTo(0, -RELAY_RADIUS);
    ctx.lineTo(RELAY_RADIUS, 0);
    ctx.lineTo(0, RELAY_RADIUS);
    ctx.lineTo(-RELAY_RADIUS, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner core
    ctx.fillStyle = color;
    const dotR = active ? 5.5 + Math.sin(r.pulse) * 1.5 : 4;
    ctx.beginPath();
    ctx.arc(0, 0, dotR, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function drawReceiver() {
  for (const rec of state.receivers) {
    drawSingleReceiver(rec);
  }
}

function drawSingleReceiver(rec) {
  const charge = rec.charge || 0;
  const fullyActive = rec.energized && state.allRelaysEnergized;
  const color = charge >= 1 ? "#00e5ff" : fullyActive ? "#ffea00" : rec.energized ? "#ff9100" : "#b388ff";

  ctx.save();
  ctx.translate(rec.x, rec.y);

  // Outer ambient glow when charging or active
  if (fullyActive || charge > 0) {
    const auraR = RECEIVER_RADIUS + 20 + charge * 18;
    const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, auraR);
    aura.addColorStop(0, `rgba(255, 234, 0, ${0.22 + charge * 0.25})`);
    aura.addColorStop(1, "rgba(255, 145, 0, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Solar receiver outer collector petals
  const petalCount = 8;
  for (let i = 0; i < petalCount; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / petalCount + state.time * (fullyActive ? 0.6 + charge * 1.4 : 0.1));
    ctx.fillStyle = fullyActive ? `rgba(255, 234, 0, ${0.2 + charge * 0.35})` : "rgba(255, 145, 0, 0.12)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(-5, RECEIVER_RADIUS - 2, 10, 9);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Main solar receiver dish
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.shadowColor = color;
  ctx.shadowBlur = fullyActive ? 20 + charge * 16 : rec.energized ? 14 : 6;
  ctx.fillStyle = fullyActive ? `rgba(255, 234, 0, ${0.15 + charge * 0.22})` : "#0d1220";
  ctx.beginPath();
  ctx.arc(0, 0, RECEIVER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner spinning collector arcs
  ctx.save();
  ctx.rotate(state.time * (fullyActive ? 2.4 + charge * 3 : 0.9));
  ctx.strokeStyle = fullyActive ? "#00e5ff" : "#ff9100";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, RECEIVER_RADIUS - 8, 0, Math.PI * 0.72);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, RECEIVER_RADIUS - 8, Math.PI, Math.PI * 1.72);
  ctx.stroke();
  ctx.restore();

  // Center core
  ctx.fillStyle = charge >= 1 ? "#ffffff" : fullyActive ? "#ffea00" : color;
  ctx.beginPath();
  ctx.arc(0, 0, 5 + charge * 3, 0, Math.PI * 2);
  ctx.fill();

  // Radial charging progress ring
  const ringR = RECEIVER_RADIUS + 13;
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(139, 150, 184, 0.25)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, ringR, 0, Math.PI * 2);
  ctx.stroke();

  if (charge > 0) {
    ctx.strokeStyle = charge >= 1 ? "#00e5ff" : "#ffea00";
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // Percentage / feedback label below receiver
  ctx.font = "700 11px 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (rec.energized && !state.allRelaysEnergized) {
    ctx.fillStyle = "#ff9100";
    ctx.fillText("RELAYS OFFLINE", 0, ringR + 14);
  } else if (charge > 0) {
    ctx.fillStyle = charge >= 1 ? "#00e5ff" : "#ffea00";
    ctx.fillText(charge >= 1 ? "ACTIVATED" : `CHARGING ${Math.round(charge * 100)}%`, 0, ringR + 14);
  } else {
    ctx.fillStyle = "#8b96b8";
    ctx.fillText("SOLAR RECEIVER", 0, ringR + 14);
  }

  ctx.restore();
}

function drawMirrors() {
  for (let i = 0; i < state.mirrors.length; i++) {
    const m = state.mirrors[i];
    const isHovered = (i === state.hoveredMirror || i === state.draggingMirror) && state.mode === GAME_STATE.PLAYING;
    const rad = (m.angle * Math.PI) / 180;

    ctx.save();
    ctx.translate(m.x, m.y);

    // Hover targeting ring
    if (isHovered) {
      ctx.strokeStyle = "rgba(0, 229, 255, 0.45)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, MIRROR_HALF_LEN + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Rotate into mirror local space (angle 0 = horizontal)
    ctx.rotate(-rad);

    // Parabolic reflector housing (curved metallic dish backing)
    ctx.strokeStyle = isHovered ? "#ff9100" : "#4b597d";
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-MIRROR_HALF_LEN, 0);
    ctx.quadraticCurveTo(0, 13, MIRROR_HALF_LEN, 0);
    ctx.stroke();

    // Inner parabolic reflective surface (neon blue + purple glow)
    ctx.strokeStyle = isHovered ? "#ffea00" : "#00e5ff";
    ctx.lineWidth = 3.5;
    ctx.shadowColor = isHovered ? "#ffea00" : "#b388ff";
    ctx.shadowBlur = isHovered ? 18 : 10;
    ctx.beginPath();
    ctx.moveTo(-MIRROR_HALF_LEN, 0);
    ctx.quadraticCurveTo(0, 10, MIRROR_HALF_LEN, 0);
    ctx.stroke();

    // Bright reflective highlight
    ctx.strokeStyle = "#f2fbff";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-MIRROR_HALF_LEN + 3, 0);
    ctx.lineTo(MIRROR_HALF_LEN - 3, 0);
    ctx.stroke();

    // Pivot mount hub
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#101626";
    ctx.strokeStyle = isHovered ? "#ff9100" : "#b388ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // Live angle readout badge (unrotated)
    const isSelected = i === state.selectedMirror && state.mode === GAME_STATE.PLAYING;
    const normAngle = Math.round(((m.angle % 360) + 360) % 360);
    const label = `${normAngle}°`;
    ctx.save();
    ctx.font = "600 11px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const bx = m.x;
    const by = m.y + MIRROR_HALF_LEN + 18;
    const bw = 38;
    const bh = 16;
    ctx.fillStyle = isHovered || isSelected ? "rgba(17, 24, 42, 0.92)" : "rgba(10, 14, 24, 0.72)";
    ctx.strokeStyle = isHovered ? "#ffea00" : isSelected ? "#00e5ff" : "rgba(179, 136, 255, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.rect(bx - bw / 2, by - bh / 2, bw, bh);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isHovered ? "#ffea00" : isSelected ? "#00e5ff" : "#cfd8f3";
    ctx.fillText(label, bx, by + 0.5);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Player Technician Physics & Animation
// ---------------------------------------------------------------------------
function updatePlayer(dt) {
  const p = state.player;
  const moveInput = (state.keys.right ? 1 : 0) - (state.keys.left ? 1 : 0);

  // Horizontal acceleration & smooth damping
  if (moveInput !== 0) {
    p.ax = moveInput * p.accel;
    p.vx += p.ax * dt;
    p.facing = moveInput;
  } else {
    p.ax = 0;
    const damp = Math.exp(-p.friction * dt);
    p.vx *= damp;
    if (Math.abs(p.vx) < 4) p.vx = 0;
  }

  // Clamp horizontal speed
  p.vx = Math.max(-p.maxSpeed, Math.min(p.maxSpeed, p.vx));

  // Coyote time for responsive jumping
  if (p.grounded) {
    p.coyoteTimer = 0.1;
  } else {
    p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
  }

  // Jump
  if (state.keys.jump && p.coyoteTimer > 0) {
    p.vy = p.jumpForce;
    p.grounded = false;
    p.coyoteTimer = 0;
    playSound("jump");
    spawnSparks(p.x + p.w / 2, p.y + p.h, "#00e5ff", 7);
  }

  // Gravity
  p.ay = p.gravity;
  p.vy += p.ay * dt;

  // Integrate horizontal position & clamp to substation bounds
  p.x += p.vx * dt;
  const minX = 24;
  const maxX = LOGICAL_WIDTH - 24 - p.w;
  if (p.x < minX) {
    p.x = minX;
    p.vx = 0;
  } else if (p.x > maxX) {
    p.x = maxX;
    p.vx = 0;
  }

  // Integrate vertical position & resolve elevated platform / bulkhead / floor collisions
  const prevBottom = p.y + p.h;
  p.y += p.vy * dt;
  const nextBottom = p.y + p.h;
  let onSurface = false;

  // Ceiling boundary clamp
  if (p.y < 22) {
    p.y = 22;
    if (p.vy < 0) p.vy = 0;
  }

  // Swept landing collision (prevents tunneling / falling through platforms)
  if (p.vy >= 0) {
    const surfaces = [...state.platforms, ...state.walls];
    for (const s of surfaces) {
      const withinX = p.x + p.w > s.x + 2 && p.x < s.x + s.w - 2;
      if (withinX && prevBottom <= s.y + 4 && nextBottom >= s.y) {
        if (!p.grounded && p.vy > 180) {
          spawnSparks(p.x + p.w / 2, s.y, "#ff9100", 5);
        }
        p.y = s.y - p.h;
        p.vy = 0;
        onSurface = true;
        break;
      }
    }
  }

  // Substation floor deck
  if (p.y + p.h >= FLOOR_Y) {
    if (!p.grounded && p.vy > 180) {
      spawnSparks(p.x + p.w / 2, FLOOR_Y, "#b388ff", 6);
    }
    p.y = FLOOR_Y - p.h;
    p.vy = 0;
    onSurface = true;
  }

  p.grounded = onSurface;

  // Animation state & timer
  if (!p.grounded) {
    p.animState = p.vy < 0 ? "jump" : "fall";
    p.animTime += dt * 4;
  } else if (Math.abs(p.vx) > 20) {
    p.animState = "run";
    p.animTime += dt * (4 + (Math.abs(p.vx) / p.maxSpeed) * 8);
    if (Math.random() < 0.25) {
      spawnSparks(p.x + p.w / 2 - p.facing * 6, p.y + p.h, "#00e5ff", 1);
    }
  } else {
    p.animState = "idle";
    p.animTime += dt * 2.5;
  }
}

// ---------------------------------------------------------------------------
// Optimized Player Movement History (Fixed-Size Ring Buffer)
// ---------------------------------------------------------------------------
function recordPlayerHistory() {
  const h = state.playerHistory;
  const p = state.player;
  const now = state.time;

  // Throttle slightly to ~60Hz max to keep memory compact and deterministic
  if (h.count > 0 && now - h.lastRecordTime < 1 / 62) return;

  const slot = h.buffer[h.head];
  slot.t = now;
  slot.x = p.x;
  slot.y = p.y;
  slot.facing = p.facing;
  slot.animState = p.animState;
  slot.animTime = p.animTime;

  h.head = (h.head + 1) % HISTORY_CAPACITY;
  if (h.count < HISTORY_CAPACITY) h.count += 1;
  h.lastRecordTime = now;
}

function getPlayerStateAtDelay(delaySeconds = HISTORY_DELAY_SEC) {
  const h = state.playerHistory;
  if (h.count === 0) return null;

  const targetTime = state.time - delaySeconds;
  const oldestIdx = (h.head - h.count + HISTORY_CAPACITY) % HISTORY_CAPACITY;
  const oldest = h.buffer[oldestIdx];

  // Not enough history recorded yet
  if (targetTime < oldest.t) return null;

  // Walk backward from newest sample to find the pair bracketing targetTime
  let nextIdx = (h.head - 1 + HISTORY_CAPACITY) % HISTORY_CAPACITY;
  let next = h.buffer[nextIdx];

  for (let i = 1; i < h.count; i++) {
    const prevIdx = (h.head - 1 - i + HISTORY_CAPACITY) % HISTORY_CAPACITY;
    const prev = h.buffer[prevIdx];
    if (prev.t <= targetTime && targetTime <= next.t) {
      const span = next.t - prev.t;
      const alpha = span > 1e-6 ? (targetTime - prev.t) / span : 0;
      return {
        t: targetTime,
        x: prev.x + (next.x - prev.x) * alpha,
        y: prev.y + (next.y - prev.y) * alpha,
        facing: prev.facing,
        animState: prev.animState,
        animTime: prev.animTime + (next.animTime - prev.animTime) * alpha,
      };
    }
    next = prev;
  }

  return oldest;
}

function drawFloorDeck() {
  ctx.save();
  // Dark metallic catwalk deck
  ctx.fillStyle = "#0b0f1b";
  ctx.fillRect(10, FLOOR_Y, LOGICAL_WIDTH - 20, LOGICAL_HEIGHT - FLOOR_Y - 10);

  // Glowing top rail line (neon blue + orange trim)
  ctx.strokeStyle = "#00e5ff";
  ctx.lineWidth = 2;
  ctx.shadowColor = "#00e5ff";
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(12, FLOOR_Y);
  ctx.lineTo(LOGICAL_WIDTH - 12, FLOOR_Y);
  ctx.stroke();

  // Grate ticks along deck
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255, 145, 0, 0.28)";
  ctx.lineWidth = 2;
  for (let x = 28; x < LOGICAL_WIDTH - 28; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, FLOOR_Y + 6);
    ctx.lineTo(x + 12, FLOOR_Y + 6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSurges() {
  for (const sg of state.surges) {
    ctx.save();

    // Metal emitter pylons on left & right ends
    ctx.fillStyle = "#182136";
    ctx.strokeStyle = sg.mode === "active" ? "#00e5ff" : sg.mode === "warning" ? "#ff9100" : "#3a4668";
    ctx.lineWidth = 2;
    ctx.fillRect(sg.x - 4, sg.y - 4, 8, sg.h + 4);
    ctx.strokeRect(sg.x - 4, sg.y - 4, 8, sg.h + 4);
    ctx.fillRect(sg.x + sg.w - 4, sg.y - 4, 8, sg.h + 4);
    ctx.strokeRect(sg.x + sg.w - 4, sg.y - 4, 8, sg.h + 4);

    if (sg.mode === "warning") {
      // Flashing orange/yellow warning indicator
      const blink = Math.sin(state.time * 24) > 0;
      ctx.fillStyle = blink ? "rgba(255, 145, 0, 0.35)" : "rgba(255, 234, 0, 0.14)";
      ctx.fillRect(sg.x, sg.y, sg.w, sg.h);

      ctx.strokeStyle = "#ffea00";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(sg.x, sg.y + sg.h / 2);
      ctx.lineTo(sg.x + sg.w, sg.y + sg.h / 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = "700 10px 'Segoe UI', sans-serif";
      ctx.fillStyle = blink ? "#ffea00" : "#ff9100";
      ctx.textAlign = "center";
      ctx.fillText("⚡ SURGE", sg.x + sg.w / 2, sg.y - 8);
    } else if (sg.mode === "active") {
      // Glowing electric danger bed
      ctx.fillStyle = "rgba(0, 229, 255, 0.25)";
      ctx.fillRect(sg.x, sg.y, sg.w, sg.h);

      // Jagged animated electric arcs
      const drawArc = (color, width, blur) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.shadowColor = color;
        ctx.shadowBlur = blur;
        ctx.beginPath();
        const segs = 8;
        for (let i = 0; i <= segs; i++) {
          const px = sg.x + (sg.w * i) / segs;
          const jitter = i === 0 || i === segs ? 0 : (Math.random() - 0.5) * 14;
          const py = sg.y + sg.h / 2 + jitter;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      };

      drawArc("#00e5ff", 5, 16);
      drawArc("#ffea00", 2.2, 10);
      drawArc("#ffffff", 1.1, 4);
    } else {
      // Idle dark rail
      ctx.strokeStyle = "rgba(139, 150, 184, 0.28)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sg.x, sg.y + sg.h / 2);
      ctx.lineTo(sg.x + sg.w, sg.y + sg.h / 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

function drawShadowEnemy() {
  if (state.levelIndex === 0) return; // Introduced after Level 1 tutorial
  const s = getPlayerStateAtDelay(HISTORY_DELAY_SEC);
  if (!s) return;

  const p = state.player;
  const cx = s.x + p.w / 2;
  const cy = s.y + p.h / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s.facing, 1);

  const bob = s.animState === "idle" ? Math.sin(s.animTime) * 1.4 : s.animState === "run" ? Math.abs(Math.sin(s.animTime)) * -3 : 0;
  const legSwing = s.animState === "run" ? Math.sin(s.animTime) * 9 : s.animState === "jump" ? -5 : s.animState === "fall" ? 4 : 0;
  const armSwing = s.animState === "run" ? -Math.sin(s.animTime) * 7 : s.animState === "jump" ? -6 : 0;

  ctx.translate(0, bob);

  // Dark purple aura haze
  const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 32);
  aura.addColorStop(0, "rgba(157, 78, 221, 0.35)");
  aura.addColorStop(0.6, "rgba(90, 24, 154, 0.16)");
  aura.addColorStop(1, "rgba(16, 0, 43, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.fill();

  // Common dark shadow silhouette styling
  ctx.fillStyle = "#090412";
  ctx.strokeStyle = "#9d4edd";
  ctx.shadowColor = "#9d4edd";
  ctx.shadowBlur = 14;
  ctx.lineCap = "round";

  // Shadow pack
  ctx.lineWidth = 1.6;
  ctx.fillRect(-13, -10, 7, 17);
  ctx.strokeRect(-13, -10, 7, 17);

  // Back leg
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#3c096c";
  ctx.beginPath();
  ctx.moveTo(-2, 7);
  ctx.lineTo(-2 - legSwing, 21);
  ctx.stroke();

  // Front leg
  ctx.strokeStyle = "#7b2cbf";
  ctx.beginPath();
  ctx.moveTo(3, 7);
  ctx.lineTo(3 + legSwing, 21);
  ctx.stroke();

  // Torso void body with dark purple glowing outline
  ctx.fillStyle = "#0b0318";
  ctx.strokeStyle = "#c77dff";
  ctx.lineWidth = 2;
  ctx.fillRect(-7, -10, 14, 19);
  ctx.strokeRect(-7, -10, 14, 19);

  // Arm
  ctx.strokeStyle = "#7b2cbf";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(2, -5);
  ctx.lineTo(5 + armSwing, 6);
  ctx.stroke();

  // Head silhouette
  ctx.fillStyle = "#070210";
  ctx.strokeStyle = "#c77dff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -17, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing purple visor eye slit
  ctx.fillStyle = "#e0aaff";
  ctx.shadowColor = "#c77dff";
  ctx.shadowBlur = 12;
  ctx.fillRect(1, -20, 7, 4);

  ctx.restore();
}

function drawPlayer() {
  const p = state.player;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(p.facing, 1);

  const bob = p.animState === "idle" ? Math.sin(p.animTime) * 1.4 : p.animState === "run" ? Math.abs(Math.sin(p.animTime)) * -3 : 0;
  const legSwing = p.animState === "run" ? Math.sin(p.animTime) * 9 : p.animState === "jump" ? -5 : p.animState === "fall" ? 4 : 0;
  const armSwing = p.animState === "run" ? -Math.sin(p.animTime) * 7 : p.animState === "jump" ? -6 : 0;

  ctx.translate(0, bob);

  // Ground shadow
  if (p.grounded) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.beginPath();
    ctx.ellipse(0, p.h / 2 - bob, 14, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Power backpack (purple exo-pack with neon thruster)
  ctx.fillStyle = "#221b3d";
  ctx.strokeStyle = "#b388ff";
  ctx.lineWidth = 1.6;
  ctx.fillRect(-13, -10, 7, 17);
  ctx.strokeRect(-13, -10, 7, 17);

  if (p.animState === "jump") {
    ctx.fillStyle = "#ffea00";
    ctx.shadowColor = "#ff9100";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(-12, 7);
    ctx.lineTo(-7, 7);
    ctx.lineTo(-9.5, 16 + Math.random() * 4);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Back leg
  ctx.strokeStyle = "#364463";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-2, 7);
  ctx.lineTo(-2 - legSwing, 21);
  ctx.stroke();

  // Front leg
  ctx.strokeStyle = "#5c7099";
  ctx.beginPath();
  ctx.moveTo(3, 7);
  ctx.lineTo(3 + legSwing, 21);
  ctx.stroke();

  // Glowing boots
  ctx.fillStyle = "#00e5ff";
  ctx.fillRect(-4 - legSwing, 19, 6, 4);
  ctx.fillRect(1 + legSwing, 19, 6, 4);

  // Torso armor
  ctx.fillStyle = "#182136";
  ctx.strokeStyle = "#00e5ff";
  ctx.lineWidth = 1.8;
  ctx.fillRect(-7, -10, 14, 19);
  ctx.strokeRect(-7, -10, 14, 19);

  // Chest energy core
  ctx.fillStyle = "#ffea00";
  ctx.fillRect(-1, -4, 4, 4);

  // Orange shoulder pad
  ctx.fillStyle = "#ff9100";
  ctx.fillRect(-6, -11, 12, 4);

  // Arm
  ctx.strokeStyle = "#8aa0cc";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(2, -5);
  ctx.lineTo(5 + armSwing, 6);
  ctx.stroke();

  // Helmet
  ctx.fillStyle = "#111728";
  ctx.strokeStyle = "#b388ff";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, -17, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Neon blue visor
  ctx.fillStyle = "#00e5ff";
  ctx.shadowColor = "#00e5ff";
  ctx.shadowBlur = 10;
  ctx.fillRect(1, -20, 7, 5);
  ctx.shadowBlur = 0;

  ctx.restore();
}

function drawTutorialHints() {
  ctx.save();

  const drawCallout = (x, y, text, color) => {
    ctx.font = "600 12px 'Segoe UI', sans-serif";
    const padX = 10;
    const w = ctx.measureText(text).width + padX * 2;
    const h = 24;
    ctx.fillStyle = "rgba(9, 13, 24, 0.86)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.rect(x - w / 2, y - h / 2, w, h);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, y + 0.5);
  };

  // Top tutorial banner
  drawCallout(
    LOGICAL_WIDTH / 2,
    46,
    "TUTORIAL: Tilt the reflector (Click/Drag or Q/E) to aim the sunbeam into the Solar Receiver!",
    "#00e5ff"
  );

  // Near the single parabolic reflector
  const m = state.mirrors[0];
  if (m && !state.receiverEnergized) {
    drawCallout(m.x + 115, m.y + 4, "← Drag or press Q/E (Target: 45°)", "#ffea00");
  }

  // Near the solar receiver
  const rec = state.receiver;
  if (rec) {
    drawCallout(
      rec.x - 145,
      rec.y - 6,
      state.receiverEnergized ? "Charging! Hold alignment →" : "Align sunbeam here →",
      state.receiverEnergized ? "#76ff03" : "#ff9100"
    );
  }

  ctx.restore();
}

function drawSparks() {
  ctx.save();
  for (const p of state.sparks) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Game Loop
// ---------------------------------------------------------------------------
function gameLoop(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;

  update(dt);
  render();

  requestAnimationFrame(gameLoop);
}

// Boot the game once the DOM is ready
window.addEventListener("DOMContentLoaded", init);
