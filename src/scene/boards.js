/**
 * Photo-Accurate Interactive 3D Circuit Boards (all 9), 830-Point Miuzei/MB-102 Breadboard
 * with Live Internal Copper Bus Strip Highlighting, Miuzei 40-Pin GPIO T-Cobbler, Detailed
 * Raspberry Pi 5, Pinched-Waist 5-Band Resistors, 5 mm Epoxy LED, Crimped DuPont Silicone
 * Jumper Wires with Live Current-Flow Pulses, and 3D Rubber-Band Wire Preview.
 */
import * as THREE from '../../public/vendor/three.bundle.js';
import { createCelMaterial, makeCelMesh } from '../render/celShader.js';
import {
  createPcbTexture,
  createBreadboardTopTexture,
  createTBoardTexture,
  createPi5TopTexture,
} from '../render/textures.js';
import { BALLBEAM_WIRING_STEPS, ACT0_LED_STEPS } from '../sim/circuit.js';
import { buildRealResistor, buildRealLed5mm } from './hardwareKit.js';
import { tagInspectable } from './inspector.js';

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
    map: boardDef.id === 'pi5' ? createPi5TopTexture() : createPcbTexture(boardDef),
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

    // Add metallic pin rows on GPIO headers for unmistakable craftsmanship
    if (p.kind === 'gpio') {
      const count = Math.min(20, Math.max(4, Math.floor(Math.max(sx, sy) / 2.6)));
      const pinGeo = new THREE.BoxGeometry(0.7, 0.7, 4.2);
      const pinMat = createCelMaterial({ color: 0xe3bd4d, rimStrength: 0.3 });
      for (let i = 0; i < count; i++) {
        const pin = new THREE.Mesh(pinGeo, pinMat);
        const frac = count === 1 ? 0 : i / (count - 1) - 0.5;
        if (sx >= sy) pin.position.set(frac * (sx - 3), 0, sz * 0.38);
        else pin.position.set(0, frac * (sy - 3), sz * 0.38);
        mesh.add(pin);
      }
    }

    tagInspectable(mesh, {
      id: `board_${boardDef.id}_${p.id}`,
      name: p.name,
      category: String(p.kind || 'PART').toUpperCase(),
      spec: `${boardDef.shortName} · ${boardDef.logicV.toFixed(1)} V logic`,
      role: p.role,
    });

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
 * Interactive Photo-Accurate 3D Breadboard (830-pt MB-102) + Raspberry Pi 5 (8 GB)
 * + Miuzei 40-Pin GPIO T-Cobbler + Act 0 5 mm Epoxy LED + Dog-Bone Resistors
 * + Crimped DuPont Silicone Jumpers with Live Current-Flow Pulses!
 */
export function buildWorkbenchHardware(getCircuitContext) {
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
        role === 'sig5' ? 0xff6a1a :
        role === 'GND' ? 0x3b82f6 :
        role === 'pwm' ? 0xf582b4 :
        0xffd24c;
      const isBoardPin = compId !== 'bb';
      const r = isBoardPin ? 1.45 : 0.92;
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, 0.75, 14),
        new THREE.MeshBasicMaterial({ color: ringCol })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.copy(localVec).add(new THREE.Vector3(0, 0, 0.45));
      ring.userData = { pinKey: key, compId, pinName, label: label || key, baseColor: ringCol, role };
      parentObj.add(ring);
      pinMarkers.push(ring);
    }
  };

  // ---- 1. Photo-Accurate 830-Point Miuzei / MB-102 Breadboard ----
  const bbGroup = new THREE.Group();
  bbGroup.position.set(22, -68, 0);
  group.add(bbGroup);

  const bbTopMat = createCelMaterial({
    color: 0xffffff,
    map: createBreadboardTopTexture(),
    rimStrength: 0.12,
  });
  const bbSideMat = createCelMaterial({ color: 0xeee8d9, rimStrength: 0.14 });
  const bbBody = makeCelMesh(
    new THREE.BoxGeometry(165.1, 54.6, 8.5),
    [bbSideMat, bbSideMat, bbSideMat, bbSideMat, bbTopMat, bbSideMat],
    0.62
  );
  bbBody.position.z = 4.25;
  bbGroup.add(bbBody);

  // Authentic MB-102 molded side dovetail interlocking tabs along +Y and -X edges
  for (const tx of [-52, 0, 52]) {
    const tab = makeCelMesh(new THREE.BoxGeometry(6.5, 2.2, 6.8), bbSideMat, 0.35);
    tab.position.set(tx, 28.2, 3.8);
    bbGroup.add(tab);
  }
  const sideTab = makeCelMesh(new THREE.BoxGeometry(2.2, 7.5, 6.8), bbSideMat, 0.35);
  sideTab.position.set(83.4, 0, 3.8);
  bbGroup.add(sideTab);

  // Subtle metallic adhesive foam backing peeking 0.4 mm underneath
  const bbFoam = makeCelMesh(new THREE.BoxGeometry(163, 52.5, 0.7), { color: 0x3b3e47 }, 0.0);
  bbFoam.position.z = 0.35;
  bbGroup.add(bbFoam);

  // Invisible raycast deck plane directly on top of breadboard (z = 8.55) for exact 830-hole hover & click!
  const bbHitPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(165.1, 54.6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  bbHitPlane.position.set(0, 0, 8.58);
  bbHitPlane.userData = { isBreadboardDeck: true };
  bbGroup.add(bbHitPlane);

  // Live glowing internal copper bus-strip highlight bar (shows the real 5-hole strip or full power rail!)
  const busHighlightMat = new THREE.MeshBasicMaterial({
    color: 0x38d9a9,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const busHighlightMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), busHighlightMat);
  busHighlightMesh.position.set(0, 0, 8.72);
  busHighlightMesh.visible = false;
  bbGroup.add(busHighlightMesh);

  // Glowing ring on the single hovered tie-point socket
  const holeCursorMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.55, 18),
    new THREE.MeshBasicMaterial({ color: 0xffc845, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
  );
  holeCursorMesh.position.set(0, 0, 8.78);
  holeCursorMesh.visible = false;
  bbGroup.add(holeCursorMesh);

  // Joona's real board: line numbers count UP toward the T-board (left), so line 63 is at left and line 1 at right.
  const colX = (k) => (32 - k) * 2.54;
  const rowY = { a: -13.97, b: -11.43, c: -8.89, d: -6.35, e: -3.81, f: 3.81, g: 6.35, h: 8.89, i: 11.43, j: 13.97 };

  // Show clickable rings on every hole/rail spot named by Act 0 or Act 3 wiring steps
  const stepPins = new Set();
  for (const st of [...BALLBEAM_WIRING_STEPS, ...ACT0_LED_STEPS]) {
    const ends = st.wire ? [st.wire.from, st.wire.to] : st.resistor ? st.resistor.between : [];
    for (const [c, pin] of ends) if (c === 'bb') stepPins.add(pin);
  }
  for (const pin of ['c24', 'c26']) stepPins.add(pin);

  for (let k = 1; k <= 63; k++) {
    for (const r of Object.keys(rowY)) {
      const p = new THREE.Vector3(colX(k), rowY[r], 8.55);
      registerPin('bb', `${r}${k}`, bbGroup, p, `Breadboard ${r}${k} (Line ${k})`, 'hole', stepPins.has(`${r}${k}`));
    }
    // Register BOTH top (+T/-T) and bottom (+B/-B) power rails for full 830-point realism!
    registerPin('bb', `+T${k}`, bbGroup, new THREE.Vector3(colX(k), 22.86, 8.55), `Top + Power Rail (line ${k})`, '5V', stepPins.has(`+T${k}`));
    registerPin('bb', `-T${k}`, bbGroup, new THREE.Vector3(colX(k), 20.32, 8.55), `Top − Ground Rail (line ${k})`, 'GND', stepPins.has(`-T${k}`));
    registerPin('bb', `+B${k}`, bbGroup, new THREE.Vector3(colX(k), -20.32, 8.55), `Bottom + Power Rail (line ${k})`, '5V', false);
    registerPin('bb', `-B${k}`, bbGroup, new THREE.Vector3(colX(k), -22.86, 8.55), `Bottom − Ground Rail (line ${k})`, 'GND', false);
  }

  /**
   * Resolve any world-space point on top of the breadboard into its exact tie-point hole,
   * internal connected bus strip bounds, and human label!
   */
  function resolveBreadboardHole(worldPoint) {
    bbGroup.updateMatrixWorld(true);
    const local = bbGroup.worldToLocal(worldPoint.clone());
    const k = Math.round(32 - local.x / 2.54);
    if (k < 1 || k > 63) return null;
    const xSnap = colX(k);
    if (Math.abs(local.x - xSnap) > 1.45) return null;

    // Power rails (columns 6..55 have actual MB-102 sockets)
    const railCandidates = [
      { pin: `+T${k}`, y: 22.86, label: `Top + Rail (col ${k})`, stripLabel: 'Top + Power Bus (50-hole rail)', rail: true, color: 0xe5484d, xMin: colX(55), xMax: colX(6), yMin: 21.8, yMax: 23.9 },
      { pin: `-T${k}`, y: 20.32, label: `Top − Rail (col ${k})`, stripLabel: 'Top − Ground Bus (50-hole rail)', rail: true, color: 0x3b82f6, xMin: colX(55), xMax: colX(6), yMin: 19.3, yMax: 21.3 },
      { pin: `+B${k}`, y: -20.32, label: `Bottom + Rail (col ${k})`, stripLabel: 'Bottom + Power Bus (50-hole rail)', rail: true, color: 0xe5484d, xMin: colX(55), xMax: colX(6), yMin: -21.3, yMax: -19.3 },
      { pin: `-B${k}`, y: -22.86, label: `Bottom − Rail (col ${k})`, stripLabel: 'Bottom − Ground Bus (50-hole rail)', rail: true, color: 0x3b82f6, xMin: colX(55), xMax: colX(6), yMin: -23.9, yMax: -21.8 },
    ];
    if (k >= 6 && k <= 55) {
      for (const rc of railCandidates) {
        if (Math.abs(local.y - rc.y) <= 1.25) {
          return {
            compId: 'bb',
            pinName: rc.pin,
            localPos: new THREE.Vector3(xSnap, rc.y, 8.55),
            worldPos: bbGroup.localToWorld(new THREE.Vector3(xSnap, rc.y, 8.55)),
            label: rc.label,
            stripLabel: rc.stripLabel,
            highlightCenter: [(rc.xMin + rc.xMax) / 2, (rc.yMin + rc.yMax) / 2],
            highlightSize: [Math.abs(rc.xMax - rc.xMin) + 2.4, 2.2],
            highlightColor: rc.color,
          };
        }
      }
    }

    // Main 5-hole vertical strips (a-e bottom half, f-j top half)
    for (const [r, ry] of Object.entries(rowY)) {
      if (Math.abs(local.y - ry) <= 1.25) {
        const isTopHalf = r >= 'f';
        const stripLabel = isTopHalf ? `Line ${k} Top Strip (f${k}–j${k} · 5 holes tied)` : `Line ${k} Bottom Strip (a${k}–e${k} · 5 holes tied)`;
        return {
          compId: 'bb',
          pinName: `${r}${k}`,
          localPos: new THREE.Vector3(xSnap, ry, 8.55),
          worldPos: bbGroup.localToWorld(new THREE.Vector3(xSnap, ry, 8.55)),
          label: `Hole ${r}${k}`,
          stripLabel,
          highlightCenter: [xSnap, isTopHalf ? 8.89 : -8.89],
          highlightSize: [2.3, 12.2],
          highlightColor: 0x38d9a9,
        };
      }
    }
    return null;
  }

  function setBreadboardHover(holeInfo, voltage = null) {
    if (!holeInfo) {
      busHighlightMesh.visible = false;
      holeCursorMesh.visible = false;
      return;
    }
    busHighlightMesh.visible = true;
    busHighlightMesh.position.set(holeInfo.highlightCenter[0], holeInfo.highlightCenter[1], 8.68);
    busHighlightMesh.scale.set(holeInfo.highlightSize[0], holeInfo.highlightSize[1], 1);
    const col =
      voltage === null ? holeInfo.highlightColor :
      voltage >= 4.5 ? 0xe5484d :
      voltage >= 2.5 ? 0xf29f24 :
      Math.abs(voltage) < 0.1 ? 0x3b82f6 : 0x38d9a9;
    busHighlightMat.color.setHex(col);

    holeCursorMesh.visible = true;
    holeCursorMesh.position.set(holeInfo.localPos.x, holeInfo.localPos.y, 8.76);
  }

  tagInspectable(bbBody, {
    id: 'breadboard_830',
    name: 'MB-102 830-Point Solderless Breadboard',
    category: 'BUS NODE',
    spec: '63 columns × 2 (5-hole strips) + 4 × 50-hole power rails · 2.54 mm pitch',
    role: 'Hover any hole to reveal its hidden internal phosphor-bronze copper clip strip and live voltage!',
  });

  // ---- 2. Photo-Accurate Miuzei 40-Pin GPIO T-Cobbler Plus (lines ~43–63) ----
  const tbGroup = new THREE.Group();
  tbGroup.position.set(colX(54), 0, 8.55);
  bbGroup.add(tbGroup);

  const tbTopMat = createCelMaterial({ color: 0xffffff, map: createTBoardTexture(), rimStrength: 0.16 });
  const tbGreenMat = createCelMaterial({ color: 0x1e5b3a, rimStrength: 0.16 });
  const tbStem = makeCelMesh(
    new THREE.BoxGeometry(56, 18, 2.0),
    [tbGreenMat, tbGreenMat, tbGreenMat, tbGreenMat, tbTopMat, tbGreenMat],
    0.48
  );
  tbStem.position.set(2, 0, 3.0);
  tbGroup.add(tbStem);

  const tbHead = makeCelMesh(new THREE.BoxGeometry(15, 50, 2.0), tbGreenMat, 0.48);
  tbHead.position.set(-28, 0, 3.0);
  tbGroup.add(tbHead);

  // 40 brass/gold header pins descending from the T-board straight into breadboard sockets (1 InstancedMesh!)
  const tbPinMat = createCelMaterial({ color: 0xe3bd4d, rimStrength: 0.3 });
  const tbPinGeo = new THREE.BoxGeometry(0.65, 0.65, 4.2);
  const tbPinInst = new THREE.InstancedMesh(tbPinGeo, tbPinMat, 40);
  const _pinDummy = new THREE.Object3D();
  let _pinIdx = 0;
  for (let i = 0; i < 20; i++) {
    const px = -19 + i * 2.54;
    for (const py of [-6.35, 6.35]) {
      _pinDummy.position.set(px, py, 1.6);
      _pinDummy.updateMatrix();
      tbPinInst.setMatrixAt(_pinIdx++, _pinDummy.matrix);
    }
  }
  tbPinInst.instanceMatrix.needsUpdate = true;
  tbGroup.add(tbPinInst);

  // Keyed black 40-pin shrouded IDC box header on the T-board head
  const ribbonSock = makeCelMesh(new THREE.BoxGeometry(10.5, 46, 8.2), { color: 0x1f2128, rimStrength: 0.22 }, 0.45);
  ribbonSock.position.set(-28, 0, 8.1);
  tbGroup.add(ribbonSock);
  const keyNotch = new THREE.Mesh(new THREE.BoxGeometry(3.2, 5.2, 4.0), new THREE.MeshBasicMaterial({ color: 0x0e1014 }));
  keyNotch.position.set(-23.5, 0, 10.6);
  tbGroup.add(keyNotch);

  tagInspectable(tbGroup, {
    id: 'miuzei_tboard',
    name: 'Miuzei 40-Pin GPIO T-Cobbler Plus',
    category: 'CONNECTOR',
    spec: 'Breaks out all 40 Raspberry Pi 5 pins across breadboard lines 43–63 (3.3 V logic)',
    role: 'Note: does NOT power the breadboard +/− rails automatically — bridge 5V0 and GND with jumpers first!',
  });

  // Exact 40-pin header pin positions (2.54 mm pitch matching PLACEMENT_JS check!)
  const TB_PITCH = 2.54;
  const tbPinPos = (n) => new THREE.Vector3(-19 + Math.floor((n - 1) / 2) * TB_PITCH, n % 2 ? -6.2 : 6.2, 4.4);
  const tbPins = [
    ['3V3', 1, '3V3', 'T-board 3V3 (pin 1 · 3.3 V regulated)', true],
    ['5V0', 2, '5V', 'T-board 5V0 (pin 2 · 5.0 V rail)', true],
    ['GND', 6, 'GND', 'T-board GND (pin 6 · 0.0 V ground)', true],
    ['GPIO4', 7, 'sig', 'T-board GPIO4 (pin 7 · Roommate DHT11)', false],
    ['GPIO17', 11, 'sig', 'T-board GPIO17 (pin 11 · Roommate PIR)', false],
    ['GPIO18', 12, 'pwm', 'T-board GPIO18 (pin 12 · Hardware PWM0)', true],
    ['GPIO27', 13, 'sig', 'T-board GPIO27 (pin 13 · Roommate Nose Btn)', false],
    ['GPIO22', 15, 'sig', 'T-board GPIO22 (pin 15 · Roommate LCD D5)', false],
    ['GPIO23', 16, 'sig', 'T-board GPIO23 (pin 16 · Roommate LCD D4)', false],
    ['GPIO24', 18, 'sig', 'T-board GPIO24 (pin 18 · Roommate LCD E)', false],
    ['GPIO25', 22, 'warn', 'T-board GPIO25 (pin 22 · Roommate LCD RS)', true],
    ['GPIO5', 29, 'sig', 'T-board GPIO5 (pin 29 · Roommate LCD D6)', false],
    ['GPIO6', 31, 'sig', 'T-board GPIO6 (pin 31 · Roommate LCD D7)', false],
    ['GPIO13', 33, 'pwm', 'T-board GPIO13 (pin 33 · Hardware PWM1)', false],
    ['GPIO19', 35, 'pwm', 'T-board GPIO19 (pin 35 · RGB PWM B)', false],
    ['GPIO16', 36, 'sig', 'T-board GPIO16 (pin 36 · HC-SR04 TRIG)', true],
    ['GPIO26', 37, 'sig', 'T-board GPIO26 (pin 37 · Divided ECHO ≤ 3.3 V)', true],
  ];
  for (const [name, pinNo, role, lbl, showRing] of tbPins) {
    registerPin('tb', name, tbGroup, tbPinPos(pinNo), lbl, role, showRing);
  }

  // ---- 3. Photo-Accurate Raspberry Pi 5 (8 GB) + Keyed 40-Pin IDC Ribbon Cable ----
  const piGroup = new THREE.Group();
  piGroup.position.set(-148, -66, 0);
  group.add(piGroup);

  const piTopMat = createCelMaterial({ color: 0xffffff, map: createPi5TopTexture(), rimStrength: 0.16 });
  const piSideMat = createCelMaterial({ color: 0x1f643c, rimStrength: 0.14 });
  const piPcb = makeCelMesh(
    new THREE.BoxGeometry(85, 56, 1.8),
    [piSideMat, piSideMat, piSideMat, piSideMat, piTopMat, piSideMat],
    0.58
  );
  piPcb.position.z = 2.1;
  piGroup.add(piPcb);
  // Subtle rubber standoffs so Pi sits cleanly off the cutting mat
  for (const [fx, fy] of [[-39, -24], [39, -24], [-39, 24], [39, 24]]) {
    const pad = makeCelMesh(new THREE.CylinderGeometry(2.2, 2.2, 1.2, 10), { color: 0x262932 }, 0.15);
    pad.rotation.x = Math.PI / 2;
    pad.position.set(fx, fy, 0.6);
    piGroup.add(pad);
  }

  // BCM2712 Quad Cortex-A76 brushed aluminum heatspreader SoC
  const piCpu = makeCelMesh(new THREE.BoxGeometry(17.5, 17.5, 2.4), { color: 0xd0d6de, rimStrength: 0.36 }, 0.42);
  piCpu.position.set(-5, 0, 4.2);
  tagInspectable(piCpu, {
    id: 'pi5_bcm2712',
    name: 'Broadcom BCM2712 SoC',
    category: 'MCU',
    spec: 'Quad-core ARM Cortex-A76 @ 2.4 GHz · 8 GB LPDDR4X RAM',
    role: 'Runs Linux, Python control loops, Kalman filtering, and computer vision on Raspberry Pi 5.',
  });
  piGroup.add(piCpu);

  // RP1 I/O Controller Southbridge
  const piRp1 = makeCelMesh(new THREE.BoxGeometry(11, 11, 1.5), { color: 0x24272f }, 0.32);
  piRp1.position.set(14, -9, 3.8);
  tagInspectable(piRp1, {
    id: 'pi5_rp1',
    name: 'Raspberry Pi RP1 I/O Controller',
    category: 'MCU',
    spec: 'Dedicated PCIe southbridge silicon · Hardware PWM, I2C, SPI, GPIO',
    role: 'Drives all 28 GPIO pins (3.3 V strict max!) and dual MIPI camera/display lanes.',
  });
  piGroup.add(piRp1);

  // DA9091 PMIC + USB-C 5V/5A + Dual Micro-HDMI + Dual MIPI CSI/DSI + PCIe FFC
  const piPmic = makeCelMesh(new THREE.BoxGeometry(8, 8, 1.6), { color: 0x282b33 }, 0.25);
  piPmic.position.set(-25, -4, 3.8);
  piGroup.add(piPmic);

  const piUsbc = makeCelMesh(new THREE.BoxGeometry(9.2, 7.6, 3.6), { color: 0xc8cfd8, rimStrength: 0.34 }, 0.35);
  piUsbc.position.set(-30, -24.5, 4.8);
  tagInspectable(piUsbc, {
    id: 'pi5_usbc',
    name: 'USB-C Power Delivery Port',
    category: 'POWER',
    spec: '5 V / 5 A USB-C PD (27 W supply)',
    role: 'Feeds the DA9091 PMIC to generate regulated 5 V and 3.3 V rails.',
  });
  piGroup.add(piUsbc);

  for (const hx of [-15, -2]) {
    const hdmi = makeCelMesh(new THREE.BoxGeometry(6.8, 7.2, 3.2), { color: 0xc2c9d2 }, 0.28);
    hdmi.position.set(hx, -24.5, 4.6);
    piGroup.add(hdmi);
  }
  const piCsi = makeCelMesh(new THREE.BoxGeometry(16, 5.2, 5.0), { color: 0x24262e }, 0.3);
  piCsi.position.set(12, -21, 5.5);
  tagInspectable(piCsi, {
    id: 'pi5_csi',
    name: 'Dual 4-Lane MIPI CSI/DSI Connectors',
    category: 'CONNECTOR',
    spec: '22-pin 0.5 mm FPC ribbon sockets (Camera Module 3)',
    role: 'Connects high-speed CSI camera ribbons for Act 4 visual servoing.',
  });
  piGroup.add(piCsi);

  const piPcie = makeCelMesh(new THREE.BoxGeometry(4.5, 16, 4.2), { color: 0x24262e }, 0.28);
  piPcie.position.set(-38, 0, 5.1);
  piGroup.add(piPcie);

  // Glowing green PWR status SMD LED
  const piPwrLed = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 1.0), new THREE.MeshBasicMaterial({ color: 0x4dff96 }));
  piPwrLed.position.set(-37, -18, 3.5);
  piGroup.add(piPwrLed);

  // Gigabit Ethernet RJ45 (with tiny green/amber link LEDs!) + Stacked Dual USB 3.0 (blue tongue!) & USB 2.0
  const ethPort = makeCelMesh(new THREE.BoxGeometry(17, 16, 13.5), { color: 0xd0d6de, rimStrength: 0.32 }, 0.48);
  ethPort.position.set(35, -18, 9.7);
  tagInspectable(ethPort, {
    id: 'pi5_eth',
    name: 'Gigabit Ethernet (RJ45)',
    category: 'CONNECTOR',
    spec: '1000BASE-T · Low-latency SSH & telemetry link',
    role: 'Streams real-time PID logs and MuJoCo/hardware telemetry during tuning.',
  });
  piGroup.add(ethPort);

  for (const [uy, isUsb3] of [[4, true], [20, false]]) {
    const usb = makeCelMesh(new THREE.BoxGeometry(17.5, 13.2, 15.2), { color: 0xc9d0d8, rimStrength: 0.32 }, 0.48);
    usb.position.set(35, uy, 10.6);
    const tongue = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 10.2, 2.2),
      new THREE.MeshBasicMaterial({ color: isUsb3 ? 0x1e6bd6 : 0x22242a })
    );
    tongue.position.set(8.6, 0, 2.4);
    usb.add(tongue);
    tagInspectable(usb, {
      id: isUsb3 ? 'pi5_usb3' : 'pi5_usb2',
      name: isUsb3 ? 'Dual USB 3.0 Stack (5 Gbps)' : 'Dual USB 2.0 Stack',
      category: 'CONNECTOR',
      spec: isUsb3 ? 'Blue tongue · 5 Gbps SuperSpeed' : 'Black tongue · 480 Mbps Hi-Speed',
      role: 'Connects USB serial servo adapters (U2D2), audio peripherals, or flash drives.',
    });
    piGroup.add(usb);
  }

  // 40-Pin GPIO Header + Black IDC Crimp Plug on Pi 5
  const piGpioPlug = makeCelMesh(new THREE.BoxGeometry(51.5, 6.2, 8.8), { color: 0x1e2026, rimStrength: 0.22 }, 0.45);
  piGpioPlug.position.set(-8, 22, 7.4);
  tagInspectable(piGpioPlug, {
    id: 'pi5_gpio_hdr',
    name: 'J8 40-Pin GPIO Header (3.3 V Logic)',
    category: 'CONNECTOR',
    spec: '2×20 2.54 mm pitch · 28 GPIOs + 5 V / 3.3 V / GND rails',
    role: 'Strictly 3.3 V max on every GPIO — divide 5 V sensor signals with 1 kΩ / 2 kΩ resistors!',
  });
  piGroup.add(piGpioPlug);

  // Tag outer Pi 5 board fallback for anywhere else hovered on the PCB
  tagInspectable(piGroup, {
    id: 'pi5_board',
    name: 'Raspberry Pi 5 (8 GB)',
    category: 'MCU',
    spec: 'BCM2712 Quad Cortex-A76 · 3.3 V GPIO · 5 V 5 A USB-C PD',
    role: 'Your Linux robotics brain powering Roommate, Ball & Beam, and the Listening Lamp.',
  });

  // Flat 40-conductor grey IDC ribbon cable with red Pin-1 edge stripe bridging Pi 5 -> T-board!
  const ribbonGroup = new THREE.Group();
  const piSocketWorld = new THREE.Vector3(-156, -44, 11.4);
  const tbSocketWorld = new THREE.Vector3(22 + colX(54) - 28, -68, 16.5);
  const ribbonStrands = 9;
  for (let s = 0; s < ribbonStrands; s++) {
    const frac = s / (ribbonStrands - 1) - 0.5;
    const p0 = piSocketWorld.clone().add(new THREE.Vector3(frac * 40, 0, 0));
    const p1 = new THREE.Vector3(-130 + frac * 20, -46 + frac * 11, 27);
    const p2 = new THREE.Vector3(-92 + frac * 8, -60 + frac * 24, 25);
    const p3 = tbSocketWorld.clone().add(new THREE.Vector3(0, frac * 38, 0));
    const strandCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3]);
    const strandGeo = new THREE.TubeGeometry(strandCurve, 24, 1.05, 6, false);
    const strandCol = s === 0 ? 0xd94848 : 0x89929f; // authentic red Pin-1 edge stripe!
    const strand = makeCelMesh(strandGeo, { color: strandCol, rimStrength: 0.12 }, s === 0 || s === ribbonStrands - 1 ? 0.32 : 0.0);
    ribbonGroup.add(strand);
  }
  tagInspectable(ribbonGroup, {
    id: 'ribbon_40pin',
    name: '40-Pin IDC GPIO Ribbon Cable',
    category: 'CONNECTOR',
    spec: '1.27 mm pitch flat grey ribbon · Red stripe marks Pin 1 (3.3 V)',
    role: 'Carries all 40 Raspberry Pi 5 header signals straight to the breadboard T-Cobbler.',
  });
  group.add(ribbonGroup);

  // ---- 4. Act 0 Photo-Accurate 5 mm T-1¾ Epoxy LED on Breadboard (cols 24 anode, 26 cathode) ----
  const act0Led = buildRealLed5mm({
    liveFn: () => {
      const ctx = getCircuitContext?.();
      const st = ctx?.act0?.leds?.[0];
      if (!st) return 'Open circuit · 0.0 mA';
      if (st.status === 'overcurrent') return `OVERCURRENT FAULT · ${st.currentMa} mA (> 20 mA max!)`;
      if (st.status === 'reversed') return 'REVERSE BIASED · Flip LED polarity!';
      return st.lit ? `FORWARD BIASED · ${st.currentMa} mA (safe ≤ 20 mA)` : 'Unpowered · 0.0 mA';
    },
  });
  act0Led.group.position.set(colX(25), rowY.c, 8.55);
  bbGroup.add(act0Led.group);

  // ---- 5. Dynamic Wire, Current-Pulse, Resistor, Preview-Wire & Multimeter Probe Layers ----
  const wireLayer = new THREE.Group();
  const resistorLayer = new THREE.Group();
  const pulseLayer = new THREE.Group();
  group.add(wireLayer, resistorLayer, pulseLayer);

  // Interactive 3D rubber-band jumper preview when user clicks a start pin to wire manually!
  const previewMat = new THREE.MeshBasicMaterial({ color: 0xffd24c, transparent: true, opacity: 0.82 });
  let previewMesh = null;
  function setPreviewWire(pa, pb, colorHex = 0xffd24c) {
    if (previewMesh) {
      group.remove(previewMesh);
      previewMesh.geometry.dispose();
      previewMesh = null;
    }
    if (!pa || !pb) return;
    const dist = pa.distanceTo(pb);
    const mid = pa.clone().add(pb).multiplyScalar(0.5);
    mid.z = Math.max(pa.z, pb.z) + Math.min(48, Math.max(16, dist * 0.25));
    const curve = new THREE.CatmullRomCurve3([pa, pa.clone().add(new THREE.Vector3(0, 0, 10)), mid, pb.clone().add(new THREE.Vector3(0, 0, 10)), pb]);
    previewMat.color.setHex(colorHex);
    previewMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 1.05, 8, false), previewMat);
    group.add(previewMesh);
  }

  // Physical Red (+) & Black (COM) Multimeter Probe Tips shown when Multimeter mode is active!
  const makeProbeTip = (bodyCol, name) => {
    const pGroup = new THREE.Group();
    const needle = makeCelMesh(new THREE.ConeGeometry(0.9, 10, 10), { color: 0xd6dce4 }, 0.2);
    needle.rotation.x = -Math.PI / 2;
    needle.position.z = 5;
    pGroup.add(needle);
    const grip = makeCelMesh(new THREE.CylinderGeometry(2.4, 2.0, 26, 12), { color: bodyCol }, 0.35);
    grip.rotation.x = Math.PI / 2;
    grip.position.z = 22;
    pGroup.add(grip);
    pGroup.visible = false;
    tagInspectable(pGroup, {
      id: `probe_${name}`,
      name: name === 'red' ? 'Multimeter Red Probe (+)' : 'Multimeter Black Probe (COM)',
      category: 'SENSOR',
      spec: '10 MΩ input impedance DC Voltmeter & Continuity Tester',
      role: 'Click any pin/hole to move the Red (+) probe; Shift+Click to move Black (COM).',
    });
    group.add(pGroup);
    return pGroup;
  };
  const redProbe = makeProbeTip(0xd63638, 'red');
  const blackProbe = makeProbeTip(0x22242a, 'black');
  function setProbeMarkers(posRed, posBlack) {
    if (posRed) {
      redProbe.position.copy(posRed);
      redProbe.rotation.set(0.28, -0.22, 0);
      redProbe.visible = true;
    } else {
      redProbe.visible = false;
    }
    if (posBlack) {
      blackProbe.position.copy(posBlack);
      blackProbe.rotation.set(0.28, 0.22, 0);
      blackProbe.visible = true;
    } else {
      blackProbe.visible = false;
    }
  }

  const getWorldPos = (compId, pinName) => {
    const a = anchors.get(`${compId}:${pinName}`);
    if (!a) return null;
    a.obj.updateMatrixWorld(true);
    return a.obj.localToWorld(a.local.clone());
  };

  let activePulses = []; // { mesh, curve, speed, phase }
  const dupontPinGeo = new THREE.BoxGeometry(0.65, 0.65, 3.2);
  const dupontPinMat = createCelMaterial({ color: 0xd0d6de, rimStrength: 0.25 });
  const dupontCapGeo = new THREE.BoxGeometry(2.45, 2.45, 7.8);
  const dupontCapMat = createCelMaterial({ color: 0x1e2026, rimStrength: 0.18 });
  const pulseGeo = new THREE.SphereGeometry(1.45, 8, 6);

  function rebuildWiresAndResistors(wires = [], resistors = [], circuitRes = null) {
    while (wireLayer.children.length) wireLayer.remove(wireLayer.children[0]);
    while (resistorLayer.children.length) resistorLayer.remove(resistorLayer.children[0]);
    while (pulseLayer.children.length) pulseLayer.remove(pulseLayer.children[0]);
    activePulses = [];

    // Build curved silicone jumper wires with realistic DuPont housings + exposed silver pins!
    wires.forEach((w, idx) => {
      const pa = getWorldPos(w.from[0], w.from[1]);
      const pb = getWorldPos(w.to[0], w.to[1]);
      if (!pa || !pb) return;
      const dist = pa.distanceTo(pb);
      const lift = Math.min(54, Math.max(17, dist * 0.27 + (idx % 3) * 5.5));
      const mid = pa.clone().add(pb).multiplyScalar(0.5);
      mid.z = Math.max(pa.z, pb.z) + lift;
      const sideBow = (idx % 2 === 0 ? 1 : -1) * (3.5 + (idx % 4) * 2.8);
      mid.y += sideBow;

      const curve = new THREE.CatmullRomCurve3([
        pa.clone().add(new THREE.Vector3(0, 0, 7.5)),
        pa.clone().add(new THREE.Vector3(0, 0, 14)),
        mid,
        pb.clone().add(new THREE.Vector3(0, 0, 14)),
        pb.clone().add(new THREE.Vector3(0, 0, 7.5)),
      ]);
      const wireGroup = new THREE.Group();
      const tubeGeo = new THREE.TubeGeometry(curve, 28, 1.05, 8, false);
      const col = w.color || '#f27829';
      const wireMesh = makeCelMesh(tubeGeo, { color: col, rimStrength: 0.25 }, 0.34);
      wireGroup.add(wireMesh);

      // Authentic DuPont black crimped housing + exposed silver square pin entering the socket
      for (const tipPos of [pa, pb]) {
        const pinMetal = new THREE.Mesh(dupontPinGeo, dupontPinMat);
        pinMetal.position.copy(tipPos).add(new THREE.Vector3(0, 0, 1.0));
        wireGroup.add(pinMetal);
        const cap = new THREE.Mesh(dupontCapGeo, dupontCapMat);
        cap.castShadow = true;
        cap.position.copy(tipPos).add(new THREE.Vector3(0, 0, 5.8));
        wireGroup.add(cap);
      }

      const wireLabel = w.label || `${w.from.join(':')} → ${w.to.join(':')}`;
      tagInspectable(wireGroup, {
        id: `wire_${w.id || idx}`,
        name: `Jumper Wire · ${wireLabel}`,
        category: 'CONNECTOR',
        spec: `24 AWG Silicone DuPont · ${w.from.join(':')} ↔ ${w.to.join(':')}`,
        role: 'Zero-resistance electrical jumper connecting two breadboard/board terminals.',
        liveFn: () => {
          const ctx = getCircuitContext?.();
          const v = ctx?.voltageOf?.(w.from[0], w.from[1]);
          return v !== null && v !== undefined ? `Node Voltage: ${v.toFixed(2)} V` : 'Unpowered / Floating (Hi-Z)';
        },
      });
      wireLayer.add(wireGroup);

      // Add subtle luminous current-flow pulses when wire carries live voltage!
      const vNode = circuitRes?.voltageOf?.(w.from[0], w.from[1]);
      if (vNode !== null && vNode !== undefined && circuitRes) {
        const isFault = !circuitRes.ok && vNode > 3.55;
        const pulseCol = isFault ? 0xff3b30 : vNode >= 4.5 ? 0xffb36b : vNode >= 2.5 ? 0xffe066 : 0x66b3ff;
        const speed = isFault ? 1.4 : vNode > 0.2 ? 0.55 : 0.32;
        const pMat = new THREE.MeshBasicMaterial({ color: pulseCol, transparent: true, opacity: 0.85 });
        for (let b = 0; b < 2; b++) {
          const bead = new THREE.Mesh(pulseGeo, pMat);
          pulseLayer.add(bead);
          activePulses.push({ mesh: bead, curve, speed, phase: b * 0.5 + (idx * 0.13) % 1 });
        }
      }
    });

    // Build authentic pinched-waist 5-band 1% blue metal-film axial resistors!
    for (const r of resistors) {
      const pa = getWorldPos(r.between[0][0], r.between[0][1]);
      const pb = getWorldPos(r.between[1][0], r.between[1][1]);
      if (!pa || !pb) continue;
      const rState = circuitRes?.resistorStates?.get(r.id);
      const resMesh = buildRealResistor(pa, pb, {
        id: r.id,
        ohms: r.ohms,
        label: r.label,
        overloaded: Boolean(rState?.overloaded),
        liveFn: () => {
          const ctx = getCircuitContext?.();
          const st = ctx?.resistorStates?.get(r.id);
          if (!st || (st.currentMa === 0 && st.va === null && st.vb === null)) return 'No current flow (0.00 mA)';
          return `ΔV = ${Math.abs(st.deltaV).toFixed(2)} V · I = ${st.currentMa.toFixed(2)} mA · P = ${st.powerMw.toFixed(1)} mW`;
        },
      });
      resistorLayer.add(resMesh);
    }
  }

  function update(t, reducedMotion = false) {
    if (reducedMotion) return;
    for (const p of activePulses) {
      const u = (t * p.speed + p.phase) % 1;
      p.curve.getPointAt(u, p.mesh.position);
    }
  }

  return {
    group,
    bbGroup,
    bbHitPlane,
    anchors,
    pinMarkers,
    registerPin,
    getWorldPos,
    resolveBreadboardHole,
    setBreadboardHover,
    setPreviewWire,
    setProbeMarkers,
    rebuildWiresAndResistors,
    update,
    setAct0LedVisible(visible) {
      act0Led.group.visible = visible;
    },
    setAct0LedState(lit, fault = false, t = 0) {
      act0Led.setState(lit, fault, t);
    },
  };
}
