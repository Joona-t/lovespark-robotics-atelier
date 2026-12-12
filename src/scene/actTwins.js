/**
 * Articulated, Photo-Accurate 3D Hardware Twins for Acts 1, 2, 4, 5, 6, 7, and 8 (Z-up, mm).
 *
 * Every build uses exact 0.00 mm CAD body-frame transforms (`cadTransforms.js`),
 * authentic electronic sub-assemblies (`hardwareKit.js`), live physical fault/force
 * visualizers (thrust downwash cones, LQR torque arrows, ZMP support polygon, MOSFET
 * avalanche arcs), and universal hover inspection (`tagInspectable`).
 */
import * as THREE from '../../public/vendor/three.bundle.js';
import {
  createCelMaterial,
  makeCelMesh,
  decodePackedGeometry,
} from '../render/celShader.js';
import { createLcdTexture } from '../render/textures.js';
import {
  ROOMMATE_CAD,
  P02_CAD,
  P03_CAD,
  P05_CAD,
  P07_CAD,
  P09_CAD,
} from './cadTransforms.js';
import {
  buildRealMicroServo,
  buildRealPca9685Board,
  buildRealEsp32S2Stage,
  buildRealDht11,
  buildRealTrimmerPot,
} from './hardwareKit.js';
import { tagInspectable } from './inspector.js';

// ============================================================================
// ACT 1: RGB Diffuser Beacon + 4-Leg Tactile Switch + HC-SR501 PIR
// ============================================================================
export function buildAct1Twin() {
  const root = new THREE.Group();
  root.position.set(16, 48, 0);

  let lastRes = null;
  let lastOpts = null;

  const plinth = makeCelMesh(new THREE.BoxGeometry(122, 74, 12), { color: 0xf6efe2, rimStrength: 0.2 }, 0.7);
  plinth.position.z = 6;
  tagInspectable(plinth, {
    id: 'act1_plinth',
    name: 'Act 1 Sensor Sandbox Plinth',
    category: 'MECHANICAL',
    spec: 'Desktop test fixture · Holds RGB beacon, tactile button & HC-SR501 PIR',
    role: 'Mounts the 4-state Finite State Machine (idle → armed → active → fault) inputs and outputs.',
  });
  root.add(plinth);

  // RGB Diffuser Beacon with 3 visible internal R/G/B LED dies inside translucent frosted dome!
  const beaconGroup = new THREE.Group();
  beaconGroup.position.set(-20, 0, 12);
  root.add(beaconGroup);

  const domeCollar = makeCelMesh(new THREE.CylinderGeometry(25.5, 27.5, 7, 24), { color: 0xf48ab8 }, 0.65);
  domeCollar.rotation.x = Math.PI / 2;
  domeCollar.position.z = 3.5;
  beaconGroup.add(domeCollar);

  // Three individual R / G / B internal emitter dies
  const dieR = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 2.2), new THREE.MeshBasicMaterial({ color: 0xff3b4d }));
  const dieG = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 2.2), new THREE.MeshBasicMaterial({ color: 0x32e088 }));
  const dieB = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 2.2), new THREE.MeshBasicMaterial({ color: 0x458cff }));
  dieR.position.set(-6, -3, 7.2);
  dieG.position.set(0, 5, 7.2);
  dieB.position.set(6, -3, 7.2);
  beaconGroup.add(dieR, dieG, dieB);

  const domeMat = createCelMaterial({
    color: 0x3ec98e,
    emissive: 0x28b878,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.84,
    rimStrength: 0.42,
  });
  const dome = makeCelMesh(new THREE.SphereGeometry(23.5, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), domeMat, 0.72);
  dome.rotation.x = Math.PI / 2;
  dome.position.z = 5.5;
  beaconGroup.add(dome);

  const glowLight = new THREE.PointLight(0x3ec98e, 1.8, 160, 0.5);
  glowLight.position.set(0, 0, 26);
  beaconGroup.add(glowLight);

  tagInspectable(beaconGroup, {
    id: 'act1_rgb_beacon',
    name: 'Common-Cathode RGB PWM Beacon',
    category: 'ACTUATOR',
    spec: '3× 220 Ω channel resistors · Vf: R 2.0 V, G/B 3.0 V · Imax = 25 mA/ch',
    role: 'Mixes 3 hardware PWM channels and reflects the live 4-state FSM output.',
    liveFn: () => {
      if (!lastRes) return '';
      return `FSM: ${lastRes.fsmState.toUpperCase()} · R ${lastRes.currentsMa.R}mA · G ${lastRes.currentsMa.G}mA · B ${lastRes.currentsMa.B}mA`;
    },
  });

  // Authentic Omron-style 4-pin tactile pushbutton switch with silver corner legs
  const btnGroup = new THREE.Group();
  btnGroup.position.set(32, -14, 12);
  root.add(btnGroup);
  const btnBase = makeCelMesh(new THREE.BoxGeometry(22, 22, 7.5), { color: 0x2a2d36 }, 0.52);
  btnBase.position.z = 3.75;
  btnGroup.add(btnBase);
  const btnPlate = makeCelMesh(new THREE.BoxGeometry(20, 20, 1.2), { color: 0xc8cfd8 }, 0.25);
  btnPlate.position.z = 7.8;
  btnGroup.add(btnPlate);
  for (const [lx, ly] of [[-11, -7], [11, -7], [-11, 7], [11, 7]]) {
    const pin = makeCelMesh(new THREE.BoxGeometry(2.2, 1.2, 4.5), { color: 0xd0d6de }, 0.14);
    pin.position.set(lx, ly, 2.2);
    btnGroup.add(pin);
  }
  const btnCap = makeCelMesh(new THREE.CylinderGeometry(7.8, 8.4, 6.5, 18), { color: 0xf25c78 }, 0.5);
  btnCap.rotation.x = Math.PI / 2;
  btnCap.position.z = 10.5;
  btnGroup.add(btnCap);

  tagInspectable(btnGroup, {
    id: 'act1_tactile_btn',
    name: 'Tactile Pushbutton Switch (10 kΩ Pull-Up)',
    category: 'SENSOR',
    spec: 'Momentary SPST · Active-LOW with 10 kΩ pull-up resistor',
    role: 'Without a pull-up resistor, the input pin floats and reads random electromagnetic noise!',
    liveFn: () => lastOpts ? `State: ${lastOpts.buttonPressed ? 'PRESSED (0 V)' : 'IDLE (3.3 V)'} · Pull-up: ${lastOpts.hasPullup ? '10 kΩ OK' : 'FLOATING!'}` : '',
  });

  // Authentic HC-SR501 PIR Sensor on green PCB with twin orange sensitivity/delay trimpots!
  const pirGroup = new THREE.Group();
  pirGroup.position.set(32, 18, 12);
  root.add(pirGroup);
  const pirPcb = makeCelMesh(new THREE.BoxGeometry(26, 24, 2.2), { color: 0x1f643c }, 0.42);
  pirPcb.position.z = 1.1;
  pirGroup.add(pirPcb);
  // Twin iconic orange HC-SR501 sensitivity & time-delay trimpots along edge
  for (const px of [-6.5, 6.5]) {
    const trim = makeCelMesh(new THREE.BoxGeometry(5.2, 5.2, 3.4), { color: 0xf28d35 }, 0.25);
    trim.position.set(px, -9.2, 3.8);
    pirGroup.add(trim);
  }
  const pirDome = makeCelMesh(
    new THREE.SphereGeometry(10.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
    { color: 0xf8f6ef, rimStrength: 0.28 },
    0.48
  );
  pirDome.rotation.x = Math.PI / 2;
  pirDome.position.set(0, 1.5, 2.2);
  pirGroup.add(pirDome);
  const pirRing = new THREE.Mesh(
    new THREE.RingGeometry(11.5, 14.5, 24),
    new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide, transparent: true, opacity: 0 })
  );
  pirRing.position.set(0, 1.5, 3.6);
  pirGroup.add(pirRing);

  tagInspectable(pirGroup, {
    id: 'act1_pir',
    name: 'HC-SR501 Pyroelectric PIR Motion Sensor',
    category: 'SENSOR',
    spec: 'Passive IR Fresnel lens · 3.3 V digital trigger · Twin Tx/Sx trimpots',
    role: 'Arms the beacon on motion detection; combined with button press enters ACTIVE state.',
    liveFn: () => lastOpts ? `Motion: ${lastOpts.motionDetected ? 'DETECTED (HIGH)' : 'Clear (LOW)'}` : '',
  });

  return {
    root,
    applyState(res, opts, t) {
      lastRes = res;
      lastOpts = opts;
      const col = new THREE.Color(res.rgb[0], res.rgb[1], res.rgb[2]);
      domeMat.color.copy(col);
      domeMat.emissive.copy(col);
      domeMat.emissiveIntensity = res.fsmState === 'fault' ? (Math.sin(t * 14) > 0 ? 1.15 : 0.2) : 0.72;
      glowLight.color.copy(col);
      glowLight.intensity = res.ok ? 2.0 : 1.4;
      btnCap.position.z = opts.buttonPressed ? 8.2 : 10.5;
      if (opts.motionDetected) {
        const wave = (t * 1.6) % 1;
        pirRing.scale.setScalar(0.8 + wave * 2.2);
        pirRing.material.opacity = (1 - wave) * 0.75;
      } else {
        pirRing.material.opacity = 0;
      }
    },
  };
}

// ============================================================================
// ACT 2: Joona's Roommate Desk Companion (Exact roommate_concept.py CAD!)
// ============================================================================
export function buildAct2Twin(propsData = {}) {
  const root = new THREE.Group();
  root.position.set(16, 48, 0);

  let lastRes = null;
  let lastOpts = null;

  const S = 0.95;
  const R = ROOMMATE_CAD;

  const unit = new THREE.Group();
  unit.scale.setScalar(S);
  unit.position.set(0, -R.BACK_Y * 0.5 * S, 0);
  root.add(unit);

  for (const sx of [-1, 1]) {
    const foot = makeCelMesh(
      new THREE.BoxGeometry(R.FOOT_SIZE[0], R.FOOT_SIZE[1], R.FOOT_SIZE[2]),
      { color: 0x3b404c, rimStrength: 0.2 },
      0.55
    );
    foot.position.set(sx * R.FOOT_X, R.FOOT_Y, R.FEET_H / 2);
    tagInspectable(foot, {
      id: `act2_foot_${sx}`,
      name: 'Roommate Anti-Slip Base Foot',
      category: 'MECHANICAL',
      spec: '30 × 32 × 8 mm · Elevates head enclosure to Z0 = 8.0 mm',
      role: 'Supports the Roommate enclosure cleanly above the ESD mat.',
    });
    unit.add(foot);
  }

  let headObj;
  if (propsData.roommate_head) {
    const geo = decodePackedGeometry(propsData.roommate_head);
    headObj = makeCelMesh(geo, { color: 0xf7f1e6, rimStrength: 0.28 }, 0.78);
    headObj.rotation.x = R.HEAD_ROT_X;
    headObj.position.set(0, 0, R.HEAD_POS_Z);
  } else {
    headObj = makeCelMesh(new THREE.BoxGeometry(R.W, R.BACK_Y, R.H), { color: 0xf7f1e6 }, 0.8);
    headObj.position.set(0, R.BACK_Y / 2, R.HEAD_POS_Z);
  }
  tagInspectable(headObj, {
    id: 'act2_head',
    name: 'Roommate Head Enclosure (CAD Twin)',
    category: 'MECHANICAL',
    spec: '140 × 60 × 104 mm · 2.4 mm walls · Cutouts for 1602A LCD, PIR, nose & DHT11 vents',
    role: 'Houses the 16×2 LCD, HC-SR501 PIR eye, tactile nose button, and glowing pink cheeks.',
  });
  unit.add(headObj);

  const backCover = makeCelMesh(
    new THREE.BoxGeometry(R.W - 14, 2.4, R.H - 14),
    { color: 0xf2e9da, rimStrength: 0.2 },
    0.55
  );
  backCover.position.set(0, R.BACK_Y + 0.6, R.HEAD_POS_Z);
  unit.add(backCover);

  // 16x2 HD44780 LCD Bezel & Live Character Display flush inside exact cutout
  const lcdGroup = new THREE.Group();
  const [bw, bd, bh] = R.LCD_BEZEL;
  const lcdBezel = makeCelMesh(new THREE.BoxGeometry(bw, bd, bh), { color: 0x1d232b, rimStrength: 0.16 }, 0.45);
  lcdBezel.position.set(0, bd / 2 + 0.2, R.LCD_Z);
  lcdGroup.add(lcdBezel);

  const lcdMat = new THREE.MeshBasicMaterial({ map: createLcdTexture('HELLO JOONA :)', 'T:22.4C  H:44%') });
  const lcdPlane = new THREE.Mesh(new THREE.PlaneGeometry(64.5, 17.5), lcdMat);
  lcdPlane.position.set(0, 0.05, R.LCD_Z);
  lcdPlane.rotation.x = Math.PI / 2;
  lcdGroup.add(lcdPlane);
  tagInspectable(lcdGroup, {
    id: 'act2_lcd',
    name: '16×2 HD44780 LCD Display (1602A)',
    category: 'ACTUATOR',
    spec: '4-bit bus: RS GP25 · E GP24 · D4–D7 GP23/22/5/6 · Pin 15 backlight via 220 Ω',
    role: 'Shows live greetings and DHT11 temperature/humidity; needs Pin 3 (V0) pot tuned 25–82%.',
    liveFn: () => lastRes ? (lastRes.lcdPowered ? `LCD ON · "${lastRes.line1.trim()}" / "${lastRes.line2.trim()}"` : 'LCD UNPOWERED · Wire VDD/VSS & 220 Ω backlight!') : '',
  });
  unit.add(lcdGroup);

  // PIR Fresnel Dome Eye
  const pirGroup = new THREE.Group();
  const pirCollar = makeCelMesh(new THREE.CylinderGeometry(R.PIR_DOME_R, R.PIR_DOME_R, 5.0, 20), { color: 0xf7f4ec }, 0.45);
  pirCollar.position.set(0, 3.5, R.PIR_Z);
  pirGroup.add(pirCollar);
  const pirEye = makeCelMesh(
    new THREE.SphereGeometry(R.PIR_DOME_R, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
    { color: 0xfaf7ef, rimStrength: 0.28 },
    0.52
  );
  pirEye.rotation.x = Math.PI;
  pirEye.position.set(0, 1.0, R.PIR_Z);
  pirGroup.add(pirEye);
  tagInspectable(pirGroup, {
    id: 'act2_pir',
    name: 'HC-SR501 PIR Eye Sensor',
    category: 'SENSOR',
    spec: 'GPIO17 digital interrupt · Ø22.8 mm Fresnel dome cutout',
    role: 'Triggers a live wake-up banner on the 16×2 LCD when someone walks up to the desk.',
    liveFn: () => lastOpts ? `PIR GPIO17: ${lastOpts.pirTriggered ? 'MOTION DETECTED (HIGH)' : 'Quiet (LOW)'}` : '',
  });
  unit.add(pirGroup);

  // Green Nose Pushbutton Cap
  const greenNose = makeCelMesh(
    new THREE.CylinderGeometry(R.NOSE_CAP_R, R.NOSE_CAP_R, 8.0, 18),
    { color: 0x2c9c69, rimStrength: 0.26 },
    0.48
  );
  greenNose.position.set(0, 2.0, R.NOSE_Z);
  tagInspectable(greenNose, {
    id: 'act2_nose',
    name: 'Tactile Green Nose Button',
    category: 'SENSOR',
    spec: 'GPIO27 · Ø11.5 mm cap protruding 2.0 mm past face',
    role: 'User interaction button for cycling Roommate display modes.',
  });
  unit.add(greenNose);

  // Translucent Sakura Pink Cheek Diffuser Plugs
  for (const sx of [-1, 1]) {
    const cheek = makeCelMesh(
      new THREE.CylinderGeometry(R.CHEEK_R, R.CHEEK_R, 2.6, 18),
      { color: 0xf48ab8, transparent: true, opacity: 0.86, emissive: 0xf48ab8, emissiveIntensity: 0.16, rimStrength: 0.3 },
      0.42
    );
    cheek.position.set(sx * R.CHEEK_X, 1.4, R.CHEEK_Z);
    tagInspectable(cheek, {
      id: `act2_cheek_${sx}`,
      name: 'Translucent Sakura Cheek Diffuser',
      category: 'ACTUATOR',
      spec: 'Ø14.8 mm diffuser · Backlit LED glow',
      role: 'Provides soft expressive cheek glow on Roommate’s face.',
    });
    unit.add(cheek);
  }

  // Top Antenna Stalk & Pink Bobble
  const antGroup = new THREE.Group();
  const stem = makeCelMesh(
    new THREE.CylinderGeometry(2.0, 2.0, R.ANTENNA_STALK_H + 1.0, 14),
    { color: 0xf4efe4 },
    0.45
  );
  stem.rotation.x = Math.PI / 2;
  stem.position.set(0, R.ANTENNA_Y, R.ANTENNA_STALK_Z0 + R.ANTENNA_STALK_H / 2);
  antGroup.add(stem);
  const bob = makeCelMesh(
    new THREE.SphereGeometry(R.ANTENNA_BALL_R, 18, 14),
    { color: 0xf48ab8, rimStrength: 0.35 },
    0.65
  );
  bob.position.set(0, R.ANTENNA_Y, R.ANTENNA_BALL_Z);
  antGroup.add(bob);
  tagInspectable(antGroup, {
    id: 'act2_antenna',
    name: 'Roommate Status Finial Antenna',
    category: 'MECHANICAL',
    spec: 'Centered at top hole (y = 30.0 mm) · Bobs faster when PIR detects motion',
    role: 'Visual activity indicator on top of the Roommate shell.',
  });
  unit.add(antGroup);

  // Photo-Accurate Side DHT11 Module & B10K Contrast Potentiometer on the cutting mat!
  const dht = buildRealDht11({
    liveFn: () => lastOpts ? `Temp: ${lastOpts.tempC.toFixed(1)} °C · Humidity: ${Math.round(lastOpts.humidityPct)}% RH` : '',
  });
  dht.position.set(94, -6, 0);
  root.add(dht);

  const pot = buildRealTrimmerPot({
    liveFn: () => lastOpts ? `Wiper: ${lastOpts.contrastPct}% · ${lastOpts.contrastPct >= 25 && lastOpts.contrastPct <= 82 ? 'CRISP CONTRAST' : 'OUT OF READABLE RANGE!'}` : '',
  });
  pot.group.position.set(-94, -6, 0);
  root.add(pot.group);

  let lastKey = '';
  return {
    root,
    applyState(res, opts, t) {
      lastRes = res;
      lastOpts = opts;
      pot.knob.rotation.z = ((opts.contrastPct - 50) / 50) * 2.1;
      bob.position.z = R.ANTENNA_BALL_Z + (opts.pirTriggered ? Math.sin(t * 10) * 3.5 : Math.sin(t * 2) * 1.0);
      const key = `${res.lcdPowered}|${res.line1}|${res.line2}`;
      if (key !== lastKey) {
        lastKey = key;
        lcdMat.map?.dispose();
        lcdMat.map = res.lcdPowered
          ? createLcdTexture(res.line1 || '                ', res.line2 || '                ')
          : createLcdTexture('  [LCD UNPOWERED]', '  WIRE +5V & 220R');
        lcdMat.needsUpdate = true;
      }
    },
  };
}

// ============================================================================
// ACT 4: Listening Lamp / P02 Pan-Tilt Vision Tracker + Real PCA9685 + Interactive Ball
// ============================================================================
export function buildAct4Twin(fleetData = {}) {
  const root = new THREE.Group();
  root.position.set(10, 26, 0);

  let lastTracker = null;
  let lastCircuit = null;

  const p02 = fleetData.p02_pan_tilt || {};
  const S = P02_CAD.SCALE_ACT4;

  const rig = new THREE.Group();
  rig.scale.setScalar(S);
  rig.rotation.z = -Math.PI / 2;
  root.add(rig);

  // 1. Base
  const baseMesh = p02.base
    ? makeCelMesh(decodePackedGeometry(p02.base), { color: 0xf7f1e5, rimStrength: 0.24 }, 0.7)
    : makeCelMesh(new THREE.BoxGeometry(80, 60, 18.4), { color: 0xf7f1e5 }, 0.7);
  baseMesh.position.set(...P02_CAD.BASE_POS);
  if (!p02.base) baseMesh.position.z = 9.2;
  tagInspectable(baseMesh, {
    id: 'act4_base',
    name: 'P02 Pan-Tilt Base Block',
    category: 'MECHANICAL',
    spec: '80 × 60 × 18.4 mm · Houses azimuth MG90S pan servo on axis (0, 0)',
    role: 'Anchors the 2-DOF vision tracker firmly to the workbench.',
  });
  rig.add(baseMesh);

  // Photo-Accurate Pan MG90S Servo (translucent polycarbonate cap showing brass gears!)
  const panServo = buildRealMicroServo({
    name: 'MG90S Azimuth (Pan) Servo · PCA9685 Ch 0',
    spec: 'Metal gear · 2.2 kg·cm @ 6 V · 50 Hz hardware PWM via PCA9685',
    role: 'Rotates the pink yoke around world Z to track horizontal ball azimuth.',
    includeM2Hardware: false,
    liveFn: () => lastTracker ? `Pan: ${(lastTracker.pan * 57.3).toFixed(1)}° · Target: ${(lastTracker.targetAz * 57.3).toFixed(1)}°` : '',
  });
  // Orient MS18/MG90S (+Y spline, +Z shaft_off) -> (+Z spline, -X shaft_off -> wait: shaft at (0,0,z) with body at x=+5.3!)
  // Local (x, y, z) -> rotX(+PI/2) maps +Y -> +Z (shaft UP!), +Z -> -Y; then rotZ(+PI/2) maps -Y -> +X (body extends +X!).
  // Verify: (0, 16, 5.3) -> rotX(+PI/2): (0, -5.3, 16) -> rotZ(+PI/2): (+5.3, 0, 16)! Wait: we want shaft at x=0 and body center at x=+5.3!
  // So set panServo.position.set(5.3, 0, 15.2) with rotZ(-PI/2) * rotX(+PI/2):
  // Let's verify: (0, y, z) -> rotX(+PI/2): (0, -z, y) -> rotZ(-PI/2): (-z, 0, y)! So z=+5.3 -> x=-5.3! Plus pos x=+5.3 -> shaft at x = 0.0!!
  panServo.rotation.order = 'ZYX';
  panServo.rotation.set(Math.PI / 2, 0, -Math.PI / 2);
  panServo.position.set(P02_CAD.SHAFT_OFF, 0, 15.2);
  rig.add(panServo);

  // 2. Panning Yoke
  const panGroup = new THREE.Group();
  rig.add(panGroup);
  const yokeMesh = p02.yoke
    ? makeCelMesh(decodePackedGeometry(p02.yoke), { color: 0xf48ab8, rimStrength: 0.30 }, 0.7)
    : makeCelMesh(new THREE.BoxGeometry(44, 51, 43.5), { color: 0xf48ab8 }, 0.7);
  yokeMesh.position.set(...P02_CAD.YOKE_POS);
  if (!p02.yoke) yokeMesh.position.z = P02_CAD.YOKE_Z0 + 21.75;
  tagInspectable(yokeMesh, {
    id: 'act4_yoke',
    name: 'P02 Panning Yoke Frame',
    category: 'MECHANICAL',
    spec: 'SO(3) yaw carrier · Tilt axis height TILT_Z = 62.0 mm',
    role: 'Carries the elevation MG90S servo and opposite M3 pivot pin.',
  });
  panGroup.add(yokeMesh);

  // Photo-Accurate Tilt MG90S Servo mounted in yoke's -Y wall (shaft pointing +Y into cradle at z = 62.0!)
  const tiltServo = buildRealMicroServo({
    name: 'MG90S Elevation (Tilt) Servo · PCA9685 Ch 1',
    spec: 'Metal gear · 2.2 kg·cm @ 6 V · Drives cradle pitch about Y',
    role: 'Pitches Camera Module 3 up/down to lock onto target elevation.',
    includeM2Hardware: false,
    liveFn: () => lastTracker ? `Tilt: ${(lastTracker.tilt * 57.3).toFixed(1)}° · RMS Err: ${lastTracker.rmsDeg}°` : '',
  });
  tiltServo.position.set(0, -29.65, P02_CAD.TILT_Z - P02_CAD.SHAFT_OFF);
  panGroup.add(tiltServo);

  const tiltPivotPin = makeCelMesh(new THREE.CylinderGeometry(1.6, 1.6, 11.0, 12), { color: 0xa6b0be }, 0.28);
  tiltPivotPin.position.set(0, P02_CAD.PIVOT_Y + 0.5, P02_CAD.TILT_Z);
  panGroup.add(tiltPivotPin);
  const tiltPivotHead = makeCelMesh(new THREE.CylinderGeometry(2.8, 2.8, 2.4, 14), { color: 0x8d97a6 }, 0.3);
  tiltPivotHead.position.set(0, P02_CAD.PIVOT_Y + 6.2, P02_CAD.TILT_Z);
  panGroup.add(tiltPivotHead);

  // 3. Tilting Camera Module 3 Cradle + WS2812 24-LED Glow Ring
  const tiltGroup = new THREE.Group();
  tiltGroup.position.set(0, 0, P02_CAD.TILT_Z);
  panGroup.add(tiltGroup);

  const cradleMesh = p02.cradle
    ? makeCelMesh(decodePackedGeometry(p02.cradle), { color: 0x38b2ac, rimStrength: 0.32 }, 0.65)
    : makeCelMesh(new THREE.BoxGeometry(34, 44, 24), { color: 0x38b2ac }, 0.65);
  cradleMesh.rotation.set(...P02_CAD.CRADLE_ROT);
  cradleMesh.position.set(...P02_CAD.CRADLE_POS_IN_TILT);
  tagInspectable(cradleMesh, {
    id: 'act4_cradle',
    name: 'P02 Sensor & Camera Cradle',
    category: 'MECHANICAL',
    spec: '34 × 44 × 24 mm · Holds Camera Module 3 + optional HC-SR04',
    role: 'Aims the optical axis (+X) directly at the visual target.',
  });
  tiltGroup.add(cradleMesh);

  const camGroup = new THREE.Group();
  const camBody = makeCelMesh(new THREE.BoxGeometry(3.2, 13, 13), { color: 0x1e2128 }, 0.35);
  camBody.position.set(P02_CAD.PLATE_OUTER_X + 1.4, 0, 0);
  camGroup.add(camBody);
  const lens = makeCelMesh(new THREE.CylinderGeometry(4.8, 5.4, 4.5, 18), { color: 0x22252c }, 0.4);
  lens.rotation.z = Math.PI / 2;
  lens.position.set(P02_CAD.PLATE_OUTER_X + 4.4, 0, 0);
  camGroup.add(lens);
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(3.1, 3.1, 0.6, 16),
    new THREE.MeshBasicMaterial({ color: 0x1c4b6e })
  );
  glass.rotation.z = Math.PI / 2;
  glass.position.set(P02_CAD.PLATE_OUTER_X + 6.7, 0, 0);
  camGroup.add(glass);
  tagInspectable(camGroup, {
    id: 'act4_cam3',
    name: 'Raspberry Pi Camera Module 3',
    category: 'SENSOR',
    spec: 'IMX708 12 MP PDAF · MIPI CSI · Visual-servoing centroid tracker',
    role: 'Computes pixel centroid error (Δu, Δv) every frame to drive closed-loop pan-tilt tracking.',
    liveFn: () => lastTracker ? `Tracking RMS: ${lastTracker.rmsDeg}° (spec ≤ 0.56° static)` : '',
  });
  tiltGroup.add(camGroup);

  const ringMat = createCelMaterial({
    color: 0xffd166,
    emissive: 0xffae33,
    emissiveIntensity: 0.85,
    rimStrength: 0.35,
  });
  const ledRing = makeCelMesh(new THREE.TorusGeometry(13.0, 2.1, 10, 28), ringMat, 0.45);
  ledRing.rotation.y = Math.PI / 2;
  ledRing.position.set(P02_CAD.PLATE_OUTER_X + 2.2, 0, 0);
  tagInspectable(ledRing, {
    id: 'act4_ws2812',
    name: 'WS2812B 24-LED Addressable Lamp Ring',
    category: 'ACTUATOR',
    spec: '5 V single-wire NeoPixel ring · Warm atelier task illumination',
    role: 'Illuminates the tracked target and provides warm ambient lamp glow.',
  });
  tiltGroup.add(ledRing);

  const rayGeo = new THREE.CylinderGeometry(1.4, 11.5, 1, 16, 1, true);
  rayGeo.rotateZ(-Math.PI / 2);
  rayGeo.translate(0.5, 0, 0);
  const rayMat = new THREE.MeshBasicMaterial({
    color: 0x38d9a9,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const visionRay = new THREE.Mesh(rayGeo, rayMat);
  visionRay.position.set(P02_CAD.PLATE_OUTER_X + 6.5, 0, 0);
  tiltGroup.add(visionRay);

  // Interactive 40 mm orange honeycomb target ball (draggable in 3D!)
  const targetBall = makeCelMesh(new THREE.SphereGeometry(16, 24, 18), { color: 0xff9436, rimStrength: 0.35 }, 0.68);
  targetBall.position.set(0, -95, 84);
  tagInspectable(targetBall, {
    id: 'act4_target_ball',
    name: 'Visual-Servoing Target Ball (Drag Me!)',
    category: 'SENSOR',
    spec: 'High-contrast orange target · Click & drag or let auto-orbit run',
    role: 'Camera Module 3 tracks this ball in real time using proportional + feedforward servoing.',
  });
  root.add(targetBall);

  // Photo-Accurate PCA9685 16-Ch PWM Driver + 1000 uF Electrolytic Cap beside the head!
  const pcaBoard = buildRealPca9685Board({
    liveFn: () => {
      if (!lastCircuit) return '';
      if (!lastCircuit.ok) return `FAULT: ${lastCircuit.faults[0]?.code.replaceAll('_', ' ').toUpperCase()}`;
      return lastCircuit.ready ? 'V+ 5.0 V 10 A · Common GND OK · 1000 µF Cap OK' : 'Incomplete wiring — click Wire Common GND + All';
    },
  });
  pcaBoard.group.position.set(-96, -34, 0);
  root.add(pcaBoard.group);

  return {
    root,
    targetBall,
    applyState(tracker, circuitRes, placedSteps, t = 0) {
      lastTracker = tracker;
      lastCircuit = circuitRes;
      const missingGnd = circuitRes.faults?.some((f) => f.code === 'missing_common_gnd');
      const missingCap = circuitRes.faults?.some((f) => f.code === 'missing_decoupling_cap');
      // Real physical fault simulation: missing Common GND causes wild floating-PWM servo jitter!
      const jitterPan = missingGnd ? Math.sin(t * 47) * 0.22 + Math.cos(t * 73) * 0.14 : 0;
      const jitterTilt = missingGnd ? Math.cos(t * 53) * 0.18 : 0;

      panGroup.rotation.z = tracker.pan + jitterPan;
      tiltGroup.rotation.y = -tracker.tilt + jitterTilt;
      const bx = tracker.targetWorld[0];
      const by = -Math.abs(tracker.targetWorld[1]);
      const bz = tracker.targetWorld[2];
      targetBall.position.set(bx, by, bz);
      const distWorld = Math.hypot(bx, by, bz - P02_CAD.TILT_Z * S);
      const rayLenLocal = Math.max(12, distWorld / S - (P02_CAD.PLATE_OUTER_X + 18));
      visionRay.scale.set(rayLenLocal, 1, 1);
      rayMat.opacity = circuitRes.ready ? 0.25 : 0.05;
      rayMat.color.setHex(missingGnd ? 0xff4d4f : 0x38d9a9);
      ringMat.emissiveIntensity = circuitRes.ready ? 0.9 : missingCap ? (Math.sin(t * 24) > 0 ? 0.45 : 0.05) : 0.12;
      pcaBoard.cap.visible = placedSteps ? placedSteps.has('lp_cap') : !missingCap;
      pcaBoard.pwrLedMat.color.setHex(circuitRes.ready ? 0x4bff91 : missingCap ? 0xffb830 : 0xff4d4f);
    },
  };
}

// ============================================================================
// ACT 5: Self-Balancing Robot (P05) Real Imported CAD + Live LQR State Visualizer
// ============================================================================
export function buildAct5Twin(fleetData = {}) {
  const root = new THREE.Group();
  root.position.set(0, 24, 0);

  let lastSim = null;

  const trackH = 1.5;
  const track = makeCelMesh(new THREE.BoxGeometry(360, 116, trackH), { color: 0xf4ebd8, rimStrength: 0.08 }, 0.5);
  track.position.z = trackH / 2;
  root.add(track);
  const centerTick = new THREE.Mesh(new THREE.BoxGeometry(3, 110, 0.4), new THREE.MeshBasicMaterial({ color: 0x2c9c69 }));
  centerTick.position.z = trackH + 0.2;
  root.add(centerTick);

  const botGroup = new THREE.Group();
  botGroup.position.set(0, 0, trackH + P05_CAD.R);
  root.add(botGroup);

  const p05 = fleetData.p05_balancer || {};
  const wheelMat = createCelMaterial({ color: 0xf48ab8, rimStrength: 0.30 });
  const wheels = [];
  for (const sy of [-1, 1]) {
    const wPivot = new THREE.Group();
    wPivot.position.set(0, sy * P05_CAD.WHEEL_Y, 0);
    botGroup.add(wPivot);

    const wMesh = p05.wheel
      ? makeCelMesh(decodePackedGeometry(p05.wheel), wheelMat, 0.65)
      : makeCelMesh(new THREE.CylinderGeometry(P05_CAD.R, P05_CAD.R, P05_CAD.WHEEL_W, 24), wheelMat, 0.65);
    if (p05.wheel) {
      wMesh.rotation.set(...(sy > 0 ? P05_CAD.WHEEL_L_ROT : P05_CAD.WHEEL_R_ROT));
      wMesh.position.set(...(sy > 0 ? P05_CAD.WHEEL_L_LOCAL_POS : P05_CAD.WHEEL_R_LOCAL_POS));
    }
    wPivot.add(wMesh);

    const tyre = makeCelMesh(
      new THREE.TorusGeometry(P05_CAD.R - 0.6, 1.35, 10, 32),
      { color: 0x2a2e38, rimStrength: 0.16 },
      0.35
    );
    tyre.rotation.x = Math.PI / 2;
    wPivot.add(tyre);

    tagInspectable(wPivot, {
      id: `act5_wheel_${sy}`,
      name: sy > 0 ? 'P05 Left Drive Wheel (Ø65 mm)' : 'P05 Right Drive Wheel (Ø65 mm)',
      category: 'ACTUATOR',
      spec: 'R = 32.5 mm · D-bore N20 hub · High-grip rubber tyre band',
      role: 'Accelerates beneath the center of mass to cancel inverted-pendulum fall.',
      liveFn: () => lastSim ? `Pos x = ${(lastSim.x * 1000).toFixed(1)} mm · Vel = ${(lastSim.v * 1000).toFixed(0)} mm/s` : '',
    });
    wheels.push(wPivot);
  }

  const bodyTilt = new THREE.Group();
  botGroup.add(bodyTilt);

  const motorDeck = p05.motor_deck
    ? makeCelMesh(decodePackedGeometry(p05.motor_deck), { color: 0xf7f1e5, rimStrength: 0.28 }, 0.65)
    : makeCelMesh(new THREE.BoxGeometry(50, 68, 3), { color: 0xf7f1e5 }, 0.65);
  motorDeck.rotation.set(...P05_CAD.MOTOR_DECK_ROT);
  motorDeck.position.set(...P05_CAD.MOTOR_DECK_POS);
  tagInspectable(motorDeck, {
    id: 'act5_motor_deck',
    name: 'P05 Lower Motor Deck',
    category: 'MECHANICAL',
    spec: '50 × 68 × 3 mm · Integrated dual N20 gearmotor cradles',
    role: 'Holds the twin N20 motors coaxially on the wheel axle and mounts the MPU-6050 IMU.',
  });
  bodyTilt.add(motorDeck);

  // 2x N20 micro gearmotors nestled inside cradles + D-shafts
  for (const sy of [-1, 1]) {
    const mGroup = new THREE.Group();
    const gearbox = makeCelMesh(new THREE.BoxGeometry(12, 9, 10), { color: 0xd8ae52, rimStrength: 0.3 }, 0.35);
    gearbox.position.set(0, sy * (P05_CAD.HALF_W - 4.5), 0);
    mGroup.add(gearbox);
    const motorCan = makeCelMesh(new THREE.CylinderGeometry(6.0, 6.0, 15, 14), { color: 0xc2c8d1, rimStrength: 0.3 }, 0.35);
    motorCan.position.set(0, sy * (P05_CAD.HALF_W - 16.5), 0);
    mGroup.add(motorCan);
    const axleShaft = makeCelMesh(new THREE.CylinderGeometry(1.5, 1.5, 14, 10), { color: 0x9aa4b2 }, 0.25);
    axleShaft.position.set(0, sy * (P05_CAD.HALF_W + 6.5), 0);
    mGroup.add(axleShaft);
    tagInspectable(mGroup, {
      id: `act5_n20_${sy}`,
      name: 'N20 6 V 100:1 Micro Metal Gearmotor',
      category: 'ACTUATOR',
      spec: '0.060 N·m stall torque · 150 rpm free speed · Ø3 mm D-shaft',
      role: 'Drives each wheel via H-bridge PWM commanded by the LQR state-feedback law.',
    });
    bodyTilt.add(mGroup);
  }

  const midDeck = p05.mid_deck
    ? makeCelMesh(decodePackedGeometry(p05.mid_deck), { color: 0x38b2ac, rimStrength: 0.28 }, 0.65)
    : makeCelMesh(new THREE.BoxGeometry(50, 68, 3), { color: 0x38b2ac }, 0.65);
  midDeck.position.set(...P05_CAD.MID_DECK_POS);
  tagInspectable(midDeck, {
    id: 'act5_mid_deck',
    name: 'P05 Mid Electronics Deck',
    category: 'MECHANICAL',
    spec: 'z = 48 mm · Carries ESP32 controller & dual H-bridge driver',
    role: 'Separates motor power electronics cleanly from the IMU and battery.',
  });
  bodyTilt.add(midDeck);

  const topDeck = p05.top_deck
    ? makeCelMesh(decodePackedGeometry(p05.top_deck), { color: 0xf48ab8, rimStrength: 0.28 }, 0.65)
    : makeCelMesh(new THREE.BoxGeometry(50, 68, 3), { color: 0xf48ab8 }, 0.65);
  topDeck.position.set(...P05_CAD.TOP_DECK_POS);
  bodyTilt.add(topDeck);

  for (const [sx, sy] of P05_CAD.CORNERS) {
    for (const zMid of [28.0, 71.0]) {
      const post = makeCelMesh(new THREE.CylinderGeometry(2.4, 2.4, P05_CAD.STANDOFF_H, 6), { color: 0xd8ae52 }, 0.35);
      post.rotation.x = Math.PI / 2;
      post.position.set(sx, sy, zMid);
      bodyTilt.add(post);
    }
    const capScrew = makeCelMesh(new THREE.CylinderGeometry(2.7, 2.7, 1.6, 12), { color: 0x9aa4b2 }, 0.25);
    capScrew.rotation.x = Math.PI / 2;
    capScrew.position.set(sx, sy, 94.8);
    bodyTilt.add(capScrew);
  }

  // Detailed MPU-6050 Purple IMU Breakout with QFN chip & 8 gold pins near axle
  const imuGroup = new THREE.Group();
  imuGroup.position.set(0, 0, 8.8);
  imuGroup.add(makeCelMesh(new THREE.BoxGeometry(16, 21, 1.8), { color: 0x5c2a7a }, 0.35));
  const qfn = makeCelMesh(new THREE.BoxGeometry(4.2, 4.2, 1.2), { color: 0x1e2026 }, 0.2);
  qfn.position.z = 1.4;
  imuGroup.add(qfn);
  for (let i = 0; i < 8; i++) {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 3.0), createCelMaterial({ color: 0xe3bd4d }));
    pin.position.set(-6.0, -8.5 + i * 2.4, 1.8);
    imuGroup.add(pin);
  }
  tagInspectable(imuGroup, {
    id: 'act5_mpu6050',
    name: 'MPU-6050 6-Axis IMU (GY-521)',
    category: 'SENSOR',
    spec: '3-axis gyro + 3-axis accel · I2C 0x68 · Mounted near axle to reject linear accel',
    role: 'Measures pitch angle θ and pitch rate ω for the LQR state vector [θ, ω, x, v].',
    liveFn: () => lastSim ? `Pitch θ = ${(lastSim.theta * 57.3).toFixed(2)}° · Rate ω = ${(lastSim.omega * 57.3).toFixed(1)}°/s` : '',
  });
  bodyTilt.add(imuGroup);

  // Wrapped 2S LiPo Battery Pack high on top_deck (higher COM = slower natural fall rate!)
  const battGroup = new THREE.Group();
  battGroup.position.set(0, 0, 100.0);
  battGroup.add(makeCelMesh(new THREE.BoxGeometry(31, 55, 12), { color: 0x2462b5, rimStrength: 0.24 }, 0.5));
  const strap = makeCelMesh(new THREE.BoxGeometry(33, 12, 13.5), { color: 0x22252c }, 0.3);
  battGroup.add(strap);
  // White 3-pin JST-XH balance plug
  const balPlug = makeCelMesh(new THREE.BoxGeometry(6.5, 8.5, 4.5), { color: 0xf4f1e6 }, 0.22);
  balPlug.position.set(17, 14, -2);
  battGroup.add(balPlug);
  tagInspectable(battGroup, {
    id: 'act5_lipo',
    name: '2S 7.4 V 450 mAh LiPo Battery Pack',
    category: 'POWER',
    spec: '30 g mounted at z = 100 mm · Raises effective COM L = 110 mm',
    role: 'Placing mass high increases pendulum inertia (ω_n = √(g/L)), giving the LQR loop more time to react!',
  });
  bodyTilt.add(battGroup);

  // Live 3D LQR Control Force Vector Arrow above the battery showing stabilizing push direction!
  const lqrArrowGroup = new THREE.Group();
  lqrArrowGroup.position.set(0, 0, 118);
  const lqrShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 1.5, 1, 10),
    new THREE.MeshBasicMaterial({ color: 0x38d9a9 })
  );
  lqrShaft.rotation.z = -Math.PI / 2;
  lqrShaft.position.x = 0.5;
  const lqrTip = new THREE.Mesh(
    new THREE.ConeGeometry(4.2, 9, 12),
    new THREE.MeshBasicMaterial({ color: 0x38d9a9 })
  );
  lqrTip.rotation.z = -Math.PI / 2;
  lqrTip.position.x = 1.0;
  lqrArrowGroup.add(lqrShaft, lqrTip);
  botGroup.add(lqrArrowGroup);

  return {
    root,
    applyState(sim) {
      lastSim = sim;
      const visualX = sim.x * 750;
      botGroup.position.x = visualX;
      bodyTilt.rotation.y = sim.theta;
      const wheelAngle = visualX / P05_CAD.R;
      for (const w of wheels) w.rotation.y = wheelAngle;

      // Scale live LQR control force arrow dynamically
      const uCmd = sim.kTheta * sim.theta + sim.kOmega * sim.omega + sim.kX * (sim.x - sim.targetX) + sim.kV * sim.v;
      const mag = Math.min(42, Math.abs(uCmd) * 2.4);
      lqrArrowGroup.visible = !sim.fallen && mag > 2.0;
      if (lqrArrowGroup.visible) {
        const dir = Math.sign(uCmd) || 1;
        lqrShaft.scale.set(1, mag, 1);
        lqrShaft.position.x = dir * (mag / 2);
        lqrTip.position.x = dir * (mag + 3);
        lqrTip.rotation.z = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      }
    },
  };
}

// ============================================================================
// ACT 6: P03 Thrust Seesaw + Real ESP32-S2 Mini / AO3400 MOSFET / 1N5819 Stage
// ============================================================================
export function buildAct6Twin(fleetData = {}) {
  const root = new THREE.Group();
  root.position.set(12, 32, 0);

  let lastSim = null;
  let lastMosfet = null;

  const p03 = fleetData.p03_thrust_seesaw || {};
  const S = P03_CAD.SCALE_ACT6;

  const rig = new THREE.Group();
  rig.scale.setScalar(S);
  root.add(rig);

  const stand = p03.stand
    ? makeCelMesh(decodePackedGeometry(p03.stand), { color: 0xf7f1e5, rimStrength: 0.24 }, 0.72)
    : makeCelMesh(new THREE.BoxGeometry(120, 80, 104), { color: 0xf7f1e5 }, 0.72);
  stand.position.set(...P03_CAD.STAND_POS);
  tagInspectable(stand, {
    id: 'act6_stand',
    name: 'P03 Thrust Seesaw Stand',
    category: 'MECHANICAL',
    spec: '120 × 80 × 104 mm · M3 pivot bores at z = 95.0 mm',
    role: 'Tethers the 1-DOF twin-rotor roll rig safely to the bench for PID vs PPO rehearsal.',
  });
  rig.add(stand);

  const boltGroup = new THREE.Group();
  const pivotBolt = makeCelMesh(new THREE.CylinderGeometry(1.65, 1.65, 42, 12), { color: 0xa6b0be, rimStrength: 0.28 }, 0.3);
  pivotBolt.position.set(0, 0, P03_CAD.PIVOT_H);
  boltGroup.add(pivotBolt);
  const boltHead = makeCelMesh(new THREE.CylinderGeometry(2.8, 2.8, 2.8, 14), { color: 0x8d97a6 }, 0.3);
  boltHead.position.set(0, -21.2, P03_CAD.PIVOT_H);
  boltGroup.add(boltHead);
  const boltNut = makeCelMesh(new THREE.CylinderGeometry(2.8, 2.8, 2.4, 6), { color: 0xb3bcc8 }, 0.28);
  boltNut.position.set(0, 21.0, P03_CAD.PIVOT_H);
  boltGroup.add(boltNut);
  tagInspectable(boltGroup, {
    id: 'act6_axle',
    name: 'M3×42 Steel Seesaw Pivot Axle',
    category: 'MECHANICAL',
    spec: 'Ø3.0 mm low-friction hinge at z = 95.0 mm',
    role: 'Isolates pure 1-DOF roll dynamics so attitude gains can be tuned safely before quad flight.',
  });
  rig.add(boltGroup);

  const pivot = new THREE.Group();
  pivot.position.set(0, 0, P03_CAD.PIVOT_H);
  rig.add(pivot);

  const arm = p03.arm
    ? makeCelMesh(decodePackedGeometry(p03.arm), { color: 0xf48ab8, rimStrength: 0.32 }, 0.72)
    : makeCelMesh(new THREE.BoxGeometry(243, 73, 26), { color: 0xf48ab8 }, 0.72);
  arm.position.set(...P03_CAD.ARM_POS_IN_PIVOT);
  tagInspectable(arm, {
    id: 'act6_arm',
    name: 'P03 Guarded Twin-Rotor Arm',
    category: 'MECHANICAL',
    spec: '243 mm span · Rotor hubs at x = ±85.0 mm · Ø71 mm prop guard rings',
    role: 'Carries twin 8520 coreless motors, 65 mm props, and central MPU-6050 IMU.',
    liveFn: () => lastSim ? `Angle: ${lastSim.angleDeg.toFixed(1)}° · Target: ${lastSim.targetDeg}° (${lastSim.mode.toUpperCase()})` : '',
  });
  pivot.add(arm);

  const imu = makeCelMesh(new THREE.BoxGeometry(16, 20, 2.0), { color: 0x5c2a7a }, 0.35);
  imu.position.set(0, 0, 9.0);
  tagInspectable(imu, {
    id: 'act6_imu',
    name: 'MPU-6050 Attitude IMU (GY-521)',
    category: 'SENSOR',
    spec: 'Complementary/Kalman roll estimator · Mounted at pivot hub center',
    role: 'Measures seesaw roll angle and angular velocity for PID & PPO controllers.',
    liveFn: () => lastSim ? `Roll: ${lastSim.angleDeg.toFixed(1)}° · Rate: ${lastSim.velDegS.toFixed(1)}°/s` : '',
  });
  pivot.add(imu);

  // Twin 8520 motors + concentric 65 mm props + live aerodynamic downwash thrust cones!
  const props = [];
  const thrustCones = [];
  for (const sx of [-1, 1]) {
    const cx = sx * P03_CAD.HALF;
    const sideLabel = sx < 0 ? 'Left' : 'Right';

    const motorCan = makeCelMesh(
      new THREE.CylinderGeometry(P03_CAD.MOTOR_CAN_D / 2 - 0.1, P03_CAD.MOTOR_CAN_D / 2 - 0.1, P03_CAD.MOTOR_CAN_L, 18),
      { color: 0xc8cfd8, rimStrength: 0.34 },
      0.38
    );
    motorCan.rotation.x = Math.PI / 2;
    motorCan.position.set(cx, 0, P03_CAD.Z0 + 2.0 + P03_CAD.MOTOR_CAN_L / 2);
    tagInspectable(motorCan, {
      id: `act6_motor_${sx}`,
      name: `${sideLabel} 8520 Coreless Brushed Motor`,
      category: 'ACTUATOR',
      spec: 'Ø8.5 × 20 mm · 1S 3.7 V · 0.35 N (35 gf) max thrust · τ = 50 ms',
      role: 'Inductive DC motor load — generates +42.6 V kickback when switched OFF without a 1N5819 diode!',
    });
    pivot.add(motorCan);

    const motorShaft = makeCelMesh(new THREE.CylinderGeometry(0.65, 0.65, 5.0, 10), { color: 0x8f98a6 }, 0.2);
    motorShaft.rotation.x = Math.PI / 2;
    motorShaft.position.set(cx, 0, P03_CAD.PROP_Z - 0.5);
    pivot.add(motorShaft);

    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(P03_CAD.PROP_R, P03_CAD.PROP_R, 1.0, 32),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.36, depthWrite: false })
    );
    disc.rotation.x = Math.PI / 2;
    disc.position.set(cx, 0, P03_CAD.PROP_Z);
    pivot.add(disc);

    // Translucent aerodynamic downwash thrust cone below each rotor (scales dynamically with thrust!)
    const coneGeo = new THREE.CylinderGeometry(P03_CAD.PROP_R * 0.85, P03_CAD.PROP_R * 0.55, 1, 20, 1, true);
    coneGeo.rotateX(Math.PI / 2);
    coneGeo.translate(0, 0, -0.5);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const thrustCone = new THREE.Mesh(coneGeo, coneMat);
    thrustCone.position.set(cx, 0, P03_CAD.Z0 - 1.0);
    pivot.add(thrustCone);
    thrustCones.push({ mesh: thrustCone, mat: coneMat, sign: sx });

    const propGroup = new THREE.Group();
    propGroup.position.set(cx, 0, P03_CAD.PROP_Z + 0.3);
    pivot.add(propGroup);

    const spinner = makeCelMesh(new THREE.CylinderGeometry(2.5, 2.8, 4.2, 14), { color: 0x241a21 }, 0.25);
    spinner.rotation.x = Math.PI / 2;
    propGroup.add(spinner);

    for (const bs of [-1, 1]) {
      const blade = makeCelMesh(new THREE.BoxGeometry(P03_CAD.PROP_R - 1.2, 6.2, 1.3), { color: 0x241a21, rimStrength: 0.22 }, 0.22);
      blade.position.set(bs * (P03_CAD.PROP_R / 2), 0, 0);
      blade.rotation.x = bs * 0.22;
      propGroup.add(blade);
    }
    tagInspectable(propGroup, {
      id: `act6_prop_${sx}`,
      name: `${sideLabel} 65 mm Counter-Rotating Propeller`,
      category: 'ACTUATOR',
      spec: 'Ø65 mm pitched 2-blade · 3.0 mm radial tip clearance inside Ø71 mm guard',
      role: 'Translates 8520 RPM into upward lift force for closed-loop roll torque.',
      liveFn: () => lastSim ? `Mode: ${lastSim.mode.toUpperCase()} · Overshoot: ${lastSim.peakOvershootPct}%` : '',
    });
    props.push(propGroup);
  }

  // Photo-Accurate Purple LOLIN ESP32-S2 Mini + AO3400 MOSFET + 1N5819 Flyback Diode Stage!
  const s2Stage = buildRealEsp32S2Stage({
    liveFn: () => {
      if (!lastMosfet) return '';
      return lastMosfet.ok
        ? `SAFE · Clamped Vds = +${lastMosfet.kickbackV} V (1N5819 active)`
        : `AVALANCHE SPIKE: +${lastMosfet.kickbackV} V (> 30 V AO3400 limit!)`;
    },
  });
  s2Stage.root.position.set(96, -24, 0);
  root.add(s2Stage.root);

  return {
    root,
    applyState(sim, mosfetRes, act6State, t) {
      lastSim = sim;
      lastMosfet = mosfetRes;
      pivot.rotation.y = -(sim.angleDeg * Math.PI) / 180;
      props[0].rotation.z = sim.propSpin;
      props[1].rotation.z = -sim.propSpin;

      // Differential aerodynamic downwash cones: positive error boosts right prop, negative boosts left!
      const err = sim.targetDeg - sim.angleDeg;
      for (const tc of thrustCones) {
        const thrustNorm = mosfetRes.ok ? Math.max(0.25, Math.min(1.0, 0.55 + tc.sign * err * 0.028)) : 0.0;
        tc.mesh.visible = thrustNorm > 0.05;
        tc.mesh.scale.set(1, 1, 14 + thrustNorm * 36);
        tc.mat.opacity = 0.08 + thrustNorm * 0.24;
      }

      // Physically show/hide the 1N5819 flyback diode & 1000 uF cap on the driver perfboard!
      s2Stage.diodeGroup.visible = act6State ? Boolean(act6State.hasFlybackDiode) : mosfetRes.ok;
      s2Stage.bulkCap.visible = act6State ? Boolean(act6State.hasBulkCap1000uF) : true;

      // Flash electric-red inductive kickback avalanche arc on MOSFET when diode is removed!
      const arcing = !mosfetRes.ok;
      s2Stage.sparkGroup.visible = arcing;
      if (arcing) {
        s2Stage.sparkCore.rotation.z = t * 18;
        s2Stage.sparkCore.rotation.x = t * 12;
        const pulse = Math.sin(t * 26) > 0 ? 1.15 : 0.7;
        s2Stage.sparkCore.scale.setScalar(pulse);
        s2Stage.sparkMat.opacity = Math.sin(t * 26) > 0 ? 0.85 : 0.25;
      }
    },
  };
}

// ============================================================================
// ACT 7: P09 Duckling & P11 Amanita Mushroom Walker + MIT ZMP Support Polygon
// ============================================================================
export function buildAct7Twin(fleetData = {}) {
  const root = new THREE.Group();
  root.position.set(0, 22, 0);

  let lastSim = null;

  const p09 = fleetData.p09_duckling || {};
  const C = P09_CAD;

  // MIT Underactuated Robotics Ground Support Polygon & Live Projected CoM Crosshair on the mat!
  const supportPolyMat = new THREE.MeshBasicMaterial({
    color: 0x38d9a9,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const supportPoly = new THREE.Mesh(new THREE.PlaneGeometry(70, 74), supportPolyMat);
  supportPoly.position.set(0, 0, 0.45);
  root.add(supportPoly);

  const comDotMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide });
  const comDot = new THREE.Mesh(new THREE.RingGeometry(2.5, 5.5, 20), comDotMat);
  comDot.position.set(0, 0, 0.75);
  tagInspectable(comDot, {
    id: 'act7_zmp_com',
    name: 'Projected Center-of-Mass (CoM / ZMP)',
    category: 'SENSOR',
    spec: 'Ground projection of trunk CoM inside the dual-foot support polygon',
    role: 'When CoM stays inside the teal support polygon, the biped remains statically & dynamically balanced!',
    liveFn: () => lastSim ? `Shove tilt: ${(lastSim.shoveTilt * 57.3).toFixed(1)}° · Knee load: ${lastSim.kneeTorquePct}% stall` : '',
  });
  root.add(comDot);

  const walker = new THREE.Group();
  walker.scale.setScalar(C.SCALE_ACT7);
  root.add(walker);

  const trunkGroup = new THREE.Group();
  trunkGroup.position.set(0, 0, C.STAND_HIP_ROLL_Z);
  walker.add(trunkGroup);

  const trunkMesh = p09.trunk
    ? makeCelMesh(decodePackedGeometry(p09.trunk), { color: 0xf48ab8, rimStrength: 0.30 }, 0.72)
    : makeCelMesh(new THREE.BoxGeometry(64, 103, 20), { color: 0xf48ab8 }, 0.72);
  trunkMesh.rotation.set(...C.TRUNK_ROT);
  trunkMesh.position.set(...C.TRUNK_POS);
  tagInspectable(trunkMesh, {
    id: 'act7_trunk',
    name: 'P09 Duckling Biped Trunk Deck',
    category: 'MECHANICAL',
    spec: '64 × 103.4 × 20 mm · Hip-roll sleeves at y = ±35.0 mm · Pi Zero bolt pattern',
    role: 'Structural torso carrying controller, battery, and dual hip-roll XL330 servos.',
  });
  trunkGroup.add(trunkMesh);

  // Iconic Amanita muscaria Mushroom Cap seated flush on top of trunk deck (z = 30.0)
  const capGroup = new THREE.Group();
  capGroup.position.set(0, 0, C.DECK_TOP_Z);
  trunkGroup.add(capGroup);

  const gills = makeCelMesh(new THREE.CylinderGeometry(50, 34, 10, 24), { color: 0xf7eed8, rimStrength: 0.2 }, 0.6);
  gills.rotation.x = Math.PI / 2;
  gills.position.z = 5.0;
  capGroup.add(gills);

  const capDome = makeCelMesh(
    new THREE.SphereGeometry(54, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
    { color: 0xd9383a, rimStrength: 0.36 },
    0.85
  );
  capDome.rotation.x = Math.PI / 2;
  capDome.position.z = 9.0;
  capGroup.add(capDome);

  for (const [ang, el, r] of [
    [0.2, 0.48, 7.0], [1.3, 0.42, 7.8], [2.4, 0.52, 6.4], [3.5, 0.44, 7.2],
    [4.6, 0.50, 6.8], [5.6, 0.46, 6.5], [0.8, 1.02, 6.2], [3.2, 1.05, 6.6],
  ]) {
    const spot = makeCelMesh(new THREE.SphereGeometry(r, 12, 10), { color: 0xfaf3e3 }, 0.35);
    spot.scale.set(1, 1, 0.36);
    const rad = 52.8;
    const sx = Math.cos(ang) * Math.cos(el) * rad;
    const sy = Math.sin(ang) * Math.cos(el) * rad;
    const sz = Math.sin(el) * rad;
    spot.position.set(sx, sy, 9.0 + sz);
    spot.lookAt(sx * 2, sy * 2, 9.0 + sz * 2);
    capGroup.add(spot);
  }
  tagInspectable(capGroup, {
    id: 'act7_amanita_cap',
    name: 'P11 Amanita muscaria Dome Shell',
    category: 'MECHANICAL',
    spec: 'Red mushroom dome + fluted gill collar · Toggleable over P09 trunk',
    role: 'Low-mass decorative shell honoring the P11 Walking Mushroom milestone.',
  });

  // Realistic Dynamixel XL330-M288-T smart servo block with circular horn disc & bolt ring!
  const makeXl330 = (rotatedZ, jointLabel) => {
    const sGroup = new THREE.Group();
    const body = makeCelMesh(
      new THREE.BoxGeometry(rotatedZ ? 26 : 20, rotatedZ ? 20 : 26, 33.5),
      { color: 0x242832, rimStrength: 0.24 },
      0.42
    );
    body.position.set(0, 0, 7.5);
    sGroup.add(body);
    // Iconic Robotis circular servo horn hub on the shaft axis (0,0,0)
    const horn = makeCelMesh(new THREE.CylinderGeometry(7.2, 7.2, 28, 16), { color: 0x3b4252 }, 0.25);
    if (rotatedZ) horn.rotation.z = Math.PI / 2;
    sGroup.add(horn);
    tagInspectable(sGroup, {
      id: `act7_xl330_${jointLabel}`,
      name: `Dynamixel XL330-M288-T (${jointLabel})`,
      category: 'ACTUATOR',
      spec: '0.52 N·m stall torque @ 5 V · 12-bit magnetic encoder feedback · TTL bus',
      role: 'Smart closed-loop actuator reporting live position, velocity, and current load.',
      liveFn: () => lastSim ? `Knee Torque Load: ${lastSim.kneeTorquePct}% of 0.52 N·m stall (spec ≤ 19%)` : '',
    });
    return sGroup;
  };

  const makeLeg = (sy) => {
    const side = sy < 0 ? 'Left' : 'Right';
    const hipRoll = new THREE.Group();
    hipRoll.position.set(0, sy * C.HIP_Y, 0);
    trunkGroup.add(hipRoll);

    hipRoll.add(makeXl330(true, `${side} Hip Roll`));

    if (p09.hip_roll_fork) {
      const forkMesh = makeCelMesh(decodePackedGeometry(p09.hip_roll_fork), { color: 0xf7f1e5, rimStrength: 0.28 }, 0.62);
      forkMesh.rotation.set(...C.HIP_FORK_ROT);
      forkMesh.position.set(...C.HIP_FORK_POS);
      tagInspectable(forkMesh, {
        id: `act7_fork_${sy}`,
        name: `${side} Hip-Roll Clevis Fork`,
        category: 'MECHANICAL',
        spec: 'Bridges X-axis hip roll to Y-axis hip pitch (Δz = −41.5 mm)',
        role: 'Transfers lateral trunk weight over the stance foot during single-support walking.',
      });
      hipRoll.add(forkMesh);
    }

    const hipPitch = new THREE.Group();
    hipPitch.position.set(0, 0, C.PITCH_Z);
    hipRoll.add(hipPitch);
    hipPitch.add(makeXl330(false, `${side} Hip Pitch`));

    const thighMesh = p09.leg_link
      ? makeCelMesh(decodePackedGeometry(p09.leg_link), { color: 0xf7f1e5, rimStrength: 0.28 }, 0.62)
      : makeCelMesh(new THREE.BoxGeometry(24, 30, 59), { color: 0xf7f1e5 }, 0.62);
    thighMesh.rotation.set(...C.LEG_LINK_ROT);
    thighMesh.position.set(...C.LEG_LINK_POS);
    tagInspectable(thighMesh, {
      id: `act7_thigh_${sy}`,
      name: `${side} Upper Leg Link (L = 60 mm)`,
      category: 'MECHANICAL',
      spec: 'Shared P08/P09 modular fork-to-sleeve link · 60 mm joint pitch',
      role: 'Connects hip-pitch actuator to the knee actuator.',
    });
    hipPitch.add(thighMesh);

    const knee = new THREE.Group();
    knee.position.set(0, 0, -C.LINK);
    hipPitch.add(knee);
    knee.add(makeXl330(false, `${side} Knee`));

    const shinMesh = p09.leg_link
      ? makeCelMesh(decodePackedGeometry(p09.leg_link), { color: 0x38b2ac, rimStrength: 0.28 }, 0.62)
      : makeCelMesh(new THREE.BoxGeometry(24, 30, 59), { color: 0x38b2ac }, 0.62);
    shinMesh.rotation.set(...C.LEG_LINK_ROT);
    shinMesh.position.set(...C.LEG_LINK_POS);
    tagInspectable(shinMesh, {
      id: `act7_shin_${sy}`,
      name: `${side} Lower Leg Link (L = 60 mm)`,
      category: 'MECHANICAL',
      spec: '60 mm knee-to-ankle modular link',
      role: 'Carries ankle pitch servo and transfers ground reaction forces.',
    });
    knee.add(shinMesh);

    const ankle = new THREE.Group();
    ankle.position.set(0, 0, -C.LINK);
    knee.add(ankle);
    ankle.add(makeXl330(false, `${side} Ankle`));

    const footMesh = p09.foot
      ? makeCelMesh(decodePackedGeometry(p09.foot), { color: 0xff9436, rimStrength: 0.28 }, 0.62)
      : makeCelMesh(new THREE.BoxGeometry(80, 44, 6), { color: 0xff9436 }, 0.62);
    footMesh.position.set(...C.FOOT_POS);
    tagInspectable(footMesh, {
      id: `act7_foot_${sy}`,
      name: `${side} Biped Foot Plate (80 × 44 mm)`,
      category: 'MECHANICAL',
      spec: '80 × 44 mm wide sole · Ankle height 18 mm above floor',
      role: 'Defines the ground support polygon keeping the RL gait stable against shoves.',
    });
    ankle.add(footMesh);

    return { hipRoll, hipPitch, knee, ankle };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  return {
    root,
    applyState(sim) {
      lastSim = sim;
      const a = sim.jointAngles();
      capGroup.visible = sim.mushroomSkin;
      walker.position.x = sim.walkX;
      trunkGroup.rotation.x = a.trunkRoll;
      trunkGroup.rotation.z = a.hipYaw;

      leftLeg.hipPitch.rotation.y = a.leftHipPitch;
      rightLeg.hipPitch.rotation.y = a.rightHipPitch;
      leftLeg.knee.rotation.y = a.leftKnee;
      rightLeg.knee.rotation.y = a.rightKnee;
      leftLeg.ankle.rotation.y = -(a.leftHipPitch + a.leftKnee);
      rightLeg.ankle.rotation.y = -(a.rightHipPitch + a.rightKnee);

      const lDrop = C.LINK * Math.cos(a.leftHipPitch) + C.LINK * Math.cos(a.leftHipPitch + a.leftKnee);
      const rDrop = C.LINK * Math.cos(a.rightHipPitch) + C.LINK * Math.cos(a.rightHipPitch + a.rightKnee);
      const stanceHeight = C.SOLE_H_BELOW_ANKLE + Math.abs(C.PITCH_Z) + Math.max(lDrop, rDrop);
      trunkGroup.position.z = stanceHeight;

      // Update live ZMP support polygon & CoM ground projection!
      supportPoly.position.x = sim.walkX;
      const comShiftY = -Math.sin(a.trunkRoll) * stanceHeight * C.SCALE_ACT7;
      comDot.position.set(sim.walkX, comShiftY, 0.75);
      const nearEdge = Math.abs(comShiftY) > 20;
      comDotMat.color.setHex(nearEdge ? 0xf59e0b : 0x22c55e);
      supportPolyMat.color.setHex(nearEdge ? 0xf59e0b : 0x38d9a9);
    },
  };
}

// ============================================================================
// ACT 8 FINALE: Two P07 Desktop Arms Playing Catch (Analytical 2-Link IK!)
// ============================================================================
export function buildAct8Twin(fleetData = {}) {
  const root = new THREE.Group();
  root.position.set(0, 26, 0);

  let lastSim = null;
  let lastPose = null;

  const p07 = fleetData.p07_arm || {};
  const BALL_R = 18.0;
  const CUP_OFFSET_X = 26.0;

  const makeCatchArm = (sideSign, accentCol, labelName) => {
    const armRoot = new THREE.Group();
    armRoot.position.set(sideSign * (118 + CUP_OFFSET_X), 0, 0);
    root.add(armRoot);

    const baseScale = 0.58;
    const base = p07.base
      ? makeCelMesh(decodePackedGeometry(p07.base), { color: 0xf7f1e5, rimStrength: 0.24 }, 0.7)
      : makeCelMesh(new THREE.CylinderGeometry(24, 28, 18, 18), { color: 0xf7f1e5 }, 0.7);
    if (p07.base) {
      base.scale.setScalar(baseScale);
      base.position.set(P07_CAD.BASE_POS[0] * baseScale, 0, 0);
    } else {
      base.rotation.x = Math.PI / 2;
      base.position.z = 9;
    }
    tagInspectable(base, {
      id: `act8_base_${sideSign}`,
      name: `${labelName} P07 Base & Yaw Mount`,
      category: 'MECHANICAL',
      spec: 'MG996R base housing · Seated at x = ±144 mm on ESD cutting mat',
      role: 'Anchors the 2-link desktop manipulator for ballistic catch reactions.',
    });
    armRoot.add(base);

    const pedestal = makeCelMesh(new THREE.CylinderGeometry(11, 14, 12, 18), { color: accentCol, rimStrength: 0.26 }, 0.55);
    pedestal.rotation.x = Math.PI / 2;
    pedestal.position.set(0, 0, 22);
    armRoot.add(pedestal);

    const shoulder = new THREE.Group();
    shoulder.position.set(0, 0, 28);
    armRoot.add(shoulder);

    // MG996R metal-gear shoulder hub + round aluminum servo disc
    const shoHub = makeCelMesh(new THREE.CylinderGeometry(8.5, 8.5, 20, 18), { color: 0x2a2e38, rimStrength: 0.26 }, 0.45);
    shoulder.add(shoHub);
    const shoDisc = makeCelMesh(new THREE.CylinderGeometry(7.0, 7.0, 21.5, 16), { color: 0xc8cfd8 }, 0.22);
    shoulder.add(shoDisc);

    const upper = makeCelMesh(new THREE.BoxGeometry(72, 14, 14), { color: accentCol, rimStrength: 0.30 }, 0.65);
    upper.position.x = 36;
    tagInspectable(upper, {
      id: `act8_upper_${sideSign}`,
      name: `${labelName} Upper Arm (L₁ = 72 mm)`,
      category: 'ACTUATOR',
      spec: 'MG996R shoulder (0.92 N·m) · Analytical 2-link IK θ₁',
      role: 'Solves shoulder elevation angle from the target intercept point (dx, dz).',
      liveFn: () => {
        if (!lastPose) return '';
        const ik = sideSign < 0 ? lastPose.leftIK : lastPose.rightIK;
        return `θ₁ = ${(ik.shoulder * 57.3).toFixed(1)}° · θ₂ = ${(ik.elbow * 57.3).toFixed(1)}°`;
      },
    });
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(72, 0, 0);
    shoulder.add(elbow);

    const elbHub = makeCelMesh(new THREE.CylinderGeometry(8.2, 8.2, 19, 18), { color: 0x2a2e38, rimStrength: 0.26 }, 0.45);
    elbow.add(elbHub);
    const elbDisc = makeCelMesh(new THREE.CylinderGeometry(6.2, 6.2, 20.5, 16), { color: 0xc8cfd8 }, 0.22);
    elbow.add(elbDisc);

    const fore = makeCelMesh(new THREE.BoxGeometry(68, 12, 12), { color: 0xf7f1e5, rimStrength: 0.26 }, 0.6);
    fore.position.x = 34;
    tagInspectable(fore, {
      id: `act8_fore_${sideSign}`,
      name: `${labelName} Forearm Link (L₂ = 68 mm)`,
      category: 'ACTUATOR',
      spec: 'MG996R elbow · Elbow-up IK branch · Reaches wrist gimbal',
      role: 'Positions the catching cup cleanly along the incoming parabolic trajectory.',
      liveFn: () => {
        if (!lastPose) return '';
        const ik = sideSign < 0 ? lastPose.leftIK : lastPose.rightIK;
        return `Elbow θ₂ = ${(ik.elbow * 57.3).toFixed(1)}°`;
      },
    });
    elbow.add(fore);

    const wristGimbal = new THREE.Group();
    wristGimbal.position.set(68, 0, 0);
    elbow.add(wristGimbal);

    const wristHub = makeCelMesh(new THREE.CylinderGeometry(6.2, 6.2, 15, 14), { color: 0x2a2e38 }, 0.4);
    wristGimbal.add(wristHub);

    const cupHeight = 17.0;
    const cupFloorZ = -BALL_R - 0.5;
    const bracketDrop = makeCelMesh(new THREE.BoxGeometry(6, 12, Math.abs(cupFloorZ) + 2), { color: 0xf7f1e5 }, 0.4);
    bracketDrop.position.set(0, 0, cupFloorZ / 2);
    wristGimbal.add(bracketDrop);
    const bracketArm = makeCelMesh(new THREE.BoxGeometry(CUP_OFFSET_X + 6, 12, 3.2), { color: 0xf7f1e5 }, 0.4);
    bracketArm.position.set(CUP_OFFSET_X / 2, 0, cupFloorZ - 1.2);
    wristGimbal.add(bracketArm);

    const cupRim = makeCelMesh(
      new THREE.CylinderGeometry(23.0, 14.5, cupHeight, 22, 1, true),
      { color: 0x38b2ac, transparent: true, opacity: 0.88, rimStrength: 0.35, side: THREE.DoubleSide },
      0.55
    );
    cupRim.rotation.x = Math.PI / 2;
    cupRim.position.set(CUP_OFFSET_X, 0, cupFloorZ + cupHeight / 2);
    wristGimbal.add(cupRim);

    const cupFloor = makeCelMesh(
      new THREE.CylinderGeometry(14.5, 14.5, 2.4, 22),
      { color: 0x2c9c96, rimStrength: 0.25 },
      0.45
    );
    cupFloor.rotation.x = Math.PI / 2;
    cupFloor.position.set(CUP_OFFSET_X, 0, cupFloorZ - 1.0);
    wristGimbal.add(cupFloor);

    tagInspectable(wristGimbal, {
      id: `act8_cup_${sideSign}`,
      name: `${labelName} Level-Gimbaled Catching Cup`,
      category: 'MECHANICAL',
      spec: 'Counter-rotated θ₃ = −(θ₁ + θ₂) · Ø46 mm flared mouth',
      role: 'Stays horizontally level throughout the throw and catch so the ball never spills.',
    });

    return { armRoot, shoulder, elbow, wristGimbal };
  };

  const leftArm = makeCatchArm(-1, 0xf48ab8, 'Left Sakura');
  const rightArm = makeCatchArm(1, 0x7c8cf8, 'Right Violet');

  const ballGroup = new THREE.Group();
  root.add(ballGroup);
  const ball = makeCelMesh(new THREE.SphereGeometry(BALL_R, 26, 18), { color: 0xff9436, rimStrength: 0.36 }, 0.72);
  ballGroup.add(ball);
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(BALL_R - 0.1, 1.3, 8, 28),
    createCelMaterial({ color: 0xffd07a, rimStrength: 0.2 })
  );
  ballGroup.add(band);
  tagInspectable(ballGroup, {
    id: 'act8_ball',
    name: '40 mm Orange Ballistic Rally Ball',
    category: 'MECHANICAL',
    spec: 'Parabolic trajectory · Press Space for High Arc Catch!',
    role: 'Tracked by both arms’ analytical 2-link Inverse Kinematics controllers.',
    liveFn: () => lastSim ? `Pos: (${lastSim.ballPos[0].toFixed(0)}, ${lastSim.ballPos[1].toFixed(0)}) mm · Catches: ${lastSim.catches}` : '',
  });

  const arcPts = Array.from({ length: 28 }, (_, i) => {
    const u = i / 27;
    return new THREE.Vector3(-56 + 112 * u, 0, 76 + 4 * 102 * u * (1 - u));
  });
  const arcLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(arcPts),
    new THREE.LineDashedMaterial({ color: 0xffd166, dashSize: 6, gapSize: 5 })
  );
  arcLine.computeLineDistances();
  root.add(arcLine);

  return {
    root,
    applyState(sim, t) {
      lastSim = sim;
      const pose = sim.getArmPose();
      lastPose = pose;
      const { leftIK, rightIK } = pose;
      leftArm.shoulder.rotation.y = -leftIK.shoulder;
      leftArm.elbow.rotation.y = -leftIK.elbow;
      leftArm.wristGimbal.rotation.y = leftIK.shoulder + leftIK.elbow;

      rightArm.armRoot.rotation.z = Math.PI;
      rightArm.shoulder.rotation.y = -rightIK.shoulder;
      rightArm.elbow.rotation.y = -rightIK.elbow;
      rightArm.wristGimbal.rotation.y = rightIK.shoulder + rightIK.elbow;

      ballGroup.position.set(sim.ballPos[0], 0, sim.ballPos[1]);
      ballGroup.rotation.y = t * (sim.inFlight ? 5.2 : 0.6);
    },
  };
}
