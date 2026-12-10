/**
 * LoveSpark Robotics Atelier — Main Controller & 3D Loop.
 *
 * Connects:
 * - Sunlit Studio Ghibli x Bandai Namco 3D Atelier (atelierRoom.js)
 * - 9 Interactive 3D Circuit Boards with Find-the-Part & Assemble-It (boards.js)
 * - Real 830-pt Breadboard + Pi 5 + Cel Hands + Deterministic Electrical Solver (circuit.js)
 * - Joona's Real Ball & Beam CAD Twin + BENCHMARK.md Puzzles + 10-Seed PID Benchmark (ballbeamTwin.js)
 * - All 11 Robot Lab CAD Previews with Exploded View Slider + Grimoire + 8-Act Campaign
 */
import * as THREE from '../public/vendor/three.bundle.js';
import { OrbitControls } from '../public/vendor/three.bundle.js';
import {
  BOARDS_CATALOG,
  ROBOT_FLEET_CATALOG,
  CAMPAIGN_ACTS,
  THE_CREED,
} from './data/catalog.js';
import { setCelTheme } from './render/celShader.js';
import { buildAtelierRoom } from './scene/atelierRoom.js';
import {
  buildInteractiveBoard,
  buildCelHands,
  buildWorkbenchHardware,
} from './scene/boards.js';
import {
  buildBallBeamTwin,
  buildRobotFleetPreview,
} from './scene/ballbeamTwin.js';
import {
  evaluateCircuit,
  BALLBEAM_WIRING_STEPS,
  ACT0_LED_STEPS,
} from './sim/circuit.js';
import {
  BallBeamSim,
  runTwinSelfChecks,
  runAcceptanceBenchmark,
} from './sim/ballbeam_physics.js';
import {
  renderBallBeamWireMapSvg,
  drawOscilloscope,
} from './ui/blueprints.js';
import { AtelierAudio } from './audio/atelierAudio.js';

// ---- Camera Choreography Presets (Z-up mm) ----
const CAMERA_PRESETS = {
  hero:  { pos: [26, -395, 198], target: [8, 45, 62] },
  top:   { pos: [12, -32, 315],  target: [12, -16, 8] },
  front: { pos: [16, -255, 96],  target: [16, 38, 62] },
  shelf: { pos: [35, -255, 195], target: [-155, 240, 175] },
  board: { pos: [0, -210, 170],  target: [0, 8, 22] },
  robot: { pos: [145, -245, 165], target: [0, 15, 56] },
};

// ---- Local Persistent State (zero telemetry, localStorage only) ----
const STORAGE_KEY = 'lovespark_robotics_atelier_v1';
function loadSavedPrefs() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}
function savePrefs(patch) {
  try {
    const cur = loadSavedPrefs();
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...cur, ...patch }));
  } catch { /* ignore private-mode quota */ }
}

const prefs = loadSavedPrefs();
const audio = new AtelierAudio();

const state = {
  mode: 'workbench', // 'workbench' | 'boards' | 'robots' | 'campaign' | 'grimoire'
  theme: prefs.theme || 'atelier',
  font: prefs.font || 'theme',
  panelCollapsed: false,
  autoOrbit: false,
  handsVisible: true,

  // Workbench state
  activeAct: 'act3', // 'act0' | 'act3'
  benchTab: 'wire', // 'wire' | 'fit' | 'tune'
  placedAct3Steps: new Set(BALLBEAM_WIRING_STEPS.slice(0, 6).map((s) => s.id)), // Start mid-build so learner wires the final divider + servo!
  placedAct0Steps: new Set(['act0_r']),
  act0ReversedLed: false,
  act0OmitResistor: false,
  act3BypassDivider: false, // Educational "Break It!" toggle demonstrating real 5V->3.3V fault!
  act3ConflictPin: false,
  probeMode: false,
  lastProbeReading: 'Click Probe Mode + any 3D pin',
  pendingWireFrom: null,
  customWires: [],

  // BENCHMARK.md hardware puzzle state (Act 3)
  sensorFacing: 'inward', // 'inward' | 'outward'
  beamVariant: 'v3_post', // 'v3_post' | 'v2_wall'
  wallSlideMm: 0, // -4..+4
  autoPid: true,
  manualTilt: 0,
  lastBenchmark: null,

  // Board Explorer state
  selectedBoardId: 'pi5',
  boardSelectedPartId: null,
  boardQuizActive: false,
  boardQuizTarget: null,
  boardQuizScore: 0,
  boardAssembleActive: false,

  // Robot Fleet state
  selectedRobotId: 'p01_ball_beam',
  robotExplode: 0,

  // Loaded data
  twinData: null,
  propsData: {},
  fleetData: {},
  grimoireData: { units: [] },
};

const sim = new BallBeamSim({ seed: 1 });
const ballHistory = [];

// ---- Initialize Three.js WebGL2 Renderer ----
const canvas = document.getElementById('viewport-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 2, 2600);
camera.up.set(0, 0, 1);
camera.position.set(...CAMERA_PRESETS.hero.pos);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(...CAMERA_PRESETS.hero.target);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.485; // Never clip beneath the honey-oak workbench!
controls.minDistance = 85;
controls.maxDistance = 680;
controls.update();

// Smooth camera glide state
let camAnim = null;
function glideCamera(presetKey) {
  const p = CAMERA_PRESETS[presetKey] || CAMERA_PRESETS.hero;
  camAnim = {
    startPos: camera.position.clone(),
    endPos: new THREE.Vector3(...p.pos),
    startTarget: controls.target.clone(),
    endTarget: new THREE.Vector3(...p.target),
    t: 0,
    dur: 0.65,
  };
  document.querySelectorAll('#view-dock [data-cam]').forEach((b) => {
    b.classList.toggle('active', b.dataset.cam === presetKey);
  });
}

// Scene stage groups (clean visibility switching — zero leaking geometry!)
let atelierRoom = null;
const workbenchStage = new THREE.Group();
const boardStage = new THREE.Group();
const robotStage = new THREE.Group();
scene.add(workbenchStage, boardStage, robotStage);

const celHands = buildCelHands();
scene.add(celHands.group);

let workbenchHw = null;
let ballBeamTwin = null;
let activeBoardObj = null;
let activeRobotObj = null;
let currentCircuitRes = null;
let currentSelfChecks = null;

// ---- Apply Theme & Font cleanly ----
function applyTheme(themeKey) {
  state.theme = themeKey;
  document.documentElement.setAttribute('data-theme', themeKey);
  const sel = document.getElementById('theme-select');
  if (sel) sel.value = themeKey;
  const pal = setCelTheme(themeKey);
  scene.background = new THREE.Color(pal.bg);
  scene.fog = new THREE.Fog(pal.fog, 540, 1450);
  if (atelierRoom) atelierRoom.applyTheme(themeKey, pal);
  savePrefs({ theme: themeKey });
}

function applyFont(fontKey) {
  state.font = fontKey;
  document.documentElement.setAttribute('data-font', fontKey);
  const sel = document.getElementById('font-select');
  if (sel) sel.value = fontKey;
  savePrefs({ font: fontKey });
}

// ---- Circuit Evaluation & 3D Wire Sync ----
function recomputeWorkbench() {
  if (!workbenchHw) return;

  if (state.activeAct === 'act0') {
    workbenchHw.setAct0LedVisible(true);
    if (ballBeamTwin) ballBeamTwin.root.visible = false;

    const wires = [];
    const resistors = [];
    for (const s of ACT0_LED_STEPS) {
      if (!state.placedAct0Steps.has(s.id)) continue;
      if (s.type === 'wire') wires.push(s.wire);
      if (s.type === 'resistor' && !state.act0OmitResistor) resistors.push(s.resistor);
    }
    if (state.act0OmitResistor) {
      // Bypass resistor straight from col 20 to col 24 so solver catches real overcurrent!
      wires.push({ id: 'bypass_r', from: ['bb', 'e20'], to: ['bb', 'e24'], color: '#d64545', label: 'Direct jumper (no resistor!)' });
    }
    const led = state.act0ReversedLed
      ? { id: 'led1', label: 'Sakura LED', anode: ['bb', 'c26'], cathode: ['bb', 'c24'], vf: 2.0 }
      : { id: 'led1', label: 'Sakura LED', anode: ['bb', 'c24'], cathode: ['bb', 'c26'], vf: 2.0 };

    currentCircuitRes = evaluateCircuit({ wires, resistors, leds: [led], mode: 'act0_led' });
    currentSelfChecks = null;
    workbenchHw.rebuildWiresAndResistors(wires, resistors);
    const ledState = currentCircuitRes.act0.leds[0];
    workbenchHw.setAct0LedState(Boolean(ledState?.lit), !currentCircuitRes.ok);
  } else {
    workbenchHw.setAct0LedVisible(false);
    if (ballBeamTwin) ballBeamTwin.root.visible = true;

    const wires = [...state.customWires];
    const resistors = [];
    for (const s of BALLBEAM_WIRING_STEPS) {
      if (!state.placedAct3Steps.has(s.id)) continue;
      if (state.act3BypassDivider && (s.id === 'step_r1' || s.id === 'step_r2' || s.id === 'step_w3' || s.id === 'step_w5')) continue;
      if (s.type === 'wire') {
        const w = { ...s.wire };
        if (state.act3ConflictPin && s.id === 'step_w4') {
          w.to = ['tb', 'GPIO25'];
        }
        wires.push(w);
      }
      if (s.type === 'resistor') resistors.push(s.resistor);
    }
    if (state.act3BypassDivider) {
      wires.push({ id: 'direct_5v_echo', from: ['sonar', 'ECHO'], to: ['tb', 'GPIO26'], color: '#ff3b30', label: 'UNPROTECTED 5V ECHO → GPIO26!' });
    }

    currentCircuitRes = evaluateCircuit({ wires, resistors, checkRoommatePins: true, mode: 'ballbeam' });
    currentSelfChecks = runTwinSelfChecks({
      sensorFacing: state.sensorFacing,
      beamVariant: state.beamVariant,
      wallSlideMm: state.wallSlideMm,
      circuitResult: currentCircuitRes,
    });
    sim.sensorFacing = state.sensorFacing;
    sim.beamVariant = state.beamVariant;
    sim.wallSlideMm = state.wallSlideMm;
    sim.powered = Boolean(currentCircuitRes.ballbeam?.ready);
    workbenchHw.rebuildWiresAndResistors(wires, resistors);
  }
}

// ---- Board Explorer Scene Sync ----
function mountSelectedBoard() {
  while (boardStage.children.length) boardStage.remove(boardStage.children[0]);
  const def = BOARDS_CATALOG.find((b) => b.id === state.selectedBoardId) || BOARDS_CATALOG[0];
  activeBoardObj = buildInteractiveBoard(def);
  boardStage.add(activeBoardObj.group);
  state.boardSelectedPartId = null;
  state.boardQuizActive = false;
  state.boardAssembleActive = false;
}

// ---- Robot Fleet Scene Sync ----
function mountSelectedRobot() {
  while (robotStage.children.length) robotStage.remove(robotStage.children[0]);
  const def = ROBOT_FLEET_CATALOG.find((r) => r.id === state.selectedRobotId) || ROBOT_FLEET_CATALOG[0];
  if (def.sourceType === 'ballbeam' && state.twinData) {
    const preview = buildBallBeamTwin(state.twinData, null);
    preview.root.position.set(0, 0, 0);
    preview.root.scale.setScalar(1.05);
    robotStage.add(preview.root);
    activeRobotObj = {
      group: preview.root,
      setExplode(v) {
        preview.pivotGroup.position.z = 50 + v * 36;
        preview.wallGroup.position.y = -v * 26;
      },
    };
  } else {
    activeRobotObj = buildRobotFleetPreview(def, state.fleetData, state.propsData);
    robotStage.add(activeRobotObj.group);
  }
  activeRobotObj.setExplode(state.robotExplode);
}

// ---- Mode Switcher ----
function setMode(nextMode) {
  state.mode = nextMode;
  document.querySelectorAll('.mode-btn').forEach((b) => {
    b.setAttribute('aria-selected', b.dataset.mode === nextMode ? 'true' : 'false');
  });

  workbenchStage.visible = nextMode === 'workbench' || nextMode === 'campaign' || nextMode === 'grimoire';
  boardStage.visible = nextMode === 'boards';
  robotStage.visible = nextMode === 'robots';
  celHands.setVisible(state.handsVisible && (nextMode === 'workbench' || nextMode === 'boards'));

  if (nextMode === 'boards') {
    if (!activeBoardObj || activeBoardObj.boardDef.id !== state.selectedBoardId) mountSelectedBoard();
    glideCamera('board');
  } else if (nextMode === 'robots') {
    mountSelectedRobot();
    glideCamera('robot');
  } else {
    recomputeWorkbench();
    glideCamera('hero');
  }
  renderUI();
}

// ---- UI Renderer (Clean, Compact, Zero Overlap) ----
function renderUI() {
  const eyebrow = document.getElementById('card-eyebrow');
  const title = document.getElementById('card-title');
  const body = document.getElementById('card-body');
  const contextDock = document.getElementById('context-dock');

  if (state.mode === 'workbench') {
    renderWorkbenchUI(eyebrow, title, body, contextDock);
  } else if (state.mode === 'boards') {
    renderBoardsUI(eyebrow, title, body, contextDock);
  } else if (state.mode === 'robots') {
    renderRobotsUI(eyebrow, title, body, contextDock);
  } else if (state.mode === 'campaign') {
    renderCampaignUI(eyebrow, title, body, contextDock);
  } else {
    renderGrimoireUI(eyebrow, title, body, contextDock);
  }
  renderRightToast();
}

function renderWorkbenchUI(eyebrow, title, body, contextDock) {
  const isAct0 = state.activeAct === 'act0';
  eyebrow.textContent = isAct0 ? 'Act 0 · Breadboard & Ohm’s Law' : 'Act 3 · Real Robot Lab P01 Twin';
  title.textContent = isAct0 ? 'Morning at the Workbench' : 'Compact Ball & Beam';

  const res = currentCircuitRes;
  const faultBanner = res && !res.ok
    ? `<div class="status-banner fault" role="alert">⚡ ${res.faults[0].message}</div>`
    : isAct0
      ? res?.act0.ready
        ? `<div class="status-banner ok">✓ Circuit Live! LED lit safely at ${res.act0.leds[0].currentMa} mA (≤ 20 mA).</div>`
        : `<div class="status-banner">Wire the 220 Ω resistor, 3.3 V supply, and GND rail to light the Sakura LED safely.</div>`
      : res?.ballbeam.ready
        ? `<div class="status-banner ok">✓ Safe 3.33 V divider + TRIG GPIO16 + PWM GPIO18 wired! Switch to Fit &amp; Tune.</div>`
        : `<div class="status-banner">Complete the remaining breadboard steps (or click any 3D pin ring) to power the Ball &amp; Beam.</div>`;

  let tabContent = '';
  if (isAct0) {
    tabContent = `
      <div class="section-box">
        <div class="section-label">Act 0 Wiring Checklist</div>
        <ul class="step-list">
          ${ACT0_LED_STEPS.map((s) => {
            const done = state.placedAct0Steps.has(s.id);
            return `<li><button class="step-item ${done ? 'done' : ''}" data-act0-step="${s.id}" type="button">
              <span class="step-main"><span class="step-swatch" style="background:${s.color}"></span><span class="step-text">${s.label}</span></span>
              <span class="badge ${done ? 'ok' : ''}">${done ? 'Wired' : 'Place'}</span>
            </button></li>`;
          }).join('')}
        </ul>
        <div class="action-row">
          <button class="btn primary" id="act0-wire-all" type="button">Wire All</button>
          <button class="btn danger" id="act0-toggle-nores" type="button">${state.act0OmitResistor ? 'Restore 220 Ω' : 'Test: Omit Resistor!'}</button>
          <button class="btn" id="act0-toggle-rev" type="button">${state.act0ReversedLed ? 'Flip LED Right' : 'Test: Flip LED'}</button>
        </div>
      </div>
    `;
  } else if (state.benchTab === 'wire') {
    tabContent = `
      <div class="section-box">
        <div class="section-label">Breadboard Steps (${state.placedAct3Steps.size}/${BALLBEAM_WIRING_STEPS.length})</div>
        <ul class="step-list">
          ${BALLBEAM_WIRING_STEPS.map((s) => {
            const done = state.placedAct3Steps.has(s.id);
            return `<li><button class="step-item ${done ? 'done' : ''}" data-act3-step="${s.id}" type="button" title="${s.detail}">
              <span class="step-main"><span class="step-swatch" style="background:${s.color}"></span><span class="step-text">${s.label}</span></span>
              <span class="badge ${done ? 'ok' : ''}">${done ? '✓' : '+'}</span>
            </button></li>`;
          }).join('')}
        </ul>
        <div class="action-row">
          <button class="btn primary" id="act3-next-wire" type="button">Place Next Wire</button>
          <button class="btn" id="act3-wire-all" type="button">Wire All</button>
          <button class="btn" id="act3-clear-wires" type="button">Clear</button>
        </div>
        <div class="action-row">
          <button class="btn danger" id="act3-test-5v" type="button">${state.act3BypassDivider ? 'Fix 3.3 V Divider' : 'Break It: 5 V → GPIO26!'}</button>
          <button class="btn" id="act3-test-pin" type="button">${state.act3ConflictPin ? 'Fix GPIO16' : 'Test Roommate Conflict'}</button>
        </div>
      </div>
    `;
  } else if (state.benchTab === 'fit') {
    const checks = currentSelfChecks?.checks || [];
    tabContent = `
      <div class="section-box">
        <div class="section-label">BENCHMARK.md Mechanical Checks (${currentSelfChecks?.passCount}/${currentSelfChecks?.total})</div>
        <div class="action-row">
          <button class="btn ${state.beamVariant === 'v3_post' ? 'primary' : 'danger'}" id="toggle-beam-variant" type="button">
            Beam: ${state.beamVariant === 'v3_post' ? 'v3 Post Stop (OK)' : 'v2 Wall Stop (Blinds Sonar!)'}
          </button>
          <button class="btn ${state.sensorFacing === 'inward' ? 'primary' : 'danger'}" id="toggle-sonar-dir" type="button">
            HC-SR04: ${state.sensorFacing === 'inward' ? 'Facing Ball' : 'Backwards!'}
          </button>
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>Vernier Servo Wall Slide</span><span>${state.wallSlideMm >= 0 ? '+' : ''}${state.wallSlideMm} mm</span></div>
          <input id="vernier-slider" type="range" min="-4" max="4" step="1" value="${state.wallSlideMm}" />
        </div>
        <ul class="step-list">
          ${checks.map((c) => `
            <li class="step-item ${c.pass ? 'done' : ''}" style="cursor:default;flex-direction:column;align-items:flex-start;gap:3px;">
              <div style="display:flex;justify-content:space-between;width:100%;align-items:center;">
                <strong>${c.label}</strong>
                <span class="badge ${c.pass ? 'ok' : 'fault'}">${c.pass ? 'PASS' : 'FAIL'}</span>
              </div>
              <span style="font-size:11.5px;color:var(--muted);">${c.detail}</span>
            </li>
          `).join('')}
        </ul>
      </div>
    `;
  } else {
    const bench = state.lastBenchmark;
    tabContent = `
      <div class="section-box">
        <div class="section-label">Live Oscilloscope &amp; Kalman PID</div>
        <canvas id="scope-canvas" class="scope-canvas" width="320" height="98"></canvas>
        <div class="action-row">
          <button class="btn ${sim.setpointMm === -35 ? 'primary' : ''}" data-sp="-35" type="button">−35 mm</button>
          <button class="btn ${sim.setpointMm === 0 ? 'primary' : ''}" data-sp="0" type="button">0 mm</button>
          <button class="btn ${sim.setpointMm === 22 ? 'primary' : ''}" data-sp="22" type="button">+22 mm</button>
          <button class="btn" id="nudge-ball-btn" type="button">Roll Ball</button>
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>Kp (Proportional)</span><span id="kp-val">${sim.kp.toFixed(4)}</span></div>
          <input id="kp-slider" type="range" min="0.0005" max="0.0055" step="0.0001" value="${sim.kp}" />
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>Ki (Integral)</span><span id="ki-val">${sim.ki.toFixed(5)}</span></div>
          <input id="ki-slider" type="range" min="0" max="0.0012" step="0.00005" value="${sim.ki}" />
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>Kd (Derivative)</span><span id="kd-val">${sim.kd.toFixed(4)}</span></div>
          <input id="kd-slider" type="range" min="0.0002" max="0.0040" step="0.0001" value="${sim.kd}" />
        </div>
        <div class="action-row">
          <button class="btn primary" id="run-bench-btn" type="button">Run 10-Seed Acceptance Test</button>
          <button class="btn" id="export-desk-btn" type="button">Export Twin JSON</button>
        </div>
        ${bench ? `
          <div class="status-banner ${bench.pass ? 'ok' : 'fault'}">
            ${bench.pass ? '★ PASSED' : '✕ FAILED'} ${bench.passedSeeds}/${bench.totalSeeds} seeds · mean ${bench.meanErrMm} mm · worst ${bench.worstErrMm} mm (spec ≤ ${bench.toleranceMm} mm)
          </div>
        ` : ''}
      </div>
    `;
  }

  body.innerHTML = `
    <div class="act-switch">
      <button class="sub-tab ${isAct0 ? 'active' : ''}" data-act-pick="act0" type="button">Act 0 · First LED</button>
      <button class="sub-tab ${!isAct0 ? 'active' : ''}" data-act-pick="act3" type="button">Act 3 · Ball &amp; Beam</button>
    </div>
    ${!isAct0 ? `
      <div class="sub-tabs">
        <button class="sub-tab ${state.benchTab === 'wire' ? 'active' : ''}" data-bench-tab="wire" type="button">1. Wire</button>
        <button class="sub-tab ${state.benchTab === 'fit' ? 'active' : ''}" data-bench-tab="fit" type="button">2. Fit Check</button>
        <button class="sub-tab ${state.benchTab === 'tune' ? 'active' : ''}" data-bench-tab="tune" type="button">3. PID &amp; Scope</button>
      </div>
    ` : ''}
    ${faultBanner}
    ${tabContent}
    <div class="meter-bar">
      <button class="ctrl-btn ${state.probeMode ? 'active' : ''}" id="probe-toggle-btn" type="button">
        ${state.probeMode ? 'Probe: ON' : 'Multimeter'}
      </button>
      <span id="meter-readout">${state.lastProbeReading}</span>
    </div>
  `;

  contextDock.innerHTML = `
    <span style="font-size:12px;font-weight:700;padding:0 4px;">Workbench Quick:</span>
    <button class="dock-chip ${state.probeMode ? 'active' : ''}" data-quick="probe" type="button">${state.probeMode ? 'Probing 3D Pins…' : 'Probe Voltage'}</button>
    <button class="dock-chip" data-quick="wire-all" type="button">Auto-Wire Act</button>
    <button class="dock-chip" data-quick="tune" type="button">Jump to PID Scope</button>
  `;

  bindWorkbenchEvents();
}

function renderBoardsUI(eyebrow, title, body, contextDock) {
  const def = BOARDS_CATALOG.find((b) => b.id === state.selectedBoardId) || BOARDS_CATALOG[0];
  eyebrow.textContent = `Board Explorer · ${def.difficulty} · ${def.logicV.toFixed(1)} V Logic`;
  title.textContent = def.name;

  const selPart = def.parts.find((p) => p.id === state.boardSelectedPartId);
  const quizHtml = state.boardQuizActive && state.boardQuizTarget
    ? `<div class="status-banner">🎯 <strong>Find the Part:</strong> Click <em>${state.boardQuizTarget.name}</em> on the 3D board! (Score: ${state.boardQuizScore})</div>`
    : '';
  const assembleHtml = state.boardAssembleActive
    ? `<div class="status-banner ok">🔧 <strong>Assemble Mode:</strong> Click any floating component on the 3D board (or in the list) to solder it home!</div>`
    : '';

  body.innerHTML = `
    <p style="margin:0;font-size:13px;">${def.tagline}</p>
    ${quizHtml}${assembleHtml}
    <div class="section-box">
      <div class="section-label">Specs &amp; Safety</div>
      <div style="font-size:12.5px;"><strong>MCU:</strong> ${def.mcu}</div>
      <div style="font-size:12.5px;"><strong>Power:</strong> ${def.power}</div>
      <div style="font-size:12.5px;color:var(--danger);"><strong>Watch out:</strong> ${def.watchOut}</div>
      <div style="font-size:12.5px;color:var(--ok);"><strong>In your fleet:</strong> ${def.loveSparkUse}</div>
    </div>
    <div class="action-row">
      <button class="btn ${state.boardQuizActive ? 'primary' : ''}" id="board-quiz-btn" type="button">Find the Part</button>
      <button class="btn ${state.boardAssembleActive ? 'primary' : ''}" id="board-assemble-btn" type="button">${state.boardAssembleActive ? 'Exit Assemble' : 'Assemble It'}</button>
      <button class="btn" id="board-open-bench" type="button">Open Workbench</button>
    </div>
    <div class="section-box">
      <div class="section-label">Clickable Board Components (${def.parts.length})</div>
      <ul class="step-list">
        ${def.parts.map((p) => `
          <li><button class="step-item ${selPart?.id === p.id ? 'done' : ''}" data-board-part="${p.id}" type="button">
            <span class="step-main"><span class="step-swatch" style="background:${p.color}"></span><span class="step-text">${p.name}</span></span>
            <span class="badge">${p.kind}</span>
          </button></li>
        `).join('')}
      </ul>
      ${selPart ? `<div class="status-banner" style="margin-top:4px;"><strong>${selPart.name}:</strong> ${selPart.role}</div>` : ''}
    </div>
  `;

  contextDock.innerHTML = BOARDS_CATALOG.map((b) => `
    <button class="dock-chip ${b.id === def.id ? 'active' : ''}" data-pick-board="${b.id}" type="button">${b.shortName}</button>
  `).join('');

  body.querySelector('#board-quiz-btn')?.addEventListener('click', () => {
    state.boardAssembleActive = false;
    activeBoardObj?.setAssembleMode(false);
    state.boardQuizActive = !state.boardQuizActive;
    if (state.boardQuizActive) {
      state.boardQuizTarget = def.parts[Math.floor(Math.random() * def.parts.length)];
    }
    audio.playClick(760);
    renderUI();
  });
  body.querySelector('#board-assemble-btn')?.addEventListener('click', () => {
    state.boardQuizActive = false;
    state.boardAssembleActive = !state.boardAssembleActive;
    activeBoardObj?.setAssembleMode(state.boardAssembleActive);
    audio.playClick(620);
    renderUI();
  });
  body.querySelector('#board-open-bench')?.addEventListener('click', () => setMode('workbench'));
  body.querySelectorAll('[data-board-part]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pid = btn.dataset.boardPart;
      handleBoardPartPick(pid);
    });
  });
  contextDock.querySelectorAll('[data-pick-board]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedBoardId = btn.dataset.pickBoard;
      mountSelectedBoard();
      audio.playClick(720);
      renderUI();
    });
  });
}

function renderRobotsUI(eyebrow, title, body, contextDock) {
  const def = ROBOT_FLEET_CATALOG.find((r) => r.id === state.selectedRobotId) || ROBOT_FLEET_CATALOG[0];
  eyebrow.textContent = `${def.act} · ${def.status} · ${def.massG} g PETG`;
  title.textContent = def.name;

  body.innerHTML = `
    <div class="section-box">
      <div class="section-label">Real Imported CAD Twin</div>
      <div style="font-size:12.5px;"><strong>Teaches:</strong> ${def.teaches}</div>
      <div style="font-size:12.5px;"><strong>Acceptance Spec:</strong> ${def.spec}</div>
      <div style="font-size:12px;color:var(--muted);"><strong>Parts:</strong> ${def.partsLabel}</div>
    </div>
    <div class="section-box">
      <div class="slider-row">
        <div class="slider-head"><span>Exploded CAD View</span><span>${Math.round(state.robotExplode * 100)}%</span></div>
        <input id="robot-explode-slider" type="range" min="0" max="1" step="0.02" value="${state.robotExplode}" />
      </div>
      <div class="action-row">
        ${def.id === 'p01_ball_beam' ? `<button class="btn primary" id="robot-play-p01" type="button">Wire &amp; Tune P01 Live</button>` : ''}
        <button class="btn" id="robot-reset-explode" type="button">Assemble Parts</button>
      </div>
    </div>
  `;

  contextDock.innerHTML = ROBOT_FLEET_CATALOG.map((r) => {
    const short = r.id === 'roommate' ? 'Roommate' : r.name.split('·')[0].trim();
    return `<button class="dock-chip ${r.id === def.id ? 'active' : ''}" data-pick-robot="${r.id}" type="button">${short}</button>`;
  }).join('');

  body.querySelector('#robot-explode-slider')?.addEventListener('input', (e) => {
    state.robotExplode = Number(e.target.value);
    activeRobotObj?.setExplode(state.robotExplode);
    const label = e.target.previousElementSibling?.lastElementChild;
    if (label) label.textContent = `${Math.round(state.robotExplode * 100)}%`;
  });
  body.querySelector('#robot-reset-explode')?.addEventListener('click', () => {
    state.robotExplode = 0;
    activeRobotObj?.setExplode(0);
    audio.playClick(640);
    renderUI();
  });
  body.querySelector('#robot-play-p01')?.addEventListener('click', () => {
    state.activeAct = 'act3';
    setMode('workbench');
  });
  contextDock.querySelectorAll('[data-pick-robot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedRobotId = btn.dataset.pickRobot;
      state.robotExplode = 0;
      mountSelectedRobot();
      audio.playClick(700);
      renderUI();
    });
  });
}

function renderCampaignUI(eyebrow, title, body, contextDock) {
  eyebrow.textContent = 'Merged Roadmap · Kapri + 8-Week Maker + Robot Lab';
  title.textContent = '8-Act Robotics Path';

  body.innerHTML = `
    <div class="section-box">
      <div class="section-label">From First LED to Two Robots Playing Catch</div>
      <ul class="step-list">
        ${CAMPAIGN_ACTS.map((act) => `
          <li>
            <button class="step-item ${act.playable ? 'done' : ''}" data-launch-act="${act.id}" type="button" style="flex-direction:column;align-items:flex-start;gap:4px;">
              <div style="display:flex;justify-content:space-between;width:100%;align-items:center;">
                <strong>${act.num} · ${act.title}</strong>
                <span class="badge ${act.playable ? 'ok' : ''}">${act.playable ? 'Play Now' : 'Roadmap'}</span>
              </div>
              <span style="font-size:12px;color:var(--muted);">${act.summary}</span>
            </button>
          </li>
        `).join('')}
      </ul>
    </div>
    <div class="creed-box">
      <div style="font-weight:700;font-size:13px;">${THE_CREED.header}</div>
      ${THE_CREED.lines.map((l) => `<div style="font-size:12.5px;">${l}</div>`).join('')}
      <div style="font-weight:700;font-size:13px;margin-top:4px;">${THE_CREED.seal}</div>
      <div style="font-size:11px;color:var(--muted);margin-top:2px;">${THE_CREED.credit}</div>
    </div>
  `;

  contextDock.innerHTML = `
    <button class="dock-chip active" data-launch-act="act0" type="button">Play Act 0 · First LED</button>
    <button class="dock-chip active" data-launch-act="act3" type="button">Play Act 3 · Ball &amp; Beam</button>
  `;

  const bindLaunch = (el) => {
    const id = el.dataset.launchAct;
    if (id === 'act0' || id === 'act3') {
      state.activeAct = id;
      setMode('workbench');
    } else {
      state.selectedRobotId = id === 'act2' ? 'roommate' : id === 'act4' ? 'p02_pan_tilt' : id === 'act6' ? 'p10_micro_quad' : id === 'act7' ? 'p09_duckling' : 'p07_arm';
      setMode('robots');
    }
  };
  body.querySelectorAll('[data-launch-act]').forEach((b) => b.addEventListener('click', () => bindLaunch(b)));
  contextDock.querySelectorAll('[data-launch-act]').forEach((b) => b.addEventListener('click', () => bindLaunch(b)));
}

function renderGrimoireUI(eyebrow, title, body, contextDock) {
  eyebrow.textContent = 'Coursekit Theory + Embodied Spatial AI';
  title.textContent = 'Workshop Grimoire';
  const units = state.grimoireData?.units || [];

  body.innerHTML = `
    <div class="section-box">
      <div class="section-label">Embodied Vision-to-Action (Gemini 4 Hydrogen Paradigm)</div>
      <p style="margin:0;font-size:12.5px;">
        Modern general-purpose robotics pairs a <strong>camera frame + plain-language goal</strong> with low-level closed-loop control (PID / IK / impedance). Your <strong>Act 4 Pan-Tilt / Lamp Robot</strong> (Camera Module 3) and <strong>Act 8 Catching Arms</strong> bridge directly from classical PID &amp; Jacobians to spatial visual servoing and MuJoCo sim-to-real.
      </p>
    </div>
    <div class="section-box">
      <div class="section-label">10 Core Robotics Units (lovespark-coursekit)</div>
      <ul class="step-list">
        ${units.map((u) => `
          <li class="step-item" style="cursor:default;flex-direction:column;align-items:flex-start;gap:4px;">
            <strong>${u.id.toUpperCase()} · ${u.title}</strong>
            <span style="font-size:11.5px;color:var(--muted);">${u.summary || u.motivation || ''}</span>
            ${u.key_concepts?.length ? `<span style="font-size:11px;color:var(--ok);">Key: ${u.key_concepts.slice(0, 3).join(' · ')}</span>` : ''}
          </li>
        `).join('')}
      </ul>
    </div>
  `;

  contextDock.innerHTML = `
    <button class="dock-chip" id="grim-to-bench" type="button">Return to Workbench</button>
    <button class="dock-chip" id="grim-to-robots" type="button">Inspect Real CAD Fleet</button>
  `;
  contextDock.querySelector('#grim-to-bench')?.addEventListener('click', () => setMode('workbench'));
  contextDock.querySelector('#grim-to-robots')?.addEventListener('click', () => setMode('robots'));
}

function renderRightToast() {
  const stack = document.getElementById('right-toast');
  if (!stack) return;
  if (state.mode !== 'workbench' || state.activeAct !== 'act3') {
    stack.innerHTML = `
      <div class="telemetry-pill">
        <strong>Sparky’s Atelier Tip</strong>
        <div style="margin-top:4px;color:var(--muted);font-size:12px;">
          ${state.mode === 'boards'
            ? 'Click any 3D component to inspect its role, or try Find the Part & Assemble It!'
            : state.mode === 'robots'
              ? 'Drag the Exploded CAD slider to inspect Joona’s real 3D-printed Robot Lab meshes.'
              : 'Click any glowing 3D pin ring to probe voltage or snap wires on the cutting mat.'}
        </div>
      </div>
    `;
    return;
  }

  const okWiring = currentCircuitRes?.ballbeam?.ready;
  const okFit = currentSelfChecks?.allPass;
  stack.innerHTML = `
    <div class="telemetry-pill">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <strong>P01 Live Telemetry</strong>
        <span class="badge ${okWiring && okFit ? 'ok' : 'fault'}">${okWiring && okFit ? 'ONLINE' : 'CHECK BENCH'}</span>
      </div>
      <div class="telemetry-grid">
        <div>Ball X: <span id="t-ballx" class="telemetry-val">${sim.ballX.toFixed(1)} mm</span></div>
        <div>Target: <span id="t-sp" class="telemetry-val">${sim.setpointMm.toFixed(0)} mm</span></div>
        <div>Sonar: <span id="t-sonar" class="telemetry-val">${sim.rawSonarDistMm.toFixed(1)} mm</span></div>
        <div>GPIO26: <span id="t-v26" class="telemetry-val">${currentCircuitRes?.ballbeam?.echoVoltage ?? '—'} V</span></div>
      </div>
    </div>
  `;
}

// ---- Event Bindings inside Workbench Panel ----
function bindWorkbenchEvents() {
  document.querySelectorAll('[data-act-pick]').forEach((b) => {
    b.addEventListener('click', () => {
      state.activeAct = b.dataset.actPick;
      audio.playClick(700);
      recomputeWorkbench();
      renderUI();
    });
  });

  document.querySelectorAll('[data-bench-tab]').forEach((b) => {
    b.addEventListener('click', () => {
      state.benchTab = b.dataset.benchTab;
      audio.playClick(680);
      if (state.benchTab === 'tune') glideCamera('front');
      else if (state.benchTab === 'wire') glideCamera('hero');
      renderUI();
    });
  });

  document.querySelectorAll('[data-act0-step]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.act0Step;
      if (state.placedAct0Steps.has(id)) state.placedAct0Steps.delete(id);
      else state.placedAct0Steps.add(id);
      audio.playClick(740);
      recomputeWorkbench();
      if (currentCircuitRes?.act0?.ready) { audio.playSuccess(); atelierRoom?.triggerCelebrate(); }
      else if (!currentCircuitRes?.ok) audio.playFault();
      renderUI();
    });
  });

  document.getElementById('act0-wire-all')?.addEventListener('click', () => {
    state.act0OmitResistor = false;
    state.act0ReversedLed = false;
    ACT0_LED_STEPS.forEach((s) => state.placedAct0Steps.add(s.id));
    recomputeWorkbench();
    audio.playSuccess();
    atelierRoom?.triggerCelebrate();
    renderUI();
  });
  document.getElementById('act0-toggle-nores')?.addEventListener('click', () => {
    state.act0OmitResistor = !state.act0OmitResistor;
    recomputeWorkbench();
    if (!currentCircuitRes?.ok) audio.playFault();
    renderUI();
  });
  document.getElementById('act0-toggle-rev')?.addEventListener('click', () => {
    state.act0ReversedLed = !state.act0ReversedLed;
    recomputeWorkbench();
    if (!currentCircuitRes?.ok) audio.playFault();
    renderUI();
  });

  document.querySelectorAll('[data-act3-step]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.act3Step;
      if (state.placedAct3Steps.has(id)) state.placedAct3Steps.delete(id);
      else {
        state.placedAct3Steps.add(id);
        const stepDef = BALLBEAM_WIRING_STEPS.find((x) => x.id === id);
        const targetPin = stepDef?.wire?.to || stepDef?.resistor?.between?.[1];
        if (targetPin && workbenchHw) {
          const wp = workbenchHw.getWorldPos(targetPin[0], targetPin[1]);
          if (wp) celHands.pointAt(wp, true);
        }
      }
      audio.playClick(760);
      recomputeWorkbench();
      if (currentCircuitRes?.ballbeam?.ready) { audio.playSuccess(); atelierRoom?.triggerCelebrate(); }
      renderUI();
    });
  });

  document.getElementById('act3-next-wire')?.addEventListener('click', () => {
    const next = BALLBEAM_WIRING_STEPS.find((s) => !state.placedAct3Steps.has(s.id));
    if (next) {
      state.placedAct3Steps.add(next.id);
      const targetPin = next.wire?.to || next.resistor?.between?.[1];
      if (targetPin && workbenchHw) {
        const wp = workbenchHw.getWorldPos(targetPin[0], targetPin[1]);
        if (wp) celHands.pointAt(wp, true);
      }
      audio.playClick(780);
      recomputeWorkbench();
      if (currentCircuitRes?.ballbeam?.ready) { audio.playSuccess(); atelierRoom?.triggerCelebrate(); }
      renderUI();
    }
  });
  document.getElementById('act3-wire-all')?.addEventListener('click', () => {
    state.act3BypassDivider = false;
    state.act3ConflictPin = false;
    BALLBEAM_WIRING_STEPS.forEach((s) => state.placedAct3Steps.add(s.id));
    recomputeWorkbench();
    audio.playSuccess();
    atelierRoom?.triggerCelebrate();
    renderUI();
  });
  document.getElementById('act3-clear-wires')?.addEventListener('click', () => {
    state.placedAct3Steps.clear();
    state.customWires = [];
    state.act3BypassDivider = false;
    state.act3ConflictPin = false;
    audio.playClick(520);
    recomputeWorkbench();
    renderUI();
  });
  document.getElementById('act3-test-5v')?.addEventListener('click', () => {
    state.act3BypassDivider = !state.act3BypassDivider;
    if (state.act3BypassDivider) {
      BALLBEAM_WIRING_STEPS.forEach((s) => state.placedAct3Steps.add(s.id));
    }
    recomputeWorkbench();
    if (!currentCircuitRes?.ok) audio.playFault(); else audio.playSuccess();
    renderUI();
  });
  document.getElementById('act3-test-pin')?.addEventListener('click', () => {
    state.act3ConflictPin = !state.act3ConflictPin;
    recomputeWorkbench();
    if (!currentCircuitRes?.ok) audio.playFault(); else audio.playSuccess();
    renderUI();
  });

  // Fit Check bindings
  document.getElementById('toggle-beam-variant')?.addEventListener('click', () => {
    state.beamVariant = state.beamVariant === 'v3_post' ? 'v2_wall' : 'v3_post';
    audio.playClick(660);
    recomputeWorkbench();
    renderUI();
  });
  document.getElementById('toggle-sonar-dir')?.addEventListener('click', () => {
    state.sensorFacing = state.sensorFacing === 'inward' ? 'outward' : 'inward';
    audio.playClick(660);
    recomputeWorkbench();
    renderUI();
  });
  document.getElementById('vernier-slider')?.addEventListener('input', (e) => {
    state.wallSlideMm = Number(e.target.value);
    recomputeWorkbench();
    renderUI();
  });

  // PID & Scope bindings
  document.querySelectorAll('[data-sp]').forEach((b) => {
    b.addEventListener('click', () => {
      sim.setpointMm = Number(b.dataset.sp);
      audio.playClick(720);
      renderUI();
    });
  });
  document.getElementById('nudge-ball-btn')?.addEventListener('click', () => {
    sim.ballX = -52;
    sim.ballV = 12;
    audio.playClick(540);
  });
  const bindGain = (id, key, valId, digits) => {
    document.getElementById(id)?.addEventListener('input', (e) => {
      sim[key] = Number(e.target.value);
      const out = document.getElementById(valId);
      if (out) out.textContent = sim[key].toFixed(digits);
    });
  };
  bindGain('kp-slider', 'kp', 'kp-val', 4);
  bindGain('ki-slider', 'ki', 'ki-val', 5);
  bindGain('kd-slider', 'kd', 'kd-val', 4);

  document.getElementById('run-bench-btn')?.addEventListener('click', () => {
    state.lastBenchmark = runAcceptanceBenchmark({
      kp: sim.kp,
      ki: sim.ki,
      kd: sim.kd,
      sensorFacing: state.sensorFacing,
      beamVariant: state.beamVariant,
      wallSlideMm: state.wallSlideMm,
    });
    if (state.lastBenchmark.pass) {
      audio.playSuccess();
      atelierRoom?.triggerCelebrate();
    } else {
      audio.playFault();
    }
    renderUI();
  });

  document.getElementById('export-desk-btn')?.addEventListener('click', () => {
    const payload = {
      exported_at: new Date().toISOString(),
      project: 'p01_ball_beam',
      beam_variant: state.beamVariant,
      sensor_facing: state.sensorFacing,
      vernier_wall_slide_mm: state.wallSlideMm,
      pid: { kp: sim.kp, ki: sim.ki, kd: sim.kd },
      wiring_steps_completed: [...state.placedAct3Steps],
      benchmark: state.lastBenchmark,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ballbeam-atelier-receipt.json';
    a.click();
    URL.revokeObjectURL(url);
    audio.playClick(820);
  });

  document.getElementById('probe-toggle-btn')?.addEventListener('click', () => {
    state.probeMode = !state.probeMode;
    audio.playClick(840);
    renderUI();
  });

  document.querySelectorAll('#context-dock [data-quick]').forEach((b) => {
    b.addEventListener('click', () => {
      const q = b.dataset.quick;
      if (q === 'probe') {
        state.probeMode = !state.probeMode;
        audio.playClick(820);
        renderUI();
      } else if (q === 'wire-all') {
        if (state.activeAct === 'act0') ACT0_LED_STEPS.forEach((s) => state.placedAct0Steps.add(s.id));
        else BALLBEAM_WIRING_STEPS.forEach((s) => state.placedAct3Steps.add(s.id));
        state.act3BypassDivider = false;
        state.act3ConflictPin = false;
        state.act0OmitResistor = false;
        state.act0ReversedLed = false;
        recomputeWorkbench();
        audio.playSuccess();
        atelierRoom?.triggerCelebrate();
        renderUI();
      } else if (q === 'tune') {
        state.activeAct = 'act3';
        state.benchTab = 'tune';
        recomputeWorkbench();
        glideCamera('front');
        renderUI();
      }
    });
  });
}

function handleBoardPartPick(partId) {
  if (!activeBoardObj) return;
  const entry = activeBoardObj.partEntries.find((e) => e.def.id === partId);
  if (!entry) return;
  const wp = new THREE.Vector3();
  entry.mesh.getWorldPosition(wp);
  celHands.pointAt(wp, true);

  if (state.boardAssembleActive) {
    const allDone = activeBoardObj.placePart(partId);
    audio.playClick(860);
    if (allDone) {
      state.boardAssembleActive = false;
      audio.playSuccess();
      atelierRoom?.triggerCelebrate();
    }
    state.boardSelectedPartId = partId;
    renderUI();
    return;
  }

  if (state.boardQuizActive && state.boardQuizTarget) {
    if (partId === state.boardQuizTarget.id) {
      state.boardQuizScore++;
      audio.playSuccess();
      atelierRoom?.triggerCelebrate();
      const others = activeBoardObj.boardDef.parts.filter((p) => p.id !== partId);
      state.boardQuizTarget = others[Math.floor(Math.random() * others.length)] || state.boardQuizTarget;
    } else {
      audio.playFault();
    }
    state.boardSelectedPartId = partId;
    activeBoardObj.highlightPart(partId);
    renderUI();
    return;
  }

  state.boardSelectedPartId = partId;
  activeBoardObj.highlightPart(partId);
  audio.playClick(740);
  renderUI();
}

// ---- 3D Raycasting for Pin Probing, Wiring, and Board Part Inspection ----
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDownPos = { x: 0, y: 0 };

canvas.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
});

canvas.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) return;
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  if (state.mode === 'boards' && activeBoardObj) {
    const hits = raycaster.intersectObjects(activeBoardObj.partEntries.map((x) => x.mesh), false);
    if (hits.length) {
      const part = hits[0].object.userData?.boardPart;
      if (part) handleBoardPartPick(part.id);
    }
    return;
  }

  if (state.mode === 'workbench' && workbenchHw) {
    const hits = raycaster.intersectObjects(workbenchHw.pinMarkers, false);
    if (hits.length) {
      const u = hits[0].object.userData;
      const wp = workbenchHw.getWorldPos(u.compId, u.pinName);
      if (wp) celHands.pointAt(wp, true);

      if (state.probeMode && currentCircuitRes) {
        const res = currentCircuitRes.probe([u.compId, u.pinName], ['tb', 'GND']);
        state.lastProbeReading =
          res.volts !== null
            ? `${u.label}: ${res.volts.toFixed(2)} V${res.continuity ? ' (GND BEEP)' : ''}`
            : `${u.label}: FLOATING (NC)`;
        audio.playProbeBeep();
        renderUI();
      } else {
        // Click pin to connect any unplaced step touching that pin!
        const steps = state.activeAct === 'act0' ? ACT0_LED_STEPS : BALLBEAM_WIRING_STEPS;
        const set = state.activeAct === 'act0' ? state.placedAct0Steps : state.placedAct3Steps;
        const match = steps.find(
          (s) =>
            !set.has(s.id) &&
            ((s.wire && ((s.wire.from[0] === u.compId && s.wire.from[1] === u.pinName) || (s.wire.to[0] === u.compId && s.wire.to[1] === u.pinName))) ||
              (s.resistor && s.resistor.between.some(([c, p]) => c === u.compId && p === u.pinName)))
        );
        if (match) {
          set.add(match.id);
          audio.playClick(820);
          recomputeWorkbench();
          if (currentCircuitRes?.ballbeam?.ready || currentCircuitRes?.act0?.ready) {
            audio.playSuccess();
            atelierRoom?.triggerCelebrate();
          }
          renderUI();
        } else {
          state.lastProbeReading = `Pin: ${u.label}`;
          audio.playClick(640);
          renderUI();
        }
      }
    }
  }
});

// ---- Global Top/Bottom Chrome Listeners ----
document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.playClick(700);
    setMode(btn.dataset.mode);
  });
});

document.getElementById('theme-select')?.addEventListener('change', (e) => {
  applyTheme(e.target.value);
  audio.playClick(640);
});

document.getElementById('font-select')?.addEventListener('change', (e) => {
  applyFont(e.target.value);
  audio.playClick(640);
});

document.getElementById('music-toggle')?.addEventListener('click', (e) => {
  const on = audio.toggleMusic();
  e.target.textContent = on ? 'Music: On' : 'Music: Off';
  e.target.setAttribute('aria-pressed', String(on));
  e.target.classList.toggle('active', on);
});

document.getElementById('collapse-panel-btn')?.addEventListener('click', (e) => {
  state.panelCollapsed = !state.panelCollapsed;
  const stage = document.getElementById('stage-row');
  const body = document.getElementById('card-body');
  stage?.classList.toggle('panel-collapsed', state.panelCollapsed);
  if (body) body.style.display = state.panelCollapsed ? 'none' : 'flex';
  e.target.textContent = state.panelCollapsed ? 'Show' : 'Hide';
  e.target.setAttribute('aria-expanded', String(!state.panelCollapsed));
});

document.querySelectorAll('#view-dock [data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.playClick(660);
    glideCamera(btn.dataset.cam);
  });
});

document.getElementById('orbit-toggle')?.addEventListener('click', (e) => {
  state.autoOrbit = !state.autoOrbit;
  controls.autoRotate = state.autoOrbit;
  controls.autoRotateSpeed = 1.2;
  e.target.classList.toggle('active', state.autoOrbit);
  e.target.setAttribute('aria-pressed', String(state.autoOrbit));
});

document.getElementById('hands-toggle')?.addEventListener('click', (e) => {
  state.handsVisible = !state.handsVisible;
  celHands.setVisible(state.handsVisible && (state.mode === 'workbench' || state.mode === 'boards'));
  e.target.textContent = state.handsVisible ? 'Cel Hands: On' : 'Cel Hands: Off';
  e.target.classList.toggle('active', state.handsVisible);
  e.target.setAttribute('aria-pressed', String(state.handsVisible));
});

const bpModal = document.getElementById('blueprint-modal');
document.getElementById('blueprint-btn')?.addEventListener('click', () => {
  const wrap = document.getElementById('blueprint-svg-wrap');
  if (wrap) wrap.innerHTML = renderBallBeamWireMapSvg(state.placedAct3Steps);
  bpModal?.classList.add('open');
  audio.playClick(760);
});
document.getElementById('close-blueprint')?.addEventListener('click', () => {
  bpModal?.classList.remove('open');
});
bpModal?.addEventListener('click', (e) => {
  if (e.target === bpModal) bpModal.classList.remove('open');
});

// ---- Resize Handler ----
function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
window.addEventListener('resize', onResize);
onResize();

// ---- Boot Sequence: Load Real Imported Twins & Start 60 FPS Loop ----
async function boot() {
  applyTheme(state.theme);
  applyFont(state.font);

  const [twinRes, propsRes, fleetRes, grimoireRes] = await Promise.all([
    fetch('./public/assets/twins/ballbeam.json').then((r) => r.json()),
    fetch('./public/assets/models/atelier_props.json').then((r) => r.json()),
    fetch('./public/assets/models/robot_fleet.json').then((r) => r.json()),
    fetch('./public/assets/grimoire.json').then((r) => r.json()).catch(() => ({ units: [] })),
  ]);

  state.twinData = twinRes;
  state.propsData = propsRes;
  state.fleetData = fleetRes;
  state.grimoireData = grimoireRes;

  atelierRoom = buildAtelierRoom(scene, state.propsData);
  applyTheme(state.theme);

  workbenchHw = buildWorkbenchHardware();
  workbenchStage.add(workbenchHw.group);

  ballBeamTwin = buildBallBeamTwin(state.twinData, workbenchHw.registerPin);
  workbenchStage.add(ballBeamTwin.root);

  recomputeWorkbench();
  setMode('workbench');

  // Expose debug handle for automated headless Chromium QA verification
  window.__ATELIER__ = {
    state,
    sim,
    setMode,
    applyTheme,
    applyFont,
    glideCamera,
    recomputeWorkbench,
    renderUI,
  };

  let last = performance.now();
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;

    // Smooth camera preset glide
    if (camAnim) {
      camAnim.t += dt / camAnim.dur;
      const k = Math.min(1, camAnim.t);
      const ease = 1 - Math.pow(1 - k, 3);
      camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
      controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
      if (k >= 1) camAnim = null;
    }
    controls.update();

    // Update Ball & Beam live physics!
    if (ballBeamTwin && workbenchStage.visible && state.activeAct === 'act3') {
      sim.step(dt, state.autoPid, state.manualTilt);
      ballBeamTwin.applySimState(sim);
      ballHistory.push(sim.ballX);
      if (ballHistory.length > 140) ballHistory.shift();

      const scope = document.getElementById('scope-canvas');
      if (scope) drawOscilloscope(scope, sim, ballHistory);
      const bx = document.getElementById('t-ballx');
      if (bx) bx.textContent = `${sim.ballX.toFixed(1)} mm`;
      const sn = document.getElementById('t-sonar');
      if (sn) sn.textContent = `${sim.rawSonarDistMm.toFixed(1)} mm`;
    }

    if (activeBoardObj && boardStage.visible) activeBoardObj.update(dt);
    atelierRoom?.update(t, camera, reducedMotionQuery.matches);
    celHands.update(dt, t);

    renderer.render(scene, camera);
  }
  requestAnimationFrame(tick);
}

boot().catch((err) => {
  console.error('LoveSpark Robotics Atelier boot failed:', err);
  const body = document.getElementById('card-body');
  if (body) body.innerHTML = `<div class="status-banner fault">Boot error: ${err.message}</div>`;
});
