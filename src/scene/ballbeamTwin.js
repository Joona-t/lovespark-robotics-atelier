/**
 * Real 1-of-1 Digital Twin Builder for Joona's Ball & Beam (P01) + Robot Lab Fleet (P02-P10).
 *
 * Uses exact packed CAD STLs exported by tools/import_robot_lab.py with welded smooth normals,
 * upgraded with photo-accurate MS18 micro servo (translucent gear cap + internal brass gears),
 * authentic HC-SR04 silkscreen + 4.000 MHz crystal + SMD ICs, and universal hover inspection!
 */
import * as THREE from '../../public/vendor/three.bundle.js';
import { makeCelMesh, decodePackedGeometry, createCelMaterial } from '../render/celShader.js';
import { createLcdTexture } from '../render/textures.js';
import { ROOMMATE_CAD, P03_CAD, P05_CAD, P08_CAD } from './cadTransforms.js';
import { buildRealMicroServo, buildRealHcSr04 } from './hardwareKit.js';
import { tagInspectable } from './inspector.js';

export function buildBallBeamTwin(twinData, registerPin, getSimRef) {
  const root = new THREE.Group();
  root.position.set(16, 48, 0);

  // ---- 1. Stand v3 (Warm Cream PETG) ----
  const standGeo = decodePackedGeometry(twinData.meshes.stand_v3);
  const standMesh = makeCelMesh(standGeo, { color: 0xf7f1e5, rimStrength: 0.22 }, 0.7);
  tagInspectable(standMesh, {
    id: 'p01_stand',
    name: 'P01 Dovetail Stand (v3)',
    category: 'MECHANICAL',
    spec: 'CAD twin · Pivot axis z = 50.0 mm · Integrated vernier dovetail track',
    role: 'Supports the beam pivot axle and holds the sliding servo wall at precise alignment.',
  });
  root.add(standMesh);

  // ---- 2. Vernier Sliding Servo Wall (BENCHMARK.md Run 2!) ----
  const wallGroup = new THREE.Group();
  root.add(wallGroup);
  const wallGeo = decodePackedGeometry(twinData.meshes.servo_wall);
  const wallMesh = makeCelMesh(wallGeo, { color: 0xf2e8d8, rimStrength: 0.22 }, 0.65);
  tagInspectable(wallMesh, {
    id: 'p01_servo_wall',
    name: 'Vernier Sliding Servo Wall',
    category: 'MECHANICAL',
    spec: 'Dovetail carrier · 1 mm vernier increments · Seats horn at −1, 0, +1 mm',
    role: 'Adjusts MS18 horn engagement depth into the beam recess without re-exporting CAD.',
    liveFn: () => {
      const sim = getSimRef?.();
      if (!sim) return '';
      const slide = sim.wallSlideMm ?? 0;
      const status = Math.abs(slide) <= 1 ? 'SEATED OK' : slide < -1 ? 'TOO FAR (SLIPS!)' : 'BINDS BEAM!';
      return `Slide: ${slide >= 0 ? '+' : ''}${slide} mm · ${status}`;
    },
  });
  wallGroup.add(wallMesh);

  // ---- 3. Photo-Accurate Miuzei MS18 Micro Servo (exact p01_ball_beam/cad.py geometry!) ----
  const servoGroup = buildRealMicroServo({
    name: 'Miuzei MS18 Micro Servo',
    spec: '1.8 kg·cm (0.176 N·m) · 50 Hz PWM · 1.50 ± 0.19 ms (±0.30 rad)',
    role: 'Drives beam tilt angle via single-arm horn seated inside the beam recess (GPIO18 PWM).',
    includeM2Hardware: true,
    liveFn: () => {
      const sim = getSimRef?.();
      if (!sim) return '';
      const deg = ((sim.tilt || 0) * 180 / Math.PI).toFixed(1);
      const ms = typeof sim.servoPulseMs === 'function' ? sim.servoPulseMs().toFixed(2) : '1.50';
      return `Tilt: ${deg}° · PWM: ${ms} ms · ${sim.powered ? 'POWERED' : 'UNPOWERED'}`;
    },
  });
  const [sx, sy, sz] = twinData.physics.servo_pos; // [0, -32.55, 44.7]
  servoGroup.position.set(sx, sy, sz);
  wallGroup.add(servoGroup);

  // Servo Horn pivoted EXACTLY on the shaft axis (0, 18.55, 5.3) -> world (0, -14.0, 50.0) INSIDE the pink beam's recess!
  const servoHorn = new THREE.Group();
  servoHorn.position.set(0, 18.55, 5.3);
  servoGroup.add(servoHorn);

  const hornHub = makeCelMesh(new THREE.CylinderGeometry(3.6, 3.6, 3.6, 16), { color: 0xf9f5eb }, 0.32);
  hornHub.position.set(0, -1.0, 0);
  servoHorn.add(hornHub);

  const hornArm = makeCelMesh(new THREE.BoxGeometry(13.7, 1.6, 5.6), { color: 0xf9f5eb, rimStrength: 0.22 }, 0.32);
  hornArm.position.set(6.85, 0, 0);
  servoHorn.add(hornArm);

  const hornTip = makeCelMesh(new THREE.CylinderGeometry(2.8, 2.8, 1.6, 14), { color: 0xf9f5eb }, 0.28);
  hornTip.position.set(13.7, 0, 0);
  servoHorn.add(hornTip);

  // Tiny silver M2 center screw on the horn hub
  const hornScrew = makeCelMesh(new THREE.CylinderGeometry(1.1, 1.1, 1.0, 10), { color: 0x9aa4b2 }, 0.16);
  hornScrew.position.set(0, 0.9, 0);
  servoHorn.add(hornScrew);

  tagInspectable(servoHorn, {
    id: 'p01_servo_horn',
    name: 'SG90/MS18 Single-Arm Servo Horn',
    category: 'MECHANICAL',
    spec: '16.5 mm arm length · 1.6 mm thick · Nested inside 2.2 mm beam pocket',
    role: 'Transfers MS18 shaft torque directly into the tilting pink beam channel.',
  });

  // Pivot axle: M3x20 self-tapping screw on the +Y far upright
  const axleGroup = new THREE.Group();
  const AXLE_LEN = 20.0;
  const pivotAxle = makeCelMesh(new THREE.CylinderGeometry(1.5, 1.5, AXLE_LEN, 12), { color: 0xa6b0be, rimStrength: 0.3 }, 0.3);
  pivotAxle.position.set(0, 22.0 - AXLE_LEN / 2, 50.0);
  axleGroup.add(pivotAxle);
  const axleHead = makeCelMesh(new THREE.CylinderGeometry(2.75, 2.75, 3.0, 14), { color: 0x8d97a6, rimStrength: 0.3 }, 0.32);
  axleHead.position.set(0, 23.5, 50.0);
  axleGroup.add(axleHead);
  tagInspectable(axleGroup, {
    id: 'p01_pivot_axle',
    name: 'M3×20 Steel Pivot Axle Screw',
    category: 'MECHANICAL',
    spec: 'Ø3.0 × 20 mm · Passes freely through +Y upright, threads 13 mm into beam pilot',
    role: 'Defines the low-friction [0, 1, 0] tilt axis at z = 50.0 mm opposite the MS18 servo.',
  });
  root.add(axleGroup);

  // Register servo wire endpoints on the MS18 lead bundle!
  if (registerPin) {
    registerPin('servo', 'GND', servoGroup, new THREE.Vector3(-4, -10, -10), 'MS18 Servo Brown (GND)', 'GND', true);
    registerPin('servo', '5V', servoGroup, new THREE.Vector3(0, -10, -10), 'MS18 Servo Red (5V)', '5V', true);
    registerPin('servo', 'SIG', servoGroup, new THREE.Vector3(4, -10, -10), 'MS18 Servo Orange (PWM)', 'pwm', true);
  }

  // ---- 4. Tilting Beam Pivot Group (axis [0, 1, 0] at z = 50 mm) ----
  const pivotGroup = new THREE.Group();
  const [px, py, pz] = twinData.physics.pivot_pos;
  pivotGroup.position.set(px, py, pz);
  root.add(pivotGroup);

  const beamV3Mesh = makeCelMesh(
    decodePackedGeometry(twinData.meshes.beam_v3_post),
    { color: 0xf48ab8, rimStrength: 0.30 },
    0.72
  );
  tagInspectable(beamV3Mesh, {
    id: 'p01_beam_v3',
    name: 'P01 Rolling Beam (v3 Post Stop)',
    category: 'MECHANICAL',
    spec: 'V-channel track · ±64 mm travel · Narrow post stop clears 40 kHz sonar cone',
    role: 'Replaces the v2 full-height wall that blinded the HC-SR04 with a 19 mm false echo.',
  });
  pivotGroup.add(beamV3Mesh);

  let beamV2Mesh = null;
  if (twinData.meshes.beam_v2_wall) {
    beamV2Mesh = makeCelMesh(
      decodePackedGeometry(twinData.meshes.beam_v2_wall),
      { color: 0xe68496, rimStrength: 0.28 },
      0.72
    );
    beamV2Mesh.visible = false;
    tagInspectable(beamV2Mesh, {
      id: 'p01_beam_v2',
      name: 'P01 Legacy Beam (v2 Wall Stop — BLINDS SONAR!)',
      category: 'MECHANICAL',
      spec: 'Solid right-end wall 19 mm from transducers · Reflects 40 kHz ping before the ball',
      role: 'Demonstrates BENCHMARK Run 1 acoustic failure mode — switch back to v3 Post Stop!',
    });
    pivotGroup.add(beamV2Mesh);
  }

  // ---- 5. Photo-Accurate HC-SR04 Ultrasonic Sensor mounted at Beam Right End ----
  const sonarGroup = buildRealHcSr04({
    liveFn: () => {
      const sim = getSimRef?.();
      if (!sim) return '';
      if (sim.sensorFacing === 'outward') return 'MOUNTED BACKWARDS! Pointing away from ball!';
      if (sim.beamVariant === 'v2_wall') return 'BLINDED by v2 wall stop (locked at 19.0 mm)!';
      return `Raw Sonar: ${(sim.rawSonarDistMm ?? 0).toFixed(1)} mm (±3 mm noise @ 25 Hz)`;
    },
  });
  const [hx, hy, hz] = twinData.physics.sonar_site;
  sonarGroup.position.set(hx + 2.0, hy, hz);
  pivotGroup.add(sonarGroup);

  // HC-SR04 4-pin header (VCC, TRIG, ECHO, GND)
  if (registerPin) {
    registerPin('sonar', 'VCC', sonarGroup, new THREE.Vector3(0, 4.5, -14), 'HC-SR04 VCC (5V)', '5V', true);
    registerPin('sonar', 'TRIG', sonarGroup, new THREE.Vector3(0, 1.5, -14), 'HC-SR04 TRIG (10 µs pulse)', 'sig', true);
    registerPin('sonar', 'ECHO', sonarGroup, new THREE.Vector3(0, -1.5, -14), 'HC-SR04 ECHO (5 V → into 1k/2k divider line 10!)', 'sig5', true);
    registerPin('sonar', 'GND', sonarGroup, new THREE.Vector3(0, -4.5, -14), 'HC-SR04 GND (0 V)', 'GND', true);
  }

  // Acoustic Ultrasonic Cone visualization (teal = clean ball lock, red = blinded by v2 wall or backwards!)
  const coneGeo = new THREE.ConeGeometry(13, 1, 16, 1, true);
  coneGeo.rotateZ(-Math.PI / 2); // points along -X
  coneGeo.translate(-0.5, 0, 0);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0x38d9a9,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sonarCone = new THREE.Mesh(coneGeo, coneMat);
  sonarCone.position.set(-12, 0, 0);
  sonarGroup.add(sonarCone);

  // ---- 6. 40 mm Orange Honeycomb Ball (with signature 3 mm equator band!) ----
  const ballGroup = new THREE.Group();
  const ballZ = twinData.extras?.BALL_Z ?? 24.33;
  ballGroup.position.set(-45, 0, ballZ);
  pivotGroup.add(ballGroup);

  const ballMesh = makeCelMesh(new THREE.SphereGeometry(20, 28, 20), { color: 0xff9436, rimStrength: 0.34 }, 0.72);
  ballGroup.add(ballMesh);
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(19.9, 1.4, 8, 32),
    createCelMaterial({ color: 0xffd07a, rimStrength: 0.2 })
  );
  ballGroup.add(band);

  tagInspectable(ballGroup, {
    id: 'p01_ball',
    name: '40 mm Orange Ping-Pong / TPU Ball',
    category: 'MECHANICAL',
    spec: 'Ø40.0 mm · m = 4.8 g · Hollow-shell inertia factor I = (2/3)mR²',
    role: 'Rolling plant controlled by the Kalman + PID loop to settle within ±3.1 mm.',
    liveFn: () => {
      const sim = getSimRef?.();
      if (!sim) return '';
      return `x = ${(sim.ballX ?? 0).toFixed(1)} mm · v = ${(sim.ballV ?? 0).toFixed(1)} mm/s · Target = ${sim.setpointMm} mm`;
    },
  });

  // Target setpoint marker arrow floating gently above the beam channel
  const targetMarker = makeCelMesh(
    new THREE.ConeGeometry(4.5, 9, 12),
    { color: 0x38d9a9, emissive: 0x16a078, emissiveIntensity: 0.4 },
    0.45
  );
  targetMarker.rotation.x = -Math.PI / 2;
  targetMarker.position.set(0, 0, ballZ + 28);
  tagInspectable(targetMarker, {
    id: 'p01_setpoint',
    name: 'PID Setpoint Target Marker',
    category: 'SENSOR',
    spec: 'Acceptance test setpoints: −35 mm, 0 mm, +22 mm',
    role: 'Indicates the desired equilibrium position on the beam track.',
  });
  pivotGroup.add(targetMarker);

  return {
    root,
    pivotGroup,
    wallGroup,
    sonarGroup,
    applySimState(sim) {
      pivotGroup.rotation.y = sim.tilt;
      servoHorn.rotation.y = sim.tilt;

      ballGroup.position.x = sim.ballX;
      ballGroup.rotation.y = sim.ballX / 20.0;

      targetMarker.position.x = sim.setpointMm;

      if (beamV2Mesh) {
        beamV3Mesh.visible = sim.beamVariant === 'v3_post';
        beamV2Mesh.visible = sim.beamVariant === 'v2_wall';
      }
      wallGroup.position.y = sim.wallSlideMm;
      sonarGroup.rotation.z = sim.sensorFacing === 'outward' ? Math.PI : 0;

      const blinded = sim.sensorFacing === 'outward' || sim.beamVariant === 'v2_wall';
      coneMat.color.setHex(blinded ? 0xff4d4f : 0x38d9a9);
      coneMat.opacity = sim.powered ? (blinded ? 0.34 : 0.22) : 0.06;
      const dist = sim.sensorFacing === 'outward' ? 60 : sim.beamVariant === 'v2_wall' ? 19 : Math.max(18, sim.rawSonarDistMm);
      sonarCone.scale.set(dist, 1, 1);
    },
  };
}

/**
 * Build any of Joona's imported Robot Lab CAD assemblies (P02-P10 or Roommate)
 * for the Robots Gallery with exact 0.00 mm CAD body-frame rotations/positions,
 * universal hover inspection on every sub-part, and an interactive Exploded View slider!
 */
export function buildRobotFleetPreview(robotDef, fleetData, propsData) {
  const group = new THREE.Group();
  const entries = [];
  const palette = [0xf48ab8, 0xf7f1e5, 0x38b2ac, 0xff9436, 0x7c8cf8, 0xf6c343];

  if (robotDef.sourceType === 'prop' && propsData[robotDef.propKey]) {
    const geo = decodePackedGeometry(propsData[robotDef.propKey]);
    if (robotDef.propKey === 'roommate_head') {
      const R = ROOMMATE_CAD;
      const head = makeCelMesh(geo, { color: 0xf7f1e6, rimStrength: 0.28 }, 0.75);
      head.rotation.x = R.HEAD_ROT_X;
      head.position.set(0, 0, R.HEAD_POS_Z);
      tagInspectable(head, {
        id: 'fleet_rm_head',
        name: 'Roommate Head Enclosure (head.stl)',
        category: 'MECHANICAL',
        spec: '140 × 60 × 104 mm · 2.4 mm walls · Cutouts for LCD, PIR, nose, cheeks, DHT11',
        role: 'Primary desk companion shell designed in FreeCAD (roommate_concept.py).',
      });
      group.add(head);
      entries.push({ mesh: head, home: head.position.clone(), dir: new THREE.Vector3(0, 0, 0) });

      for (const sx of [-1, 1]) {
        const foot = makeCelMesh(new THREE.BoxGeometry(...R.FOOT_SIZE), { color: 0x3b404c }, 0.55);
        foot.position.set(sx * R.FOOT_X, R.FOOT_Y, R.FEET_H / 2);
        tagInspectable(foot, {
          id: `fleet_rm_foot_${sx}`,
          name: 'Roommate Anti-Slip Foot',
          category: 'MECHANICAL',
          spec: '30 × 32 × 8 mm · Raises head to Z0 = 8.0 mm',
          role: 'Damps desk vibration and provides stable footing for the enclosure.',
        });
        group.add(foot);
        entries.push({ mesh: foot, home: foot.position.clone(), dir: new THREE.Vector3(sx * 8, 0, -20) });

        const cheek = makeCelMesh(new THREE.CylinderGeometry(R.CHEEK_R, R.CHEEK_R, 2.6, 18), { color: 0xf48ab8 }, 0.4);
        cheek.position.set(sx * R.CHEEK_X, 1.4, R.CHEEK_Z);
        tagInspectable(cheek, {
          id: `fleet_rm_cheek_${sx}`,
          name: 'Translucent Pink Cheek Diffuser',
          category: 'ACTUATOR',
          spec: 'Ø14.8 mm diffuser plug · Backlit by pink 5 mm LED',
          role: 'Gives Roommate warm glowing blush feedback on interaction.',
        });
        group.add(cheek);
        entries.push({ mesh: cheek, home: cheek.position.clone(), dir: new THREE.Vector3(sx * 10, -24, 0) });
      }
      const lcd = new THREE.Mesh(
        new THREE.PlaneGeometry(64.5, 17.5),
        new THREE.MeshBasicMaterial({ map: createLcdTexture('HELLO JOONA :)', 'ROOMMATE v2.0') })
      );
      lcd.rotation.x = Math.PI / 2;
      lcd.position.set(0, 0.1, R.LCD_Z);
      tagInspectable(lcd, {
        id: 'fleet_rm_lcd',
        name: '16×2 HD44780 Character LCD (1602A)',
        category: 'ACTUATOR',
        spec: '4-bit parallel bus · RS GPIO25, E GPIO24, D4–7 GPIO 23/22/5/6 · 220 Ω backlight',
        role: 'Displays live greetings and ambient temperature/humidity telemetry.',
      });
      group.add(lcd);
      entries.push({ mesh: lcd, home: lcd.position.clone(), dir: new THREE.Vector3(0, -28, 0) });

      const pir = makeCelMesh(
        new THREE.SphereGeometry(R.PIR_DOME_R, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
        { color: 0xfaf7ef },
        0.5
      );
      pir.rotation.x = Math.PI;
      pir.position.set(0, 1.0, R.PIR_Z);
      tagInspectable(pir, {
        id: 'fleet_rm_pir',
        name: 'HC-SR501 PIR Fresnel Dome Eye',
        category: 'SENSOR',
        spec: 'Ø22.6 mm pyroelectric infrared lens · GPIO17 digital output',
        role: 'Detects nearby human motion to wake Roommate.',
      });
      group.add(pir);
      entries.push({ mesh: pir, home: pir.position.clone(), dir: new THREE.Vector3(0, -26, 0) });

      const nose = makeCelMesh(new THREE.CylinderGeometry(R.NOSE_CAP_R, R.NOSE_CAP_R, 8.0, 18), { color: 0x2c9c69 }, 0.45);
      nose.position.set(0, 2.0, R.NOSE_Z);
      tagInspectable(nose, {
        id: 'fleet_rm_nose',
        name: 'Green Tactile Nose Pushbutton',
        category: 'SENSOR',
        spec: '12 mm tactile switch cap · GPIO27 with internal pull-up',
        role: 'Physical interaction button centered between the eye and LCD.',
      });
      group.add(nose);
      entries.push({ mesh: nose, home: nose.position.clone(), dir: new THREE.Vector3(0, -22, 0) });

      const stem = makeCelMesh(new THREE.CylinderGeometry(2.0, 2.0, R.ANTENNA_STALK_H + 1, 12), { color: 0xf4efe4 }, 0.4);
      stem.rotation.x = Math.PI / 2;
      stem.position.set(0, R.ANTENNA_Y, R.ANTENNA_STALK_Z0 + R.ANTENNA_STALK_H / 2);
      group.add(stem);
      entries.push({ mesh: stem, home: stem.position.clone(), dir: new THREE.Vector3(0, 0, 24) });

      const bob = makeCelMesh(new THREE.SphereGeometry(R.ANTENNA_BALL_R, 18, 14), { color: 0xf48ab8 }, 0.6);
      bob.position.set(0, R.ANTENNA_Y, R.ANTENNA_BALL_Z);
      tagInspectable(bob, {
        id: 'fleet_rm_antenna',
        name: 'Top Finial Bobble Antenna',
        category: 'MECHANICAL',
        spec: 'Ø12 mm decorative finial seated at top-center hole (y = 30.0 mm)',
        role: 'Signature Roommate silhouette accent.',
      });
      group.add(bob);
      entries.push({ mesh: bob, home: bob.position.clone(), dir: new THREE.Vector3(0, 0, 36) });
    } else {
      const mesh = makeCelMesh(geo, { color: 0xf7f1e5, rimStrength: 0.28 }, 0.75);
      group.add(mesh);
      entries.push({ mesh, home: new THREE.Vector3(0, 0, 0), dir: new THREE.Vector3(0, 0, 28) });
    }
  } else if (robotDef.sourceType === 'fleet' && fleetData[robotDef.id]) {
    const parts = fleetData[robotDef.id];
    const items = robotDef.assembly || Object.keys(parts).map((key, idx) => ({
      part: key,
      pos: robotDef.layout?.[key] || [0, 0, idx * 28],
      rot: [0, 0, 0],
      color: key.includes('stand') || key.includes('base') || key.includes('deck') ? '#f7f1e5' : palette[idx % palette.length],
      explode: [Math.cos((idx / Math.max(1, Object.keys(parts).length)) * Math.PI * 2) * 24, Math.sin((idx / Math.max(1, Object.keys(parts).length)) * Math.PI * 2) * 24, 18 + idx * 14],
    }));

    items.forEach((item, idx) => {
      const packed = parts[item.part];
      if (!packed) return;
      const geo = decodePackedGeometry(packed);
      const col = item.color ?? palette[idx % palette.length];
      const mesh = makeCelMesh(geo, { color: col, rimStrength: 0.30 }, 0.7);
      const home = new THREE.Vector3(...(item.pos || [0, 0, 0]));
      mesh.position.copy(home);
      if (item.rot) mesh.rotation.set(item.rot[0], item.rot[1], item.rot[2]);
      const prettyPart = item.part.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      tagInspectable(mesh, {
        id: `fleet_${robotDef.id}_${item.part}_${idx}`,
        name: `${robotDef.name.split('·')[0].trim()} · ${prettyPart}`,
        category: 'MECHANICAL',
        spec: `${robotDef.name} · CAD mesh (${packed.t_count} tris)`,
        role: robotDef.teaches,
      });
      group.add(mesh);
      const dir = new THREE.Vector3(...(item.explode || [0, 0, 24]));
      entries.push({ mesh, home, dir });
    });

    // Add bought-hardware structural connectors so gallery previews show complete mechanics!
    if (robotDef.id === 'p03_thrust_seesaw') {
      const axle = makeCelMesh(new THREE.CylinderGeometry(1.65, 1.65, 42, 12), { color: 0xa6b0be }, 0.28);
      axle.position.set(0, 0, P03_CAD.PIVOT_H);
      tagInspectable(axle, { id: 'fleet_p03_axle', name: 'M3×42 Steel Pivot Bolt', category: 'MECHANICAL', spec: 'Pivot z = 95.0 mm', role: 'Low-friction seesaw hinge pin.' });
      group.add(axle);
      entries.push({ mesh: axle, home: axle.position.clone(), dir: new THREE.Vector3(0, -24, 14) });
      for (const sx of [-1, 1]) {
        const cx = sx * P03_CAD.HALF;
        const motor = makeCelMesh(new THREE.CylinderGeometry(4.15, 4.15, 20, 16), { color: 0xc8cfd8 }, 0.35);
        motor.rotation.x = Math.PI / 2;
        motor.position.set(cx, 0, P03_CAD.PIVOT_H + P03_CAD.Z0 + 12.0);
        tagInspectable(motor, { id: `fleet_p03_m_${sx}`, name: '8520 Coreless Brushed Motor', category: 'ACTUATOR', spec: 'Ø8.5 × 20 mm · 1S LiPo · 0.35 N max thrust', role: 'Drives the 65 mm propeller inside the concentric guard ring.' });
        group.add(motor);
        entries.push({ mesh: motor, home: motor.position.clone(), dir: new THREE.Vector3(0, 0, 48) });
        const blade = makeCelMesh(new THREE.BoxGeometry(64, 6.2, 1.3), { color: 0x241a21 }, 0.22);
        blade.position.set(cx, 0, P03_CAD.PIVOT_H + P03_CAD.PROP_Z);
        tagInspectable(blade, { id: `fleet_p03_p_${sx}`, name: '65 mm Micro-Quad Propeller', category: 'ACTUATOR', spec: 'Ø65 mm · 3.0 mm radial clearance inside 71 mm guard', role: 'Generates differential roll thrust for PID vs PPO step control.' });
        group.add(blade);
        entries.push({ mesh: blade, home: blade.position.clone(), dir: new THREE.Vector3(0, 0, 62) });
      }
    } else if (robotDef.id === 'p05_balancer') {
      for (const [sx, sy] of P05_CAD.CORNERS) {
        const rod = makeCelMesh(new THREE.CylinderGeometry(2.3, 2.3, 83, 6), { color: 0xd8ae52 }, 0.3);
        rod.rotation.x = Math.PI / 2;
        rod.position.set(sx, sy, 49.5);
        tagInspectable(rod, { id: `fleet_p05_s_${sx}_${sy}`, name: 'M3×40 mm Brass Hex Standoff', category: 'MECHANICAL', spec: '2× 40 mm tiers at (±19, ±28) mm', role: 'Elevates the 2S LiPo COM high for slower inverted-pendulum dynamics.' });
        group.add(rod);
        entries.push({ mesh: rod, home: rod.position.clone(), dir: new THREE.Vector3(sx * 0.4, sy * 0.4, 24) });
      }
    } else if (robotDef.id === 'p08_leg_stand') {
      for (const sy of [-1, 1]) {
        const rail = makeCelMesh(new THREE.CylinderGeometry(3.0, 3.0, 210, 12), { color: 0xb8c1cc }, 0.3);
        rail.rotation.x = Math.PI / 2;
        rail.position.set(P08_CAD.ROD_X, sy * P08_CAD.ROD_Y, 111.0);
        tagInspectable(rail, { id: `fleet_p08_rail_${sy}`, name: 'Ø6 mm Hardened Steel Linear Guide Rod', category: 'MECHANICAL', spec: 'Ø6 × 250 mm · Dual vertical rails at x = −30, y = ±20 mm', role: 'Constrains the leg carriage to pure vertical squat motion.' });
        group.add(rail);
        entries.push({ mesh: rail, home: rail.position.clone(), dir: new THREE.Vector3(-22, sy * 8, 12) });
      }
    }
  }

  // Normalize scale onto the cutting mat hero stage
  const box = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(size.x, size.y, size.z, 1);
  const scale = 135 / maxDim;
  group.scale.setScalar(scale);
  group.position.set(-center.x * scale, -center.y * scale, -box.min.z * scale + 2);

  return {
    group,
    setExplode(amount) {
      for (const e of entries) {
        e.mesh.position.copy(e.home).addScaledVector(e.dir, amount);
      }
    },
  };
}
