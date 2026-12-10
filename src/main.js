/**
 * LoveSpark Robotics Atelier v1.0.0 — Ship-Ready Main Controller & 3D Loop.
 *
 * Connects:
 * - Sunlit Studio Ghibli x Bandai Namco 3D Atelier (atelierRoom.js)
 * - ALL 9 Playable Acts (Act 0 First LED -> Act 8 Two Robots Playing Catch!)
 * - 9 Interactive 3D Circuit Boards with Anti-Overlap 3D Labels, Find-the-Part & Assemble-It
 * - All 11 Real Imported Robot Lab CAD Twins with Exploded View Slider
 * - Live Multimeter, Live Oscilloscopes (PID + MOSFET Flyback + Vision Reticle), LCD Wire Maps
 * - Atelier Craft Stamp Book (localStorage + SparkyBridge JSON Export) & Keyboard Accessibility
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
  buildBambuBuildPreview,
} from './scene/ballbeamTwin.js';
import {
  buildAct1Twin,
  buildAct2Twin,
  buildAct4Twin,
  buildAct5Twin,
  buildAct6Twin,
  buildAct7Twin,
  buildAct8Twin,
} from './scene/actTwins.js';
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
  evaluateAct1Beacon,
  evaluateRoommate,
  ROOMMATE_WIRING_STEPS,
  evaluateLampCircuit,
  LAMP_WIRING_STEPS,
  PanTiltTrackerSim,
  BalancerLqrSim,
  evaluateDroneMosfet,
  ThrustSeesawSim,
  MushroomWalkerSim,
  TwinCatchSim,
} from './sim/acts_engine.js';
import {
  renderBallBeamWireMapSvg,
  renderRoommateWireMapSvg,
  drawOscilloscope,
  drawMosfetScope,
  drawVisionReticle,
} from './ui/blueprints.js';
import { AtelierAudio } from './audio/atelierAudio.js';

// ---- Camera Choreography Presets (Z-up mm) ----
const CAMERA_PRESETS = {
  hero:   { pos: [26, -395, 198], target: [8, 45, 62] },
  top:    { pos: [12, -32, 315],  target: [12, -16, 8] },
  front:  { pos: [16, -265, 102], target: [12, 32, 62] },
  shelf:  { pos: [35, -255, 195], target: [-155, 240, 175] },
  board:  { pos: [0, -210, 170],  target: [0, 8, 22] },
  bottom: { pos: [0, -180, -120], target: [0, 0, 8] },
  robot:  { pos: [145, -245, 165], target: [0, 15, 56] },
  arena:  { pos: [0, -345, 175],  target: [0, 26, 72] },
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

  // Craft Stamp Book (persisted locally!)
  completedActs: new Set(prefs.completedActs || []),
  masteredBoards: new Set(prefs.masteredBoards || []),

  // Workbench Active Act (act0 .. act8 — ALL 9 PLAYABLE!)
  activeAct: 'act3',
  benchTab: 'wire', // Act 3 tabs: 'wire' | 'fit' | 'tune'

  // Act 0 state
  placedAct0Steps: new Set(['act0_r']),
  act0ReversedLed: false,
  act0OmitResistor: false,

  // Act 1 state (RGB FSM Beacon)
  act1: {
    resistorR: 220,
    resistorG: 220,
    resistorB: 220,
    hasPullup: true,
    buttonPressed: false,
    motionDetected: false,
    sensorFault: false,
    pwmR: 0.95,
    pwmG: 0.35,
    pwmB: 0.65,
  },

  // Act 2 state (Roommate 16x2 LCD + PIR + DHT11)
  act2: {
    placedSteps: new Set(['rm_pwr', 'rm_bl', 'rm_pot', 'rm_ctrl', 'rm_data']),
    omitBacklightResistor: false,
    contrastPct: 55,
    pirTriggered: false,
    tempC: 22.4,
    humidityPct: 44,
    greeting: 'HELLO JOONA :)',
  },

  // Act 3 state (Ball & Beam P01)
  placedAct3Steps: new Set(BALLBEAM_WIRING_STEPS.slice(0, 6).map((s) => s.id)),
  act3BypassDivider: false,
  act3ConflictPin: false,
  probeMode: false,
  lastProbeReading: 'Click Multimeter + any 3D pin',
  sensorFacing: 'inward',
  beamVariant: 'v3_post',
  wallSlideMm: 0,
  autoPid: true,
  manualTilt: 0,
  lastBenchmark: null,

  // Act 4 state (Listening Lamp / P02 Pan-Tilt)
  act4: {
    placedSteps: new Set(['lp_i2c', 'lp_psu', 'lp_cap', 'lp_cam']), // missing Common GND by default to teach the classic bug!
  },

  // Act 6 state (Kipinä MOSFET + Thrust Seesaw)
  act6: {
    hasGateResistor: true,
    hasPulldown10k: true,
    hasFlybackDiode: true,
    hasBulkCap1000uF: true,
    propsOffBench: true,
  },

  // Board Explorer state
  selectedBoardId: 'pi5',
  boardSelectedPartId: null,
  boardShowLabels: true,
  boardQuizActive: false,
  boardQuizTarget: null,
  boardQuizScore: 0,
  boardAssembleActive: false,

  // Robot Fleet + Bambu A1 Print Lab state
  robotCollection: 'bambu', // 'bambu' (5 MuJoCo-verified printable builds) | 'fleet' (11 Robot Lab twins)
  selectedBambuId: 'lamp_robot',
  selectedRobotId: 'p01_ball_beam',
  robotExplode: 0,

  // Loaded data
  twinData: null,
  propsData: {},
  fleetData: {},
  bambuData: { builds: [] },
  grimoireData: { units: [] },
};

// Physics simulation instances
const ballSim = new BallBeamSim({ seed: 1 });
const ballHistory = [];
const panTiltSim = new PanTiltTrackerSim();
const balancerSim = new BalancerLqrSim();
const seesawSim = new ThrustSeesawSim();
const walkerSim = new MushroomWalkerSim();
const catchSim = new TwinCatchSim();

function earnActStamp(actId) {
  if (!state.completedActs.has(actId)) {
    state.completedActs.add(actId);
    savePrefs({ completedActs: [...state.completedActs] });
    updateStampPill();
    audio.playSuccess();
    atelierRoom?.triggerCelebrate();
  }
}

function updateStampPill() {
  const pill = document.getElementById('stamp-pill');
  if (pill) pill.textContent = `${state.completedActs.size}/9 Acts`;
}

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
controls.maxPolarAngle = Math.PI * 0.485;
controls.minDistance = 85;
controls.maxDistance = 680;
controls.update();

let camAnim = null;
function glideCamera(presetKey) {
  const p = CAMERA_PRESETS[presetKey] || CAMERA_PRESETS.hero;
  camAnim = {
    startPos: camera.position.clone(),
    endPos: new THREE.Vector3(...p.pos),
    startTarget: controls.target.clone(),
    endTarget: new THREE.Vector3(...p.target),
    t: 0,
    dur: 0.62,
  };
  document.querySelectorAll('#view-dock [data-cam]').forEach((b) => {
    b.classList.toggle('active', b.dataset.cam === presetKey);
  });
}

// Scene stage groups
let atelierRoom = null;
const workbenchStage = new THREE.Group();
const boardStage = new THREE.Group();
const robotStage = new THREE.Group();
scene.add(workbenchStage, boardStage, robotStage);

const celHands = buildCelHands();
scene.add(celHands.group);

let workbenchHw = null;
let ballBeamTwin = null;
const actTwins = {}; // act1, act2, act4, act5, act6, act7, act8
let activeBoardObj = null;
let activeRobotObj = null;
let currentCircuitRes = null;
let currentSelfChecks = null;

// ---- Apply Theme & Font ----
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

// ---- Sync Active Act Hardware Visibility & Electrical Solver ----
function recomputeWorkbench() {
  if (!workbenchHw) return;
  const act = state.activeAct;

  // Toggle breadboard visibility cleanly (Acts 0, 1, 2, 3 show breadboard; Acts 4–8 give center mat to hero robot!)
  workbenchHw.group.visible = act === 'act0' || act === 'act1' || act === 'act2' || act === 'act3';
  workbenchHw.setAct0LedVisible(act === 'act0');

  if (ballBeamTwin) ballBeamTwin.root.visible = act === 'act3';
  for (const [k, tw] of Object.entries(actTwins)) {
    tw.root.visible = act === k;
  }

  if (act === 'act0') {
    const wires = [];
    const resistors = [];
    for (const s of ACT0_LED_STEPS) {
      if (!state.placedAct0Steps.has(s.id)) continue;
      if (s.type === 'wire') wires.push(s.wire);
      if (s.type === 'resistor' && !state.act0OmitResistor) resistors.push(s.resistor);
    }
    if (state.act0OmitResistor) {
      wires.push({ id: 'bypass_r', from: ['bb', 'e20'], to: ['bb', 'e24'], color: '#d64545' });
    }
    const led = state.act0ReversedLed
      ? { id: 'led1', label: 'Sakura LED', anode: ['bb', 'c26'], cathode: ['bb', 'c24'], vf: 2.0 }
      : { id: 'led1', label: 'Sakura LED', anode: ['bb', 'c24'], cathode: ['bb', 'c26'], vf: 2.0 };

    currentCircuitRes = evaluateCircuit({ wires, resistors, leds: [led], mode: 'act0_led' });
    currentSelfChecks = null;
    workbenchHw.rebuildWiresAndResistors(wires, resistors);
    const ledState = currentCircuitRes.act0.leds[0];
    workbenchHw.setAct0LedState(Boolean(ledState?.lit), !currentCircuitRes.ok);
    if (currentCircuitRes.act0.ready) earnActStamp('act0');
  } else if (act === 'act3') {
    const wires = [];
    const resistors = [];
    for (const s of BALLBEAM_WIRING_STEPS) {
      if (!state.placedAct3Steps.has(s.id)) continue;
      if (state.act3BypassDivider && (s.id === 'step_r1' || s.id === 'step_r2' || s.id === 'step_w3' || s.id === 'step_w5')) continue;
      if (s.type === 'wire') {
        const w = { ...s.wire };
        if (state.act3ConflictPin && s.id === 'step_w4') w.to = ['tb', 'GPIO25'];
        wires.push(w);
      }
      if (s.type === 'resistor') resistors.push(s.resistor);
    }
    if (state.act3BypassDivider) {
      wires.push({ id: 'direct_5v_echo', from: ['sonar', 'ECHO'], to: ['tb', 'GPIO26'], color: '#ff3b30' });
    }
    currentCircuitRes = evaluateCircuit({ wires, resistors, checkRoommatePins: true, mode: 'ballbeam' });
    currentSelfChecks = runTwinSelfChecks({
      sensorFacing: state.sensorFacing,
      beamVariant: state.beamVariant,
      wallSlideMm: state.wallSlideMm,
      circuitResult: currentCircuitRes,
    });
    ballSim.sensorFacing = state.sensorFacing;
    ballSim.beamVariant = state.beamVariant;
    ballSim.wallSlideMm = state.wallSlideMm;
    ballSim.powered = Boolean(currentCircuitRes.ballbeam?.ready);
    workbenchHw.rebuildWiresAndResistors(wires, resistors);
  } else {
    // Clear breadboard jumper overlay on Acts 1/2 where the hero twin drives the state cleanly
    workbenchHw.rebuildWiresAndResistors([], []);
    currentCircuitRes = null;
    currentSelfChecks = null;
  }
}

// ---- Board Explorer & Robot Fleet Mounting ----
function mountSelectedBoard() {
  while (boardStage.children.length) boardStage.remove(boardStage.children[0]);
  const def = BOARDS_CATALOG.find((b) => b.id === state.selectedBoardId) || BOARDS_CATALOG[0];
  activeBoardObj = buildInteractiveBoard(def);
  boardStage.add(activeBoardObj.group);
  state.boardSelectedPartId = null;
  state.boardQuizActive = false;
  state.boardAssembleActive = false;
}

function mountSelectedRobot() {
  while (robotStage.children.length) robotStage.remove(robotStage.children[0]);
  const builds = state.bambuData?.builds || [];
  if (state.robotCollection === 'bambu' && builds.length) {
    const bdef = builds.find((b) => b.id === state.selectedBambuId) || builds[0];
    state.selectedBambuId = bdef.id;
    activeRobotObj = buildBambuBuildPreview(bdef, state.fleetData, state.propsData);
    robotStage.add(activeRobotObj.group);
    activeRobotObj.setExplode(state.robotExplode);
    return;
  }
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

function selectAct(actId) {
  state.activeAct = actId;
  recomputeWorkbench();
  if (actId === 'act4' || actId === 'act5' || actId === 'act6' || actId === 'act7' || actId === 'act8') {
    glideCamera('arena');
  } else {
    glideCamera('hero');
  }
  celHands.setVisible(state.handsVisible && (state.mode === 'boards' || (state.mode === 'workbench' && (actId === 'act0' || actId === 'act3'))));
  renderUI();
}

function setMode(nextMode) {
  state.mode = nextMode;
  document.querySelectorAll('.mode-btn').forEach((b) => {
    b.setAttribute('aria-selected', b.dataset.mode === nextMode ? 'true' : 'false');
  });

  workbenchStage.visible = nextMode === 'workbench' || nextMode === 'campaign' || nextMode === 'grimoire';
  boardStage.visible = nextMode === 'boards';
  robotStage.visible = nextMode === 'robots';
  celHands.setVisible(
    state.handsVisible &&
      (nextMode === 'boards' || (nextMode === 'workbench' && (state.activeAct === 'act0' || state.activeAct === 'act3')))
  );

  const labelsLayer = document.getElementById('board-labels-layer');
  if (labelsLayer && nextMode !== 'boards') labelsLayer.innerHTML = '';

  if (nextMode === 'boards') {
    if (!activeBoardObj || activeBoardObj.boardDef.id !== state.selectedBoardId) mountSelectedBoard();
    glideCamera('board');
  } else if (nextMode === 'robots') {
    mountSelectedRobot();
    glideCamera('robot');
  } else {
    recomputeWorkbench();
    glideCamera(state.activeAct === 'act0' || state.activeAct === 'act1' || state.activeAct === 'act2' || state.activeAct === 'act3' ? 'hero' : 'arena');
  }
  renderUI();
}

// ---- UI Renderer ----
function renderUI() {
  const eyebrow = document.getElementById('card-eyebrow');
  const title = document.getElementById('card-title');
  const body = document.getElementById('card-body');
  const contextDock = document.getElementById('context-dock');
  updateStampPill();

  if (state.mode === 'workbench') renderWorkbenchUI(eyebrow, title, body, contextDock);
  else if (state.mode === 'boards') renderBoardsUI(eyebrow, title, body, contextDock);
  else if (state.mode === 'robots') renderRobotsUI(eyebrow, title, body, contextDock);
  else if (state.mode === 'campaign') renderCampaignUI(eyebrow, title, body, contextDock);
  else renderGrimoireUI(eyebrow, title, body, contextDock);
  renderRightToast();
}

function renderWorkbenchUI(eyebrow, title, body, contextDock) {
  const actMeta = CAMPAIGN_ACTS.find((a) => a.id === state.activeAct) || CAMPAIGN_ACTS[3];
  const stamped = state.completedActs.has(actMeta.id);
  eyebrow.textContent = `${actMeta.num} · ${stamped ? '★ Craft Stamp Earned' : 'Interactive Lab'}`;
  title.textContent = actMeta.title;

  const actSelectorHtml = `
    <label class="sr-only" for="act-select">Select Active Robotics Act</label>
    <select id="act-select" class="act-select" aria-label="Select Active Robotics Act">
      ${CAMPAIGN_ACTS.map((a) => `
        <option value="${a.id}" ${a.id === state.activeAct ? 'selected' : ''}>
          ${state.completedActs.has(a.id) ? '★ ' : ''}${a.num} — ${a.title}
        </option>
      `).join('')}
    </select>
  `;

  let innerHtml = '';
  if (state.activeAct === 'act0') innerHtml = buildAct0Html();
  else if (state.activeAct === 'act1') innerHtml = buildAct1Html();
  else if (state.activeAct === 'act2') innerHtml = buildAct2Html();
  else if (state.activeAct === 'act3') innerHtml = buildAct3Html();
  else if (state.activeAct === 'act4') innerHtml = buildAct4Html();
  else if (state.activeAct === 'act5') innerHtml = buildAct5Html();
  else if (state.activeAct === 'act6') innerHtml = buildAct6Html();
  else if (state.activeAct === 'act7') innerHtml = buildAct7Html();
  else innerHtml = buildAct8Html();

  const meterHtml = (state.activeAct === 'act0' || state.activeAct === 'act3')
    ? `<div class="meter-bar">
         <button class="ctrl-btn ${state.probeMode ? 'active' : ''}" id="probe-toggle-btn" type="button">
           ${state.probeMode ? 'Probe: ON' : 'Multimeter'}
         </button>
         <span id="meter-readout">${state.lastProbeReading}</span>
       </div>`
    : '';

  body.innerHTML = `${actSelectorHtml}${innerHtml}${meterHtml}`;

  // Bottom quick dock switches smoothly across all 9 playable acts!
  contextDock.innerHTML = CAMPAIGN_ACTS.map((a) => `
    <button class="dock-chip ${a.id === state.activeAct ? 'active' : ''}" data-quick-act="${a.id}" type="button">
      ${state.completedActs.has(a.id) ? '★ ' : ''}${a.num}
    </button>
  `).join('');

  body.querySelector('#act-select')?.addEventListener('change', (e) => {
    audio.playClick(700);
    selectAct(e.target.value);
  });
  contextDock.querySelectorAll('[data-quick-act]').forEach((b) => {
    b.addEventListener('click', () => {
      audio.playClick(700);
      selectAct(b.dataset.quickAct);
    });
  });

  bindWorkbenchEvents();
}

function buildAct0Html() {
  const res = currentCircuitRes;
  const banner = res && !res.ok
    ? `<div class="status-banner fault" role="alert">⚡ ${res.faults[0].message}</div>`
    : res?.act0.ready
      ? `<div class="status-banner ok">★ Act 0 Mastered! LED lit safely at ${res.act0.leds[0].currentMa} mA (≤ 20 mA).</div>`
      : `<div class="status-banner">Wire the 220 Ω resistor, 3.3 V supply, and GND rail to light the Sakura LED safely.</div>`;
  return `
    ${banner}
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
        <button class="btn danger" id="act0-toggle-nores" type="button">${state.act0OmitResistor ? 'Restore 220 Ω' : 'Break It: 0 Ω!'}</button>
        <button class="btn" id="act0-toggle-rev" type="button">${state.act0ReversedLed ? 'Flip LED Right' : 'Flip LED'}</button>
      </div>
    </div>
  `;
}

function buildAct1Html() {
  const a1 = state.act1;
  const res = evaluateAct1Beacon(a1);
  if (res.ready) earnActStamp('act1');
  return `
    <div class="status-banner ${res.ok ? (res.ready ? 'ok' : '') : 'fault'}" role="alert">
      ${!res.ok
        ? `⚡ ${res.faults[0].message}`
        : `FSM State: <strong>${res.fsmState.toUpperCase()}</strong> · R ${res.currentsMa.R}mA · G ${res.currentsMa.G}mA · B ${res.currentsMa.B}mA${res.ready ? ' — ★ Active!' : ' (Press Button + Motion to arm & activate!)'}`}
    </div>
    <div class="section-box">
      <div class="section-label">Sensor Sandbox Inputs (FSM)</div>
      <div class="action-row">
        <button class="btn ${a1.buttonPressed ? 'primary' : ''}" id="a1-btn" type="button">Button: ${a1.buttonPressed ? 'PRESSED' : 'Idle'}</button>
        <button class="btn ${a1.motionDetected ? 'primary' : ''}" id="a1-pir" type="button">PIR Motion: ${a1.motionDetected ? 'DETECTED' : 'Clear'}</button>
      </div>
      <div class="action-row">
        <button class="btn ${a1.resistorR > 0 ? '' : 'danger'}" id="a1-res" type="button">Red Resistor: ${a1.resistorR} Ω</button>
        <button class="btn ${a1.hasPullup ? '' : 'danger'}" id="a1-pull" type="button">Pull-Up: ${a1.hasPullup ? '10 kΩ OK' : 'FLOATING!'}</button>
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>PWM Red / Sakura Mix</span><span>${Math.round(a1.pwmR * 100)}%</span></div>
        <input id="a1-pwmr" type="range" min="0" max="1" step="0.05" value="${a1.pwmR}" />
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>PWM Blue / Violet Mix</span><span>${Math.round(a1.pwmB * 100)}%</span></div>
        <input id="a1-pwmb" type="range" min="0" max="1" step="0.05" value="${a1.pwmB}" />
      </div>
    </div>
  `;
}

function buildAct2Html() {
  const a2 = state.act2;
  const res = evaluateRoommate(a2);
  if (res.ready) earnActStamp('act2');
  return `
    <div class="status-banner ${!res.ok ? 'fault' : res.ready ? 'ok' : ''}" role="alert">
      ${!res.ok
        ? `⚡ ${res.faults[0].message}`
        : res.ready
          ? `★ Roommate Online! 16×2 LCD live on Pi 5 saved pins (RS 25 · E 24 · D4–7).`
          : 'Complete wiring + adjust contrast pot (25–82%) to wake Roommate.'}
    </div>
    <div class="section-box">
      <div class="section-label">Roommate Wiring (${a2.placedSteps.size}/${ROOMMATE_WIRING_STEPS.length})</div>
      <ul class="step-list">
        ${ROOMMATE_WIRING_STEPS.map((s) => {
          const done = a2.placedSteps.has(s.id);
          return `<li><button class="step-item ${done ? 'done' : ''}" data-rm-step="${s.id}" type="button">
            <span class="step-main"><span class="step-swatch" style="background:${s.color}"></span><span class="step-text">${s.label}</span></span>
            <span class="badge ${done ? 'ok' : ''}">${done ? '✓' : '+'}</span>
          </button></li>`;
        }).join('')}
      </ul>
      <div class="action-row">
        <button class="btn primary" id="a2-wire-all" type="button">Wire All</button>
        <button class="btn danger" id="a2-no-res" type="button">${a2.omitBacklightResistor ? 'Restore 220 Ω' : 'Break: No 220 Ω Backlight'}</button>
      </div>
    </div>
    <div class="section-box">
      <div class="section-label">Live 16×2 LCD &amp; Sensors</div>
      <input id="a2-greeting" class="text-input" maxlength="16" value="${a2.greeting}" aria-label="Roommate LCD greeting" />
      <div class="slider-row">
        <div class="slider-head"><span>Contrast Pot (Pin 3 V0)</span><span>${a2.contrastPct}%</span></div>
        <input id="a2-pot" type="range" min="0" max="100" step="1" value="${a2.contrastPct}" />
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>DHT11 Room Temp</span><span>${a2.tempC.toFixed(1)} °C</span></div>
        <input id="a2-temp" type="range" min="15" max="34" step="0.5" value="${a2.tempC}" />
      </div>
      <div class="action-row">
        <button class="btn ${a2.pirTriggered ? 'primary' : ''}" id="a2-pir" type="button">Wave at PIR: ${a2.pirTriggered ? 'TRIGGERED!' : 'Quiet'}</button>
      </div>
    </div>
  `;
}

function buildAct3Html() {
  const res = currentCircuitRes;
  const faultBanner = res && !res.ok
    ? `<div class="status-banner fault" role="alert">⚡ ${res.faults[0].message}</div>`
    : res?.ballbeam.ready
      ? `<div class="status-banner ok">✓ Safe 3.33 V divider + TRIG GPIO16 + PWM GPIO18 wired!</div>`
      : `<div class="status-banner">Complete the breadboard steps (or click glowing 3D pins) to power P01.</div>`;

  let tabContent = '';
  if (state.benchTab === 'wire') {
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
            Beam: ${state.beamVariant === 'v3_post' ? 'v3 Post Stop (OK)' : 'v2 Wall Stop (Blinds!)'}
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
          <button class="btn ${ballSim.setpointMm === -35 ? 'primary' : ''}" data-sp="-35" type="button">−35 mm</button>
          <button class="btn ${ballSim.setpointMm === 0 ? 'primary' : ''}" data-sp="0" type="button">0 mm</button>
          <button class="btn ${ballSim.setpointMm === 22 ? 'primary' : ''}" data-sp="22" type="button">+22 mm</button>
          <button class="btn" id="nudge-ball-btn" type="button">Roll Ball</button>
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>Kp (Proportional)</span><span id="kp-val">${ballSim.kp.toFixed(4)}</span></div>
          <input id="kp-slider" type="range" min="0.0005" max="0.0055" step="0.0001" value="${ballSim.kp}" />
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>Ki (Integral)</span><span id="ki-val">${ballSim.ki.toFixed(5)}</span></div>
          <input id="ki-slider" type="range" min="0" max="0.0012" step="0.00005" value="${ballSim.ki}" />
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>Kd (Derivative)</span><span id="kd-val">${ballSim.kd.toFixed(4)}</span></div>
          <input id="kd-slider" type="range" min="0.0002" max="0.0040" step="0.0001" value="${ballSim.kd}" />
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

  return `
    <div class="sub-tabs">
      <button class="sub-tab ${state.benchTab === 'wire' ? 'active' : ''}" data-bench-tab="wire" type="button">1. Wire</button>
      <button class="sub-tab ${state.benchTab === 'fit' ? 'active' : ''}" data-bench-tab="fit" type="button">2. Fit Check</button>
      <button class="sub-tab ${state.benchTab === 'tune' ? 'active' : ''}" data-bench-tab="tune" type="button">3. PID &amp; Scope</button>
    </div>
    ${faultBanner}
    ${tabContent}
  `;
}

function buildAct4Html() {
  const res = evaluateLampCircuit(state.act4);
  if (res.ready && panTiltSim.rmsDeg <= 0.8) earnActStamp('act4');
  return `
    <div class="status-banner ${!res.ok ? 'fault' : res.ready ? 'ok' : ''}" role="alert">
      ${!res.ok
        ? `⚡ ${res.faults[0].message}`
        : res.ready
          ? `★ Lamp Robot Pan-Tilt Online! Tracking at ${panTiltSim.rmsDeg}° RMS (spec ≤ 0.56° static).`
          : 'Wire PCA9685 + 5 V 10 A Brick + Common GND + 1000 µF Cap.'}
    </div>
    <div class="section-box">
      <div class="section-label">Camera Module 3 Visual Servoing</div>
      <canvas id="vision-canvas" class="scope-canvas" width="320" height="92"></canvas>
      <div class="slider-row">
        <div class="slider-head"><span>Tracker Gain</span><span id="a4-gain-val">${panTiltSim.gain.toFixed(1)}</span></div>
        <input id="a4-gain" type="range" min="1.5" max="14" step="0.5" value="${panTiltSim.gain}" />
      </div>
      <div class="action-row">
        <button class="btn primary" id="a4-wire-all" type="button">Wire Common GND + All</button>
        <button class="btn" id="a4-orbit-ball" type="button">Target: ${panTiltSim.autoOrbitTarget ? 'Orbiting' : 'Locked'}</button>
      </div>
    </div>
    <div class="section-box">
      <div class="section-label">PCA9685 Power &amp; I2C Steps</div>
      <ul class="step-list">
        ${LAMP_WIRING_STEPS.map((s) => {
          const done = state.act4.placedSteps.has(s.id);
          return `<li><button class="step-item ${done ? 'done' : ''}" data-lp-step="${s.id}" type="button">
            <span class="step-main"><span class="step-swatch" style="background:${s.color}"></span><span class="step-text">${s.label}</span></span>
            <span class="badge ${done ? 'ok' : ''}">${done ? '✓' : '+'}</span>
          </button></li>`;
        }).join('')}
      </ul>
    </div>
  `;
}

function buildAct5Html() {
  if (!balancerSim.fallen && balancerSim.uprightSec >= 6) earnActStamp('act5');
  return `
    <div class="status-banner ${balancerSim.fallen ? 'fault' : 'ok'}">
      ${balancerSim.fallen
        ? '✕ P05 Toppled! Raise Kθ / Kω and press Reset Upright.'
        : `★ Balanced ${balancerSim.uprightSec.toFixed(1)} s · Pitch ${(balancerSim.theta * 57.3).toFixed(1)}° · Pos ${(balancerSim.x * 1000).toFixed(1)} mm`}
    </div>
    <div class="section-box">
      <div class="section-label">P05 Inverted Pendulum · LQR Control</div>
      <div class="action-row">
        <button class="btn danger" id="a5-shove" type="button">Give It a Shove!</button>
        <button class="btn primary" id="a5-reset" type="button">Reset Upright</button>
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>Kθ (Pitch Gain)</span><span id="a5-kt-val">${balancerSim.kTheta.toFixed(1)}</span></div>
        <input id="a5-kt" type="range" min="15" max="70" step="1" value="${balancerSim.kTheta}" />
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>Kω (Angular Rate)</span><span id="a5-kw-val">${balancerSim.kOmega.toFixed(1)}</span></div>
        <input id="a5-kw" type="range" min="2" max="15" step="0.5" value="${balancerSim.kOmega}" />
      </div>
    </div>
  `;
}

function buildAct6Html() {
  const mRes = evaluateDroneMosfet(state.act6);
  if (mRes.ready && Math.abs(seesawSim.angleDeg - seesawSim.targetDeg) < 2) earnActStamp('act6');
  return `
    <div class="status-banner ${!mRes.ok ? 'fault' : 'ok'}" role="alert">
      ${!mRes.ok
        ? `⚡ ${mRes.faults[0].message}`
        : `★ ESP32-S2 Mini + AO3400 Safe (+4.5 V clamped) · Seesaw ${seesawSim.angleDeg.toFixed(1)}° (${seesawSim.mode.toUpperCase()})`}
    </div>
    <div class="section-box">
      <div class="section-label">MOSFET Inductive Kickback Scope</div>
      <canvas id="mosfet-canvas" class="scope-canvas" width="320" height="86"></canvas>
      <div class="action-row">
        <button class="btn ${state.act6.hasFlybackDiode ? 'primary' : 'danger'}" id="a6-diode" type="button">1N5819 Diode: ${state.act6.hasFlybackDiode ? 'Installed' : 'REMOVED!'}</button>
        <button class="btn ${state.act6.hasBulkCap1000uF ? '' : 'danger'}" id="a6-cap" type="button">1000 µF Cap: ${state.act6.hasBulkCap1000uF ? 'OK' : 'Missing'}</button>
      </div>
    </div>
    <div class="section-box">
      <div class="section-label">P03 Thrust Seesaw — PID vs PPO RL</div>
      <div class="action-row">
        <button class="btn ${seesawSim.mode === 'pid' ? 'primary' : ''}" id="a6-pid" type="button">Hand-Tuned PID</button>
        <button class="btn ${seesawSim.mode === 'ppo' ? 'primary' : ''}" id="a6-ppo" type="button">Trained PPO Policy</button>
      </div>
      <div class="action-row">
        <button class="btn" data-seesaw-deg="-15" type="button">Step −15°</button>
        <button class="btn" data-seesaw-deg="0" type="button">Level 0°</button>
        <button class="btn" data-seesaw-deg="15" type="button">Step +15°</button>
      </div>
    </div>
  `;
}

function buildAct7Html() {
  if (walkerSim.kneeTorquePct <= 19) earnActStamp('act7');
  return `
    <div class="status-banner ${walkerSim.kneeTorquePct <= 19 ? 'ok' : 'fault'}">
      ★ P11 Amanita Walker Gait · Knee Load ${walkerSim.kneeTorquePct}% stall (spec ≤ 19%) · ${walkerSim.hipYawEnabled ? '10-DOF Hip Yaw ON' : '8-DOF Baseline'}
    </div>
    <div class="section-box">
      <div class="section-label">Amanita muscaria RL Gait Controls</div>
      <div class="action-row">
        <button class="btn ${walkerSim.mushroomSkin ? 'primary' : ''}" id="a7-cap" type="button">Amanita Cap: ${walkerSim.mushroomSkin ? 'ON' : 'P09 Bare'}</button>
        <button class="btn ${walkerSim.hipYawEnabled ? 'primary' : ''}" id="a7-yaw" type="button">${walkerSim.hipYawEnabled ? '10-DOF Yaw' : '8-DOF'}</button>
        <button class="btn danger" id="a7-shove" type="button">Shove!</button>
      </div>
      <div class="slider-row">
        <div class="slider-head"><span>RL Walk Speed</span><span>${walkerSim.gaitSpeed.toFixed(1)}×</span></div>
        <input id="a7-speed" type="range" min="0.3" max="1.8" step="0.1" value="${walkerSim.gaitSpeed}" />
      </div>
    </div>
  `;
}

function buildAct8Html() {
  if (catchSim.catches >= 1) earnActStamp('act8');
  return `
    <div class="status-banner ok">
      ★ Finale Dream Goal · Cooperative Catches: <strong>${catchSim.catches}</strong> · Goal: ${catchSim.goalText}
    </div>
    <div class="section-box">
      <div class="section-label">Embodied Vision-to-Action Commands (Gemini Hydrogen Style)</div>
      <div class="action-row">
        <button class="btn primary" id="a8-gentle" type="button">Toss Gently</button>
        <button class="btn primary" id="a8-high" type="button">High Arc Catch!</button>
        <button class="btn ${catchSim.autoRally ? 'primary' : ''}" id="a8-rally" type="button">Auto-Rally: ${catchSim.autoRally ? 'ON' : 'OFF'}</button>
      </div>
      <p style="margin:4px 0 0;font-size:12px;color:var(--muted);">
        Both P07 arms solve live analytical 2-link Inverse Kinematics (L₁ = 72 mm, L₂ = 68 mm) to track, toss, and catch your 40 mm orange TPU honeycomb ball!
      </p>
    </div>
  `;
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
    ? `<div class="status-banner ok">🔧 <strong>Assemble Mode:</strong> Click floating components on the 3D board (or list) to solder them home!</div>`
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
      <button class="btn ${state.boardShowLabels ? 'primary' : ''}" id="board-labels-btn" type="button">Labels: ${state.boardShowLabels ? 'On' : 'Off'}</button>
      <button class="btn ${state.boardQuizActive ? 'primary' : ''}" id="board-quiz-btn" type="button">Find Part</button>
      <button class="btn ${state.boardAssembleActive ? 'primary' : ''}" id="board-assemble-btn" type="button">${state.boardAssembleActive ? 'Exit Build' : 'Assemble'}</button>
    </div>
    <div class="section-box">
      <div class="section-label">Clickable Board Components (${def.parts.length})</div>
      <ul class="step-list">
        ${def.parts.map((p, idx) => `
          <li><button class="step-item ${selPart?.id === p.id ? 'done' : ''}" data-board-part="${p.id}" type="button">
            <span class="step-main"><span class="badge">${idx + 1}</span><span class="step-text">${p.name}</span></span>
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

  body.querySelector('#board-labels-btn')?.addEventListener('click', () => {
    state.boardShowLabels = !state.boardShowLabels;
    const layer = document.getElementById('board-labels-layer');
    if (layer && !state.boardShowLabels) layer.innerHTML = '';
    audio.playClick(700);
    renderUI();
  });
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
  body.querySelectorAll('[data-board-part]').forEach((btn) => {
    btn.addEventListener('click', () => handleBoardPartPick(btn.dataset.boardPart));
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
  const builds = state.bambuData?.builds || [];
  const isBambu = state.robotCollection === 'bambu' && builds.length > 0;

  const switcherHtml = `
    <div class="act-switch">
      <button class="sub-tab ${isBambu ? 'active' : ''}" data-robot-col="bambu" type="button">Bambu A1 Prints (${builds.length})</button>
      <button class="sub-tab ${!isBambu ? 'active' : ''}" data-robot-col="fleet" type="button">Robot Lab (${ROBOT_FLEET_CATALOG.length})</button>
    </div>
  `;

  if (isBambu) {
    const bdef = builds.find((b) => b.id === state.selectedBambuId) || builds[0];
    const totalG = bdef.parts.reduce((acc, p) => acc + (p.mass_g || 0) * (p.qty || 1), 0);
    const filClass = (f) => (f.includes('TPU') ? 'fil-tpu' : f.includes('Translucent') ? 'fil-translucent' : 'fil-petg');

    eyebrow.textContent = `${bdef.act} · Bambu A1 Printable · ~${Math.round(totalG)} g`;
    title.textContent = bdef.title;

    body.innerHTML = `
      ${switcherHtml}
      <div class="status-banner ok">
        <strong>MuJoCo 4.1 · B-Rep 0-Clash · stl_check PASS</strong> — ${bdef.sim_headline}
      </div>
      <div class="section-box">
        <div class="section-label">${bdef.subtitle} · Zero Supports · 256 mm Bed</div>
        <div style="font-size:12.5px;">${bdef.summary}</div>
        <div class="slider-row">
          <div class="slider-head"><span>Exploded CAD View</span><span>${Math.round(state.robotExplode * 100)}%</span></div>
          <input id="robot-explode-slider" type="range" min="0" max="1" step="0.02" value="${state.robotExplode}" />
        </div>
        <div class="action-row">
          <button class="btn primary" id="robot-play-live" type="button">Open ${bdef.act} Live Lab</button>
          <button class="btn" id="robot-reset-explode" type="button">Assemble Parts</button>
        </div>
      </div>
      <div class="section-box">
        <div class="section-label">Download Printable STLs (Print Fit Coupon First!)</div>
        <ul class="print-part-list">
          ${bdef.parts.map((p) => `
            <li class="print-part-row ${p.is_coupon ? 'coupon' : ''}">
              <div style="display:flex;flex-direction:column;gap:2px;min-width:0;">
                <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                  <strong>${p.is_coupon ? '★ ' : ''}${p.name}</strong>
                  <span class="fil-pill ${filClass(p.filament)}">${p.filament}</span>
                  ${p.qty > 1 ? `<span class="badge ok">×${p.qty}</span>` : ''}
                </div>
                <span style="font-size:11px;color:var(--muted);">${p.size_mm.map((v) => Math.round(v)).join('×')} mm · ~${p.mass_g} g</span>
              </div>
              <a class="print-part-dl" href="${p.download_url}" download="${p.name}.stl">STL</a>
            </li>
          `).join('')}
        </ul>
        <div style="font-size:11px;color:var(--muted);"><strong>Caliper Note:</strong> ${bdef.unverified_note}</div>
      </div>
    `;

    contextDock.innerHTML = builds.map((b) => `
      <button class="dock-chip ${b.id === bdef.id ? 'active' : ''}" data-pick-bambu="${b.id}" type="button">${b.short}</button>
    `).join('');

    body.querySelectorAll('[data-robot-col]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.robotCollection = btn.dataset.robotCol;
        state.robotExplode = 0;
        mountSelectedRobot();
        audio.playClick(700);
        renderUI();
      });
    });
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
    body.querySelector('#robot-play-live')?.addEventListener('click', () => {
      state.activeAct = bdef.play_act || 'act4';
      setMode('workbench');
    });
    contextDock.querySelectorAll('[data-pick-bambu]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedBambuId = btn.dataset.pickBambu;
        state.robotExplode = 0;
        mountSelectedRobot();
        audio.playClick(700);
        renderUI();
      });
    });
    return;
  }

  const def = ROBOT_FLEET_CATALOG.find((r) => r.id === state.selectedRobotId) || ROBOT_FLEET_CATALOG[0];
  eyebrow.textContent = `${def.act} · Real CAD Twin · ${def.massG} g PETG`;
  title.textContent = def.name;

  const actMap = {
    p01_ball_beam: 'act3',
    roommate: 'act2',
    p02_pan_tilt: 'act4',
    p03_thrust_seesaw: 'act6',
    p04_rover: 'act5',
    p05_balancer: 'act5',
    p06_gripper: 'act8',
    p07_arm: 'act8',
    p08_leg_stand: 'act7',
    p09_duckling: 'act7',
    p10_micro_quad: 'act6',
  };
  const playAct = actMap[def.id] || 'act3';

  body.innerHTML = `
    ${switcherHtml}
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
        <button class="btn primary" id="robot-play-live" type="button">Open ${def.act} Live Lab</button>
        <button class="btn" id="robot-reset-explode" type="button">Assemble Parts</button>
      </div>
    </div>
  `;

  contextDock.innerHTML = ROBOT_FLEET_CATALOG.map((r) => {
    const short = r.id === 'roommate' ? 'Roommate' : r.name.split('·')[0].trim();
    return `<button class="dock-chip ${r.id === def.id ? 'active' : ''}" data-pick-robot="${r.id}" type="button">${short}</button>`;
  }).join('');

  body.querySelectorAll('[data-robot-col]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.robotCollection = btn.dataset.robotCol;
      state.robotExplode = 0;
      mountSelectedRobot();
      audio.playClick(700);
      renderUI();
    });
  });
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
  body.querySelector('#robot-play-live')?.addEventListener('click', () => {
    state.activeAct = playAct;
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
  eyebrow.textContent = `Craft Stamp Book · ${state.completedActs.size}/9 Acts Mastered`;
  title.textContent = 'Full 9-Act Robotics Path';

  body.innerHTML = `
    <div class="section-box">
      <div class="section-label">Every Act Playable — First LED to Playing Catch</div>
      <ul class="step-list">
        ${CAMPAIGN_ACTS.map((act) => {
          const done = state.completedActs.has(act.id);
          return `<li>
            <button class="step-item ${done ? 'done' : ''}" data-launch-act="${act.id}" type="button" style="flex-direction:column;align-items:flex-start;gap:4px;">
              <div style="display:flex;justify-content:space-between;width:100%;align-items:center;">
                <strong>${done ? '★ ' : ''}${act.num} · ${act.title}</strong>
                <span class="badge ok">${done ? 'Stamped' : 'Play'}</span>
              </div>
              <span style="font-size:12px;color:var(--muted);">${act.summary}</span>
            </button>
          </li>`;
        }).join('')}
      </ul>
      <div class="action-row">
        <button class="btn" id="export-sparky-bridge" type="button">Export SparkyBridge JSON</button>
      </div>
    </div>
    <div class="creed-box">
      <div style="font-weight:700;font-size:13px;">${THE_CREED.header}</div>
      ${THE_CREED.lines.map((l) => `<div style="font-size:12.5px;">${l}</div>`).join('')}
      <div style="font-weight:700;font-size:13px;margin-top:4px;">${THE_CREED.seal}</div>
      <div style="font-size:11px;color:var(--muted);margin-top:2px;">${THE_CREED.credit}</div>
    </div>
  `;

  contextDock.innerHTML = CAMPAIGN_ACTS.map((a) => `
    <button class="dock-chip ${state.completedActs.has(a.id) ? 'active' : ''}" data-launch-act="${a.id}" type="button">${a.num}</button>
  `).join('');

  const bindLaunch = (el) => {
    state.activeAct = el.dataset.launchAct;
    setMode('workbench');
  };
  body.querySelectorAll('[data-launch-act]').forEach((b) => b.addEventListener('click', () => bindLaunch(b)));
  contextDock.querySelectorAll('[data-launch-act]').forEach((b) => b.addEventListener('click', () => bindLaunch(b)));
  body.querySelector('#export-sparky-bridge')?.addEventListener('click', () => {
    const receipt = {
      schema: 'sparky-bridge/robotics-atelier/v1',
      exported_at: new Date().toISOString(),
      completed_acts: [...state.completedActs],
      mastered_boards: [...state.masteredBoards],
      p01_benchmark: state.lastBenchmark,
    };
    const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sparky-robotics-atelier-progress.json';
    a.click();
    URL.revokeObjectURL(url);
    audio.playSuccess();
  });
}

function renderGrimoireUI(eyebrow, title, body, contextDock) {
  eyebrow.textContent = 'Coursekit Theory + Embodied Spatial AI';
  title.textContent = 'Workshop Grimoire';
  const units = state.grimoireData?.units || [];

  body.innerHTML = `
    <div class="section-box">
      <div class="section-label">Embodied Vision-to-Action (Gemini 4 Hydrogen Paradigm)</div>
      <p style="margin:0;font-size:12.5px;">
        Modern general-purpose robotics pairs a <strong>camera frame + plain-language goal</strong> with deterministic low-level closed-loop control (PID / LQR / IK). Your <strong>Act 4 Lamp Robot</strong> (Camera Module 3) and <strong>Act 8 Two Catching Arms</strong> bridge directly from classical kinematics to spatial visual servoing and MuJoCo sim-to-real.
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
    <button class="dock-chip" id="grim-to-act8" type="button">Launch Act 8 Catch Finale</button>
  `;
  contextDock.querySelector('#grim-to-bench')?.addEventListener('click', () => setMode('workbench'));
  contextDock.querySelector('#grim-to-act8')?.addEventListener('click', () => { state.activeAct = 'act8'; setMode('workbench'); });
}

function renderRightToast() {
  const stack = document.getElementById('right-toast');
  if (!stack) return;
  if (state.mode === 'workbench' && state.activeAct === 'act3') {
    const okWiring = currentCircuitRes?.ballbeam?.ready;
    const okFit = currentSelfChecks?.allPass;
    stack.innerHTML = `
      <div class="telemetry-pill">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>P01 Live Telemetry</strong>
          <span class="badge ${okWiring && okFit ? 'ok' : 'fault'}">${okWiring && okFit ? 'ONLINE' : 'CHECK BENCH'}</span>
        </div>
        <div class="telemetry-grid">
          <div>Ball X: <span id="t-ballx" class="telemetry-val">${ballSim.ballX.toFixed(1)} mm</span></div>
          <div>Target: <span id="t-sp" class="telemetry-val">${ballSim.setpointMm.toFixed(0)} mm</span></div>
          <div>Sonar: <span id="t-sonar" class="telemetry-val">${ballSim.rawSonarDistMm.toFixed(1)} mm</span></div>
          <div>GPIO26: <span id="t-v26" class="telemetry-val">${currentCircuitRes?.ballbeam?.echoVoltage ?? '—'} V</span></div>
        </div>
      </div>
    `;
    return;
  }
  const tipMap = {
    boards: 'Toggle Labels, click 3D parts to inspect, or test yourself with Find Part & Assemble!',
    robots: 'Drag the Exploded CAD slider to inspect Joona’s real 3D-printed Robot Lab meshes.',
    act8: 'Press Space (or Toss buttons) to watch two P07 arms solve live 2-link IK and play catch!',
    act6: 'Try removing the 1N5819 diode to see the +42.6 V inductive kickback spike on the scope!',
    act2: 'Type your own 16-char greeting and turn the V0 contrast knob on Roommate’s blue LCD!',
  };
  const msg = tipMap[state.mode] || tipMap[state.activeAct] || 'Shortcuts: 1–5 switch modes · B wire map · M multimeter · Space toss/nudge.';
  stack.innerHTML = `
    <div class="telemetry-pill">
      <strong>Sparky’s Atelier Tip</strong>
      <div style="margin-top:4px;color:var(--muted);font-size:12px;">${msg}</div>
    </div>
  `;
}

// ---- Bind Workbench Interactive Controls ----
function bindWorkbenchEvents() {
  // Act 0
  document.querySelectorAll('[data-act0-step]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.act0Step;
      if (state.placedAct0Steps.has(id)) state.placedAct0Steps.delete(id); else state.placedAct0Steps.add(id);
      audio.playClick(740);
      recomputeWorkbench();
      if (!currentCircuitRes?.ok) audio.playFault();
      renderUI();
    });
  });
  document.getElementById('act0-wire-all')?.addEventListener('click', () => {
    state.act0OmitResistor = false; state.act0ReversedLed = false;
    ACT0_LED_STEPS.forEach((s) => state.placedAct0Steps.add(s.id));
    recomputeWorkbench(); renderUI();
  });
  document.getElementById('act0-toggle-nores')?.addEventListener('click', () => {
    state.act0OmitResistor = !state.act0OmitResistor;
    recomputeWorkbench(); if (!currentCircuitRes?.ok) audio.playFault(); renderUI();
  });
  document.getElementById('act0-toggle-rev')?.addEventListener('click', () => {
    state.act0ReversedLed = !state.act0ReversedLed;
    recomputeWorkbench(); if (!currentCircuitRes?.ok) audio.playFault(); renderUI();
  });

  // Act 1
  document.getElementById('a1-btn')?.addEventListener('click', () => { state.act1.buttonPressed = !state.act1.buttonPressed; audio.playClick(760); renderUI(); });
  document.getElementById('a1-pir')?.addEventListener('click', () => { state.act1.motionDetected = !state.act1.motionDetected; audio.playClick(720); renderUI(); });
  document.getElementById('a1-res')?.addEventListener('click', () => { state.act1.resistorR = state.act1.resistorR > 0 ? 0 : 220; audio.playFault(); renderUI(); });
  document.getElementById('a1-pull')?.addEventListener('click', () => { state.act1.hasPullup = !state.act1.hasPullup; audio.playClick(640); renderUI(); });
  document.getElementById('a1-pwmr')?.addEventListener('input', (e) => { state.act1.pwmR = Number(e.target.value); });
  document.getElementById('a1-pwmb')?.addEventListener('input', (e) => { state.act1.pwmB = Number(e.target.value); });

  // Act 2
  document.querySelectorAll('[data-rm-step]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.rmStep;
      if (state.act2.placedSteps.has(id)) state.act2.placedSteps.delete(id); else state.act2.placedSteps.add(id);
      audio.playClick(740); renderUI();
    });
  });
  document.getElementById('a2-wire-all')?.addEventListener('click', () => {
    state.act2.omitBacklightResistor = false;
    ROOMMATE_WIRING_STEPS.forEach((s) => state.act2.placedSteps.add(s.id));
    audio.playSuccess(); renderUI();
  });
  document.getElementById('a2-no-res')?.addEventListener('click', () => {
    state.act2.omitBacklightResistor = !state.act2.omitBacklightResistor;
    if (state.act2.omitBacklightResistor) audio.playFault();
    renderUI();
  });
  document.getElementById('a2-greeting')?.addEventListener('input', (e) => { state.act2.greeting = e.target.value; });
  document.getElementById('a2-pot')?.addEventListener('input', (e) => { state.act2.contrastPct = Number(e.target.value); });
  document.getElementById('a2-temp')?.addEventListener('input', (e) => { state.act2.tempC = Number(e.target.value); });
  document.getElementById('a2-pir')?.addEventListener('click', () => { state.act2.pirTriggered = !state.act2.pirTriggered; audio.playClick(780); renderUI(); });

  // Act 3
  document.querySelectorAll('[data-bench-tab]').forEach((b) => {
    b.addEventListener('click', () => {
      state.benchTab = b.dataset.benchTab;
      audio.playClick(680);
      if (state.benchTab === 'tune') glideCamera('front');
      else if (state.benchTab === 'wire') glideCamera('hero');
      renderUI();
    });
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
      audio.playClick(760); recomputeWorkbench(); renderUI();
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
      audio.playClick(780); recomputeWorkbench(); renderUI();
    }
  });
  document.getElementById('act3-wire-all')?.addEventListener('click', () => {
    state.act3BypassDivider = false; state.act3ConflictPin = false;
    BALLBEAM_WIRING_STEPS.forEach((s) => state.placedAct3Steps.add(s.id));
    recomputeWorkbench(); audio.playSuccess(); renderUI();
  });
  document.getElementById('act3-clear-wires')?.addEventListener('click', () => {
    state.placedAct3Steps.clear(); state.act3BypassDivider = false; state.act3ConflictPin = false;
    audio.playClick(520); recomputeWorkbench(); renderUI();
  });
  document.getElementById('act3-test-5v')?.addEventListener('click', () => {
    state.act3BypassDivider = !state.act3BypassDivider;
    if (state.act3BypassDivider) BALLBEAM_WIRING_STEPS.forEach((s) => state.placedAct3Steps.add(s.id));
    recomputeWorkbench(); if (!currentCircuitRes?.ok) audio.playFault(); renderUI();
  });
  document.getElementById('act3-test-pin')?.addEventListener('click', () => {
    state.act3ConflictPin = !state.act3ConflictPin;
    recomputeWorkbench(); if (!currentCircuitRes?.ok) audio.playFault(); renderUI();
  });
  document.getElementById('toggle-beam-variant')?.addEventListener('click', () => {
    state.beamVariant = state.beamVariant === 'v3_post' ? 'v2_wall' : 'v3_post';
    audio.playClick(660); recomputeWorkbench(); renderUI();
  });
  document.getElementById('toggle-sonar-dir')?.addEventListener('click', () => {
    state.sensorFacing = state.sensorFacing === 'inward' ? 'outward' : 'inward';
    audio.playClick(660); recomputeWorkbench(); renderUI();
  });
  document.getElementById('vernier-slider')?.addEventListener('input', (e) => {
    state.wallSlideMm = Number(e.target.value); recomputeWorkbench(); renderUI();
  });
  document.querySelectorAll('[data-sp]').forEach((b) => {
    b.addEventListener('click', () => { ballSim.setpointMm = Number(b.dataset.sp); audio.playClick(720); renderUI(); });
  });
  document.getElementById('nudge-ball-btn')?.addEventListener('click', () => { ballSim.ballX = -52; ballSim.ballV = 12; audio.playClick(540); });
  const bindGain = (id, key, valId, digits) => {
    document.getElementById(id)?.addEventListener('input', (e) => {
      ballSim[key] = Number(e.target.value);
      const out = document.getElementById(valId);
      if (out) out.textContent = ballSim[key].toFixed(digits);
    });
  };
  bindGain('kp-slider', 'kp', 'kp-val', 4);
  bindGain('ki-slider', 'ki', 'ki-val', 5);
  bindGain('kd-slider', 'kd', 'kd-val', 4);
  document.getElementById('run-bench-btn')?.addEventListener('click', () => {
    state.lastBenchmark = runAcceptanceBenchmark({
      kp: ballSim.kp, ki: ballSim.ki, kd: ballSim.kd,
      sensorFacing: state.sensorFacing, beamVariant: state.beamVariant, wallSlideMm: state.wallSlideMm,
    });
    if (state.lastBenchmark.pass) earnActStamp('act3');
    else audio.playFault();
    renderUI();
  });
  document.getElementById('export-desk-btn')?.addEventListener('click', () => {
    const payload = {
      exported_at: new Date().toISOString(), project: 'p01_ball_beam',
      beam_variant: state.beamVariant, sensor_facing: state.sensorFacing, vernier_wall_slide_mm: state.wallSlideMm,
      pid: { kp: ballSim.kp, ki: ballSim.ki, kd: ballSim.kd }, benchmark: state.lastBenchmark,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'ballbeam-atelier-receipt.json'; a.click();
    URL.revokeObjectURL(url); audio.playClick(820);
  });
  document.getElementById('probe-toggle-btn')?.addEventListener('click', () => { state.probeMode = !state.probeMode; audio.playClick(840); renderUI(); });

  // Act 4
  document.querySelectorAll('[data-lp-step]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.lpStep;
      if (state.act4.placedSteps.has(id)) state.act4.placedSteps.delete(id); else state.act4.placedSteps.add(id);
      audio.playClick(740); renderUI();
    });
  });
  document.getElementById('a4-wire-all')?.addEventListener('click', () => {
    LAMP_WIRING_STEPS.forEach((s) => state.act4.placedSteps.add(s.id));
    audio.playSuccess(); renderUI();
  });
  document.getElementById('a4-orbit-ball')?.addEventListener('click', () => { panTiltSim.autoOrbitTarget = !panTiltSim.autoOrbitTarget; renderUI(); });
  document.getElementById('a4-gain')?.addEventListener('input', (e) => {
    panTiltSim.gain = Number(e.target.value);
    const out = document.getElementById('a4-gain-val'); if (out) out.textContent = panTiltSim.gain.toFixed(1);
  });

  // Act 5
  document.getElementById('a5-shove')?.addEventListener('click', () => { balancerSim.shove(1.55); audio.playClick(460); });
  document.getElementById('a5-reset')?.addEventListener('click', () => { balancerSim.reset(); audio.playClick(760); renderUI(); });
  document.getElementById('a5-kt')?.addEventListener('input', (e) => { balancerSim.kTheta = Number(e.target.value); const o = document.getElementById('a5-kt-val'); if (o) o.textContent = balancerSim.kTheta.toFixed(1); });
  document.getElementById('a5-kw')?.addEventListener('input', (e) => { balancerSim.kOmega = Number(e.target.value); const o = document.getElementById('a5-kw-val'); if (o) o.textContent = balancerSim.kOmega.toFixed(1); });

  // Act 6
  document.getElementById('a6-diode')?.addEventListener('click', () => { state.act6.hasFlybackDiode = !state.act6.hasFlybackDiode; if (!state.act6.hasFlybackDiode) audio.playFault(); else audio.playClick(780); renderUI(); });
  document.getElementById('a6-cap')?.addEventListener('click', () => { state.act6.hasBulkCap1000uF = !state.act6.hasBulkCap1000uF; audio.playClick(640); renderUI(); });
  document.getElementById('a6-pid')?.addEventListener('click', () => { seesawSim.mode = 'pid'; audio.playClick(740); renderUI(); });
  document.getElementById('a6-ppo')?.addEventListener('click', () => { seesawSim.mode = 'ppo'; audio.playClick(820); renderUI(); });
  document.querySelectorAll('[data-seesaw-deg]').forEach((b) => {
    b.addEventListener('click', () => { seesawSim.commandStep(Number(b.dataset.seesawDeg)); audio.playClick(700); });
  });

  // Act 7
  document.getElementById('a7-cap')?.addEventListener('click', () => { walkerSim.mushroomSkin = !walkerSim.mushroomSkin; audio.playClick(760); renderUI(); });
  document.getElementById('a7-yaw')?.addEventListener('click', () => { walkerSim.hipYawEnabled = !walkerSim.hipYawEnabled; audio.playClick(720); renderUI(); });
  document.getElementById('a7-shove')?.addEventListener('click', () => { walkerSim.shove(); audio.playClick(480); });
  document.getElementById('a7-speed')?.addEventListener('input', (e) => { walkerSim.gaitSpeed = Number(e.target.value); });

  // Act 8
  document.getElementById('a8-gentle')?.addEventListener('click', () => { catchSim.goalText = 'Gentle Underhand Toss'; catchSim.toss('gentle'); audio.playClick(740); renderUI(); });
  document.getElementById('a8-high')?.addEventListener('click', () => { catchSim.goalText = 'High Parabolic Arc Catch'; catchSim.toss('high'); audio.playClick(860); renderUI(); });
  document.getElementById('a8-rally')?.addEventListener('click', () => { catchSim.autoRally = !catchSim.autoRally; catchSim.goalText = catchSim.autoRally ? 'Continuous Cooperative Rally' : 'Manual Toss Control'; renderUI(); });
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
      state.masteredBoards.add(activeBoardObj.boardDef.id);
      savePrefs({ masteredBoards: [...state.masteredBoards] });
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

// ---- Anti-Overlap 3D Projected Callout Labels for Boards Mode ----
const _projVec = new THREE.Vector3();
function updateBoardCalloutLabels() {
  const layer = document.getElementById('board-labels-layer');
  if (!layer) return;
  if (state.mode !== 'boards' || !state.boardShowLabels || !activeBoardObj) {
    if (layer.childElementCount) layer.innerHTML = '';
    return;
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  const items = activeBoardObj.partEntries.map((entry, idx) => {
    entry.mesh.getWorldPosition(_projVec);
    _projVec.z += 8;
    _projVec.project(camera);
    return {
      idx: idx + 1,
      name: entry.def.name.split(' ').slice(0, 2).join(' '),
      x: (_projVec.x * 0.5 + 0.5) * w,
      y: (-_projVec.y * 0.5 + 0.5) * h,
      visible: _projVec.z < 1 && _projVec.z > -1,
    };
  }).filter((p) => p.visible && p.x > 370 && p.x < w - 60 && p.y > 76 && p.y < h - 110);

  // Simple 3-pass vertical anti-overlap repulsion so numbered pins NEVER collide!
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const dx = items[i].x - items[j].x;
        const dy = items[i].y - items[j].y;
        if (Math.abs(dx) < 88 && Math.abs(dy) < 28) {
          const push = (28 - Math.abs(dy)) * 0.52 * (dy >= 0 ? 1 : -1 || 1);
          items[i].y += push;
          items[j].y -= push;
        }
      }
    }
  }

  layer.innerHTML = items.map((p) => `
    <div class="board-callout" style="left:${p.x.toFixed(1)}px;top:${p.y.toFixed(1)}px;">
      <span class="board-callout-num">${p.idx}</span><span>${p.name}</span>
    </div>
  `).join('');
}

// ---- 3D Raycasting: Click + Live Cursor Hover Tooltip ----
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const hoverTooltip = document.getElementById('hover-tooltip');
let pointerDownPos = { x: 0, y: 0 };

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  let tipText = '';
  if (state.mode === 'boards' && activeBoardObj) {
    const hits = raycaster.intersectObjects(activeBoardObj.partEntries.map((x) => x.mesh), false);
    if (hits.length && hits[0].object.userData?.boardPart) {
      const p = hits[0].object.userData.boardPart;
      tipText = `${p.name} (${p.kind})`;
    }
  } else if (state.mode === 'workbench' && workbenchHw && workbenchHw.group.visible) {
    const hits = raycaster.intersectObjects(workbenchHw.pinMarkers, false);
    if (hits.length && hits[0].object.userData?.label) {
      const u = hits[0].object.userData;
      const v = currentCircuitRes?.voltageOf?.(u.compId, u.pinName);
      tipText = v !== null && v !== undefined ? `${u.label} · ${v.toFixed(2)} V` : u.label;
    }
  }

  if (tipText && hoverTooltip) {
    hoverTooltip.textContent = tipText;
    hoverTooltip.hidden = false;
    hoverTooltip.style.left = `${Math.min(window.innerWidth - 220, e.clientX + 14)}px`;
    hoverTooltip.style.top = `${Math.max(12, e.clientY - 32)}px`;
    canvas.style.cursor = 'pointer';
  } else if (hoverTooltip) {
    hoverTooltip.hidden = true;
    canvas.style.cursor = 'grab';
  }
});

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
    if (hits.length && hits[0].object.userData?.boardPart) {
      handleBoardPartPick(hits[0].object.userData.boardPart.id);
    }
    return;
  }

  if (state.mode === 'workbench' && workbenchHw && workbenchHw.group.visible) {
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

// ---- Global Top/Bottom Chrome & Keyboard Accessibility ----
document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => { audio.playClick(700); setMode(btn.dataset.mode); });
});
document.getElementById('theme-select')?.addEventListener('change', (e) => { applyTheme(e.target.value); audio.playClick(640); });
document.getElementById('font-select')?.addEventListener('change', (e) => { applyFont(e.target.value); audio.playClick(640); });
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
  btn.addEventListener('click', () => { audio.playClick(660); glideCamera(btn.dataset.cam); });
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
function openBlueprintModal() {
  const wrap = document.getElementById('blueprint-svg-wrap');
  const titleEl = document.getElementById('blueprint-title');
  if (state.activeAct === 'act2') {
    if (titleEl) titleEl.textContent = 'Roommate 16×2 LCD Wire Map — Saved Pi 5 Pins';
    if (wrap) wrap.innerHTML = renderRoommateWireMapSvg(state.act2.placedSteps);
  } else {
    if (titleEl) titleEl.textContent = 'Ball & Beam Wire Map — Numbered Breadboard Order';
    if (wrap) wrap.innerHTML = renderBallBeamWireMapSvg(state.placedAct3Steps);
  }
  bpModal?.classList.add('open');
  audio.playClick(760);
}
document.getElementById('blueprint-btn')?.addEventListener('click', openBlueprintModal);
document.getElementById('close-blueprint')?.addEventListener('click', () => bpModal?.classList.remove('open'));
bpModal?.addEventListener('click', (e) => { if (e.target === bpModal) bpModal.classList.remove('open'); });

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
  if (e.key === 'Escape') bpModal?.classList.remove('open');
  else if (e.key === '1') setMode('workbench');
  else if (e.key === '2') setMode('boards');
  else if (e.key === '3') setMode('robots');
  else if (e.key === '4') setMode('campaign');
  else if (e.key === '5') setMode('grimoire');
  else if (e.key.toLowerCase() === 'b') openBlueprintModal();
  else if (e.key.toLowerCase() === 'm' && state.mode === 'workbench') { state.probeMode = !state.probeMode; renderUI(); }
  else if (e.key === ' ' && state.mode === 'workbench') {
    if (state.activeAct === 'act8') { e.preventDefault(); catchSim.toss('high'); audio.playClick(820); }
    else if (state.activeAct === 'act5') { e.preventDefault(); balancerSim.shove(1.5); audio.playClick(480); }
    else if (state.activeAct === 'act3') { e.preventDefault(); ballSim.ballX = -52; ballSim.ballV = 10; }
  }
});

// ---- Resize Handler ----
function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}
window.addEventListener('resize', onResize);
onResize();

// ---- Boot Sequence ----
async function boot() {
  applyTheme(state.theme);
  applyFont(state.font);

  const [twinRes, propsRes, fleetRes, bambuRes, grimoireRes] = await Promise.all([
    fetch('./public/assets/twins/ballbeam.json').then((r) => r.json()),
    fetch('./public/assets/models/atelier_props.json').then((r) => r.json()),
    fetch('./public/assets/models/robot_fleet.json').then((r) => r.json()),
    fetch('./public/assets/models/bambu_builds.json').then((r) => r.json()).catch(() => ({ builds: [] })),
    fetch('./public/assets/grimoire.json').then((r) => r.json()).catch(() => ({ units: [] })),
  ]);

  state.twinData = twinRes;
  state.propsData = propsRes;
  state.fleetData = fleetRes;
  state.bambuData = bambuRes;
  state.grimoireData = grimoireRes;

  atelierRoom = buildAtelierRoom(scene, state.propsData);
  applyTheme(state.theme);

  workbenchHw = buildWorkbenchHardware();
  workbenchStage.add(workbenchHw.group);

  ballBeamTwin = buildBallBeamTwin(state.twinData, workbenchHw.registerPin);
  workbenchStage.add(ballBeamTwin.root);

  // Build articulated 3D hardware twins for ALL remaining acts (Acts 1, 2, 4, 5, 6, 7, 8)!
  actTwins.act1 = buildAct1Twin();
  actTwins.act2 = buildAct2Twin(state.propsData);
  actTwins.act4 = buildAct4Twin(state.fleetData);
  actTwins.act5 = buildAct5Twin(state.fleetData);
  actTwins.act6 = buildAct6Twin(state.fleetData);
  actTwins.act7 = buildAct7Twin(state.fleetData);
  actTwins.act8 = buildAct8Twin(state.fleetData);
  for (const tw of Object.values(actTwins)) {
    tw.root.visible = false;
    workbenchStage.add(tw.root);
  }

  recomputeWorkbench();
  setMode('workbench');

  window.__ATELIER__ = {
    state,
    ballSim,
    panTiltSim,
    balancerSim,
    seesawSim,
    walkerSim,
    catchSim,
    setMode,
    selectAct,
    applyTheme,
    applyFont,
    glideCamera,
    recomputeWorkbench,
    renderUI,
    // read-only handles for scripts/verify_visual.py's 3D placement check
    get workbenchHw() { return workbenchHw; },
    BALLBEAM_WIRING_STEPS,
  };

  let last = performance.now();
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = now / 1000;

    if (camAnim) {
      camAnim.t += dt / camAnim.dur;
      const k = Math.min(1, camAnim.t);
      const ease = 1 - Math.pow(1 - k, 3);
      camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
      controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
      if (k >= 1) camAnim = null;
    }
    controls.update();

    // Update active Act 3D hardware & live scopes at 60 FPS!
    if (workbenchStage.visible) {
      if (state.activeAct === 'act1' && actTwins.act1) {
        actTwins.act1.applyState(evaluateAct1Beacon(state.act1), state.act1, t);
      } else if (state.activeAct === 'act2' && actTwins.act2) {
        actTwins.act2.applyState(evaluateRoommate(state.act2), state.act2, t);
      } else if (state.activeAct === 'act3' && ballBeamTwin) {
        ballSim.step(dt, state.autoPid, state.manualTilt);
        ballBeamTwin.applySimState(ballSim);
        ballHistory.push(ballSim.ballX);
        if (ballHistory.length > 140) ballHistory.shift();
        const scope = document.getElementById('scope-canvas');
        if (scope) drawOscilloscope(scope, ballSim, ballHistory);
        const bx = document.getElementById('t-ballx');
        if (bx) bx.textContent = `${ballSim.ballX.toFixed(1)} mm`;
        const sn = document.getElementById('t-sonar');
        if (sn) sn.textContent = `${ballSim.rawSonarDistMm.toFixed(1)} mm`;
      } else if (state.activeAct === 'act4' && actTwins.act4) {
        const cRes = evaluateLampCircuit(state.act4);
        panTiltSim.step(dt, cRes.ready);
        actTwins.act4.applyState(panTiltSim, cRes);
        const vc = document.getElementById('vision-canvas');
        if (vc) drawVisionReticle(vc, panTiltSim, cRes.ready);
      } else if (state.activeAct === 'act5' && actTwins.act5) {
        balancerSim.step(dt);
        actTwins.act5.applyState(balancerSim);
      } else if (state.activeAct === 'act6' && actTwins.act6) {
        const mRes = evaluateDroneMosfet(state.act6);
        seesawSim.step(dt, mRes.ok);
        actTwins.act6.applyState(seesawSim, mRes, t);
        const mc = document.getElementById('mosfet-canvas');
        if (mc) drawMosfetScope(mc, mRes, t);
      } else if (state.activeAct === 'act7' && actTwins.act7) {
        walkerSim.step(dt);
        actTwins.act7.applyState(walkerSim);
      } else if (state.activeAct === 'act8' && actTwins.act8) {
        const prevCatches = catchSim.catches;
        catchSim.step(dt);
        actTwins.act8.applyState(catchSim, t);
        if (catchSim.catches > prevCatches) {
          audio.playClick(920);
          earnActStamp('act8');
          if (state.mode === 'workbench') renderUI();
        }
      }
    }

    if (activeBoardObj && boardStage.visible) {
      activeBoardObj.update(dt);
      updateBoardCalloutLabels();
    }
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
