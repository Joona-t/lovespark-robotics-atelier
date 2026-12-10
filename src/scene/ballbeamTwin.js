/**
 * Real 1-of-1 Digital Twin Builder for Joona's Ball & Beam (P01) + Robot Lab Fleet (P02-P10).
 *
 * Uses the exact packed CAD STLs exported by tools/import_robot_lab.py with welded smooth normals:
 * - beam_v3_post.stl (post stop, BENCHMARK Run 1) AND beam_v2_printed_wall.stl (the wall stop Run 1 replaced)
 * - stand.stl (dovetail stand v3) + servo_wall.stl (sliding vernier servo wall — BENCHMARK Run 2!)
 * - Miuzei MS18 micro servo + HC-SR04 ultrasonic sensor with acoustic ray-cone visualization
 * - 40 mm orange TPU honeycomb ball with realistic rolling spin
 */
import * as THREE from '../../public/vendor/three.bundle.js';
import { makeCelMesh, decodePackedGeometry, createCelMaterial } from '../render/celShader.js';

export function buildBallBeamTwin(twinData, registerPin) {
  const root = new THREE.Group();
  // Position neatly on the rear-center half of the ESD cutting mat behind the breadboard!
  root.position.set(16, 48, 0);

  // ---- 1. Stand v3 (Warm Cream PETG) ----
  const standGeo = decodePackedGeometry(twinData.meshes.stand_v3);
  const standMesh = makeCelMesh(standGeo, { color: 0xf7f1e5, rimStrength: 0.22 }, 0.7);
  root.add(standMesh);

  // ---- 2. Vernier Sliding Servo Wall (BENCHMARK.md Run 2!) ----
  const wallGroup = new THREE.Group();
  root.add(wallGroup);
  const wallGeo = decodePackedGeometry(twinData.meshes.servo_wall);
  const wallMesh = makeCelMesh(wallGeo, { color: 0xf2e8d8, rimStrength: 0.22 }, 0.65);
  wallGroup.add(wallMesh);

  // ---- 3. Miuzei MS18 Micro Servo mounted in the sliding wall (exact p01_ball_beam/cad.py geometry!) ----
  // Mounting tabs rest on outer wall face y = -28.1 mm; gear cap + boss + shaft reach +Y into beam recess (y = -15.0..-12.8)!
  const servoGroup = new THREE.Group();
  const [sx, sy, sz] = twinData.physics.servo_pos; // [0, -32.55, 44.7]
  servoGroup.position.set(sx, sy, sz);
  wallGroup.add(servoGroup);

  // MS18 body (12.2 X width x 22.7 Y depth x 22.8 Z length; shaft offset +5.3 mm in Z -> z = 50.0 exact pivot!)
  const servoBody = makeCelMesh(new THREE.BoxGeometry(12.2, 22.7, 22.8), { color: 0x2665b8, rimStrength: 0.28 }, 0.52);
  servoBody.position.set(0, -0.1, 0); // spans world y = -44.0..-21.3 (flush through wall into beam side!)
  servoGroup.add(servoBody);

  // Mounting flange ears resting flush on the outer (-Y) face of servo_wall (world y = -28.1..-30.6)
  const servoTabs = makeCelMesh(new THREE.BoxGeometry(12.2, 2.5, 32.3), { color: 0x1e529a, rimStrength: 0.22 }, 0.42);
  servoTabs.position.set(0, 3.2, 0);
  servoGroup.add(servoTabs);
  // 2x M2x12 (INVENTORY.md: "servo 2x M2x12 + nuts"): head on the ear's outer face (local y 1.95),
  // shank through the 2.5 mm ear and the 6 mm wall (wall inner face at local y 10.45), M2 nut there.
  // Shank ends at local 13.95 = world y -18.6, 3.6 mm short of the beam face (y -15).
  for (const tz of [-13.9, 13.9]) {
    const head = makeCelMesh(new THREE.CylinderGeometry(1.9, 1.9, 1.3, 12), { color: 0x8d97a6 }, 0.25);
    head.position.set(0, 1.3, tz); // local y 0.65..1.95
    servoGroup.add(head);
    const screw = makeCelMesh(new THREE.CylinderGeometry(1.0, 1.0, 12.0, 10), { color: 0x9aa4b2 }, 0.25);
    screw.position.set(0, 7.95, tz); // local y 1.95..13.95
    servoGroup.add(screw);
    const nut = makeCelMesh(new THREE.CylinderGeometry(2.3, 2.3, 1.6, 6), { color: 0xb3bcc8 }, 0.25);
    nut.position.set(0, 11.25, tz); // local y 10.45..12.05, seated on the wall's inner face
    servoGroup.add(nut);
  }

  // Output gear boss + white spline shaft reaching cleanly along +Y straight onto the pivot axis (z = +5.3 -> world z = 50.0!)
  const gearBoss = makeCelMesh(new THREE.CylinderGeometry(5.8, 5.8, 4.2, 18), { color: 0x2665b8, rimStrength: 0.24 }, 0.35);
  gearBoss.position.set(0, 12.6, 5.3); // world y = -22.05..-17.85
  servoGroup.add(gearBoss);
  const splineShaft = makeCelMesh(new THREE.CylinderGeometry(2.4, 2.4, 4.4, 14), { color: 0xf6f0e2 }, 0.28);
  splineShaft.position.set(0, 16.0, 5.3); // world y = -18.75..-14.35
  servoGroup.add(splineShaft);

  // Servo Horn pivoted EXACTLY on the shaft axis (0, 18.55, 5.3) -> world (0, -14.0, 50.0) INSIDE the pink beam's recess (-15.0..-12.8)!
  const servoHorn = new THREE.Group();
  servoHorn.position.set(0, 18.55, 5.3); // world y = -14.0 mm (0.3 mm shy of -12.8 recess floor at wallSlide=0!)
  servoGroup.add(servoHorn);

  const hornHub = makeCelMesh(new THREE.CylinderGeometry(3.6, 3.6, 3.6, 16), { color: 0xf9f5eb }, 0.32);
  hornHub.position.set(0, -1.0, 0); // mates hub to spline shaft & seats into beam bore
  servoHorn.add(hornHub);

  // Single-arm horn along +X, lab/parts.py HORN: arm_l 16.5 from the hub centre, arm_w 5.6, arm_t 1.6,
  // the same extent as C.horn_cut's recess (x 0..16.5). Straight part x 0..13.7 + round tip r 2.8
  // centred at 13.7, so the arm ends at exactly x = 16.5.
  const hornArm = makeCelMesh(new THREE.BoxGeometry(13.7, 1.6, 5.6), { color: 0xf9f5eb, rimStrength: 0.22 }, 0.32);
  hornArm.position.set(6.85, 0, 0);
  servoHorn.add(hornArm);

  const hornTip = makeCelMesh(new THREE.CylinderGeometry(2.8, 2.8, 1.6, 14), { color: 0xf9f5eb }, 0.28);
  hornTip.position.set(13.7, 0, 0);
  servoHorn.add(hornTip);

  // Pivot axle: M3x20 self-tapping screw (INVENTORY.md "axle M3x20"). cad.py: far upright inner face at
  // y = BEAM_W/2 + 1 = 16 (1 mm gap to the beam face at y = 15), upright 6 mm thick (outer face y = 22)
  // with a free 3.4 mm hole; beam pilot d 2.7, 14 deep (y 1..15). Head on the outer face, shank
  // y 22 -> 2: 7 mm through upright + gap, 13 mm self-tapped into the 14 mm pilot.
  const AXLE_LEN = 20.0;
  const pivotAxle = makeCelMesh(new THREE.CylinderGeometry(1.5, 1.5, AXLE_LEN, 12), { color: 0xa6b0be, rimStrength: 0.3 }, 0.3);
  pivotAxle.position.set(0, 22.0 - AXLE_LEN / 2, 50.0); // y 2..22
  root.add(pivotAxle);
  const axleHead = makeCelMesh(new THREE.CylinderGeometry(2.75, 2.75, 3.0, 14), { color: 0x8d97a6, rimStrength: 0.3 }, 0.32);
  axleHead.position.set(0, 23.5, 50.0); // y 22..25, on the upright's outer face
  root.add(axleHead);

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
    { color: 0xf48ab8, rimStrength: 0.30 }, // Signature LoveSpark Sakura Pink PETG!
    0.72
  );
  pivotGroup.add(beamV3Mesh);

  let beamV2Mesh = null;
  if (twinData.meshes.beam_v2_wall) {
    beamV2Mesh = makeCelMesh(
      decodePackedGeometry(twinData.meshes.beam_v2_wall),
      { color: 0xe68496, rimStrength: 0.28 },
      0.72
    );
    beamV2Mesh.visible = false;
    pivotGroup.add(beamV2Mesh);
  }

  // ---- 5. HC-SR04 Ultrasonic Sensor mounted at Beam Right End ----
  const sonarGroup = new THREE.Group();
  const [hx, hy, hz] = twinData.physics.sonar_site;
  sonarGroup.position.set(hx + 2.0, hy, hz);
  pivotGroup.add(sonarGroup);

  const sonarPcb = makeCelMesh(new THREE.BoxGeometry(2.2, 45, 20), { color: 0x1d56a8 }, 0.5);
  sonarGroup.add(sonarPcb);
  for (const ey of [-13, 13]) {
    const can = makeCelMesh(new THREE.CylinderGeometry(8.0, 8.0, 11, 20), { color: 0xd2d7de, rimStrength: 0.32 }, 0.45);
    can.rotation.z = Math.PI / 2;
    can.position.set(-6.0, ey, 0);
    sonarGroup.add(can);
    const grille = new THREE.Mesh(
      new THREE.CylinderGeometry(6.4, 6.4, 0.5, 16),
      new THREE.MeshBasicMaterial({ color: 0x2a2f3a })
    );
    grille.rotation.z = Math.PI / 2;
    grille.position.set(-11.6, ey, 0);
    sonarGroup.add(grille);
  }

  // HC-SR04 4-pin header (VCC, TRIG, ECHO, GND)
  if (registerPin) {
    registerPin('sonar', 'VCC', sonarGroup, new THREE.Vector3(0, 4.5, -14), 'HC-SR04 VCC (5V)', '5V', true);
    registerPin('sonar', 'TRIG', sonarGroup, new THREE.Vector3(0, 1.5, -14), 'HC-SR04 TRIG', 'sig', true);
    registerPin('sonar', 'ECHO', sonarGroup, new THREE.Vector3(0, -1.5, -14), 'HC-SR04 ECHO (5 V signal: into line 10 only)', 'sig5', true);
    registerPin('sonar', 'GND', sonarGroup, new THREE.Vector3(0, -4.5, -14), 'HC-SR04 GND', 'GND', true);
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
  sonarCone.position.set(-11, 0, 0);
  sonarGroup.add(sonarCone);

  // ---- 6. 40 mm Orange TPU Honeycomb Ball (with subtle equator band!) ----
  const ballGroup = new THREE.Group();
  const ballZ = twinData.extras?.BALL_Z ?? 24.33;
  ballGroup.position.set(-45, 0, ballZ);
  pivotGroup.add(ballGroup);

  const ballMesh = makeCelMesh(new THREE.SphereGeometry(20, 28, 20), { color: 0xff9436, rimStrength: 0.34 }, 0.72);
  ballGroup.add(ballMesh);
  // Signature 3 mm equator band (honoring Joona's 2026-11-13 decision: "Ball keeps the equator band")
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(19.9, 1.4, 8, 32),
    createCelMaterial({ color: 0xffd07a, rimStrength: 0.2 })
  );
  ballGroup.add(band);

  // Target setpoint marker ring floating gently above the beam channel!
  const targetMarker = makeCelMesh(
    new THREE.ConeGeometry(4.5, 9, 12),
    { color: 0x38d9a9, emissive: 0x16a078, emissiveIntensity: 0.4 },
    0.45
  );
  targetMarker.rotation.x = -Math.PI / 2;
  targetMarker.position.set(0, 0, ballZ + 28);
  pivotGroup.add(targetMarker);

  return {
    root,
    pivotGroup,
    wallGroup,
    sonarGroup,
    applySimState(sim) {
      // Beam tilt (Three.js rotateY matches MuJoCo hinge axis [0,1,0])
      pivotGroup.rotation.y = sim.tilt;
      servoHorn.rotation.y = sim.tilt;

      // Ball position + accurate rolling spin angle
      ballGroup.position.x = sim.ballX;
      ballGroup.rotation.y = sim.ballX / 20.0;

      // Setpoint arrow
      targetMarker.position.x = sim.setpointMm;

      // BENCHMARK.md hardware variants
      if (beamV2Mesh) {
        beamV3Mesh.visible = sim.beamVariant === 'v3_post';
        beamV2Mesh.visible = sim.beamVariant === 'v2_wall';
      }
      wallGroup.position.y = sim.wallSlideMm;
      sonarGroup.rotation.z = sim.sensorFacing === 'outward' ? Math.PI : 0;

      // Ultrasonic acoustic cone feedback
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
 * for the Robots Gallery with an interactive Exploded View slider (0..1)!
 */
export function buildRobotFleetPreview(robotDef, fleetData, propsData) {
  const group = new THREE.Group();
  const entries = [];
  const palette = [0xf48ab8, 0xf7f1e5, 0x38b2ac, 0xff9436, 0x7c8cf8, 0xf6c343];

  if (robotDef.sourceType === 'prop' && propsData[robotDef.propKey]) {
    const geo = decodePackedGeometry(propsData[robotDef.propKey]);
    const mesh = makeCelMesh(geo, { color: 0xf7f1e5, rimStrength: 0.28 }, 0.75);
    if (robotDef.propKey === 'roommate_head') mesh.rotation.x = -Math.PI / 2;
    const home = new THREE.Vector3(0, 0, 0);
    group.add(mesh);
    entries.push({ mesh, home, dir: new THREE.Vector3(0, 0, 28) });
  } else if (robotDef.sourceType === 'fleet' && fleetData[robotDef.id]) {
    const parts = fleetData[robotDef.id];
    const keys = Object.keys(parts);
    keys.forEach((key, idx) => {
      const geo = decodePackedGeometry(parts[key]);
      const col = key.includes('stand') || key.includes('base') || key.includes('deck') ? 0xf7f1e5 : palette[idx % palette.length];
      const mesh = makeCelMesh(geo, { color: col, rimStrength: 0.30 }, 0.7);
      const pos = robotDef.layout?.[key] || [0, 0, idx * 28];
      const home = new THREE.Vector3(pos[0], pos[1], pos[2]);
      mesh.position.copy(home);
      group.add(mesh);
      // Clean radial + vertical explode vector per part
      const angle = (idx / Math.max(1, keys.length)) * Math.PI * 2;
      const dir = new THREE.Vector3(Math.cos(angle) * 24, Math.sin(angle) * 24, 18 + idx * 14);
      entries.push({ mesh, home, dir });
    });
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

/**
 * Build any of Joona's 5 MuJoCo-verified Bambu Lab A1 printable robot builds
 * (Lamp Robot, ESP-Drone P10, Roommate Kit, Amanita P11, Catch Cup) with
 * filament-matched cel shading (PETG Basic, translucent glowing PETG, matte TPU 95A)
 * and smooth per-part Exploded CAD animation!
 */
export function buildBambuBuildPreview(buildDef, fleetData = {}, propsData = {}) {
  const group = new THREE.Group();
  const entries = [];
  const meshes = buildDef.meshes || {};

  // Show real already-printed mating hardware in soft translucent studio context so every fit is 100% clear!
  if (buildDef.id === 'roommate_enclosure' && propsData?.roommate_head) {
    const headGeo = decodePackedGeometry(propsData.roommate_head);
    const headMesh = makeCelMesh(
      headGeo,
      { color: 0xfbf4e8, transparent: true, opacity: 0.48, emissive: 0xfbf4e8, emissiveIntensity: 0.14, rimStrength: 0.30 },
      0.55
    );
    if (headMesh.material) headMesh.material.depthWrite = false;
    headMesh.rotation.x = -Math.PI / 2;
    headMesh.position.set(0, 0, 60);
    group.add(headMesh);
    entries.push({ mesh: headMesh, home: headMesh.position.clone(), dir: new THREE.Vector3(0, -14, 0) });
  } else if (buildDef.id === 'amanita_walker' && fleetData?.p09_duckling) {
    const p09 = fleetData.p09_duckling;
    const ghostOpt = { color: 0xdfe7e2, transparent: true, opacity: 0.68, rimStrength: 0.22 };
    if (p09.trunk) {
      const tMesh = makeCelMesh(decodePackedGeometry(p09.trunk), ghostOpt, 0.52);
      tMesh.rotation.x = Math.PI;
      tMesh.position.set(0, 0, 132);
      group.add(tMesh);
      entries.push({ mesh: tMesh, home: tMesh.position.clone(), dir: new THREE.Vector3(0, 0, 6) });
    }
    for (const sy of [-1, 1]) {
      if (p09.foot) {
        const fMesh = makeCelMesh(decodePackedGeometry(p09.foot), ghostOpt, 0.52);
        fMesh.position.set(8, sy * 35, 3.0);
        group.add(fMesh);
        entries.push({ mesh: fMesh, home: fMesh.position.clone(), dir: new THREE.Vector3(0, sy * 14, -8) });
      }
      if (p09.leg_link) {
        const thigh = makeCelMesh(decodePackedGeometry(p09.leg_link), ghostOpt, 0.48);
        thigh.rotation.y = Math.PI / 2;
        thigh.position.set(0, sy * 35, 86);
        group.add(thigh);
        entries.push({ mesh: thigh, home: thigh.position.clone(), dir: new THREE.Vector3(0, sy * 16, 0) });
        const shank = makeCelMesh(decodePackedGeometry(p09.leg_link), ghostOpt, 0.48);
        shank.rotation.y = Math.PI / 2;
        shank.position.set(2, sy * 35, 44);
        group.add(shank);
        entries.push({ mesh: shank, home: shank.position.clone(), dir: new THREE.Vector3(0, sy * 16, -4) });
      }
    }
  } else if (buildDef.id === 'lamp_robot') {
    // 4" Lazy-Susan steel bearing (102 x 102 x 9 mm) seated at exact z = 24.5..33.5 mm between base & turret!
    const lsGeo = new THREE.BoxGeometry(102, 102, 8.6);
    const lsMesh = makeCelMesh(lsGeo, { color: 0xb0bac6, rimStrength: 0.35 }, 0.55);
    lsMesh.position.set(0, 0, 29.0);
    group.add(lsMesh);
    entries.push({ mesh: lsMesh, home: lsMesh.position.clone(), dir: new THREE.Vector3(0, 0, -10) });
  }

  for (const item of buildDef.assembly || []) {
    const packed = meshes[item.part];
    if (!packed) continue;
    const geo = decodePackedGeometry(packed);
    const col = new THREE.Color(item.color || '#f6f0e2');
    const isTrans = Boolean(item.translucent);
    const mesh = makeCelMesh(
      geo,
      {
        color: col,
        transparent: isTrans,
        opacity: isTrans ? 0.80 : 1.0,
        emissive: isTrans ? col : 0x000000,
        emissiveIntensity: isTrans ? 0.14 : 0.0,
        rimStrength: isTrans ? 0.42 : 0.28,
      },
      isTrans ? 0.52 : 0.72
    );
    const home = new THREE.Vector3(...(item.pos || [0, 0, 0]));
    mesh.position.copy(home);
    if (item.rot) mesh.rotation.set(item.rot[0], item.rot[1], item.rot[2]);
    group.add(mesh);
    const dir = new THREE.Vector3(...(item.explode || [0, 0, 24]));
    entries.push({ mesh, home, dir });
  }

  // Normalize onto cutting mat hero stage
  const box = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(size.x, size.y, size.z, 1);
  const scale = 112 / maxDim;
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
