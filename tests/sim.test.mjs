import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateCircuit,
  BALLBEAM_WIRING_STEPS,
  ACT0_LED_STEPS,
} from '../src/sim/circuit.js';
import { ATELIER_ABOUT } from '../src/data/catalog.js';
import {
  BallBeamSim,
  runTwinSelfChecks,
  runAcceptanceBenchmark,
} from '../src/sim/ballbeam_physics.js';
import { readFileSync } from 'node:fs';
import { RESISTOR_BANDS } from '../src/sim/circuit.js';

// The Atelier's copy of prints/twin/ballbeam/wiring.json (plan of record: the narrated wiring video).
const TWIN = JSON.parse(readFileSync(new URL('../public/assets/twins/ballbeam.json', import.meta.url), 'utf8'));
const PLAN = TWIN.wiring;
const stepWires = (steps = BALLBEAM_WIRING_STEPS) => steps.filter((s) => s.type === 'wire').map((s) => s.wire);
const stepResistors = (steps = BALLBEAM_WIRING_STEPS) => steps.filter((s) => s.type === 'resistor').map((s) => s.resistor);
const endKey = (e) => e.join(':');
const wireKey = (a, b) => [endKey(a), endKey(b)].sort().join(' <-> ');
const lineOf = (hole) => {
  const m = /^[a-j](\d+)$/.exec(hole);
  return m ? Number(m[1]) : null;
};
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
  solve2LinkIK,
} from '../src/sim/acts_engine.js';

test('Circuit solver: complete Ball & Beam wiring passes with safe 3.33 V on GPIO26', () => {
  const wires = BALLBEAM_WIRING_STEPS.filter((s) => s.type === 'wire').map((s) => s.wire);
  const resistors = BALLBEAM_WIRING_STEPS.filter((s) => s.type === 'resistor').map((s) => s.resistor);
  const res = evaluateCircuit({ wires, resistors, checkRoommatePins: true, mode: 'ballbeam' });
  assert.equal(res.ok, true, `Expected clean pass, got faults: ${JSON.stringify(res.faults)}`);
  assert.equal(res.ballbeam.ready, true);
  assert.ok(Math.abs(res.ballbeam.echoVoltage - 3.33) < 0.05, `Expected ~3.33V, got ${res.ballbeam.echoVoltage}`);
  // Multimeter probe check
  const m = res.probe(['bb', 'f15'], ['bb', '-T40']);
  assert.ok(Math.abs(m.volts - 3.33) < 0.05);
});

test('Circuit solver: catches real 5V ECHO straight into 3.3V Pi GPIO26 (no divider)', () => {
  const wires = BALLBEAM_WIRING_STEPS.filter((s) => s.type === 'wire' && s.id !== 'step_w3' && s.id !== 'step_w5').map((s) => s.wire);
  wires.push({ id: 'bad_echo', from: ['sonar', 'ECHO'], to: ['tb', 'GPIO26'] });
  const res = evaluateCircuit({ wires, resistors: [], mode: 'ballbeam' });
  assert.equal(res.ok, false);
  assert.ok(res.faults.some((f) => f.code === 'gpio_overvoltage' && f.pin === 'GPIO26'));
  assert.equal(res.ballbeam.ready, false);
});

test('Circuit solver: catches direct + to - rail short circuit', () => {
  const res = evaluateCircuit({
    wires: [
      { id: 'p1', from: ['tb', '5V0'], to: ['bb', '+T40'] },
      { id: 'p2', from: ['tb', 'GND'], to: ['bb', '-T40'] },
      { id: 'short', from: ['bb', '+T10'], to: ['bb', '-T10'] },
    ],
  });
  assert.equal(res.ok, false);
  assert.ok(res.faults.some((f) => f.code === 'short_circuit'));
});

test('Circuit solver: catches Roommate reserved GPIO collision', () => {
  const res = evaluateCircuit({
    wires: [{ id: 'conflict', from: ['sonar', 'TRIG'], to: ['tb', 'GPIO25'] }],
    checkRoommatePins: true,
  });
  assert.equal(res.ok, false);
  assert.ok(res.faults.some((f) => f.code === 'roommate_pin_conflict' && f.pin === 'GPIO25'));
});

test('Circuit solver: Act 0 LED passes with 220 ohm resistor and fails without resistor or reversed', () => {
  const wires = ACT0_LED_STEPS.filter((s) => s.type === 'wire').map((s) => s.wire);
  const resistors = ACT0_LED_STEPS.filter((s) => s.type === 'resistor').map((s) => s.resistor);
  const led = { id: 'led1', anode: ['bb', 'c24'], cathode: ['bb', 'c26'], vf: 2.0 };

  const okRes = evaluateCircuit({ wires, resistors, leds: [led], mode: 'act0_led' });
  assert.equal(okRes.act0.ready, true);
  assert.equal(okRes.act0.leds[0].lit, true);
  assert.ok(okRes.act0.leds[0].currentMa > 4 && okRes.act0.leds[0].currentMa < 10);

  // Without resistor: direct 3V3 -> LED anode -> GND must fail overcurrent!
  const noRes = evaluateCircuit({
    wires: [
      { id: 'w0', from: ['tb', 'GND'], to: ['bb', '-T40'] },
      { id: 'w1', from: ['tb', '3V3'], to: ['bb', 'a24'] },
      { id: 'w2', from: ['bb', 'a26'], to: ['bb', '-T26'] },
    ],
    resistors: [],
    leds: [led],
    mode: 'act0_led',
  });
  assert.equal(noRes.ok, false);
  assert.ok(noRes.faults.some((f) => f.code === 'led_no_resistor'));

  // Reversed LED must fail polarity!
  const revRes = evaluateCircuit({
    wires,
    resistors,
    leds: [{ id: 'led1', anode: ['bb', 'c26'], cathode: ['bb', 'c24'], vf: 2.0 }],
    mode: 'act0_led',
  });
  assert.equal(revRes.ok, false);
  assert.ok(revRes.faults.some((f) => f.code === 'led_reversed'));
});

test('Twin self-check: catches the 3 real defects (backwards sonar, v2 wall stop, horn short of the recess)', () => {
  const bad1 = runTwinSelfChecks({ sensorFacing: 'outward', beamVariant: 'v3_post', wallSlideMm: 0 });
  assert.equal(bad1.allPass, false);
  assert.equal(bad1.checks.find((c) => c.id === 'sonar_orientation').pass, false);

  const bad2 = runTwinSelfChecks({ sensorFacing: 'inward', beamVariant: 'v2_wall', wallSlideMm: 0 });
  assert.equal(bad2.allPass, false);
  assert.equal(bad2.checks.find((c) => c.id === 'acoustic_clearance').pass, false);

  const bad3 = runTwinSelfChecks({ sensorFacing: 'inward', beamVariant: 'v3_post', wallSlideMm: -3 });
  assert.equal(bad3.allPass, false);
  assert.equal(bad3.checks.find((c) => c.id === 'vernier_horn_seat').pass, false);

  const good = runTwinSelfChecks({ sensorFacing: 'inward', beamVariant: 'v3_post', wallSlideMm: 0 });
  assert.equal(good.allPass, true);
});

test('Ball & Beam physics: default PID beats 3.1 mm tolerance across ALL 10 noise seeds, and fails on v2 wall', () => {
  const passBench = runAcceptanceBenchmark({
    kp: 0.0028,
    ki: 0.00015,
    kd: 0.0021,
    sensorFacing: 'inward',
    beamVariant: 'v3_post',
    wallSlideMm: 0,
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  });
  assert.equal(
    passBench.pass,
    true,
    `Expected 10/10 seeds within 3.1 mm, got ${passBench.passedSeeds}/10 (worst ${passBench.worstErrMm} mm, mean ${passBench.meanErrMm} mm)`
  );

  // Beam v2's wall stop (replaced by BENCHMARK Run 1's v3 post stop) blinds the sonar -> must FAIL!
  const wallFail = runAcceptanceBenchmark({
    kp: 0.0028,
    ki: 0.00015,
    kd: 0.0021,
    sensorFacing: 'inward',
    beamVariant: 'v2_wall',
    wallSlideMm: 0,
    seeds: [1, 2],
  });
  assert.equal(wallFail.pass, false, 'Beam v2 wall stop must fail sonar control benchmark!');
});

test('Act 1 RGB Beacon: passes safe 220 ohm + active FSM, fails missing resistor or floating button', () => {
  const ok = evaluateAct1Beacon({ buttonPressed: true, motionDetected: true });
  assert.equal(ok.ok, true);
  assert.equal(ok.fsmState, 'active');
  assert.equal(ok.ready, true);

  const noRes = evaluateAct1Beacon({ resistorR: 0 });
  assert.equal(noRes.ok, false);
  assert.equal(noRes.fsmState, 'fault');

  const floating = evaluateAct1Beacon({ hasPullup: false });
  assert.equal(floating.ok, false);
});

test('Act 2 Roommate: full LCD + sensor wiring displays telemetry; catches missing 220 ohm backlight resistor', () => {
  const all = new Set(ROOMMATE_WIRING_STEPS.map((s) => s.id));
  const ok = evaluateRoommate({ placedSteps: all, pirTriggered: true, tempC: 23.1, humidityPct: 48 });
  assert.equal(ok.ready, true);
  assert.equal(ok.line1, 'MOTION DETECTED!');
  assert.ok(ok.line2.includes('23.1C'));

  const bad = evaluateRoommate({ placedSteps: all, omitBacklightResistor: true });
  assert.equal(bad.ok, false);
  assert.equal(bad.ready, false);
});

test('Act 4 Lamp Robot: catches missing Common GND & 1000 uF cap; Pan-Tilt tracks within 0.56 deg RMS', () => {
  const noGnd = new Set(['lp_i2c', 'lp_psu', 'lp_cap', 'lp_cam']);
  const gndFail = evaluateLampCircuit({ placedSteps: noGnd });
  assert.equal(gndFail.ok, false);
  assert.ok(gndFail.faults.some((f) => f.code === 'missing_common_gnd'));

  const all = new Set(LAMP_WIRING_STEPS.map((s) => s.id));
  assert.equal(evaluateLampCircuit({ placedSteps: all }).ready, true);

  const tracker = new PanTiltTrackerSim();
  tracker.autoOrbitTarget = false;
  tracker.targetWorld = [35, 110, 72];
  for (let i = 0; i < 160; i++) tracker.step(0.02, true);
  assert.ok(tracker.rmsDeg <= 0.56, `Expected <= 0.56 deg RMS, got ${tracker.rmsDeg}`);
});

test('Act 5 Balancer LQR: stays upright 16 s through a shove and parks near target', () => {
  const bal = new BalancerLqrSim();
  for (let i = 0; i < 400; i++) bal.step(0.02);
  bal.shove(1.5);
  for (let i = 0; i < 450; i++) bal.step(0.02);
  assert.equal(bal.fallen, false);
  assert.ok(bal.uprightSec >= 16);
  assert.ok(Math.abs(bal.x) * 1000 < 6.0, `Expected < 6 mm park err, got ${(Math.abs(bal.x) * 1000).toFixed(2)} mm`);
});

test('Act 6 Kipinä MOSFET + Thrust Seesaw: catches 42V kickback without 1N5819 diode and settles seesaw', () => {
  const noDiode = evaluateDroneMosfet({ hasFlybackDiode: false });
  assert.equal(noDiode.ok, false);
  assert.ok(noDiode.kickbackV > 40);

  const seesaw = new ThrustSeesawSim();
  seesaw.commandStep(15);
  for (let i = 0; i < 100; i++) seesaw.step(0.02, true);
  assert.ok(Math.abs(seesaw.angleDeg - 15) < 1.0, `Expected settle near 15 deg, got ${seesaw.angleDeg}`);
});

test('Act 7 Mushroom Walker & Act 8 Twin Catch: stall torque < 19%, analytical 2-link IK exact & rally catches', () => {
  const walker = new MushroomWalkerSim();
  walker.step(0.5);
  assert.ok(walker.kneeTorquePct <= 19, `Expected <= 19% stall torque, got ${walker.kneeTorquePct}%`);

  const ik = solve2LinkIK(90, 45, 72, 68);
  const fx = 72 * Math.cos(ik.shoulder) + 68 * Math.cos(ik.shoulder + ik.elbow);
  const fz = 72 * Math.sin(ik.shoulder) + 68 * Math.sin(ik.shoulder + ik.elbow);
  assert.ok(Math.hypot(fx - 90, fz - 45) < 0.01, 'Analytical 2-link IK forward kinematics must match target');

  const catchSim = new TwinCatchSim();
  for (let i = 0; i < 200; i++) catchSim.step(0.02);
  assert.ok(catchSim.catches >= 2, `Expected >= 2 catches in 4s rally, got ${catchSim.catches}`);
});

// ---- P01 wiring matches Joona's real board (plan of record: narrated video / wire_map.py) ----

test('P01 plan: every Atelier step matches wiring.json (holes, GPIOs, resistor values)', () => {
  const planWires = PLAN.wires.map((w) => wireKey(w.from, w.to)).sort();
  const atelierWires = stepWires().map((w) => wireKey(w.from, w.to)).sort();
  assert.deepEqual(atelierWires, planWires, 'wire endpoints differ from wiring.json');

  const planRes = PLAN.components
    .filter((c) => c.kind === 'resistor')
    .map((c) => `${c.ohms} ${wireKey(c.between[0], c.between[1])}`)
    .sort();
  const atelierRes = stepResistors().map((r) => `${r.ohms} ${wireKey(r.between[0], r.between[1])}`).sort();
  assert.deepEqual(atelierRes, planRes, 'resistor holes or values differ from wiring.json');

  const gpios = new Set(stepWires().flatMap((w) => [w.from, w.to]).filter(([c, p]) => c === 'tb' && p.startsWith('GPIO')).map(([, p]) => p));
  assert.deepEqual([...gpios].sort(), ['GPIO16', 'GPIO18', 'GPIO26']);

  // The narrated layout itself: 1k line 10 -> line 15, 2k line 15 -> - rail, ECHO -> line 10, line 15 -> GPIO26,
  // TRIG -> GPIO16, orange -> GPIO18, and the two T-board -> rail jumpers.
  const r1 = stepResistors().find((r) => r.ohms === 1000);
  const r2 = stepResistors().find((r) => r.ohms === 2000);
  assert.deepEqual(r1.between.map(([, h]) => lineOf(h)).sort((a, b) => a - b), [10, 15]);
  assert.equal(lineOf(r2.between[0][1]), 15);
  assert.match(r2.between[1][1], /^-T\d+$/);
  const to = (comp, pin) => stepWires().find((w) => endKey(w.from) === `${comp}:${pin}` || endKey(w.to) === `${comp}:${pin}`);
  const other = (w, comp, pin) => (endKey(w.from) === `${comp}:${pin}` ? w.to : w.from);
  assert.equal(lineOf(other(to('sonar', 'ECHO'), 'sonar', 'ECHO')[1]), 10);
  assert.equal(lineOf(other(to('tb', 'GPIO26'), 'tb', 'GPIO26')[1]), 15);
  assert.deepEqual(other(to('sonar', 'TRIG'), 'sonar', 'TRIG'), ['tb', 'GPIO16']);
  assert.deepEqual(other(to('servo', 'SIG'), 'servo', 'SIG'), ['tb', 'GPIO18']);
  assert.match(other(to('tb', '5V0'), 'tb', '5V0')[1], /^\+T\d+$/);
  assert.match(other(to('tb', 'GND'), 'tb', 'GND')[1], /^-T\d+$/);
  // Divider holes on the top half (rows f-j, next to the top rails), all in one line strip each
  for (const h of [...r1.between, r2.between[0]].map(([, hole]) => hole)) assert.match(h, /^[f-j]\d+$/);
});

test('P01 plan: kit resistors are blue 5-band (1k brown-black-black-brown, 2k red-black-black-brown)', () => {
  assert.deepEqual(RESISTOR_BANDS[1000].slice(0, 4), ['brown', 'black', 'black', 'brown']);
  assert.deepEqual(RESISTOR_BANDS[2000].slice(0, 4), ['red', 'black', 'black', 'brown']);
  for (const c of PLAN.components.filter((x) => x.kind === 'resistor')) {
    assert.deepEqual(c.bands, RESISTOR_BANDS[c.ohms], `wiring.json bands for ${c.id}`);
  }
});

test('P01 plan: the divider puts 3.2-3.4 V on line 15 and GPIO26 with the real plan', () => {
  const res = evaluateCircuit({ wires: stepWires(), resistors: stepResistors(), checkRoommatePins: true, mode: 'ballbeam' });
  assert.equal(res.ok, true, JSON.stringify(res.faults));
  const line15 = res.voltageOf('bb', 'f15');
  assert.ok(line15 !== null && line15 >= 3.2 && line15 <= 3.4, `line 15 = ${line15} V`);
  assert.ok(res.ballbeam.echoVoltage >= 3.2 && res.ballbeam.echoVoltage <= 3.4, `GPIO26 = ${res.ballbeam.echoVoltage} V`);
  assert.equal(res.voltageOf('bb', 'j10'), 5.0, 'line 10 carries the 5 V echo pulse');
  assert.equal(res.ballbeam.ready, true);
});

test('P01 plan: the rails stay unpowered until the two T-board jumper steps are placed', () => {
  const ids = new Set(BALLBEAM_WIRING_STEPS.map((s) => s.id));
  assert.ok(ids.has('step_p1') && ids.has('step_p2'), 'missing the 5V0 / GND jumper steps');
  const noJumpers = BALLBEAM_WIRING_STEPS.filter((s) => s.id !== 'step_p1' && s.id !== 'step_p2');
  const res = evaluateCircuit({ wires: stepWires(noJumpers), resistors: stepResistors(noJumpers), mode: 'ballbeam' });
  assert.equal(res.voltageOf('bb', '+T20'), null, '+ rail must float without jumper 1');
  assert.equal(res.ballbeam.sonarPowered, false);
  assert.equal(res.ballbeam.servoOk, false);
  assert.equal(res.ballbeam.ready, false);
  const only5v = BALLBEAM_WIRING_STEPS.filter((s) => s.id !== 'step_p2');
  assert.equal(evaluateCircuit({ wires: stepWires(only5v), resistors: stepResistors(only5v) }).ballbeam.ready, false);
});

test('P01 mechanics: the horn seats at vernier slide -1, 0, +1 only (assembly_check.json, T = 15.0)', () => {
  const seated = [];
  for (let slide = -4; slide <= 4; slide++) {
    const chk = runTwinSelfChecks({ sensorFacing: 'inward', beamVariant: 'v3_post', wallSlideMm: slide });
    if (chk.checks.find((c) => c.id === 'vernier_horn_seat').pass) seated.push(slide);
  }
  assert.deepEqual(seated, [-1, 0, 1]);
  // The sim agrees: at +2 the horn binds and the beam cannot follow a tilt command.
  const sim = new BallBeamSim({ wallSlideMm: 2, initialBallMm: 0 });
  for (let i = 0; i < 50; i++) sim.step(0.02, false, 0.25);
  assert.ok(Math.abs(sim.tilt) < 0.01, `slide +2 must not tilt, got ${sim.tilt}`);
});

test('P01 servo: pulse at +-0.30 rad is 1.5 +- 0.19 ms (SG90-class), and the beam never passes 0.30 rad', () => {
  const sim = new BallBeamSim();
  sim.cmdTilt = 0;
  assert.ok(Math.abs(sim.servoPulseMs() - 1.5) < 1e-9);
  sim.cmdTilt = 0.30;
  assert.ok(Math.abs(sim.servoPulseMs() - 1.69) <= 0.02, `+0.30 rad -> ${sim.servoPulseMs()} ms`);
  sim.cmdTilt = -0.30;
  assert.ok(Math.abs(sim.servoPulseMs() - 1.31) <= 0.02, `-0.30 rad -> ${sim.servoPulseMs()} ms`);

  const s2 = new BallBeamSim({ initialBallMm: 0 });
  let maxTilt = 0;
  for (let i = 0; i < 200; i++) {
    s2.step(0.02, false, i < 100 ? 0.30 : -0.30);
    maxTilt = Math.max(maxTilt, Math.abs(s2.tilt));
  }
  assert.ok(maxTilt <= 0.30 + 1e-9, `beam reached ${maxTilt} rad`);
});

test('v2.0.0 Ohm’s Law resistor currents (mA), power (mW), thermal overload & live net inspection', () => {
  const res = evaluateCircuit({ wires: stepWires(), resistors: stepResistors(), checkRoommatePins: true, mode: 'ballbeam' });
  const r1 = res.resistorStates.get('r1');
  const r2 = res.resistorStates.get('r2');
  assert.ok(r1 && Math.abs(r1.currentMa - 1.67) < 0.05, `Expected r1 ~1.67 mA, got ${r1?.currentMa}`);
  assert.ok(Math.abs(r1.powerMw - 2.78) < 0.1, `Expected r1 ~2.78 mW, got ${r1?.powerMw}`);
  assert.equal(r1.overloaded, false);
  assert.ok(r2 && Math.abs(r2.currentMa - 1.67) < 0.05, `Expected r2 ~1.67 mA, got ${r2?.currentMa}`);
  assert.ok(Math.abs(r2.powerMw - 5.56) < 0.1, `Expected r2 ~5.56 mW, got ${r2?.powerMw}`);

  const net15 = res.inspectNet('bb', 'f15');
  assert.ok(Math.abs(net15.volts - 3.33) < 0.05, `Expected f15 3.33 V, got ${net15.volts}`);
  assert.ok(net15.members.length >= 2, 'f15 net must report connected members for hover X-ray');

  // Act 0 series 220 ohm resistor branch current & power
  const act0Wires = ACT0_LED_STEPS.filter((s) => s.type === 'wire').map((s) => s.wire);
  const act0Resistors = ACT0_LED_STEPS.filter((s) => s.type === 'resistor').map((s) => s.resistor);
  const act0Res = evaluateCircuit({
    wires: act0Wires,
    resistors: act0Resistors,
    leds: [{ id: 'led1', anode: ['bb', 'c24'], cathode: ['bb', 'c26'], vf: 2.0 }],
    mode: 'act0_led',
  });
  const rLed = act0Res.resistorStates.get('r_led');
  assert.ok(rLed && Math.abs(rLed.currentMa - 5.91) < 0.1, `Expected r_led ~5.91 mA, got ${rLed?.currentMa}`);
  assert.ok(Math.abs(rLed.powerMw - 7.68) < 0.2, `Expected r_led ~7.68 mW, got ${rLed?.powerMw}`);

  // Bottom rails (+B/-B) and 1/4 W (250 mW) resistor overload detection!
  const hot = evaluateCircuit({
    wires: [
      { id: 'b1', from: ['tb', '5V0'], to: ['bb', '+B20'] },
      { id: 'b2', from: ['tb', 'GND'], to: ['bb', '-B20'] },
    ],
    resistors: [{ id: 'hot_r', between: [['bb', '+B15'], ['bb', '-B15']], ohms: 10 }],
    mode: 'sandbox',
  });
  const hotState = hot.resistorStates.get('hot_r');
  assert.equal(hotState.overloaded, true, '10 ohm across 5 V dissipates 2500 mW (> 250 mW 1/4W limit)!');
  assert.ok(hotState.powerMw >= 2499);
});

test('ATELIER_ABOUT: single source of truth documents WIP, Amazon parts wait, January 2027, site & real-life inspirations, zero printed claims', () => {
  const combined = [
    ATELIER_ABOUT.title,
    ATELIER_ABOUT.shortNote,
    ...ATELIER_ABOUT.statusParagraphs,
    ATELIER_ABOUT.realLifeBaseIntro,
    ...ATELIER_ABOUT.siteInspirations.flatMap((x) => [x.name, x.url || '', x.detail]),
    ...ATELIER_ABOUT.realLifeProjects.flatMap((x) => [x.act, x.name, x.detail]),
  ].join(' ');
  assert.match(combined, /work in progress/i);
  assert.match(combined, /amazon/i);
  assert.match(combined, /january 2027/i);
  assert.match(combined, /robotics-engineering\.fullist\.dev/i);
  assert.match(combined, /0xKapri/i);
  assert.match(combined, /Ongo/i);
  assert.match(combined, /Microduck/i);
  assert.equal(/\bprinted\b/i.test(combined), false, 'ATELIER_ABOUT must not contain unverified "printed" claims');
});
