/**
 * Articulated 3D Hardware Twins for Acts 1, 2, 4, 5, 6, 7, and 8 (Z-up, mm).
 * Every build uses Joona's real imported Robot Lab CAD STLs with exact 0.00 mm
 * body-frame transforms (`cadTransforms.js`) and welded smooth-normal Bandai Namco
 * x Ghibli cel outlines!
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

// ============================================================================
// ACT 1: RGB Diffuser Beacon + Tactile Button + PIR Wave Ring
// ============================================================================
export function buildAct1Twin() {
  const root = new THREE.Group();
  root.position.set(16, 48, 0);

  const plinth = makeCelMesh(new THREE.BoxGeometry(118, 72, 12), { color: 0xf6efe2, rimStrength: 0.2 }, 0.7);
  plinth.position.z = 6;
  root.add(plinth);

  // Frosted cel diffuser dome seated cleanly inside its sakura collar (plinth top z = 12)
  const domeCollar = makeCelMesh(new THREE.CylinderGeometry(25.5, 27.5, 7, 24), { color: 0xf48ab8 }, 0.65);
  domeCollar.rotation.x = Math.PI / 2;
  domeCollar.position.set(-18, 0, 15.5); // z = 12..19
  root.add(domeCollar);

  const domeMat = createCelMaterial({
    color: 0x3ec98e,
    emissive: 0x28b878,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.92,
    rimStrength: 0.42,
  });
  // Hemisphere pole (+Y) rotated +PI/2 around X -> +Z up, seated snugly inside collar rim
  const dome = makeCelMesh(new THREE.SphereGeometry(23.5, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), domeMat, 0.75);
  dome.rotation.x = Math.PI / 2;
  dome.position.set(-18, 0, 17.5);
  root.add(dome);

  const glowLight = new THREE.PointLight(0x3ec98e, 1.8, 160, 0.5);
  glowLight.position.set(-18, 0, 38);
  root.add(glowLight);

  // Tactile pushbutton housing + animated plunger seated flush on plinth top (z = 12)
  const btnBase = makeCelMesh(new THREE.BoxGeometry(24, 24, 8), { color: 0x2a2d36 }, 0.55);
  btnBase.position.set(32, -12, 16); // z = 12..20
  root.add(btnBase);
  const btnCap = makeCelMesh(new THREE.CylinderGeometry(8.5, 9.2, 7, 18), { color: 0xf25c78 }, 0.55);
  btnCap.rotation.x = Math.PI / 2;
  btnCap.position.set(32, -12, 22);
  root.add(btnCap);

  // HC-SR501 PIR square green PCB + upper Fresnel hemisphere dome (no sphere poking below plinth!)
  const pirPcb = makeCelMesh(new THREE.BoxGeometry(24, 24, 2.2), { color: 0x266c45 }, 0.45);
  pirPcb.position.set(32, 18, 13.1); // z = 12..14.2
  root.add(pirPcb);
  const pirDome = makeCelMesh(
    new THREE.SphereGeometry(10, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    { color: 0xf8f6ef },
    0.5
  );
  pirDome.rotation.x = Math.PI / 2;
  pirDome.position.set(32, 18, 14.2);
  root.add(pirDome);
  const pirRing = new THREE.Mesh(
    new THREE.RingGeometry(11.5, 14.5, 24),
    new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide, transparent: true, opacity: 0 })
  );
  pirRing.position.set(32, 18, 15.5);
  root.add(pirRing);

  return {
    root,
    applyState(res, opts, t) {
      const col = new THREE.Color(res.rgb[0], res.rgb[1], res.rgb[2]);
      domeMat.color.copy(col);
      domeMat.emissive.copy(col);
      domeMat.emissiveIntensity = res.fsmState === 'fault' ? (Math.sin(t * 14) > 0 ? 1.1 : 0.2) : 0.72;
      glowLight.color.copy(col);
      glowLight.intensity = res.ok ? 2.0 : 1.4;
      btnCap.position.z = opts.buttonPressed ? 19.5 : 22.0;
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
// ACT 2: Joona's Real Roommate Desk Companion (Exact roommate_concept.py CAD!)
// ============================================================================
export function buildAct2Twin(propsData = {}) {
  const root = new THREE.Group();
  root.position.set(16, 48, 0);

  const S = 0.95;
  const R = ROOMMATE_CAD;

  // Assemble Roommate in its 1:1 mm roommate_concept.py frame (front face at y = 0, feet on z = 0)
  // then center along Y (-BACK_Y/2) and scale by S = 0.95 onto the cutting mat.
  const unit = new THREE.Group();
  unit.scale.setScalar(S);
  unit.position.set(0, -R.BACK_Y * 0.5 * S, 0);
  root.add(unit);

  // Two matte dark TPU feet (z = 0..8 mm) supporting head.stl at its exact Z0 = 8 mm height
  for (const sx of [-1, 1]) {
    const foot = makeCelMesh(
      new THREE.BoxGeometry(R.FOOT_SIZE[0], R.FOOT_SIZE[1], R.FOOT_SIZE[2]),
      { color: 0x3b404c, rimStrength: 0.2 },
      0.55
    );
    foot.position.set(sx * R.FOOT_X, R.FOOT_Y, R.FEET_H / 2);
    unit.add(foot);
  }

  // Real printed head.stl restored to exact body frame: x=[-70,70], y=[0,57.6], z=[8,112]
  if (propsData.roommate_head) {
    const geo = decodePackedGeometry(propsData.roommate_head);
    const head = makeCelMesh(geo, { color: 0xf7f1e6, rimStrength: 0.28 }, 0.78);
    head.rotation.x = R.HEAD_ROT_X;
    head.position.set(0, 0, R.HEAD_POS_Z);
    unit.add(head);
  } else {
    const box = makeCelMesh(new THREE.BoxGeometry(R.W, R.BACK_Y, R.H), { color: 0xf7f1e6 }, 0.8);
    box.position.set(0, R.BACK_Y / 2, R.HEAD_POS_Z);
    unit.add(box);
  }

  // Snug cream back cover plate so Roommate looks complete from every orbit angle
  const backCover = makeCelMesh(
    new THREE.BoxGeometry(R.W - 14, 2.4, R.H - 14),
    { color: 0xf2e9da, rimStrength: 0.2 },
    0.55
  );
  backCover.position.set(0, R.BACK_Y + 0.6, R.HEAD_POS_Z);
  unit.add(backCover);

  // 16x2 LCD bezel & live screen flush inside head.stl's exact LCD window cutout (y = 0, z = 42.0)!
  const [bw, bd, bh] = R.LCD_BEZEL;
  const lcdBezel = makeCelMesh(new THREE.BoxGeometry(bw, bd, bh), { color: 0x1d232b, rimStrength: 0.16 }, 0.45);
  lcdBezel.position.set(0, bd / 2 + 0.2, R.LCD_Z);
  unit.add(lcdBezel);

  const lcdMat = new THREE.MeshBasicMaterial({ map: createLcdTexture('HELLO JOONA :)', 'T:22.4C  H:44%') });
  const lcdPlane = new THREE.Mesh(new THREE.PlaneGeometry(64.5, 17.5), lcdMat);
  lcdPlane.position.set(0, 0.05, R.LCD_Z);
  lcdPlane.rotation.x = Math.PI / 2; // normal points -Y out the front window
  unit.add(lcdPlane);

  // PIR Fresnel dome eye centered in head.stl's exact Ø22.8 mm cutout (z = 88.0, protruding -Y!)
  const pirCollar = makeCelMesh(new THREE.CylinderGeometry(R.PIR_DOME_R, R.PIR_DOME_R, 5.0, 20), { color: 0xf7f4ec }, 0.45);
  pirCollar.position.set(0, 3.5, R.PIR_Z);
  unit.add(pirCollar);
  const pirEye = makeCelMesh(
    new THREE.SphereGeometry(R.PIR_DOME_R, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
    { color: 0xfaf7ef, rimStrength: 0.28 },
    0.52
  );
  pirEye.rotation.x = Math.PI; // Three.js +Y hemisphere pole -> -Y forward!
  pirEye.position.set(0, 1.0, R.PIR_Z);
  unit.add(pirEye);

  // Green nose pushbutton cap poking cleanly 2.0 mm out of head.stl's exact Ø13.0 mm nose hole (z = 67.0)
  const greenNose = makeCelMesh(
    new THREE.CylinderGeometry(R.NOSE_CAP_R, R.NOSE_CAP_R, 8.0, 18),
    { color: 0x2c9c69, rimStrength: 0.26 },
    0.48
  );
  greenNose.position.set(0, 2.0, R.NOSE_Z); // spans y = -2.0..+6.0 along Y
  unit.add(greenNose);

  // Translucent sakura pink cheek plugs seated flush inside head.stl's exact cheek holes (x = ±50, z = 36.0)
  for (const sx of [-1, 1]) {
    const cheek = makeCelMesh(
      new THREE.CylinderGeometry(R.CHEEK_R, R.CHEEK_R, 2.6, 18),
      { color: 0xf48ab8, transparent: true, opacity: 0.86, emissive: 0xf48ab8, emissiveIntensity: 0.16, rimStrength: 0.3 },
      0.42
    );
    cheek.position.set(sx * R.CHEEK_X, 1.4, R.CHEEK_Z);
    unit.add(cheek);
  }

  // Top antenna seated cleanly in head.stl's real top hole (x = 0, y = D/2 = 30.0, z = 112.0)!
  const stem = makeCelMesh(
    new THREE.CylinderGeometry(2.0, 2.0, R.ANTENNA_STALK_H + 1.0, 14),
    { color: 0xf4efe4 },
    0.45
  );
  stem.rotation.x = Math.PI / 2;
  stem.position.set(0, R.ANTENNA_Y, R.ANTENNA_STALK_Z0 + R.ANTENNA_STALK_H / 2);
  unit.add(stem);

  const bob = makeCelMesh(
    new THREE.SphereGeometry(R.ANTENNA_BALL_R, 18, 14),
    { color: 0xf48ab8, rimStrength: 0.35 },
    0.65
  );
  bob.position.set(0, R.ANTENNA_Y, R.ANTENNA_BALL_Z);
  unit.add(bob);

  // Side DHT11 blue module + contrast potentiometer beside Roommate on the cutting mat
  const dht = makeCelMesh(new THREE.BoxGeometry(16, 12, 20), { color: 0x3895d3 }, 0.5);
  dht.position.set(92, -6, 10);
  root.add(dht);
  const dhtGrille = new THREE.Mesh(
    new THREE.BoxGeometry(12, 1.2, 12),
    new THREE.MeshBasicMaterial({ color: 0x1b4e75 })
  );
  dhtGrille.position.set(92, -12.2, 11);
  root.add(dhtGrille);

  const potBase = makeCelMesh(new THREE.CylinderGeometry(9, 9, 8, 18), { color: 0x2665b8 }, 0.5);
  potBase.rotation.x = Math.PI / 2;
  potBase.position.set(-92, -6, 4);
  root.add(potBase);
  const potKnob = makeCelMesh(new THREE.CylinderGeometry(5, 5, 14, 14), { color: 0xf4c842 }, 0.45);
  potKnob.rotation.x = Math.PI / 2;
  potKnob.position.set(-92, -6, 14);
  root.add(potKnob);

  let lastKey = '';
  return {
    root,
    applyState(res, opts, t) {
      potKnob.rotation.z = ((opts.contrastPct - 50) / 50) * 2.1;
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
// ACT 4: Listening Lamp / P02 Pan-Tilt Vision Tracker (Exact p02_pan_tilt/cad.py!)
// ============================================================================
export function buildAct4Twin(fleetData = {}) {
  const root = new THREE.Group();
  root.position.set(10, 26, 0);

  const p02 = fleetData.p02_pan_tilt || {};
  const S = P02_CAD.SCALE_ACT4; // 1.35

  // Assemble P02 in its 1:1 mm p02_pan_tilt/cad.py body frame (+X = viewing face),
  // then rotate -PI/2 around Z so +X looks directly along -Y toward the orbiting orange ball!
  const rig = new THREE.Group();
  rig.scale.setScalar(S);
  rig.rotation.z = -Math.PI / 2;
  root.add(rig);

  // 1. Base (pan servo shaft is at exact origin x = 0, y = 0!)
  const baseMesh = p02.base
    ? makeCelMesh(decodePackedGeometry(p02.base), { color: 0xf7f1e5, rimStrength: 0.24 }, 0.7)
    : makeCelMesh(new THREE.BoxGeometry(80, 60, 18.4), { color: 0xf7f1e5 }, 0.7);
  baseMesh.position.set(...P02_CAD.BASE_POS);
  if (!p02.base) baseMesh.position.z = 9.2;
  rig.add(baseMesh);

  // Pan MG90S/SG90 servo seated cleanly inside base cutout (shaft at x = 0, y = 0, z = 25..31.5)
  const panServoBody = makeCelMesh(new THREE.BoxGeometry(22.8, 12.2, 22.7), { color: 0x2665b8, rimStrength: 0.25 }, 0.45);
  panServoBody.position.set(P02_CAD.SHAFT_OFF, 0, 13.85);
  rig.add(panServoBody);
  const panServoTabs = makeCelMesh(new THREE.BoxGeometry(32.3, 12.2, 2.5), { color: 0x1e529a }, 0.35);
  panServoTabs.position.set(P02_CAD.SHAFT_OFF, 0, P02_CAD.BASE_H + 1.25);
  rig.add(panServoTabs);
  const panBoss = makeCelMesh(new THREE.CylinderGeometry(5.6, 5.6, 4.5, 16), { color: 0x2665b8 }, 0.32);
  panBoss.rotation.x = Math.PI / 2;
  panBoss.position.set(0, 0, 27.2);
  rig.add(panBoss);
  const panShaft = makeCelMesh(new THREE.CylinderGeometry(2.4, 2.4, 4.5, 14), { color: 0xf7f1e5 }, 0.28);
  panShaft.rotation.x = Math.PI / 2;
  panShaft.position.set(0, 0, 30.0);
  rig.add(panShaft);

  // 2. Panning Yoke (pivots coaxially around Z through pan servo shaft (0, 0, z)!)
  const panGroup = new THREE.Group();
  rig.add(panGroup);
  const yokeMesh = p02.yoke
    ? makeCelMesh(decodePackedGeometry(p02.yoke), { color: 0xf48ab8, rimStrength: 0.30 }, 0.7)
    : makeCelMesh(new THREE.BoxGeometry(44, 51, 43.5), { color: 0xf48ab8 }, 0.7);
  yokeMesh.position.set(...P02_CAD.YOKE_POS);
  if (!p02.yoke) yokeMesh.position.z = P02_CAD.YOKE_Z0 + 21.75;
  panGroup.add(yokeMesh);

  // Tilt MG90S/SG90 servo seated cleanly in yoke's -Y servo wall (shaft at y = -15.. -18, z = 62.0!)
  const tiltServoBody = makeCelMesh(new THREE.BoxGeometry(12.2, 22.7, 22.8), { color: 0x2665b8, rimStrength: 0.25 }, 0.45);
  tiltServoBody.position.set(0, -29.65, P02_CAD.TILT_Z - P02_CAD.SHAFT_OFF);
  panGroup.add(tiltServoBody);
  const tiltServoTabs = makeCelMesh(new THREE.BoxGeometry(12.2, 2.5, 32.3), { color: 0x1e529a }, 0.35);
  tiltServoTabs.position.set(0, P02_CAD.SERVO_Y - 1.25, P02_CAD.TILT_Z - P02_CAD.SHAFT_OFF);
  panGroup.add(tiltServoTabs);
  const tiltBoss = makeCelMesh(new THREE.CylinderGeometry(5.6, 5.6, 4.5, 16), { color: 0x2665b8 }, 0.32);
  tiltBoss.position.set(0, -16.8, P02_CAD.TILT_Z); // axis along Y
  panGroup.add(tiltBoss);
  const tiltShaft = makeCelMesh(new THREE.CylinderGeometry(2.4, 2.4, 4.8, 14), { color: 0xf7f1e5 }, 0.28);
  tiltShaft.position.set(0, -14.2, P02_CAD.TILT_Z);
  panGroup.add(tiltShaft);

  // Steel M3 pivot screw through yoke's +Y pivot wall into cradle cheek
  const tiltPivotPin = makeCelMesh(new THREE.CylinderGeometry(1.6, 1.6, 11.0, 12), { color: 0xa6b0be }, 0.28);
  tiltPivotPin.position.set(0, P02_CAD.PIVOT_Y + 0.5, P02_CAD.TILT_Z);
  panGroup.add(tiltPivotPin);
  const tiltPivotHead = makeCelMesh(new THREE.CylinderGeometry(2.8, 2.8, 2.4, 14), { color: 0x8d97a6 }, 0.3);
  tiltPivotHead.position.set(0, P02_CAD.PIVOT_Y + 6.2, P02_CAD.TILT_Z);
  panGroup.add(tiltPivotHead);

  // 3. Tilting Camera Module 3 Cradle (exact pivot at z = TILT_Z = 62.0 mm, un-rotated -PI/2 around Y!)
  const tiltGroup = new THREE.Group();
  tiltGroup.position.set(0, 0, P02_CAD.TILT_Z);
  panGroup.add(tiltGroup);

  const cradleMesh = p02.cradle
    ? makeCelMesh(decodePackedGeometry(p02.cradle), { color: 0x38b2ac, rimStrength: 0.32 }, 0.65)
    : makeCelMesh(new THREE.BoxGeometry(34, 44, 24), { color: 0x38b2ac }, 0.65);
  cradleMesh.rotation.set(...P02_CAD.CRADLE_ROT);
  cradleMesh.position.set(...P02_CAD.CRADLE_POS_IN_TILT);
  tiltGroup.add(cradleMesh);

  // Camera Module 3 square sensor module + lens barrel + WS2812 glow ring mounted flush on front face (x = 22.0, +X)!
  const camBody = makeCelMesh(new THREE.BoxGeometry(3.2, 13, 13), { color: 0x1e2128 }, 0.35);
  camBody.position.set(P02_CAD.PLATE_OUTER_X + 1.4, 0, 0);
  tiltGroup.add(camBody);

  const lens = makeCelMesh(new THREE.CylinderGeometry(4.8, 5.4, 4.5, 18), { color: 0x22252c }, 0.4);
  lens.rotation.z = Math.PI / 2;
  lens.position.set(P02_CAD.PLATE_OUTER_X + 4.4, 0, 0);
  tiltGroup.add(lens);

  const ringMat = createCelMaterial({
    color: 0xffd166,
    emissive: 0xffae33,
    emissiveIntensity: 0.85,
    rimStrength: 0.35,
  });
  const ledRing = makeCelMesh(new THREE.TorusGeometry(13.0, 2.1, 10, 28), ringMat, 0.45);
  ledRing.rotation.y = Math.PI / 2; // torus lies in YZ plane facing +X!
  ledRing.position.set(P02_CAD.PLATE_OUTER_X + 2.2, 0, 0);
  tiltGroup.add(ledRing);

  // Translucent cyan vision ray cone shooting straight along +X from camera lens toward the ball!
  const rayGeo = new THREE.CylinderGeometry(1.4, 11.5, 1, 16, 1, true);
  rayGeo.rotateZ(-Math.PI / 2); // +Y -> +X
  rayGeo.translate(0.5, 0, 0);  // starts at x = 0, ends at x = +1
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

  // Floating 40 mm orange TPU honeycomb target ball orbiting cleanly in front (-Y)!
  const targetBall = makeCelMesh(new THREE.SphereGeometry(16, 24, 18), { color: 0xff9436, rimStrength: 0.35 }, 0.68);
  targetBall.position.set(0, -95, 84);
  root.add(targetBall);

  // External 5V 10A Brick + PCA9685 + 1000uF Cap beside the head on the mat
  const pca = makeCelMesh(new THREE.BoxGeometry(58, 26, 4), { color: 0x1f5a9e }, 0.55);
  pca.position.set(-96, -34, 2);
  root.add(pca);
  const capMesh = makeCelMesh(new THREE.CylinderGeometry(6.5, 6.5, 16, 16), { color: 0x1a3454 }, 0.45);
  capMesh.rotation.x = Math.PI / 2;
  capMesh.position.set(-76, -34, 11);
  root.add(capMesh);

  return {
    root,
    applyState(tracker, circuitRes) {
      panGroup.rotation.z = tracker.pan;
      tiltGroup.rotation.y = -tracker.tilt;
      const bx = tracker.targetWorld[0];
      const by = -Math.abs(tracker.targetWorld[1]);
      const bz = tracker.targetWorld[2];
      targetBall.position.set(bx, by, bz);
      const distWorld = Math.hypot(bx, by, bz - P02_CAD.TILT_Z * S);
      const rayLenLocal = Math.max(12, distWorld / S - (P02_CAD.PLATE_OUTER_X + 18));
      visionRay.scale.set(rayLenLocal, 1, 1);
      rayMat.opacity = circuitRes.ready ? 0.25 : 0.05;
      ringMat.emissiveIntensity = circuitRes.ready ? 0.9 : 0.1;
      capMesh.visible = true;
    },
  };
}

// ============================================================================
// ACT 5: Self-Balancing Robot (P05) Real Imported CAD + Live LQR Physics
// ============================================================================
export function buildAct5Twin(fleetData = {}) {
  const root = new THREE.Group();
  root.position.set(0, 24, 0);

  // Runway floor track strip on the mat (top at z = 1.5 mm)
  const trackH = 1.5;
  const track = makeCelMesh(new THREE.BoxGeometry(360, 116, trackH), { color: 0xf4ebd8, rimStrength: 0.08 }, 0.5);
  track.position.z = trackH / 2;
  root.add(track);
  const centerTick = new THREE.Mesh(new THREE.BoxGeometry(3, 110, 0.4), new THREE.MeshBasicMaterial({ color: 0x2c9c69 }));
  centerTick.position.z = trackH + 0.2;
  root.add(centerTick);

  // Wheel axle center sits at EXACT trackH + P05_CAD.R (1.5 + 32.5 = 34.0 mm) so tires kiss the runway!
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
      // Exact inverse of print_rot=("x", 90): stands wheel vertically in XZ plane, dishes facing outward!
      wMesh.rotation.set(...(sy > 0 ? P05_CAD.WHEEL_L_ROT : P05_CAD.WHEEL_R_ROT));
      wMesh.position.set(...(sy > 0 ? P05_CAD.WHEEL_L_LOCAL_POS : P05_CAD.WHEEL_R_LOCAL_POS));
    }
    wPivot.add(wMesh);

    // Matte dark rubber tyre band seated neatly in the wheel's 1 mm rim groove
    const tyre = makeCelMesh(
      new THREE.TorusGeometry(P05_CAD.R - 0.6, 1.35, 10, 32),
      { color: 0x2a2e38, rimStrength: 0.16 },
      0.35
    );
    tyre.rotation.x = Math.PI / 2; // torus in XZ plane around Y axis
    wPivot.add(tyre);

    wheels.push(wPivot);
  }

  const bodyTilt = new THREE.Group();
  botGroup.add(bodyTilt);

  // Motor deck flipped upright (inverse of print_rot=("x", 180)) so N20 cradles hang down onto axle z = 0!
  const motorDeck = p05.motor_deck
    ? makeCelMesh(decodePackedGeometry(p05.motor_deck), { color: 0xf7f1e5, rimStrength: 0.28 }, 0.65)
    : makeCelMesh(new THREE.BoxGeometry(50, 68, 3), { color: 0xf7f1e5 }, 0.65);
  motorDeck.rotation.set(...P05_CAD.MOTOR_DECK_ROT);
  motorDeck.position.set(...P05_CAD.MOTOR_DECK_POS);
  bodyTilt.add(motorDeck);

  // 2x N20 micro gearmotors nestled inside motor_deck cradles + steel D-shafts into both wheel hubs!
  for (const sy of [-1, 1]) {
    const gearbox = makeCelMesh(new THREE.BoxGeometry(12, 9, 10), { color: 0xd8ae52, rimStrength: 0.3 }, 0.35);
    gearbox.position.set(0, sy * (P05_CAD.HALF_W - 4.5), 0);
    bodyTilt.add(gearbox);
    const motorCan = makeCelMesh(new THREE.CylinderGeometry(6.0, 6.0, 15, 14), { color: 0xc2c8d1, rimStrength: 0.3 }, 0.35);
    motorCan.position.set(0, sy * (P05_CAD.HALF_W - 16.5), 0);
    bodyTilt.add(motorCan);
    const axleShaft = makeCelMesh(new THREE.CylinderGeometry(1.5, 1.5, 14, 10), { color: 0x9aa4b2 }, 0.25);
    axleShaft.position.set(0, sy * (P05_CAD.HALF_W + 6.5), 0);
    bodyTilt.add(axleShaft);
  }

  const midDeck = p05.mid_deck
    ? makeCelMesh(decodePackedGeometry(p05.mid_deck), { color: 0x38b2ac, rimStrength: 0.28 }, 0.65)
    : makeCelMesh(new THREE.BoxGeometry(50, 68, 3), { color: 0x38b2ac }, 0.65);
  midDeck.position.set(...P05_CAD.MID_DECK_POS);
  bodyTilt.add(midDeck);

  const topDeck = p05.top_deck
    ? makeCelMesh(decodePackedGeometry(p05.top_deck), { color: 0xf48ab8, rimStrength: 0.28 }, 0.65)
    : makeCelMesh(new THREE.BoxGeometry(50, 68, 3), { color: 0xf48ab8 }, 0.65);
  topDeck.position.set(...P05_CAD.TOP_DECK_POS);
  bodyTilt.add(topDeck);

  // 4x brass M3 standoffs at exact p05_balancer/cad.py CORNERS = (±19, ±28), 40 mm per tier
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

  // MPU-6050 IMU near the axle on motor_deck + 2S LiPo battery pack high on top_deck
  const imu = makeCelMesh(new THREE.BoxGeometry(16, 21, 2.2), { color: 0x5c2a7a }, 0.35);
  imu.position.set(0, 0, 9.1);
  bodyTilt.add(imu);
  const batt = makeCelMesh(new THREE.BoxGeometry(31, 55, 12), { color: 0x2665b8, rimStrength: 0.24 }, 0.5);
  batt.position.set(0, 0, 100.0);
  bodyTilt.add(batt);

  return {
    root,
    applyState(sim) {
      const visualX = sim.x * 750; // visual runway scaling on cutting mat (mm)
      botGroup.position.x = visualX;
      bodyTilt.rotation.y = sim.theta;
      // Exact no-slip rolling angle about +Y (moving +X rolls wheel clockwise from -Y = +rotY)
      const wheelAngle = visualX / P05_CAD.R;
      for (const w of wheels) w.rotation.y = wheelAngle;
    },
  };
}

// ============================================================================
// ACT 6: P03 Thrust Seesaw (Exact p03_thrust_seesaw/cad.py — concentric 65 mm props!)
// ============================================================================
export function buildAct6Twin(fleetData = {}) {
  const root = new THREE.Group();
  root.position.set(12, 32, 0);

  const p03 = fleetData.p03_thrust_seesaw || {};
  const S = P03_CAD.SCALE_ACT6; // 1.15

  // Assemble the entire P03 seesaw inside a 1:1 mm CAD rig scaled uniformly by S = 1.15
  // so stand pivot bores, arm M3 bore, 8520 motors, and 65 mm props align to 0.00 mm!
  const rig = new THREE.Group();
  rig.scale.setScalar(S);
  root.add(rig);

  const stand = p03.stand
    ? makeCelMesh(decodePackedGeometry(p03.stand), { color: 0xf7f1e5, rimStrength: 0.24 }, 0.72)
    : makeCelMesh(new THREE.BoxGeometry(120, 80, 104), { color: 0xf7f1e5 }, 0.72);
  stand.position.set(...P03_CAD.STAND_POS);
  rig.add(stand);

  // Steel M3x42 pivot bolt + nut spanning cleanly through both stand posts at z = PIVOT_H = 95.0 mm
  const pivotBolt = makeCelMesh(new THREE.CylinderGeometry(1.65, 1.65, 42, 12), { color: 0xa6b0be, rimStrength: 0.28 }, 0.3);
  pivotBolt.position.set(0, 0, P03_CAD.PIVOT_H);
  rig.add(pivotBolt);
  const boltHead = makeCelMesh(new THREE.CylinderGeometry(2.8, 2.8, 2.8, 14), { color: 0x8d97a6 }, 0.3);
  boltHead.position.set(0, -21.2, P03_CAD.PIVOT_H);
  rig.add(boltHead);
  const boltNut = makeCelMesh(new THREE.CylinderGeometry(2.8, 2.8, 2.4, 6), { color: 0xb3bcc8 }, 0.28);
  boltNut.position.set(0, 21.0, P03_CAD.PIVOT_H);
  rig.add(boltNut);

  // Pivot group centered EXACTLY on the stand's M3 axle bore (z = 95.0 mm)
  const pivot = new THREE.Group();
  pivot.position.set(0, 0, P03_CAD.PIVOT_H);
  rig.add(pivot);

  // Arm shifted by Z0 = -4.0 mm so its M3 bore sits at exact pivot origin (0, 0, 0)!
  const arm = p03.arm
    ? makeCelMesh(decodePackedGeometry(p03.arm), { color: 0xf48ab8, rimStrength: 0.32 }, 0.72)
    : makeCelMesh(new THREE.BoxGeometry(243, 73, 26), { color: 0xf48ab8 }, 0.72);
  arm.position.set(...P03_CAD.ARM_POS_IN_PIVOT);
  pivot.add(arm);

  // MPU-6050 IMU mounted squarely on top of central hub (hub top z = Z0 + 12 = +8.0 mm)
  const imu = makeCelMesh(new THREE.BoxGeometry(16, 20, 2.0), { color: 0x5c2a7a }, 0.35);
  imu.position.set(0, 0, 9.0);
  pivot.add(imu);

  // Twin 8520 coreless brushed motors + concentric 65 mm 2-blade propellers + cyan swept discs
  // centered at EXACT x = +-HALF (+-85.0 mm), z = PROP_Z (+19.0 mm) inside the 71 mm ID guard rings!
  const props = [];
  for (const sx of [-1, 1]) {
    const cx = sx * P03_CAD.HALF; // +-85.0 mm exact motor pod center!

    // Silver 8520 coreless motor can (Ø8.5 x 20 mm) seated inside the pink motor pod (floor at z = -2.0)
    const motorCan = makeCelMesh(
      new THREE.CylinderGeometry(P03_CAD.MOTOR_CAN_D / 2 - 0.1, P03_CAD.MOTOR_CAN_D / 2 - 0.1, P03_CAD.MOTOR_CAN_L, 18),
      { color: 0xc8cfd8, rimStrength: 0.34 },
      0.38
    );
    motorCan.rotation.x = Math.PI / 2;
    motorCan.position.set(cx, 0, P03_CAD.Z0 + 2.0 + P03_CAD.MOTOR_CAN_L / 2); // z = -2..+18
    pivot.add(motorCan);

    // 1 mm steel motor shaft emerging into the propeller hub
    const motorShaft = makeCelMesh(new THREE.CylinderGeometry(0.65, 0.65, 5.0, 10), { color: 0x8f98a6 }, 0.2);
    motorShaft.rotation.x = Math.PI / 2;
    motorShaft.position.set(cx, 0, P03_CAD.PROP_Z - 0.5);
    pivot.add(motorShaft);

    // Translucent cyan swept prop disc (R = 32.5 mm -> 3.0 mm radial clearance inside 71 mm ID pink ring!)
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(P03_CAD.PROP_R, P03_CAD.PROP_R, 1.0, 32),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.36, depthWrite: false })
    );
    disc.rotation.x = Math.PI / 2;
    disc.position.set(cx, 0, P03_CAD.PROP_Z);
    pivot.add(disc);

    // Concentric 2-blade 65 mm propeller + central spinner hub spinning around motor axis (cx, 0)
    const propGroup = new THREE.Group();
    propGroup.position.set(cx, 0, P03_CAD.PROP_Z + 0.3);
    pivot.add(propGroup);

    const spinner = makeCelMesh(new THREE.CylinderGeometry(2.5, 2.8, 4.2, 14), { color: 0x241a21 }, 0.25);
    spinner.rotation.x = Math.PI / 2;
    propGroup.add(spinner);

    for (const bs of [-1, 1]) {
      const blade = makeCelMesh(new THREE.BoxGeometry(P03_CAD.PROP_R - 1.2, 6.2, 1.3), { color: 0x241a21, rimStrength: 0.22 }, 0.22);
      blade.position.set(bs * (P03_CAD.PROP_R / 2), 0, 0);
      blade.rotation.x = bs * 0.22; // authentic propeller pitch twist!
      propGroup.add(blade);
    }
    props.push(propGroup);
  }

  // ESP32-S2 Mini + MOSFET warning spark dome in clear view in front on the mat
  const s2 = makeCelMesh(new THREE.BoxGeometry(44, 30, 3), { color: 0x5c2a7a }, 0.55);
  s2.position.set(-28, -74, 2);
  root.add(s2);
  const sparkSphere = new THREE.Mesh(
    new THREE.SphereGeometry(14, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0 })
  );
  sparkSphere.position.set(-28, -74, 16);
  root.add(sparkSphere);

  return {
    root,
    applyState(sim, mosfetRes, t) {
      pivot.rotation.y = -(sim.angleDeg * Math.PI) / 180;
      props[0].rotation.z = sim.propSpin;
      props[1].rotation.z = -sim.propSpin;
      sparkSphere.material.opacity = !mosfetRes.ok ? (Math.sin(t * 20) > 0 ? 0.65 : 0.12) : 0;
    },
  };
}

// ============================================================================
// ACT 7: P09 Duckling & P11 Amanita muscaria Mushroom Walker (Exact P09 CAD!)
// ============================================================================
export function buildAct7Twin(fleetData = {}) {
  const root = new THREE.Group();
  root.position.set(0, 22, 0);

  const p09 = fleetData.p09_duckling || {};
  const C = P09_CAD;

  // Assemble the entire 8/10-DOF biped at exact 1:1 mm p09_duckling/cad.py dimensions,
  // then scale cleanly by 0.72 so it strides naturally across the cutting mat!
  const walker = new THREE.Group();
  walker.scale.setScalar(C.SCALE_ACT7);
  root.add(walker);

  const trunkGroup = new THREE.Group();
  trunkGroup.position.set(0, 0, C.STAND_HIP_ROLL_Z);
  walker.add(trunkGroup);

  // Trunk flipped upright (inverse of print_rot=("x", 180)): deck top at z = 30.0, hip-roll sleeves down!
  const trunkMesh = p09.trunk
    ? makeCelMesh(decodePackedGeometry(p09.trunk), { color: 0xf48ab8, rimStrength: 0.30 }, 0.72)
    : makeCelMesh(new THREE.BoxGeometry(64, 103, 20), { color: 0xf48ab8 }, 0.72);
  trunkMesh.rotation.set(...C.TRUNK_ROT);
  trunkMesh.position.set(...C.TRUNK_POS);
  trunkGroup.add(trunkMesh);

  // Iconic Amanita muscaria Mushroom Cap seated FLUSH on top of trunk deck (z = 30.0)!
  const capGroup = new THREE.Group();
  capGroup.position.set(0, 0, C.DECK_TOP_Z);
  trunkGroup.add(capGroup);

  const gills = makeCelMesh(new THREE.CylinderGeometry(50, 34, 10, 24), { color: 0xf7eed8, rimStrength: 0.2 }, 0.6);
  gills.rotation.x = Math.PI / 2;
  gills.position.z = 5.0; // z = 0..10 above trunk top
  capGroup.add(gills);

  const capDome = makeCelMesh(
    new THREE.SphereGeometry(54, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
    { color: 0xd9383a, rimStrength: 0.36 },
    0.85
  );
  capDome.rotation.x = Math.PI / 2;
  capDome.position.z = 9.0;
  capGroup.add(capDome);

  // Hand-placed cream Amanita spots nestled cleanly on the red dome surface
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

  // Helper to build a dark XL330 smart servo block (20 X x 26 Y x 34 Z, shaft at z = 0, body centered z = +7.5)
  const makeXl330 = (rotatedZ = false) => {
    const m = makeCelMesh(
      new THREE.BoxGeometry(rotatedZ ? 26 : 20, rotatedZ ? 20 : 26, 33.5),
      { color: 0x2a2e38, rimStrength: 0.24 },
      0.42
    );
    m.position.set(0, 0, 7.5);
    return m;
  };

  // Articulated Left & Right Legs mounted at EXACT P09 HIP_Y = ±35.0 mm using REAL CAD parts!
  const makeLeg = (sy) => {
    const hipRoll = new THREE.Group();
    hipRoll.position.set(0, sy * C.HIP_Y, 0);
    trunkGroup.add(hipRoll);

    // Hip-roll XL330 servo inside trunk sleeve (shaft along X!)
    const rollServo = makeXl330(true);
    hipRoll.add(rollServo);

    // Real hip_roll_fork flipped upright (inverse of print_rot=("x", 180))
    if (p09.hip_roll_fork) {
      const forkMesh = makeCelMesh(decodePackedGeometry(p09.hip_roll_fork), { color: 0xf7f1e5, rimStrength: 0.28 }, 0.62);
      forkMesh.rotation.set(...C.HIP_FORK_ROT);
      forkMesh.position.set(...C.HIP_FORK_POS);
      hipRoll.add(forkMesh);
    }

    // Hip-pitch joint at exact PITCH_Z = -41.5 mm below hip roll
    const hipPitch = new THREE.Group();
    hipPitch.position.set(0, 0, C.PITCH_Z);
    hipRoll.add(hipPitch);

    const pitchServo = makeXl330(false);
    hipPitch.add(pitchServo);

    // Real thigh leg_link un-rotated -PI/2 around Y (fork at top z=0, sleeve at bottom z=-60!)
    const thighMesh = p09.leg_link
      ? makeCelMesh(decodePackedGeometry(p09.leg_link), { color: 0xf7f1e5, rimStrength: 0.28 }, 0.62)
      : makeCelMesh(new THREE.BoxGeometry(24, 30, 59), { color: 0xf7f1e5 }, 0.62);
    thighMesh.rotation.set(...C.LEG_LINK_ROT);
    thighMesh.position.set(...C.LEG_LINK_POS);
    hipPitch.add(thighMesh);

    // Knee joint at exact z = -LINK = -60.0 mm
    const knee = new THREE.Group();
    knee.position.set(0, 0, -C.LINK);
    hipPitch.add(knee);

    const kneeServo = makeXl330(false);
    knee.add(kneeServo);

    // Real shank leg_link
    const shinMesh = p09.leg_link
      ? makeCelMesh(decodePackedGeometry(p09.leg_link), { color: 0x38b2ac, rimStrength: 0.28 }, 0.62)
      : makeCelMesh(new THREE.BoxGeometry(24, 30, 59), { color: 0x38b2ac }, 0.62);
    shinMesh.rotation.set(...C.LEG_LINK_ROT);
    shinMesh.position.set(...C.LEG_LINK_POS);
    knee.add(shinMesh);

    // Ankle joint at exact z = -LINK = -60.0 mm
    const ankle = new THREE.Group();
    ankle.position.set(0, 0, -C.LINK);
    knee.add(ankle);

    const ankleServo = makeXl330(false);
    ankle.add(ankleServo);

    // Real P09 foot seated cleanly with sole bottom at z = -18.0 mm below ankle axis!
    const footMesh = p09.foot
      ? makeCelMesh(decodePackedGeometry(p09.foot), { color: 0xff9436, rimStrength: 0.28 }, 0.62)
      : makeCelMesh(new THREE.BoxGeometry(80, 44, 6), { color: 0xff9436 }, 0.62);
    footMesh.position.set(...C.FOOT_POS);
    ankle.add(footMesh);

    return { hipRoll, hipPitch, knee, ankle };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  return {
    root,
    applyState(sim) {
      const a = sim.jointAngles();
      capGroup.visible = sim.mushroomSkin;
      walker.position.x = sim.walkX;
      trunkGroup.rotation.x = a.trunkRoll;
      trunkGroup.rotation.z = a.hipYaw;

      leftLeg.hipPitch.rotation.y = a.leftHipPitch;
      rightLeg.hipPitch.rotation.y = a.rightHipPitch;
      leftLeg.knee.rotation.y = a.leftKnee;
      rightLeg.knee.rotation.y = a.rightKnee;

      // Keep both foot soles level parallel to the cutting mat throughout the stride!
      leftLeg.ankle.rotation.y = -(a.leftHipPitch + a.leftKnee);
      rightLeg.ankle.rotation.y = -(a.rightHipPitch + a.rightKnee);

      // Exact stance-foot floor contact height so the planted sole ALWAYS kisses z = 0 (zero sink, zero float!)
      const lDrop = C.LINK * Math.cos(a.leftHipPitch) + C.LINK * Math.cos(a.leftHipPitch + a.leftKnee);
      const rDrop = C.LINK * Math.cos(a.rightHipPitch) + C.LINK * Math.cos(a.rightHipPitch + a.rightKnee);
      const stanceHeight = C.SOLE_H_BELOW_ANKLE + Math.abs(C.PITCH_Z) + Math.max(lDrop, rDrop);
      trunkGroup.position.z = stanceHeight;
    },
  };
}

// ============================================================================
// ACT 8 FINALE: Two P07 Desktop Arms Playing Catch with 40 mm TPU Honeycomb Ball!
// ============================================================================
export function buildAct8Twin(fleetData = {}) {
  const root = new THREE.Group();
  root.position.set(0, 26, 0);

  const p07 = fleetData.p07_arm || {};
  const BALL_R = 18.0; // matches TwinCatchSim ball radius

  const CUP_OFFSET_X = 26.0; // wrist hinge sits cleanly 26 mm outside ball/cup center (zero forearm-ball clip!)

  const makeCatchArm = (sideSign, accentCol) => {
    const armRoot = new THREE.Group();
    armRoot.position.set(sideSign * (118 + CUP_OFFSET_X), 0, 0);
    root.add(armRoot);

    // Real P07 base scaled cleanly below shoulder pivot (z = 28 = TwinCatchSim.baseZ!)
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
    armRoot.add(base);

    // Sleek turret pedestal rising cleanly from base top (z = 17.7) up to shoulder joint (z = 28)
    const pedestal = makeCelMesh(new THREE.CylinderGeometry(11, 14, 12, 18), { color: accentCol, rimStrength: 0.26 }, 0.55);
    pedestal.rotation.x = Math.PI / 2;
    pedestal.position.set(0, 0, 22);
    armRoot.add(pedestal);

    // Shoulder pivot at exact TwinCatchSim.baseZ = 28
    const shoulder = new THREE.Group();
    shoulder.position.set(0, 0, 28);
    armRoot.add(shoulder);

    const shoHub = makeCelMesh(new THREE.CylinderGeometry(8.5, 8.5, 20, 18), { color: 0x2a2e38, rimStrength: 0.26 }, 0.45);
    shoulder.add(shoHub); // axis along Y

    const upper = makeCelMesh(new THREE.BoxGeometry(72, 14, 14), { color: accentCol, rimStrength: 0.30 }, 0.65);
    upper.position.x = 36;
    shoulder.add(upper);

    // Elbow pivot at exact TwinCatchSim.L1 = 72
    const elbow = new THREE.Group();
    elbow.position.set(72, 0, 0);
    shoulder.add(elbow);

    const elbHub = makeCelMesh(new THREE.CylinderGeometry(9.0, 9.0, 19, 18), { color: 0x2a2e38, rimStrength: 0.26 }, 0.45);
    elbow.add(elbHub);

    const fore = makeCelMesh(new THREE.BoxGeometry(68, 12, 12), { color: 0xf7f1e5, rimStrength: 0.26 }, 0.6);
    fore.position.x = 34;
    elbow.add(fore);

    // Level-gimbaled wrist at exact TwinCatchSim.L2 = 68 (counter-rotated so cup ALWAYS faces straight UP!)
    const wristGimbal = new THREE.Group();
    wristGimbal.position.set(68, 0, 0);
    elbow.add(wristGimbal);

    const wristHub = makeCelMesh(new THREE.CylinderGeometry(6.5, 6.5, 15, 14), { color: 0x2a2e38 }, 0.4);
    wristGimbal.add(wristHub);

    // Cream L-bracket connecting wrist hub (0,0,0) underneath cup base (CUP_OFFSET_X, 0, cupFloorZ)
    // so the forearm & wrist joint clear the 40 mm orange ball cleanly at every throw/catch angle!
    const cupHeight = 17.0;
    const cupFloorZ = -BALL_R - 0.5;
    const bracketDrop = makeCelMesh(new THREE.BoxGeometry(6, 12, Math.abs(cupFloorZ) + 2), { color: 0xf7f1e5 }, 0.4);
    bracketDrop.position.set(0, 0, cupFloorZ / 2);
    wristGimbal.add(bracketDrop);
    const bracketArm = makeCelMesh(new THREE.BoxGeometry(CUP_OFFSET_X + 6, 12, 3.2), { color: 0xf7f1e5 }, 0.4);
    bracketArm.position.set(CUP_OFFSET_X / 2, 0, cupFloorZ - 1.2);
    wristGimbal.add(bracketArm);

    // Translucent teal catching cup centered at exact world ball position (CUP_OFFSET_X, 0, 0):
    // ball (r = 18) rests cleanly on cup floor (z = -18.5) with rim rising to z = -1.5!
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

    return { armRoot, shoulder, elbow, wristGimbal };
  };

  const leftArm = makeCatchArm(-1, 0xf48ab8);  // Sakura pink robot!
  const rightArm = makeCatchArm(1, 0x7c8cf8);  // Periwinkle violet robot!

  // 40 mm Orange TPU Honeycomb Ball with 3 mm equator band!
  const ballGroup = new THREE.Group();
  root.add(ballGroup);
  const ball = makeCelMesh(new THREE.SphereGeometry(BALL_R, 26, 18), { color: 0xff9436, rimStrength: 0.36 }, 0.72);
  ballGroup.add(ball);
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(BALL_R - 0.1, 1.3, 8, 28),
    createCelMaterial({ color: 0xffd07a, rimStrength: 0.2 })
  );
  ballGroup.add(band);

  // Golden parabolic arc preview line matching TwinCatchSim launch/land points!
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
      const { leftIK, rightIK } = sim.getArmPose();
      // Left arm reaches along +X (rotateY negative raises +X up in Z-up!)
      leftArm.shoulder.rotation.y = -leftIK.shoulder;
      leftArm.elbow.rotation.y = -leftIK.elbow;
      // Keep catching cup 100% level upright so ball rests inside and arcs out the open mouth!
      leftArm.wristGimbal.rotation.y = leftIK.shoulder + leftIK.elbow;

      // Right arm mirrors cleanly across X (rotation.z = PI flips +X to -X!)
      rightArm.armRoot.rotation.z = Math.PI;
      rightArm.shoulder.rotation.y = -rightIK.shoulder;
      rightArm.elbow.rotation.y = -rightIK.elbow;
      rightArm.wristGimbal.rotation.y = rightIK.shoulder + rightIK.elbow;

      ballGroup.position.set(sim.ballPos[0], 0, sim.ballPos[1]);
      ballGroup.rotation.y = t * (sim.inFlight ? 5.2 : 0.6);
    },
  };
}
