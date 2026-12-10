import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateCircuit,
  BALLBEAM_WIRING_STEPS,
  ACT0_LED_STEPS,
} from '../src/sim/circuit.js';
import {
  BallBeamSim,
  runTwinSelfChecks,
  runAcceptanceBenchmark,
} from '../src/sim/ballbeam_physics.js';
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
  const m = res.probe(['bb', 'g56'], ['bb', '-T55']);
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
    wires: [{ id: 'short', from: ['bb', '+T10'], to: ['bb', '-T10'] }],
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

test('Twin self-check: catches all 3 real BENCHMARK.md defects (backwards sonar, v2 wall, vernier wall)', () => {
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

  // Real BENCHMARK Run 1 defect: beam v2 wall blinds sonar -> must FAIL acceptance test!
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
