/**
 * Interactive 3D Circuit Boards (all 9), 830-Point Breadboard + Pi 5 T-Board Workbench,
 * Color-Banded Resistors, Glowing LED, Curved Silicone Jumper Wires, and Cel-Shaded Anime Hands.
 */
import * as THREE from '../../public/vendor/three.bundle.js';
import { createCelMaterial, makeCelMesh } from '../render/celShader.js';
import { createPcbTexture } from '../render/textures.js';
import { RESISTOR_BANDS, BALLBEAM_WIRING_STEPS, ACT0_LED_STEPS } from '../sim/circuit.js';

const BAND_COLORS = {
  black: 0x1e1d20,
  brown: 0x7b4423,
  red: 0xd63638,
  orange: 0xf27d24,
  yellow: 0xf4cf3b,
  green: 0x2c9c58,
  blue: 0x2f6fd6,
  gold: 0xdba93a,
};

/**
 * Build one of the 9 interactive 3D circuit boards for Board Explorer mode
 * with clickable parts, `Find the Part` highlight, and `Assemble It` exploded layers.
 */
export function buildInteractiveBoard(boardDef) {
  const group = new THREE.Group();
  const [W, H, D] = boardDef.sizeMm;

  // Scale smaller boards gently up on the cutting mat so every board feels heroic!
  const heroScale = Math.min(2.15, Math.max(1.25, 130 / Math.max(W, H)));
  group.scale.setScalar(heroScale);

  // Bare PCB slab with crisp silkscreen texture
  const pcbMat = createCelMaterial({
    color: 0xffffff,
    map: createPcbTexture(boardDef),
    rimStrength: 0.22,
  });
  const sideMat = createCelMaterial({ color: boardDef.pcbColor, rimStrength: 0.14 });
  const pcbGeo = new THREE.BoxGeometry(W, H, D);
  const pcb = makeCelMesh(pcbGeo, [sideMat, sideMat, sideMat, sideMat, pcbMat, sideMat], 0.55);
  pcb.position.z = D / 2 + 1.5;
  group.add(pcb);

  // Glowing green power status LED
  const pwrLed = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 1.5, 1.2),
    new THREE.MeshBasicMaterial({ color: 0x52ff9b })
  );
  pwrLed.position.set(-W * 0.36, H * 0.32, D + 2.2);
  group.add(pwrLed);

  // Interactive sub-components
  const partEntries = [];
  for (const p of boardDef.parts) {
    const [sx, sy, sz] = p.size;
    const isCyl = p.id === 'cap';
    const geo = isCyl
      ? new THREE.CylinderGeometry(sx * 0.48, sx * 0.48, sz, 18)
      : new THREE.BoxGeometry(sx, sy, sz);
    if (isCyl) geo.rotateX(Math.PI / 2);

    const mat = createCelMaterial({ color: p.color, rimStrength: 0.28 });
    const mesh = makeCelMesh(geo, mat, 0.45);
    const homePos = new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2] + 1.5);
    const explodePos = homePos.clone().add(new THREE.Vector3(...(p.explode || [0, 0, 22])));
    mesh.position.copy(homePos);
    mesh.userData = { boardPart: p, baseColor: new THREE.Color(p.color) };

    // Add tiny metallic pin rows on GPIO headers for unmistakable craftsmanship
    if (p.kind === 'gpio') {
      const count = Math.min(18, Math.max(4, Math.floor(Math.max(sx, sy) / 3.0)));
      const pinGeo = new THREE.BoxGeometry(0.75, 0.75, 4.2);
      const pinMat = createCelMaterial({ color: 0xe3bd4d, rimStrength: 0.3 });
      for (let i = 0; i < count; i++) {
        const pin = new THREE.Mesh(pinGeo, pinMat);
        const frac = count === 1 ? 0 : i / (count - 1) - 0.5;
        if (sx >= sy) pin.position.set(frac * (sx - 3), 0, sz * 0.38);
        else pin.position.set(0, frac * (sy - 3), sz * 0.38);
        mesh.add(pin);
      }
    }

    group.add(mesh);
    partEntries.push({ def: p, mesh, mat, homePos, explodePos, placed: true });
  }

  let explodeFactor = 0;
  let targetExplode = 0;

  return {
    group,
    boardDef,
    partEntries,
    heroScale,
    setExplodeTarget(v) {
      targetExplode = Math.max(0, Math.min(1, v));
    },
    highlightPart(partId, mode = 'select') {
      for (const entry of partEntries) {
        if (entry.def.id === partId) {
          entry.mat.emissive.setHex(mode === 'hint' ? 0xffb830 : 0xff5a9c);
          entry.mat.emissiveIntensity = 0.65;
        } else {
          entry.mat.emissive.setHex(0x000000);
          entry.mat.emissiveIntensity = 0;
        }
      }
    },
    setAssembleMode(active) {
      partEntries.forEach((e, idx) => {
        e.placed = !active;
        if (active) {
          // Hover neatly in tray / exploded staging positions
          e.explodePos.set(
            e.homePos.x + (e.def.explode?.[0] ?? 0) * 1.1,
            e.homePos.y + (e.def.explode?.[1] ?? 0) * 1.1,
            e.homePos.z + 24 + (idx % 3) * 8
          );
        }
      });
      targetExplode = active ? 1 : 0;
    },
    placePart(partId) {
      const e = partEntries.find((x) => x.def.id === partId);
      if (e) e.placed = true;
      return partEntries.every((x) => x.placed);
    },
    update(dt) {
      explodeFactor = THREE.MathUtils.lerp(explodeFactor, targetExplode, Math.min(1, dt * 8));
      for (const entry of partEntries) {
        const dest = entry.placed
          ? entry.homePos.clone().lerp(entry.explodePos, targetExplode === 0 ? explodeFactor : 0)
          : entry.explodePos;
        entry.mesh.position.lerp(dest, Math.min(1, dt * 9));
      }
    },
  };
}

/**
 * Stylized cel-shaded anime hands inspired directly by Joona's reference screenshot:
 * Left hand steadies the board/mat; right hand holds a brass-tipped probe/placer
 * and glides smoothly toward hovered pins with an anime contact spark!
 */
export function buildCelHands() {
  const group = new THREE.Group();
  const skinMat = createCelMaterial({ color: 0xf4c7a9, rimStrength: 0.25 });
  const sleeveMat = createCelMaterial({ color: 0x3b6ea5, rimStrength: 0.22 });
  const cuffMat = createCelMaterial({ color: 0xf9f3e6, rimStrength: 0.16 });
  const toolMat = createCelMaterial({ color: 0x2f5a96, rimStrength: 0.28 });
  const tipMat = createCelMaterial({ color: 0xe6be54, rimStrength: 0.35 });

  // ---- Left steadying hand (organic rounded anime silhouette) ----
  const leftHand = new THREE.Group();
  const lSleeve = makeCelMesh(new THREE.CylinderGeometry(14, 19, 100, 18), sleeveMat, 0.85);
  lSleeve.rotation.z = Math.PI / 2;
  lSleeve.position.set(-108, -14, 22);
  leftHand.add(lSleeve);
  const lCuff = makeCelMesh(new THREE.CylinderGeometry(14.5, 15.5, 10, 18), cuffMat, 0.65);
  lCuff.rotation.z = Math.PI / 2;
  lCuff.position.set(-56, -12, 20);
  leftHand.add(lCuff);
  const lWrist = makeCelMesh(new THREE.CapsuleGeometry(10.5, 14, 8, 16), skinMat, 0.72);
  lWrist.rotation.z = Math.PI / 2;
  lWrist.scale.set(1, 1.15, 0.62);
  lWrist.position.set(-34, -10, 16);
  leftHand.add(lWrist);
  const lPalm = makeCelMesh(new THREE.SphereGeometry(18, 20, 16), skinMat, 0.72);
  lPalm.scale.set(1.25, 0.92, 0.42);
  lPalm.position.set(-14, -8, 15);
  leftHand.add(lPalm);
  // Graceful steadying fingers
  for (const [fy, len, rot] of [[6.5, 32, 0.04], [-3.0, 34, -0.02], [-12.5, 25, -0.10]]) {
    const finger = makeCelMesh(new THREE.CapsuleGeometry(3.7, len, 8, 14), skinMat, 0.58);
    finger.rotation.z = Math.PI / 2 + rot;
    finger.position.set(12, fy, 13.5);
    leftHand.add(finger);
  }
  const lThumb = makeCelMesh(new THREE.CapsuleGeometry(4.0, 18, 8, 14), skinMat, 0.58);
  lThumb.rotation.z = Math.PI / 2 - 0.55;
  lThumb.position.set(-2, -20, 13.5);
  leftHand.add(lThumb);
  leftHand.position.set(-182, -46, 2);
  group.add(leftHand);

  // ---- Right tool / probe hand ----
  const rightHand = new THREE.Group();
  const rSleeve = makeCelMesh(new THREE.CylinderGeometry(14, 19, 100, 18), sleeveMat, 0.85);
  rSleeve.rotation.z = Math.PI / 2;
  rSleeve.position.set(126, -24, 34);
  rightHand.add(rSleeve);
  const rCuff = makeCelMesh(new THREE.CylinderGeometry(14.5, 15.5, 10, 18), cuffMat, 0.65);
  rCuff.rotation.z = Math.PI / 2;
  rCuff.position.set(78, -16, 26);
  rightHand.add(rCuff);
  const rPalm = makeCelMesh(new THREE.SphereGeometry(17, 20, 16), skinMat, 0.72);
  rPalm.scale.set(1.2, 0.9, 0.48);
  rPalm.position.set(56, -11, 22);
  rightHand.add(rPalm);
  for (const [fy, fz, ang] of [[5, 20, 0.30], [-4, 17, 0.36], [-12, 15, 0.42]]) {
    const f = makeCelMesh(new THREE.CapsuleGeometry(3.6, 22, 8, 14), skinMat, 0.58);
    f.rotation.z = Math.PI / 2 + ang;
    f.position.set(36, fy, fz);
    rightHand.add(f);
  }
  // Sleek brass-ferrule probe / wire-placer stylus (origin [0,0,0] = EXACT probe tip!)
  const handle = makeCelMesh(new THREE.CylinderGeometry(3.4, 4.6, 56, 16), toolMat, 0.5);
  handle.rotation.z = Math.PI / 2 - 0.14;
  handle.rotation.y = -0.32;
  handle.position.set(34, -4, 16);
  rightHand.add(handle);
  const ferrule = makeCelMesh(new THREE.CylinderGeometry(2.0, 3.4, 10, 14), tipMat, 0.4);
  ferrule.rotation.z = Math.PI / 2 - 0.14;
  ferrule.rotation.y = -0.32;
  ferrule.position.set(9, -1.5, 4.8);
  rightHand.add(ferrule);
  const tip = makeCelMesh(new THREE.ConeGeometry(1.4, 11, 12), tipMat, 0.3);
  tip.rotation.z = Math.PI / 2 - 0.14;
  tip.rotation.y = -0.32;
  tip.position.set(2.5, -0.4, 1.5);
  rightHand.add(tip);

  // Anime golden contact spark ring right at probe tip!
  const spark = new THREE.Mesh(
    new THREE.RingGeometry(2.5, 5.5, 16),
    new THREE.MeshBasicMaterial({ color: 0xffb830, side: THREE.DoubleSide, transparent: true, opacity: 0 })
  );
  spark.position.set(0, 0, 2);
  rightHand.add(spark);

  rightHand.position.set(148, -68, 26);
  group.add(rightHand);

  const restRight = new THREE.Vector3(148, -68, 26);
  const targetRight = restRight.clone();
  let sparkLife = 0;

  return {
    group,
    pointAt(worldPos, triggerSpark = false) {
      targetRight.set(worldPos.x, worldPos.y, worldPos.z + 6);
      if (triggerSpark) sparkLife = 1.0;
    },
    rest() {
      targetRight.copy(restRight);
    },
    setVisible(vis) {
      group.visible = vis;
    },
    update(dt, t) {
      rightHand.position.lerp(targetRight, Math.min(1, dt * 10));
      leftHand.position.z = 2 + Math.sin(t * 1.8) * 0.8;
      if (sparkLife > 0) {
        sparkLife = Math.max(0, sparkLife - dt * 2.8);
        spark.material.opacity = sparkLife;
        const sc = 0.7 + (1 - sparkLife) * 2.1;
        spark.scale.setScalar(sc);
      } else {
        spark.material.opacity = 0;
      }
    },
  };
}

/**
 * Interactive 3D Breadboard (830-pt) + Raspberry Pi 5 + Miuzei T-Board + Act 0 LED
 * + Curved Silicone Jumper Wires + Color-Banded Resistors.
 */
export function buildWorkbenchHardware() {
  const group = new THREE.Group();
  const anchors = new Map(); // "comp:pin" -> { obj, local: Vector3, label, role }
  const pinMarkers = []; // clickable 3D ring meshes for mouse/touch wiring & multimeter probing

  const registerPin = (compId, pinName, parentObj, localVec, label = '', role = 'hole', showRing = false) => {
    const key = `${compId}:${pinName}`;
    anchors.set(key, { obj: parentObj, local: localVec.clone(), compId, pinName, label: label || key, role });
    if (showRing) {
      const ringCol =
        role === '5V' ? 0xe5484d :
        role === '3V3' ? 0xf29f24 :
        role === 'sig5' ? 0xff6a1a : // a 5 V signal (HC-SR04 ECHO): only ever into the divider
        role === 'GND' ? 0x3b82f6 :
        role === 'pwm' ? 0xf582b4 :
        0xffd24c;
      const isBoardPin = compId !== 'bb';
      const r = isBoardPin ? 1.55 : 0.95;
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, 0.9, 14),
        new THREE.MeshBasicMaterial({ color: ringCol })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.copy(localVec).add(new THREE.Vector3(0, 0, 0.7));
      ring.userData = { pinKey: key, compId, pinName, label: label || key, baseColor: ringCol };
      parentObj.add(ring);
      pinMarkers.push(ring);
    }
  };

  // ---- 1. 830-Point Miuzei Breadboard (shifted slightly forward on the cutting mat) ----
  const bbGroup = new THREE.Group();
  bbGroup.position.set(22, -68, 0);
  group.add(bbGroup);

  const bbBody = makeCelMesh(new THREE.BoxGeometry(165.1, 54.6, 8.5), { color: 0xf6f1e4, rimStrength: 0.14 }, 0.65);
  bbBody.position.z = 4.25;
  bbGroup.add(bbBody);
  // Center trench
  const trench = new THREE.Mesh(
    new THREE.BoxGeometry(164, 2.8, 0.8),
    createCelMaterial({ color: 0xd8d0be, rimStrength: 0 })
  );
  trench.position.z = 8.4;
  bbGroup.add(trench);
  // Crisp red (+) and blue (-) power rail stripes
  const railPlus = new THREE.Mesh(new THREE.BoxGeometry(154, 0.8, 0.4), new THREE.MeshBasicMaterial({ color: 0xd93c3c }));
  railPlus.position.set(0, 24.4, 8.6);
  bbGroup.add(railPlus);
  const railMinus = new THREE.Mesh(new THREE.BoxGeometry(154, 0.8, 0.4), new THREE.MeshBasicMaterial({ color: 0x2f6fd6 }));
  railMinus.position.set(0, 18.8, 8.6);
  bbGroup.add(railMinus);

  // Joona's board: line numbers count UP toward the T-board (pi/ballbeam/wire_map.py, verified on
  // the LCD build), so line 63 is at the T-board (left, Pi side) and line 1 at the free right end.
  const colX = (k) => (32 - k) * 2.54;
  const rowY = { a: -13.97, b: -11.43, c: -8.89, d: -6.35, e: -3.81, f: 3.81, g: 6.35, h: 8.89, i: 11.43, j: 13.97 };

  // Instanced tie-point dark holes for clean authentic breadboard texture at 1 draw call!
  const holeGeo = new THREE.BoxGeometry(1.1, 1.1, 0.5);
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x2b2528 });
  const totalHoles = 63 * 10 + 50 * 2;
  const inst = new THREE.InstancedMesh(holeGeo, holeMat, totalHoles);
  const dummy = new THREE.Object3D();
  let hIdx = 0;
  // Show a clickable ring on exactly the holes and rail spots the Act 0 / Act 3 steps name.
  const stepPins = new Set();
  for (const st of [...BALLBEAM_WIRING_STEPS, ...ACT0_LED_STEPS]) {
    const ends = st.wire ? [st.wire.from, st.wire.to] : st.resistor ? st.resistor.between : [];
    for (const [c, pin] of ends) if (c === 'bb') stepPins.add(pin);
  }
  for (const pin of ['c24', 'c26']) stepPins.add(pin); // Act 0 LED legs
  for (let k = 1; k <= 63; k++) {
    for (const r of Object.keys(rowY)) {
      const p = new THREE.Vector3(colX(k), rowY[r], 8.6);
      dummy.position.copy(p);
      dummy.updateMatrix();
      inst.setMatrixAt(hIdx++, dummy.matrix);
      registerPin('bb', `${r}${k}`, bbGroup, p, `Breadboard ${r}${k} (line ${k})`, 'hole', stepPins.has(`${r}${k}`));
    }
    if (k >= 6 && k <= 55) {
      const pp = new THREE.Vector3(colX(k), 22.86, 8.6);
      const pm = new THREE.Vector3(colX(k), 20.32, 8.6);
      dummy.position.copy(pp); dummy.updateMatrix(); inst.setMatrixAt(hIdx++, dummy.matrix);
      dummy.position.copy(pm); dummy.updateMatrix(); inst.setMatrixAt(hIdx++, dummy.matrix);
    }
    registerPin('bb', `+T${k}`, bbGroup, new THREE.Vector3(colX(k), 22.86, 8.6), `Top + rail by line ${k}`, '5V', stepPins.has(`+T${k}`));
    registerPin('bb', `-T${k}`, bbGroup, new THREE.Vector3(colX(k), 20.32, 8.6), `Top − rail by line ${k}`, 'GND', stepPins.has(`-T${k}`));
  }
  inst.instanceMatrix.needsUpdate = true;
  bbGroup.add(inst);

  // ---- 2. Miuzei 40-Pin GPIO T-Board Seated at the high-numbered (left) end: lines ~43-63 ----
  const tbGroup = new THREE.Group();
  tbGroup.position.set(colX(54), 0, 8.6);
  bbGroup.add(tbGroup);
  const tbStem = makeCelMesh(new THREE.BoxGeometry(56, 18, 2.2), { color: 0x266c45 }, 0.5);
  tbStem.position.set(2, 0, 2.6);
  tbGroup.add(tbStem);
  const tbHead = makeCelMesh(new THREE.BoxGeometry(15, 50, 2.2), { color: 0x266c45 }, 0.5);
  tbHead.position.set(-28, 0, 2.6);
  tbGroup.add(tbHead);
  const ribbonSock = makeCelMesh(new THREE.BoxGeometry(10, 44, 7.5), { color: 0x23242a }, 0.5);
  ribbonSock.position.set(-28, 0, 7.5);
  tbGroup.add(ribbonSock);

  // T-board pins placed by their real 40-pin header number (Raspberry Pi pinout): pins n and n+1
  // share a position along the T-board, odd pins on one row and even pins on the other, pins 1/2
  // at the ribbon end. Which row is odd and that pin 1 is at the ribbon end are [unverified]
  // against Joona's T-board silkscreen; the header numbers themselves are standard.
  const TB_PITCH = 2.54;
  const tbPinPos = (n) => new THREE.Vector3(-19 + Math.floor((n - 1) / 2) * TB_PITCH, n % 2 ? -6.2 : 6.2, 4.4);
  const tbPins = [
    ['3V3', 1, '3V3', 'T-board 3V3 (pin 1)'],
    ['5V0', 2, '5V', 'T-board 5V0 (pin 2)'],
    ['GND', 6, 'GND', 'T-board GND (pin 6)'],
    ['GPIO18', 12, 'pwm', 'T-board GPIO18 (pin 12, servo PWM)'],
    ['GPIO25', 22, 'warn', 'T-board GPIO25 (pin 22, Roommate LCD)'],
    ['GPIO16', 36, 'sig', 'T-board GPIO16 (pin 36, TRIG)'],
    ['GPIO26', 37, 'sig', 'T-board GPIO26 (pin 37, ECHO via divider)'],
  ];
  for (const [name, pinNo, role, lbl] of tbPins) {
    registerPin('tb', name, tbGroup, tbPinPos(pinNo), lbl, role, true);
  }

  // ---- 3. Raspberry Pi 5 Seated Left of Breadboard + Rainbow 40-Pin Ribbon Cable ----
  const piGroup = new THREE.Group();
  piGroup.position.set(-148, -66, 0);
  group.add(piGroup);
  const piPcb = makeCelMesh(new THREE.BoxGeometry(85, 56, 2.0), { color: 0x256b43 }, 0.65);
  piPcb.position.z = 2.0;
  piGroup.add(piPcb);
  const piCpu = makeCelMesh(new THREE.BoxGeometry(17, 17, 2.2), { color: 0xcbd0d8 }, 0.45);
  piCpu.position.set(-4, 0, 4.1);
  piGroup.add(piCpu);
  const piGpio = makeCelMesh(new THREE.BoxGeometry(51, 5.4, 8.2), { color: 0x1e2026 }, 0.45);
  piGpio.position.set(-8, 22, 6.2);
  piGroup.add(piGpio);
  for (const [ux, uy, uw, uh, uz] of [[34, -18, 16, 16, 13], [34, 4, 17, 13, 15], [34, 20, 17, 13, 15]]) {
    const port = makeCelMesh(new THREE.BoxGeometry(uw, uh, uz), { color: 0xcfd4da }, 0.5);
    port.position.set(ux, uy, 3 + uz / 2);
    piGroup.add(port);
  }
  // Proper flat 40-pin grey ribbon cable with red Pin-1 stripe bridging Pi 5 GPIO -> T-board socket!
  // (Never scale world-space TubeGeometry vertices — sweep parallel ribbon strands in true world coordinates!)
  const piSocketWorld = new THREE.Vector3(-156, -44, 10.5);
  const tbSocketWorld = new THREE.Vector3(22 + colX(54) - 28, -68, 16.0);
  const ribbonStrands = 7;
  for (let s = 0; s < ribbonStrands; s++) {
    const frac = (s / (ribbonStrands - 1) - 0.5); // -0.5 .. +0.5 across ribbon width
    const p0 = piSocketWorld.clone().add(new THREE.Vector3(frac * 36, 0, 0));
    const p1 = new THREE.Vector3(-130 + frac * 18, -46 + frac * 10, 26);
    const p2 = new THREE.Vector3(-92 + frac * 8, -60 + frac * 22, 24);
    const p3 = tbSocketWorld.clone().add(new THREE.Vector3(0, frac * 34, 0));
    const strandCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
    const strandGeo = new THREE.TubeGeometry(strandCurve, 22, 1.35, 6, false);
    const strandCol = s === 0 ? 0xd94848 : 0x868f9c; // red Pin-1 edge stripe!
    const strand = makeCelMesh(strandGeo, { color: strandCol, rimStrength: 0.14 }, s === 0 || s === ribbonStrands - 1 ? 0.35 : 0.0);
    group.add(strand);
  }

  // ---- 4. Act 0 Interactive LED on the Breadboard (cols 24 anode, 26 cathode) ----
  const ledGroup = new THREE.Group();
  ledGroup.position.set(colX(25), rowY.c, 8.6);
  bbGroup.add(ledGroup);
  // Two metallic silver axial leads dropping straight into holes c24 (+2.54) and c26 (-2.54)!
  for (const lx of [-2.54, 2.54]) {
    const leg = makeCelMesh(new THREE.CylinderGeometry(0.38, 0.38, 6.2, 8), { color: 0xc8ccd2 }, 0.18);
    leg.rotation.x = Math.PI / 2;
    leg.position.set(lx, 0, 3.1);
    ledGroup.add(leg);
  }
  const ledDomeMat = createCelMaterial({
    color: 0xff5a8a,
    emissive: 0xff2b6d,
    emissiveIntensity: 0.0,
    transparent: true,
    opacity: 0.88,
    rimStrength: 0.35,
  });
  const ledCollar = makeCelMesh(new THREE.CylinderGeometry(3.6, 3.6, 1.2, 16), ledDomeMat, 0.35);
  ledCollar.rotation.x = Math.PI / 2;
  ledCollar.position.z = 6.2;
  ledGroup.add(ledCollar);
  const ledDome = makeCelMesh(new THREE.CapsuleGeometry(3.1, 4.2, 8, 14), ledDomeMat, 0.45);
  ledDome.rotation.x = Math.PI / 2;
  ledDome.position.z = 10.2;
  ledGroup.add(ledDome);
  const ledGlowLight = new THREE.PointLight(0xff4f9a, 0, 110);
  ledGlowLight.position.set(0, 0, 16);
  ledGroup.add(ledGlowLight);

  // ---- 5. Dynamic Wire & Resistor Containers ----
  const wireLayer = new THREE.Group();
  const resistorLayer = new THREE.Group();
  group.add(wireLayer);
  group.add(resistorLayer);

  const getWorldPos = (compId, pinName) => {
    const a = anchors.get(`${compId}:${pinName}`);
    if (!a) return null;
    a.obj.updateMatrixWorld(true);
    return a.obj.localToWorld(a.local.clone());
  };

  function rebuildWiresAndResistors(wires = [], resistors = []) {
    while (wireLayer.children.length) wireLayer.remove(wireLayer.children[0]);
    while (resistorLayer.children.length) resistorLayer.remove(resistorLayer.children[0]);

    // Build curved braided silicone jumper wires with black DuPont sleeves!
    wires.forEach((w, idx) => {
      const pa = getWorldPos(w.from[0], w.from[1]);
      const pb = getWorldPos(w.to[0], w.to[1]);
      if (!pa || !pb) return;
      const dist = pa.distanceTo(pb);
      const lift = Math.min(54, Math.max(18, dist * 0.28 + (idx % 3) * 6));
      const mid = pa.clone().add(pb).multiplyScalar(0.5);
      mid.z = Math.max(pa.z, pb.z) + lift;
      // Gentle artistic S-bow so wires never stack on top of each other
      const sideBow = ((idx % 2 === 0 ? 1 : -1) * (4 + (idx % 4) * 3));
      mid.y += sideBow;

      const curve = new THREE.CatmullRomCurve3([
        pa,
        pa.clone().add(new THREE.Vector3(0, 0, 11)),
        mid,
        pb.clone().add(new THREE.Vector3(0, 0, 11)),
        pb,
      ]);
      const tubeGeo = new THREE.TubeGeometry(curve, 36, 1.15, 10, false);
      const col = w.color || '#f27829';
      const wireMesh = makeCelMesh(tubeGeo, { color: col, rimStrength: 0.25 }, 0.42);
      wireLayer.add(wireMesh);

      // Black DuPont connector housings at both tips
      for (const tipPos of [pa, pb]) {
        const cap = makeCelMesh(new THREE.BoxGeometry(2.5, 2.5, 8.5), { color: 0x1e1f24 }, 0.35);
        cap.position.copy(tipPos).add(new THREE.Vector3(0, 0, 4.2));
        wireLayer.add(cap);
      }
    });

    // Build color-banded ceramic axial resistors!
    for (const r of resistors) {
      const pa = getWorldPos(r.between[0][0], r.between[0][1]);
      const pb = getWorldPos(r.between[1][0], r.between[1][1]);
      if (!pa || !pb) continue;
      const mid = pa.clone().add(pb).multiplyScalar(0.5).add(new THREE.Vector3(0, 0, 7.5));
      const curve = new THREE.CatmullRomCurve3([
        pa,
        pa.clone().add(new THREE.Vector3(0, 0, 7.5)),
        mid,
        pb.clone().add(new THREE.Vector3(0, 0, 7.5)),
        pb,
      ]);
      const lead = makeCelMesh(new THREE.TubeGeometry(curve, 24, 0.4, 8, false), { color: 0xc8ccd2 }, 0.2);
      resistorLayer.add(lead);

      const dir = pb.clone().sub(pa).setZ(0);
      const bodyGroup = new THREE.Group();
      bodyGroup.position.copy(mid);
      if (dir.length() > 0.1) {
        bodyGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      }
      const body = makeCelMesh(new THREE.CylinderGeometry(1.75, 1.75, 7.2, 14), { color: 0x5ca4d6 }, 0.35);
      bodyGroup.add(body);
      const bands = RESISTOR_BANDS[r.ohms] || ['brown', 'black', 'black', 'brown', 'brown'];
      bands.forEach((bName, bIdx) => {
        const ring = new THREE.Mesh(
          new THREE.CylinderGeometry(1.85, 1.85, 0.7, 14),
          new THREE.MeshBasicMaterial({ color: BAND_COLORS[bName] ?? 0x111111 })
        );
        // 5 bands: four close together, the tolerance band set apart at the far end
        ring.position.y = bIdx < 4 ? -2.7 + bIdx * 1.1 : 2.7;
        bodyGroup.add(ring);
      });
      resistorLayer.add(bodyGroup);
    }
  }

  return {
    group,
    anchors,
    pinMarkers,
    registerPin,
    getWorldPos,
    rebuildWiresAndResistors,
    setAct0LedVisible(visible) {
      ledGroup.visible = visible;
    },
    setAct0LedState(lit, fault = false) {
      if (fault) {
        ledDomeMat.emissive.setHex(0xff3b2f);
        ledDomeMat.emissiveIntensity = 0.85;
        ledGlowLight.color.setHex(0xff3b2f);
        ledGlowLight.intensity = 1.4;
      } else if (lit) {
        ledDomeMat.emissive.setHex(0xff4f9a);
        ledDomeMat.emissiveIntensity = 1.1;
        ledGlowLight.color.setHex(0xff5fa8);
        ledGlowLight.intensity = 1.8;
      } else {
        ledDomeMat.emissiveIntensity = 0.0;
        ledGlowLight.intensity = 0;
      }
    },
  };
}
