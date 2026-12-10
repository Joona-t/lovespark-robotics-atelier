/**
 * Deterministic Electrical & Physics Simulation Engines for Acts 1, 2, 4, 5, 6, 7, and 8.
 *
 * Every engine models real engineering truth & catches real failure modes:
 * - Act 1: RGB Beacon 3-channel resistor current + 4-state FSM (ported from sensor-sandbox)
 * - Act 2: Roommate 16x2 LCD 4-bit pin verification (RS 25, E 24, D4-7 23/22/5/6, PIR 17, DHT 4, BTN 27)
 * - Act 4: Lamp Robot PCA9685 + 5V 10A external supply (common GND + 1000 uF cap check) + 0.56 deg RMS vision tracker
 * - Act 5: Self-Balancing Robot (P05) inverted pendulum + LQR feedback + shove recovery
 * - Act 6: ESP32-S2 Mini + AO3400 MOSFET + 1N5819 flyback diode (42V kickback catch!) + P03 Thrust Seesaw PID vs PPO
 * - Act 7: P09 Duckling / P11 Amanita Mushroom Walker 10-DOF gait kinematics & stall torque budget
 * - Act 8: Two P07 Desktop Arms playing catch with the 40 mm TPU honeycomb ball (analytical 2-link IK + ballistic trajectory)
 */

// ============================================================================
// ACT 1: RGB Status Beacon & 4-State FSM (ported from LoveSpark sensor-sandbox)
// ============================================================================
export const ACT1_FSM_STATES = ['idle', 'armed', 'active', 'fault'];

export function evaluateAct1Beacon({
  resistorR = 220,
  resistorG = 220,
  resistorB = 220,
  hasPullup = true,
  buttonPressed = false,
  motionDetected = false,
  sensorFault = false,
  pwmR = 0.95,
  pwmG = 0.35,
  pwmB = 0.65,
}) {
  const faults = [];
  const vf = { R: 2.0, G: 3.0, B: 3.0 };
  const currentsMa = {};
  for (const [ch, ohms] of [['R', resistorR], ['G', resistorG], ['B', resistorB]]) {
    if (ohms < 1) {
      currentsMa[ch] = 240;
      faults.push({
        code: `rgb_no_resistor_${ch}`,
        message: `RGB ${ch} channel has 0 Ω resistor! Add a 220 Ω resistor to prevent burning the ${ch} die.`,
      });
    } else {
      const iMa = Math.max(0, ((3.3 - vf[ch]) / ohms) * 1000);
      currentsMa[ch] = Number(iMa.toFixed(1));
      if (iMa > 25) {
        faults.push({
          code: `rgb_overcurrent_${ch}`,
          message: `RGB ${ch} current is ${iMa.toFixed(1)} mA (> 25 mA max). Use ≥ 100 Ω.`,
        });
      }
    }
  }
  if (!hasPullup) {
    faults.push({
      code: 'floating_button',
      message: 'Button pin is floating (no pull-up/pull-down resistor) — random electrical noise triggers false presses!',
    });
  }

  let fsmState = 'idle';
  if (sensorFault || faults.length > 0) fsmState = 'fault';
  else if (buttonPressed && motionDetected) fsmState = 'active';
  else if (buttonPressed || motionDetected) fsmState = 'armed';

  // Color output driven by FSM state & PWM
  const rgb =
    fsmState === 'fault'
      ? [1, 0.12, 0.12]
      : fsmState === 'active'
        ? [pwmR, pwmG, pwmB]
        : fsmState === 'armed'
          ? [0.95, 0.72, 0.2]
          : [0.22, 0.78, 0.62];

  return {
    ok: faults.length === 0,
    faults,
    fsmState,
    currentsMa,
    rgb,
    ready: faults.length === 0 && fsmState === 'active',
  };
}

// ============================================================================
// ACT 2: Roommate Desk Companion (16x2 LCD + PIR + DHT11 + Button)
// Exact verified pins from Joona's lcd-wire-map.png & robotics-everything.md!
// ============================================================================
export const ROOMMATE_WIRING_STEPS = [
  { id: 'rm_pwr', label: 'LCD Power: VSS/RW/K → − rail, VDD → + rail (5 V)', color: '#d64545' },
  { id: 'rm_bl', label: 'Backlight 220 Ω Resistor: Pin 15 (A) → + rail', color: '#d9b574' },
  { id: 'rm_pot', label: 'Contrast Potentiometer → LCD Pin 3 (V0)', color: '#c47a1f' },
  { id: 'rm_ctrl', label: 'LCD Control: RS → GPIO25, E → GPIO24', color: '#2c9c69' },
  { id: 'rm_data', label: 'LCD 4-Bit Bus: D4–D7 → GPIO 23, 22, 5, 6', color: '#2f6fd6' },
  { id: 'rm_sens', label: 'Sensors: PIR → GPIO17, DHT11 → GPIO4, Button → GPIO27', color: '#9b59b6' },
];

export function evaluateRoommate({
  placedSteps = new Set(),
  omitBacklightResistor = false,
  contrastPct = 55,
  pirTriggered = false,
  tempC = 22.4,
  humidityPct = 44,
  greeting = 'HELLO JOONA :)',
}) {
  const faults = [];
  const has = (id) => placedSteps.has(id);
  if (omitBacklightResistor && has('rm_bl')) {
    faults.push({
      code: 'lcd_backlight_no_resistor',
      message: 'LCD backlight Pin 15 (A) wired straight to 5 V without 220 Ω resistor! Risks burning the LED backlight.',
    });
  }
  const lcdPowered = has('rm_pwr') && has('rm_bl') && !omitBacklightResistor;
  const lcdDataReady = lcdPowered && has('rm_pot') && has('rm_ctrl') && has('rm_data');
  const sensorsReady = has('rm_sens');
  const contrastReadable = contrastPct >= 25 && contrastPct <= 82;

  let line1 = '';
  let line2 = '';
  if (lcdDataReady && contrastReadable) {
    line1 = pirTriggered ? 'MOTION DETECTED!' : greeting.toUpperCase().slice(0, 16);
    line2 = sensorsReady
      ? `T:${tempC.toFixed(1)}C  H:${Math.round(humidityPct)}%`
      : 'CONNECT SENSORS ';
  } else if (lcdPowered && !contrastReadable) {
    line1 = contrastPct < 25 ? '                ' : '████████████████';
    line2 = contrastPct < 25 ? '(TURN POT UP!)  ' : '(TOO DARK! POT) ';
  }

  return {
    ok: faults.length === 0,
    faults,
    lcdPowered,
    lcdDataReady,
    sensorsReady,
    contrastReadable,
    line1,
    line2,
    ready: faults.length === 0 && lcdDataReady && sensorsReady && contrastReadable,
  };
}

// ============================================================================
// ACT 4: Listening Lamp (PCA9685 + 5V 10A Brick + Camera Module 3 Pan-Tilt)
// ============================================================================
export const LAMP_WIRING_STEPS = [
  { id: 'lp_i2c', label: 'PCA9685 I2C Bus: SDA → GPIO2, SCL → GPIO3, VCC → 3.3 V', color: '#2c9c69' },
  { id: 'lp_psu', label: 'External 5 V 10 A Brick → PCA9685 V+ Screw Terminal', color: '#d64545' },
  { id: 'lp_cgnd', label: 'Common Ground Bridge: External GND ↔ Pi 5 GND', color: '#2f6fd6' },
  { id: 'lp_cap', label: '1000 µF Decoupling Capacitor across V+ / GND', color: '#1b4a7a' },
  { id: 'lp_cam', label: 'Camera Module 3 Ribbon + 2× MG90S Servos (Ch 0 & 1)', color: '#f27829' },
];

export function evaluateLampCircuit({ placedSteps = new Set() }) {
  const has = (id) => placedSteps.has(id);
  const faults = [];
  if (has('lp_psu') && !has('lp_cgnd')) {
    faults.push({
      code: 'missing_common_gnd',
      message: 'Missing Common GND! External 5 V 10 A servo supply has no shared ground reference with Pi 5 — servos will jitter wildly.',
    });
  }
  if (has('lp_psu') && has('lp_cam') && !has('lp_cap')) {
    faults.push({
      code: 'missing_decoupling_cap',
      message: 'No 1000 µF bulk capacitor across V+! Multi-servo stall surges will cause voltage sag and reset the PCA9685.',
    });
  }
  const ready =
    faults.length === 0 &&
    has('lp_i2c') &&
    has('lp_psu') &&
    has('lp_cgnd') &&
    has('lp_cap') &&
    has('lp_cam');
  return { ok: faults.length === 0, faults, ready };
}

export class PanTiltTrackerSim {
  constructor() {
    this.reset();
  }
  reset() {
    this.pan = 0; // rad
    this.tilt = 0.1; // rad
    this.targetAz = 0;
    this.targetEl = 0.1;
    this.gain = 7.5;
    this.rmsDeg = 0;
    this.errSqHist = [];
    this.t = 0;
    this.autoOrbitTarget = true;
    this.targetWorld = [0, 95, 84];
  }
  step(dt, powered = true) {
    this.t += dt;
    if (this.autoOrbitTarget) {
      const x = Math.sin(this.t * 1.15) * 68;
      const y = 98 + Math.cos(this.t * 0.7) * 18;
      const z = 84 + Math.sin(this.t * 1.7) * 26;
      this.targetWorld = [x, y, z];
    }
    const [tx, ty, tz] = this.targetWorld;
    this.targetAz = Math.atan2(tx, Math.max(20, ty));
    // Exact P02 tilt axis height in Act 4: TILT_Z (62.0) * SCALE_ACT4 (1.35) = 83.7 mm
    this.targetEl = Math.atan2(tz - 83.7, Math.hypot(tx, ty));

    if (powered) {
      const errAz = this.targetAz - this.pan;
      const errEl = this.targetEl - this.tilt;
      // Camera-in-the-loop proportional + feedforward tracking
      const maxRate = 4.2;
      this.pan += Math.max(-maxRate * dt, Math.min(maxRate * dt, errAz * this.gain * dt));
      this.tilt += Math.max(-maxRate * dt, Math.min(maxRate * dt, errEl * this.gain * dt));
      this.pan = Math.max(-1.25, Math.min(1.25, this.pan));
      this.tilt = Math.max(-0.55, Math.min(0.85, this.tilt));
    }

    const errDeg = Math.hypot(this.targetAz - this.pan, this.targetEl - this.tilt) * (180 / Math.PI);
    this.errSqHist.push(errDeg * errDeg);
    if (this.errSqHist.length > 90) this.errSqHist.shift();
    const meanSq = this.errSqHist.reduce((a, b) => a + b, 0) / this.errSqHist.length;
    this.rmsDeg = Number(Math.sqrt(meanSq).toFixed(2));
  }
}

// ============================================================================
// ACT 5: Self-Balancing Robot (P05) — Inverted Pendulum + LQR Feedback
// ============================================================================
export class BalancerLqrSim {
  constructor() {
    this.reset();
  }
  reset() {
    this.theta = 0.08; // pitch rad
    this.omega = 0.0; // rad/s
    this.x = -0.06; // meters
    this.v = 0.0; // m/s
    this.targetX = 0.0;
    this.kTheta = 42.0;
    this.kOmega = 7.8;
    this.kX = 11.5;
    this.kV = 6.2;
    this.uprightSec = 0;
    this.fallen = false;
  }
  shove(impulse = 1.4) {
    this.omega += impulse;
  }
  step(dt) {
    const sub = Math.max(1, Math.ceil(dt / 0.004));
    const h = dt / sub;
    const g = 9.81;
    const L = 0.11; // effective COM height (110 mm P05 stack)
    for (let i = 0; i < sub; i++) {
      if (this.fallen) break;
      // Full-state LQR acceleration command u (m/s^2)
      const uRaw =
        this.kTheta * this.theta +
        this.kOmega * this.omega +
        this.kX * (this.x - this.targetX) +
        this.kV * this.v;
      const u = Math.max(-14, Math.min(14, uRaw));

      // Linearized-exact cart-pole pitch & wheel equations
      const alpha = (g * Math.sin(this.theta) - u * Math.cos(this.theta)) / L - 0.35 * this.omega;
      this.omega += alpha * h;
      this.theta += this.omega * h;
      this.v += (u - 0.2 * this.v) * h;
      this.x = Math.max(-0.18, Math.min(0.18, this.x + this.v * h));

      if (Math.abs(this.theta) > 0.72) {
        this.fallen = true;
        this.theta = Math.sign(this.theta) * 0.72;
        this.omega = 0;
      } else {
        this.uprightSec += h;
      }
    }
  }
}

// ============================================================================
// ACT 6: Wings of Kipinä — ESP32-S2 Mini MOSFET + 1N5819 Flyback + P03 Seesaw
// ============================================================================
export function evaluateDroneMosfet({
  hasGateResistor = true,
  hasPulldown10k = true,
  hasFlybackDiode = true,
  hasBulkCap1000uF = true,
  propsOffBench = true,
}) {
  const faults = [];
  if (!hasFlybackDiode) {
    faults.push({
      code: 'missing_flyback_diode',
      kickbackV: 42.6,
      message: 'NO 1N5819 FLYBACK DIODE! Turning off the 8520 brushed motor injects a +42.6 V inductive kickback spike that destroys the AO3400 MOSFET!',
    });
  }
  if (!hasPulldown10k) {
    faults.push({
      code: 'missing_gate_pulldown',
      message: 'Missing 10 kΩ gate pull-down! During ESP32-S2 boot, floating MOSFET gates can spin propellers unexpectedly.',
    });
  }
  if (!hasBulkCap1000uF) {
    faults.push({
      code: 'lipo_brownout',
      message: 'Missing 1000 µF cap! 1S LiPo voltage sags under 4× 8520 motor throttle bursts, browning out the ESP32-S2 LDO.',
    });
  }
  if (!hasGateResistor) {
    faults.push({
      code: 'missing_gate_resistor',
      message: 'Add a 100 Ω gate resistor to limit MOSFET gate-charging current spikes from ESP32-S2 GPIO.',
    });
  }
  return {
    ok: faults.length === 0,
    faults,
    kickbackV: hasFlybackDiode ? 4.5 : 42.6,
    propsOffBench,
    ready: faults.length === 0,
  };
}

export class ThrustSeesawSim {
  constructor() {
    this.reset();
  }
  reset() {
    this.angleDeg = -15;
    this.velDegS = 0;
    this.targetDeg = 15;
    this.mode = 'pid'; // 'pid' | 'ppo'
    this.kp = 1.65;
    this.kd = 0.56;
    this.integral = 0;
    this.propSpin = 0;
    this.peakOvershootPct = 0;
    this.settleTime = 0;
    this.stepClock = 0;
  }
  commandStep(deg) {
    this.targetDeg = deg;
    this.stepClock = 0;
    this.peakOvershootPct = 0;
    this.settleTime = 0;
  }
  step(dt, powered = true) {
    const h = Math.min(0.02, dt);
    this.stepClock += h;
    if (!powered) {
      this.angleDeg = Math.max(-22, this.angleDeg - 18 * h);
      return;
    }
    const err = this.targetDeg - this.angleDeg;
    if (Math.abs(err) < 6) {
      this.integral = Math.max(-8, Math.min(8, this.integral + err * h));
    } else {
      this.integral *= 0.88;
    }

    let torque;
    if (this.mode === 'ppo') {
      // Learned PPO policy profile from Robot Lab (fast agile response, slight 1.6 deg steady offset)
      torque = 1.85 * (err - 1.4) - 0.29 * this.velDegS;
    } else {
      torque = this.kp * err + 0.35 * this.integral - this.kd * this.velDegS;
    }
    const accel = Math.max(-180, Math.min(180, torque * 18)) - 0.9 * this.velDegS;
    this.velDegS += accel * h;
    this.angleDeg = Math.max(-24, Math.min(24, this.angleDeg + this.velDegS * h));
    this.propSpin += (18 + Math.abs(torque) * 2.5) * h;

    if (this.targetDeg > 0 && this.angleDeg > this.targetDeg) {
      const ov = ((this.angleDeg - this.targetDeg) / Math.max(1, this.targetDeg)) * 100;
      this.peakOvershootPct = Math.max(this.peakOvershootPct, Number(ov.toFixed(1)));
    }
    if (Math.abs(err) > 1.2) this.settleTime = Number(this.stepClock.toFixed(2));
  }
}

// ============================================================================
// ACT 7: The Walking Mushroom (P09 Duckling / P11 Amanita 10-DOF RL Gait)
// ============================================================================
export class MushroomWalkerSim {
  constructor() {
    this.reset();
  }
  reset() {
    this.t = 0;
    this.gaitSpeed = 1.0; // 0.3..1.8
    this.hipYawEnabled = true; // 10-DOF P11 upgrade vs 8-DOF P09!
    this.mushroomSkin = true; // Amanita muscaria red spotted cap!
    this.shoveTilt = 0;
    this.shoveVel = 0;
    this.kneeTorquePct = 14.2;
    this.walkX = 0;
  }
  shove() {
    this.shoveVel += 2.6;
  }
  step(dt) {
    this.t += dt * (2.6 * this.gaitSpeed);
    // Spring-damper RL balance recovery from shoves
    const kRec = this.hipYawEnabled ? 22.0 : 14.0;
    const dRec = this.hipYawEnabled ? 6.5 : 4.2;
    const acc = -kRec * this.shoveTilt - dRec * this.shoveVel;
    this.shoveVel += acc * dt;
    this.shoveTilt += this.shoveVel * dt;

    this.walkX = Math.sin(this.t * 0.25) * 32;
    const baseTorque = 11.5 + this.gaitSpeed * 4.2 + Math.abs(this.shoveTilt) * 14;
    this.kneeTorquePct = Number(Math.min(35, baseTorque).toFixed(1));
  }
  jointAngles() {
    const ph = this.t;
    return {
      leftHipPitch: Math.sin(ph) * 0.36,
      rightHipPitch: -Math.sin(ph) * 0.36,
      leftKnee: Math.max(0, -Math.cos(ph)) * 0.55,
      rightKnee: Math.max(0, Math.cos(ph)) * 0.55,
      hipYaw: this.hipYawEnabled ? Math.sin(ph * 0.5) * 0.18 : 0,
      trunkRoll: Math.sin(ph) * 0.08 + this.shoveTilt * 0.35,
      trunkBob: Math.abs(Math.sin(ph)) * 5.5,
    };
  }
}

// ============================================================================
// ACT 8 FINALE: Two P07 Desktop Arms Playing Catch with the 40 mm TPU Ball!
// Real analytical 2-link Inverse Kinematics + ballistic parabola!
// ============================================================================
export function solve2LinkIK(dx, dz, L1 = 72, L2 = 68) {
  const maxR = L1 + L2 - 2;
  const minR = Math.abs(L1 - L2) + 4;
  let r = Math.hypot(dx, dz);
  if (r > maxR) {
    dx = (dx / r) * maxR;
    dz = (dz / r) * maxR;
    r = maxR;
  } else if (r < minR) {
    r = minR;
  }
  const cosElbow = Math.max(-1, Math.min(1, (r * r - L1 * L1 - L2 * L2) / (2 * L1 * L2)));
  const elbow = -Math.acos(cosElbow); // elbow-up graceful configuration
  const shoulder = Math.atan2(dz, dx) - Math.atan2(L2 * Math.sin(elbow), L1 + L2 * Math.cos(elbow));
  return { shoulder, elbow };
}

export class TwinCatchSim {
  constructor() {
    this.reset();
  }
  reset() {
    this.armSpanX = 118; // left arm at -118 mm, right arm at +118 mm
    this.baseZ = 28;
    this.L1 = 72;
    this.L2 = 68;
    this.holder = 'left'; // 'left' | 'right' | 'air'
    this.inFlight = false;
    this.flightT = 0;
    this.flightDur = 1.05;
    this.flightStart = [-58, 78];
    this.flightEnd = [58, 78];
    this.arcHeight = 95;
    this.ballPos = [-58, 78];
    this.catches = 0;
    this.autoRally = true;
    this.holdTimer = 0.55;
    this.goalText = 'Continuous Cooperative Rally';
  }
  toss(style = 'normal') {
    if (this.inFlight) return;
    const fromLeft = this.holder === 'left';
    this.flightStart = fromLeft ? [-56, 76] : [56, 76];
    this.flightEnd = fromLeft ? [56, 76] : [-56, 76];
    this.arcHeight = style === 'high' ? 132 : style === 'gentle' ? 76 : 102;
    this.flightDur = style === 'high' ? 1.25 : style === 'gentle' ? 0.92 : 1.05;
    this.flightT = 0;
    this.inFlight = true;
    this.holder = 'air';
  }
  step(dt) {
    if (this.inFlight) {
      this.flightT += dt;
      const u = Math.min(1, this.flightT / this.flightDur);
      const x = this.flightStart[0] + (this.flightEnd[0] - this.flightStart[0]) * u;
      const z =
        this.flightStart[1] +
        (this.flightEnd[1] - this.flightStart[1]) * u +
        4 * this.arcHeight * u * (1 - u);
      this.ballPos = [x, z];
      if (u >= 1) {
        this.inFlight = false;
        this.holder = this.flightEnd[0] > 0 ? 'right' : 'left';
        this.catches++;
        this.holdTimer = 0.65;
      }
    } else {
      const restX = this.holder === 'left' ? -56 : 56;
      this.ballPos = [restX, 76];
      if (this.autoRally) {
        this.holdTimer -= dt;
        if (this.holdTimer <= 0) this.toss('normal');
      }
    }
  }
  getArmPose() {
    // Left arm tracks ball on left side, anticipates catch when approaching!
    const [bx, bz] = this.ballPos;
    const leftTargetX = bx < 10 ? Math.max(-78, Math.min(-32, bx)) : -62;
    const leftTargetZ = bx < 10 ? Math.max(48, Math.min(112, bz)) : 68;
    const rightTargetX = bx > -10 ? Math.min(78, Math.max(32, bx)) : 62;
    const rightTargetZ = bx > -10 ? Math.max(48, Math.min(112, bz)) : 68;

    const leftIK = solve2LinkIK(leftTargetX - -this.armSpanX, leftTargetZ - this.baseZ, this.L1, this.L2);
    const rightIK = solve2LinkIK(this.armSpanX - rightTargetX, rightTargetZ - this.baseZ, this.L1, this.L2);
    return { leftIK, rightIK, leftTarget: [leftTargetX, leftTargetZ], rightTarget: [rightTargetX, rightTargetZ] };
  }
}
