/**
 * Articulated 3D Hardware Twins for Acts 1, 2, 4, 5, 6, 7, and 8 (Z-up, mm).
 * Every build uses Joona's real imported Robot Lab CAD STLs with welded smooth-normal
 * Bandai Namco x Ghibli cel outlines!
 */
import * as THREE from '../../public/vendor/three.bundle.js';
import {
  createCelMaterial,
  makeCelMesh,
  decodePackedGeometry,
} from '../render/celShader.js';
import { createLcdTexture } from '../render/textures.js';

// ============================================================================
// ACT 1: RGB Diffuser Beacon + Tactile Button + PIR Wave Ring
// ============================================================================
export function buildAct1Twin() {
  const root = new THREE.Group();
  root.position.set(16, 48, 0);

  const plinth = makeCelMesh(new THREE.BoxGeometry(118, 72, 12), { color: 0xf6efe2, rimStrength: 0.2 }, 0.7);
  plinth.position.z = 6;
  root.add(plinth);

  // Frosted cel diffuser dome
  const domeMat = createCelMaterial({
    color: 0x3ec98e,
    emissive: 0x28b878,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.92,
    rimStrength: 0.42,
  });
  const dome = makeCelMesh(new THREE.SphereGeometry(24, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.65), domeMat, 0.75);
  dome.rotation.x = Math.PI / 2;
  dome.position.set(-18, 0, 14);
  root.add(dome);

  const domeCollar = makeCelMesh(new THREE.CylinderGeometry(26, 28, 7, 24), { color: 0xf48ab8 }, 0.65);
  domeCollar.rotation.x = Math.PI / 2;
  domeCollar.position.set(-18, 0, 14);
  root.add(domeCollar);

  const glowLight = new THREE.PointLight(0x3ec98e, 1.8, 160, 0.5);
  glowLight.position.set(-18, 0, 38);
  root.add(glowLight);

  // Tactile pushbutton housing + animated plunger
  const btnBase = makeCelMesh(new THREE.BoxGeometry(24, 24, 8), { color: 0x2a2d36 }, 0.55);
  btnBase.position.set(32, -8, 16);
  root.add(btnBase);
  const btnCap = makeCelMesh(new THREE.CylinderGeometry(8.5, 9.2, 8, 18), { color: 0xf25c78 }, 0.55);
  btnCap.rotation.x = Math.PI / 2;
  btnCap.position.set(32, -8, 22);
  root.add(btnCap);

  // PIR dome sensor + expanding motion pulse ring
  const pirDome = makeCelMesh(new THREE.SphereGeometry(10, 18, 12), { color: 0xf8f6ef }, 0.5);
  pirDome.position.set(32, 18, 15);
  root.add(pirDome);
  const pirRing = new THREE.Mesh(
    new THREE.RingGeometry(12, 15, 24),
    new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide, transparent: true, opacity: 0 })
  );
  pirRing.position.set(32, 18, 18);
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
      btnCap.position.z = opts.buttonPressed ? 19.2 : 22.5;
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
// ACT 2: Joona's Real Roommate Desk Companion (Live 16x2 LCD + PIR + DHT11)
// ============================================================================
export function buildAct2Twin(propsData = {}) {
  const root = new THREE.Group();
  root.position.set(16, 48, 0);

  if (propsData.roommate_head) {
    const geo = decodePackedGeometry(propsData.roommate_head);
    const head = makeCelMesh(geo, { color: 0xf7f1e6, rimStrength: 0.28 }, 0.78);
    // head.stl was exported in print-bed orientation (face down, open back up): stand it upright!
    head.rotation.x = -Math.PI / 2;
    head.scale.setScalar(0.95);
    const b = propsData.roommate_head.bbox;
    const depthY = (b[1][1] - b[0][1]) * 0.95;
    head.position.set(0, 0, depthY * 0.5);
    root.add(head);
  } else {
    const box = makeCelMesh(new THREE.BoxGeometry(108, 66, 82), { color: 0xf7f1e6 }, 0.8);
    box.position.z = 41;
    root.add(box);
  }

  // Live glowing 16x2 LCD screen embedded right on Roommate's upright front face!
  const lcdMat = new THREE.MeshBasicMaterial({ map: createLcdTexture('HELLO JOONA :)', 'T:22.4C  H:44%') });
  const lcdPlane = new THREE.Mesh(new THREE.PlaneGeometry(62, 19), lcdMat);
  lcdPlane.position.set(0, -34.5, 32);
  lcdPlane.rotation.x = Math.PI / 2;
  root.add(lcdPlane);

  // Cute pink cheek rings + PIR dome eye + green nose button on upright front face
  const pirEye = makeCelMesh(new THREE.SphereGeometry(9, 18, 12), { color: 0xfaf7ef }, 0.5);
  pirEye.position.set(0, -33.5, 58);
  root.add(pirEye);
  const greenNose = makeCelMesh(new THREE.CylinderGeometry(5, 5, 5, 16), { color: 0x2c9c69 }, 0.45);
  greenNose.position.set(0, -34.5, 47);
  root.add(greenNose);
  for (const cx of [-38, 38]) {
    const cheek = makeCelMesh(new THREE.CylinderGeometry(5.5, 5.5, 3, 16), { color: 0xf48ab8 }, 0.4);
    cheek.position.set(cx, -34, 24);
    root.add(cheek);
  }

  // Pink antenna bobble seated cleanly on Roommate's upright top!
  const stem = makeCelMesh(new THREE.CylinderGeometry(2, 2, 18, 12), { color: 0xd0d4da }, 0.45);
  stem.rotation.x = Math.PI / 2;
  stem.position.set(0, 0, 106);
  root.add(stem);
  const bob = makeCelMesh(new THREE.SphereGeometry(7.5, 18, 14), { color: 0xf48ab8, rimStrength: 0.35 }, 0.65);
  bob.position.set(0, 0, 118);
  root.add(bob);

  // Side DHT11 blue module + contrast knob beside Roommate on the mat
  const dht = makeCelMesh(new THREE.BoxGeometry(16, 12, 20), { color: 0x3895d3 }, 0.5);
  dht.position.set(82, -10, 10);
  root.add(dht);

  const potBase = makeCelMesh(new THREE.CylinderGeometry(9, 9, 8, 18), { color: 0x2665b8 }, 0.5);
  potBase.rotation.x = Math.PI / 2;
  potBase.position.set(-82, -10, 4);
  root.add(potBase);
  const potKnob = makeCelMesh(new THREE.CylinderGeometry(5, 5, 14, 14), { color: 0xf4c842 }, 0.45);
  potKnob.rotation.x = Math.PI / 2;
  potKnob.position.set(-82, -10, 14);
  root.add(potKnob);

  let lastKey = '';
  return {
    root,
    applyState(res, opts, t) {
      potKnob.rotation.z = ((opts.contrastPct - 50) / 50) * 2.1;
      bob.position.z = 118 + (opts.pirTriggered ? Math.sin(t * 10) * 4 : Math.sin(t * 2) * 1.2);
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
// ACT 4: Listening Lamp / P02 Pan-Tilt Vision Tracker + WS2812 Ring + Orbiting Ball
// ============================================================================
export function buildAct4Twin(fleetData = {}) {
  const root = new THREE.Group();
  root.position.set(10, 26, 0);

  const p02 = fleetData.p02_pan_tilt || {};
  // Base
  const baseMesh = p02.base
    ? makeCelMesh(decodePackedGeometry(p02.base), { color: 0xf7f1e5, rimStrength: 0.24 }, 0.7)
    : makeCelMesh(new THREE.CylinderGeometry(28, 32, 22, 20), { color: 0xf7f1e5 }, 0.7);
  if (!p02.base) { baseMesh.rotation.x = Math.PI / 2; baseMesh.position.z = 11; }
  baseMesh.scale.setScalar(1.35);
  root.add(baseMesh);

  // Panning Yoke
  const panGroup = new THREE.Group();
  panGroup.position.set(0, 0, 32);
  root.add(panGroup);
  const yokeMesh = p02.yoke
    ? makeCelMesh(decodePackedGeometry(p02.yoke), { color: 0xf48ab8, rimStrength: 0.30 }, 0.7)
    : makeCelMesh(new THREE.BoxGeometry(42, 28, 42), { color: 0xf48ab8 }, 0.7);
  yokeMesh.scale.setScalar(1.35);
  panGroup.add(yokeMesh);

  // Tilting Camera Module 3 Cradle + WS2812 24-LED Glow Ring!
  const tiltGroup = new THREE.Group();
  tiltGroup.position.set(0, 0, 44);
  panGroup.add(tiltGroup);
  const cradleMesh = p02.cradle
    ? makeCelMesh(decodePackedGeometry(p02.cradle), { color: 0x38b2ac, rimStrength: 0.32 }, 0.65)
    : makeCelMesh(new THREE.BoxGeometry(36, 22, 32), { color: 0x38b2ac }, 0.65);
  cradleMesh.scale.setScalar(1.35);
  tiltGroup.add(cradleMesh);

  // Camera lens barrel + WS2812 LED ring facing -Y toward the viewer & orbiting ball!
  const lens = makeCelMesh(new THREE.CylinderGeometry(8.5, 9.5, 10, 18), { color: 0x22252c }, 0.45);
  lens.position.set(0, -18, 12);
  tiltGroup.add(lens);

  const ringMat = createCelMaterial({
    color: 0xffd166,
    emissive: 0xffae33,
    emissiveIntensity: 0.85,
    rimStrength: 0.35,
  });
  const ledRing = makeCelMesh(new THREE.TorusGeometry(20, 3.2, 10, 28), ringMat, 0.5);
  ledRing.rotation.x = Math.PI / 2;
  ledRing.position.set(0, -20, 12);
  tiltGroup.add(ledRing);

  // Translucent cyan vision ray cone pointing toward the orbiting ball in front (-Y)!
  const rayGeo = new THREE.CylinderGeometry(1.5, 14, 1, 16, 1, true);
  rayGeo.translate(0, -0.5, 0);
  const rayMat = new THREE.MeshBasicMaterial({
    color: 0x38d9a9,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const visionRay = new THREE.Mesh(rayGeo, rayMat);
  visionRay.position.set(0, -22, 12);
  tiltGroup.add(visionRay);

  // Floating 40 mm orange TPU honeycomb target ball orbiting cleanly in front!
  const targetBall = makeCelMesh(new THREE.SphereGeometry(16, 24, 18), { color: 0xff9436, rimStrength: 0.35 }, 0.68);
  targetBall.position.set(0, -85, 72);
  root.add(targetBall);

  // External 5V 10A Brick + PCA9685 + 1000uF Cap beside the head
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
      tiltGroup.rotation.x = -tracker.tilt;
      targetBall.position.set(tracker.targetWorld[0], -Math.abs(tracker.targetWorld[1]), tracker.targetWorld[2]);
      const dist = Math.max(30, Math.hypot(tracker.targetWorld[0], tracker.targetWorld[1], tracker.targetWorld[2] - 56));
      visionRay.scale.set(1, dist - 20, 1);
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

  // Runway floor track strip on the mat
  const track = makeCelMesh(new THREE.BoxGeometry(360, 62, 1.5), { color: 0xf4ebd8, rimStrength: 0.08 }, 0.5);
  track.position.z = 0.8;
  root.add(track);
  const centerTick = new THREE.Mesh(new THREE.BoxGeometry(3, 58, 1.8), new THREE.MeshBasicMaterial({ color: 0x2c9c69 }));
  centerTick.position.z = 1.0;
  root.add(centerTick);

  const botGroup = new THREE.Group();
  botGroup.position.set(0, 0, 26);
  root.add(botGroup);

  const p05 = fleetData.p05_balancer || {};
  const wheelMat = createCelMaterial({ color: 0xf48ab8, rimStrength: 0.30 });
  const wheels = [];
  for (const wy of [-32, 32]) {
    const wMesh = p05.wheel
      ? makeCelMesh(decodePackedGeometry(p05.wheel), wheelMat, 0.65)
      : makeCelMesh(new THREE.CylinderGeometry(24, 24, 8, 22), wheelMat, 0.65);
    wMesh.position.set(0, wy, 0);
    botGroup.add(wMesh);
    wheels.push(wMesh);
  }

  const bodyTilt = new THREE.Group();
  botGroup.add(bodyTilt);
  for (const [k, zPos, col] of [['motor_deck', 0, 0xf7f1e5], ['mid_deck', 38, 0x38b2ac], ['top_deck', 76, 0xf48ab8]]) {
    const m = p05[k]
      ? makeCelMesh(decodePackedGeometry(p05[k]), { color: col, rimStrength: 0.28 }, 0.65)
      : makeCelMesh(new THREE.BoxGeometry(36, 54, 6), { color: col }, 0.65);
    m.position.set(0, 0, zPos);
    bodyTilt.add(m);
  }
  // 4 brass standoffs
  for (const [sx, sy] of [[-14, -22], [14, -22], [-14, 22], [14, 22]]) {
    const post = makeCelMesh(new THREE.CylinderGeometry(2.2, 2.2, 82, 10), { color: 0xd8ae52 }, 0.35);
    post.rotation.x = Math.PI / 2;
    post.position.set(sx, sy, 40);
    bodyTilt.add(post);
  }

  return {
    root,
    applyState(sim) {
      botGroup.position.x = sim.x * 750; // visual runway scaling on cutting mat
      bodyTilt.rotation.y = sim.theta;
      for (const w of wheels) w.rotation.y = sim.x * 28;
    },
  };
}

// ============================================================================
// ACT 6: P03 Thrust Seesaw + ESP32-S2 Mini / AO3400 MOSFET / 1N5819 Flyback Lab
// ============================================================================
export function buildAct6Twin(fleetData = {}) {
  const root = new THREE.Group();
  root.position.set(12, 32, 0);

  const p03 = fleetData.p03_thrust_seesaw || {};
  const stand = p03.stand
    ? makeCelMesh(decodePackedGeometry(p03.stand), { color: 0xf7f1e5, rimStrength: 0.24 }, 0.72)
    : makeCelMesh(new THREE.BoxGeometry(46, 46, 68), { color: 0xf7f1e5 }, 0.72);
  stand.scale.setScalar(1.15);
  root.add(stand);

  const pivot = new THREE.Group();
  pivot.position.set(0, 0, 74);
  root.add(pivot);

  const arm = p03.arm
    ? makeCelMesh(decodePackedGeometry(p03.arm), { color: 0xf48ab8, rimStrength: 0.32 }, 0.72)
    : makeCelMesh(new THREE.BoxGeometry(190, 44, 10), { color: 0xf48ab8 }, 0.72);
  arm.scale.setScalar(1.15);
  pivot.add(arm);

  // Twin spinning prop discs + cel thrust cones!
  const props = [];
  for (const px of [-78, 78]) {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(24, 24, 1.5, 22),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.42 })
    );
    disc.rotation.x = Math.PI / 2;
    disc.position.set(px, 0, 12);
    pivot.add(disc);
    const blade = makeCelMesh(new THREE.BoxGeometry(42, 4, 1.8), { color: 0x241a21 }, 0.2);
    blade.position.set(px, 0, 13.5);
    pivot.add(blade);
    props.push(blade);
  }

  // ESP32-S2 Mini + MOSFET warning spark dome in front on the mat
  const s2 = makeCelMesh(new THREE.BoxGeometry(44, 30, 3), { color: 0x5c2a7a }, 0.55);
  s2.position.set(-72, -62, 2);
  root.add(s2);
  const sparkSphere = new THREE.Mesh(
    new THREE.SphereGeometry(14, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0 })
  );
  sparkSphere.position.set(-72, -62, 16);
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
// ACT 7: P09 Duckling & P11 Amanita muscaria Mushroom Walker (10-DOF RL Gait)
// ============================================================================
export function buildAct7Twin(fleetData = {}) {
  const root = new THREE.Group();
  root.position.set(0, 22, 0);

  const p09 = fleetData.p09_duckling || {};
  const walker = new THREE.Group();
  root.add(walker);

  const trunkGroup = new THREE.Group();
  trunkGroup.position.set(0, 0, 92);
  walker.add(trunkGroup);

  const trunkMesh = p09.trunk
    ? makeCelMesh(decodePackedGeometry(p09.trunk), { color: 0xf48ab8, rimStrength: 0.3 }, 0.72)
    : makeCelMesh(new THREE.BoxGeometry(58, 44, 48), { color: 0xf48ab8 }, 0.72);
  trunkGroup.add(trunkMesh);

  // Iconic Amanita muscaria Mushroom Cap (red glossy dome + warm cream spots!)
  const capGroup = new THREE.Group();
  capGroup.position.set(0, 0, 36);
  trunkGroup.add(capGroup);
  const capDome = makeCelMesh(
    new THREE.SphereGeometry(48, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
    { color: 0xd9383a, rimStrength: 0.36 },
    0.85
  );
  capDome.rotation.x = Math.PI / 2;
  capGroup.add(capDome);
  const gills = makeCelMesh(new THREE.CylinderGeometry(45, 30, 8, 24), { color: 0xf7eed8 }, 0.6);
  gills.rotation.x = Math.PI / 2;
  gills.position.z = -2;
  capGroup.add(gills);
  // Hand-placed cream Amanita spots
  for (const [ang, el, r] of [[0.2, 0.55, 6.5], [1.4, 0.45, 7.5], [2.6, 0.6, 5.8], [3.8, 0.48, 7.0], [5.1, 0.58, 6.2], [0.8, 1.05, 5.5], [3.3, 1.08, 6.0]]) {
    const spot = makeCelMesh(new THREE.SphereGeometry(r, 12, 10), { color: 0xfaf3e3 }, 0.35);
    spot.scale.set(1, 1, 0.38);
    const rad = 46.5;
    spot.position.set(Math.cos(ang) * Math.cos(el) * rad, Math.sin(ang) * Math.cos(el) * rad, Math.sin(el) * rad);
    spot.lookAt(spot.position.clone().multiplyScalar(2));
    capGroup.add(spot);
  }

  // Articulated Left & Right Legs
  const makeLeg = (sideY) => {
    const hip = new THREE.Group();
    hip.position.set(0, sideY, -8);
    trunkGroup.add(hip);
    const thigh = makeCelMesh(new THREE.BoxGeometry(16, 14, 44), { color: 0xf7f1e5 }, 0.6);
    thigh.position.z = -22;
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.set(0, 0, -44);
    hip.add(knee);
    const shin = makeCelMesh(new THREE.BoxGeometry(14, 12, 42), { color: 0x38b2ac }, 0.6);
    shin.position.z = -21;
    knee.add(shin);
    const foot = p09.foot
      ? makeCelMesh(decodePackedGeometry(p09.foot), { color: 0xff9436, rimStrength: 0.28 }, 0.6)
      : makeCelMesh(new THREE.BoxGeometry(36, 20, 6), { color: 0xff9436 }, 0.6);
    foot.position.set(4, 0, -42);
    knee.add(foot);
    return { hip, knee };
  };
  const leftLeg = makeLeg(-20);
  const rightLeg = makeLeg(20);

  return {
    root,
    applyState(sim) {
      const a = sim.jointAngles();
      capGroup.visible = sim.mushroomSkin;
      walker.position.x = sim.walkX;
      trunkGroup.position.z = 92 + a.trunkBob;
      trunkGroup.rotation.x = a.trunkRoll;
      trunkGroup.rotation.z = a.hipYaw;
      leftLeg.hip.rotation.y = a.leftHipPitch;
      rightLeg.hip.rotation.y = a.rightHipPitch;
      leftLeg.knee.rotation.y = a.leftKnee;
      rightLeg.knee.rotation.y = a.rightKnee;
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
  const makeCatchArm = (sideSign, accentCol) => {
    const armRoot = new THREE.Group();
    armRoot.position.set(sideSign * 118, 0, 0);
    root.add(armRoot);

    const base = p07.base
      ? makeCelMesh(decodePackedGeometry(p07.base), { color: 0xf7f1e5, rimStrength: 0.24 }, 0.7)
      : makeCelMesh(new THREE.CylinderGeometry(24, 28, 28, 18), { color: 0xf7f1e5 }, 0.7);
    if (!p07.base) { base.rotation.x = Math.PI / 2; base.position.z = 14; }
    armRoot.add(base);

    // Shoulder pivot at z = 28
    const shoulder = new THREE.Group();
    shoulder.position.set(0, 0, 28);
    armRoot.add(shoulder);
    const upper = makeCelMesh(new THREE.BoxGeometry(72, 16, 14), { color: accentCol, rimStrength: 0.30 }, 0.65);
    upper.position.x = 36;
    shoulder.add(upper);

    // Elbow pivot at x = 72
    const elbow = new THREE.Group();
    elbow.position.set(72, 0, 0);
    shoulder.add(elbow);
    const fore = makeCelMesh(new THREE.BoxGeometry(68, 13, 12), { color: 0xf7f1e5, rimStrength: 0.26 }, 0.6);
    fore.position.x = 34;
    elbow.add(fore);

    // Translucent teal catching cup at wrist tip!
    const cup = makeCelMesh(
      new THREE.CylinderGeometry(19, 12, 14, 18, 1, true),
      { color: 0x38b2ac, transparent: true, opacity: 0.9, rimStrength: 0.35, side: THREE.DoubleSide },
      0.55
    );
    cup.rotation.x = Math.PI / 2;
    cup.position.set(68, 0, 4);
    elbow.add(cup);

    return { armRoot, shoulder, elbow };
  };

  const leftArm = makeCatchArm(-1, 0xf48ab8); // Sakura pink robot!
  const rightArm = makeCatchArm(1, 0x7c8cf8); // Periwinkle violet robot!

  // 40 mm Orange TPU Honeycomb Ball with 3 mm equator band!
  const ballGroup = new THREE.Group();
  root.add(ballGroup);
  const ball = makeCelMesh(new THREE.SphereGeometry(18, 26, 18), { color: 0xff9436, rimStrength: 0.36 }, 0.72);
  ballGroup.add(ball);
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(17.9, 1.3, 8, 28),
    createCelMaterial({ color: 0xffd07a, rimStrength: 0.2 })
  );
  ballGroup.add(band);

  // Golden parabolic arc preview line!
  const arcPts = Array.from({ length: 28 }, (_, i) => {
    const u = i / 27;
    return new THREE.Vector3(-56 + 112 * u, 0, 76 + 4 * 98 * u * (1 - u));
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

      // Right arm mirrors cleanly across X (rotation.z = PI flips +X to -X!)
      rightArm.armRoot.rotation.z = Math.PI;
      rightArm.shoulder.rotation.y = -rightIK.shoulder;
      rightArm.elbow.rotation.y = -rightIK.elbow;

      ballGroup.position.set(sim.ballPos[0], 0, sim.ballPos[1]);
      ballGroup.rotation.y = t * (sim.inFlight ? 5.2 : 0.6);
    },
  };
}
