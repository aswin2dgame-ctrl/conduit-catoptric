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

const GAME_STATE = {
  MENU: "menu",
  PLAYING: "playing",
  PAUSED: "paused",
  LEVEL_CLEAR: "level_clear",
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
    mirrors: [
      { x: 640, y: 290, angle: 0 }, // solve: 45° or 135° -> 135°? Right (1,0) -> Up (0,-1) needs 45° (/)
    ],
  },
  {
    name: "Relay Bridge",
    emitter: { x: 140, y: 150, dir: 0 },
    receiver: { x: 800, y: 420 },
    relays: [
      { x: 480, y: 280 },
    ],
    walls: [
      { x: 320, y: 360, w: 30, h: 140 },
      { x: 630, y: 80, w: 30, h: 150 },
    ],
    mirrors: [
      { x: 480, y: 150, angle: 90 }, // solve: 135° (\) -> down to relay (480,280) and mirror (480,420)
      { x: 480, y: 420, angle: 0 },  // solve: 135° (\) -> right to receiver (800,420)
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
    mirrors: [
      { x: 360, y: 440, angle: 90 }, // solve: 45° (/) -> up through relay1 to (360,150)
      { x: 360, y: 150, angle: 0 },  // solve: 45° (/) -> right through relay2 to (810,150)
      { x: 700, y: 320, angle: 45 }, // decoy / optional mirror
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
    mirrors: [
      { x: 780, y: 130, angle: 0 },  // solve: 135° (\) -> down to (780,450)
      { x: 780, y: 450, angle: 90 }, // solve: 45° (/) -> left through relay2 to (130,450)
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
  receiverEnergized: false,
  allRelaysEnergized: false,
  beamSegments: [],
  sparks: [],
  emitter: null,
  receiver: null,
  relays: [],
  walls: [],
  mirrors: [],
  clearTimer: 0,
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
    relayDisplay: document.getElementById("relayDisplay"),
    movesDisplay: document.getElementById("movesDisplay"),
    statusText: document.getElementById("statusText"),
    resetBtn: document.getElementById("resetBtn"),
    pauseBtn: document.getElementById("pauseBtn"),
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
  state.sparks = [];
  state.beamSegments = [];

  state.emitter = { ...def.emitter };
  state.receiver = { ...def.receiver, energized: false };
  state.relays = def.relays.map((r) => ({ x: r.x, y: r.y, energized: false, pulse: Math.random() * Math.PI * 2 }));
  state.walls = def.walls.map((w) => ({ ...w }));
  state.mirrors = def.mirrors.map((m) => ({
    x: m.x,
    y: m.y,
    angle: m.angle,
    targetAngle: m.angle,
  }));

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
    const isLast = state.levelIndex >= LEVELS.length - 1;
    showOverlay(
      isLast ? "ALL SECTORS LINKED" : `SECTOR ${state.levelIndex + 1} COMPLETE`,
      isLast
        ? `Shadow Relay grid stabilized across all ${LEVELS.length} sectors.`
        : `Plasma conduit established in ${state.moves} move${state.moves === 1 ? "" : "s"}.`,
      isLast ? "Play Again" : "Next Sector"
    );
  } else if (newMode === GAME_STATE.VICTORY) {
    showOverlay(
      "GRID STABILIZED",
      "Every Shadow Relay is energized. The Catoptric Conduit is online.",
      "Play Again"
    );
  } else {
    ui.overlay.classList.add("hidden");
  }

  ui.pauseBtn.textContent = newMode === GAME_STATE.PAUSED ? "Resume" : "Pause";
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
  spawnSparks(m.x, m.y, "#00e5ff", 8);
  recomputeBeams();
  updateHUD();
}

function setupInput() {
  canvas.addEventListener("mousemove", (evt) => {
    const pos = getCanvasCoords(evt);
    state.hoveredMirror = findMirrorAt(pos.x, pos.y);
    canvas.style.cursor = state.hoveredMirror >= 0 && state.mode === GAME_STATE.PLAYING ? "pointer" : "default";
  });

  canvas.addEventListener("mouseleave", () => {
    state.hoveredMirror = -1;
  });

  canvas.addEventListener("mousedown", (evt) => {
    if (state.mode !== GAME_STATE.PLAYING) return;
    const pos = getCanvasCoords(evt);
    const idx = findMirrorAt(pos.x, pos.y);
    if (idx >= 0) {
      const step = evt.button === 2 ? -45 : 45;
      rotateMirror(idx, step);
    }
  });

  canvas.addEventListener("contextmenu", (evt) => {
    evt.preventDefault();
  });

  window.addEventListener("keydown", (evt) => {
    if (evt.key === "r" || evt.key === "R") {
      if (state.mode === GAME_STATE.PLAYING || state.mode === GAME_STATE.PAUSED) {
        loadLevel(state.levelIndex);
        setMode(GAME_STATE.PLAYING);
      }
    } else if (evt.key === "p" || evt.key === "P") {
      if (state.mode === GAME_STATE.PLAYING) {
        setMode(GAME_STATE.PAUSED);
      } else if (state.mode === GAME_STATE.PAUSED) {
        setMode(GAME_STATE.PLAYING);
      }
    } else if (evt.key === "Enter" || evt.key === " ") {
      if (state.mode === GAME_STATE.MENU) {
        setMode(GAME_STATE.PLAYING);
      } else if (state.mode === GAME_STATE.LEVEL_CLEAR) {
        advanceLevel();
      } else if (state.mode === GAME_STATE.PAUSED) {
        setMode(GAME_STATE.PLAYING);
      }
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
    } else if (state.mode === GAME_STATE.LEVEL_CLEAR || state.mode === GAME_STATE.VICTORY) {
      advanceLevel();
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
  state.receiver.energized = false;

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

    // Receiver Core
    const recHit = intersectRayCircle(ox, oy, dx, dy, state.receiver.x, state.receiver.y, RECEIVER_RADIUS - 2);
    if (recHit && recHit.t < closest.t) {
      closest = { ...recHit, type: "receiver" };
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
      state.receiver.energized = true;
      break;
    } else {
      break;
    }
  }

  state.allRelaysEnergized = state.relays.every((r) => r.energized);
  state.receiverEnergized = state.receiver.energized;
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
  ui.levelDisplay.textContent = `${state.levelIndex + 1} / ${LEVELS.length}`;
  ui.relayDisplay.textContent = `${activeRelays} / ${state.relays.length}`;
  ui.movesDisplay.textContent = String(state.moves);

  if (state.receiverEnergized && !state.allRelaysEnergized) {
    ui.statusText.textContent = "Core hit, but Shadow Relays are still offline! Route the beam through every relay.";
  } else if (state.allRelaysEnergized && state.receiverEnergized) {
    ui.statusText.textContent = "Conduit complete! Stabilizing sector link...";
  } else {
    ui.statusText.textContent = `Sector ${state.levelIndex + 1}: ${LEVELS[state.levelIndex].name} — Click mirrors to rotate 45°.`;
  }
}

// ---------------------------------------------------------------------------
// Update
// ---------------------------------------------------------------------------
function update(dt) {
  state.time += dt;

  if (state.mode === GAME_STATE.PAUSED) return;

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

  // Check win condition
  if (state.mode === GAME_STATE.PLAYING && state.receiverEnergized && state.allRelaysEnergized) {
    state.clearTimer += dt;
    if (Math.random() < 0.35) {
      spawnSparks(state.receiver.x, state.receiver.y, "#76ff03", 2);
    }
    if (state.clearTimer >= 0.75) {
      setMode(GAME_STATE.LEVEL_CLEAR);
    }
  } else {
    state.clearTimer = 0;
  }
}

// ---------------------------------------------------------------------------
// Render
// ---------------------------------------------------------------------------
function render() {
  // Background
  ctx.fillStyle = "#060a10";
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  drawGrid();
  drawWalls();
  drawBeams();
  drawRelays();
  drawEmitter();
  drawReceiver();
  drawMirrors();
  drawSparks();
}

function drawGrid() {
  ctx.save();
  ctx.strokeStyle = "rgba(40, 72, 110, 0.22)";
  ctx.lineWidth = 1;

  const step = 40;
  for (let x = 0; x <= LOGICAL_WIDTH; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, LOGICAL_HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y <= LOGICAL_HEIGHT; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(LOGICAL_WIDTH, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWalls() {
  ctx.save();
  for (const w of state.walls) {
    // Shadow cast feel
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.fillRect(w.x + 6, w.y + 6, w.w, w.h);

    ctx.fillStyle = "#162131";
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeStyle = "#2d4361";
    ctx.lineWidth = 2;
    ctx.strokeRect(w.x, w.y, w.w, w.h);

    // Subtle hazard hatch lines
    ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = w.x + 8; x < w.x + w.w; x += 12) {
      ctx.moveTo(x, w.y);
      ctx.lineTo(x, w.y + w.h);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawBeams() {
  if (state.beamSegments.length === 0) return;

  const color = state.receiverEnergized && state.allRelaysEnergized ? "#76ff03" : "#00e5ff";
  const flicker = 0.85 + Math.sin(state.time * 18) * 0.15;

  ctx.save();
  ctx.lineCap = "round";

  // Outer glow
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.22 * flicker;
  ctx.lineWidth = 14;
  ctx.beginPath();
  for (const seg of state.beamSegments) {
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
  }
  ctx.stroke();

  // Mid glow
  ctx.globalAlpha = 0.55 * flicker;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Core beam
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "#eaffff";
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Impact glow at final point
  const last = state.beamSegments[state.beamSegments.length - 1];
  const grad = ctx.createRadialGradient(last.x2, last.y2, 1, last.x2, last.y2, 14);
  grad.addColorStop(0, color);
  grad.addColorStop(1, "rgba(0, 229, 255, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(last.x2, last.y2, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawEmitter() {
  const e = state.emitter;
  ctx.save();
  ctx.translate(e.x, e.y);

  // Outer housing
  ctx.fillStyle = "#102033";
  ctx.strokeStyle = "#00e5ff";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, NODE_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner plasma core
  const pulse = 8 + Math.sin(state.time * 6) * 1.5;
  ctx.fillStyle = "#00e5ff";
  ctx.shadowColor = "#00e5ff";
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(0, 0, pulse, 0, Math.PI * 2);
  ctx.fill();

  // Direction nozzle
  ctx.rotate((e.dir * Math.PI) / 180);
  ctx.fillStyle = "#e6faff";
  ctx.fillRect(NODE_RADIUS - 6, -4, 10, 8);

  ctx.restore();
}

function drawRelays() {
  for (const r of state.relays) {
    ctx.save();
    ctx.translate(r.x, r.y);

    const active = r.energized;
    const color = active ? "#76ff03" : "#ffb300";
    const glowSize = active ? 18 : 8;

    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = color;
    ctx.shadowBlur = glowSize;
    ctx.fillStyle = active ? "rgba(118, 255, 3, 0.16)" : "rgba(255, 179, 0, 0.1)";

    // Diamond shape for Shadow Relay
    ctx.beginPath();
    ctx.moveTo(0, -RELAY_RADIUS);
    ctx.lineTo(RELAY_RADIUS, 0);
    ctx.lineTo(0, RELAY_RADIUS);
    ctx.lineTo(-RELAY_RADIUS, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner dot
    ctx.fillStyle = color;
    const dotR = active ? 5 + Math.sin(r.pulse) * 1.5 : 4;
    ctx.beginPath();
    ctx.arc(0, 0, dotR, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function drawReceiver() {
  const rec = state.receiver;
  const fullyActive = rec.energized && state.allRelaysEnergized;
  const color = fullyActive ? "#76ff03" : rec.energized ? "#ffb300" : "#5e7a99";

  ctx.save();
  ctx.translate(rec.x, rec.y);

  // Outer ring
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.shadowColor = color;
  ctx.shadowBlur = fullyActive ? 24 : rec.energized ? 12 : 4;
  ctx.fillStyle = fullyActive ? "rgba(118, 255, 3, 0.15)" : "#0d1624";
  ctx.beginPath();
  ctx.arc(0, 0, RECEIVER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner spinning arcs
  ctx.rotate(state.time * (fullyActive ? 2.5 : 0.8));
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, RECEIVER_RADIUS - 8, 0, Math.PI * 0.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, RECEIVER_RADIUS - 8, Math.PI, Math.PI * 1.7);
  ctx.stroke();

  ctx.restore();
}

function drawMirrors() {
  for (let i = 0; i < state.mirrors.length; i++) {
    const m = state.mirrors[i];
    const isHovered = i === state.hoveredMirror && state.mode === GAME_STATE.PLAYING;
    const ep = getMirrorEndpoints(m);

    ctx.save();

    // Hover ring
    if (isHovered) {
      ctx.strokeStyle = "rgba(0, 229, 255, 0.35)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(m.x, m.y, MIRROR_HALF_LEN + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Mirror frame
    ctx.strokeStyle = isHovered ? "#18ffff" : "#80d8ff";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.shadowColor = "#00e5ff";
    ctx.shadowBlur = isHovered ? 16 : 8;
    ctx.beginPath();
    ctx.moveTo(ep.x1, ep.y1);
    ctx.lineTo(ep.x2, ep.y2);
    ctx.stroke();

    // Reflective glass core
    ctx.strokeStyle = "#f0fdff";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ep.x1, ep.y1);
    ctx.lineTo(ep.x2, ep.y2);
    ctx.stroke();

    // Pivot hub
    ctx.fillStyle = "#0b1422";
    ctx.strokeStyle = isHovered ? "#18ffff" : "#4ea8de";
    ctx.lineWidth = 2;
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(m.x, m.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }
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
