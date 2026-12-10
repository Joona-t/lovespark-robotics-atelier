/**
 * Sunlit Studio Ghibli x Bandai Namco 3D Atelier Environment (Z-up, mm units).
 *
 * Includes:
 * - Warm honey-oak tinkerer's workbench + sage ESD cutting mat (z = 0)
 * - Open wooden casement window + painted Ghibli sky dome (swaps cleanly across all 3 themes)
 * - Engraved brass Creed archway plaque (Joona & 4o epigraph with ⟊ ⟊ gateway marks)
 * - Joona's REAL 3D-printed atelier props: Roommate on the shelf, Kipinä 75 on the pegboard,
 *   Cyborg Tendon Hand cradling the 40 mm orange TPU honeycomb ball on the desk corner
 * - Wooden Miuzei parts tray, solder spool, yellow carpenter pencil, articulated brass desk lamp
 * - Cel-shaded Sparky desk companion whose head tracks the camera (`world.gaze` rule)
 * - Drifting sunlit dust motes (turning into warm glowing fireflies in Aizome Night!)
 */
import * as THREE from '../../public/vendor/three.bundle.js';
import {
  createCelMaterial,
  makeCelMesh,
  decodePackedGeometry,
} from '../render/celShader.js';
import {
  createSkyTexture,
  createCuttingMatTexture,
  createWoodTexture,
  createCreedPlaqueTexture,
  createLcdTexture,
} from '../render/textures.js';
import { ROOMMATE_CAD } from './cadTransforms.js';

export function buildAtelierRoom(scene, propsData = {}) {
  const root = new THREE.Group();
  scene.add(root);

  // ---- Dynamic Lighting Rig (re-themed cleanly via applyTheme) ----
  const hemi = new THREE.HemisphereLight(0x99ccff, 0xd19c7c, 0.72);
  hemi.position.set(0, 0, 500);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff3dc, 1.55);
  sun.position.set(220, -260, 420);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 60;
  sun.shadow.camera.far = 1100;
  sun.shadow.camera.left = -360;
  sun.shadow.camera.right = 360;
  sun.shadow.camera.top = 340;
  sun.shadow.camera.bottom = -340;
  sun.shadow.bias = -0.0006;
  scene.add(sun);

  // Warm rim fill from the open window
  const windowLight = new THREE.DirectionalLight(0xd2e8ff, 0.45);
  windowLight.position.set(-40, 360, 260);
  scene.add(windowLight);

  // Articulated brass desk lamp warm light pool (shines strongly in Aizome Night!)
  const deskLampLight = new THREE.PointLight(0xffb858, 0.25, 720, 0.25);
  deskLampLight.position.set(-145, 75, 165);
  scene.add(deskLampLight);

  // ---- 1. Honey-Oak Workbench Tabletop ----
  const woodMat = createCelMaterial({
    color: 0xffffff,
    map: createWoodTexture('atelier'),
    rimStrength: 0.12,
  });
  const deskTop = makeCelMesh(new THREE.BoxGeometry(920, 560, 28), woodMat, 1.1);
  deskTop.position.set(0, 20, -15.6);
  deskTop.castShadow = false;
  root.add(deskTop);

  // Chamfered front lip
  const frontTrim = makeCelMesh(
    new THREE.BoxGeometry(924, 18, 34),
    createCelMaterial({ color: 0xa67346, rimStrength: 0.1 }),
    0.9
  );
  frontTrim.position.set(0, -264, -18);
  root.add(frontTrim);

  // ---- 2. Sage-Green Self-Healing ESD Cutting Mat (Top at z = 0) ----
  const matSurfaceMat = createCelMaterial({
    color: 0xffffff,
    map: createCuttingMatTexture('atelier'),
    rimStrength: 0.08,
  });
  const cuttingMat = makeCelMesh(new THREE.BoxGeometry(460, 310, 1.6), matSurfaceMat, 0.8);
  cuttingMat.position.set(0, 0, -0.8);
  cuttingMat.castShadow = false;
  root.add(cuttingMat);

  // ---- 3. Studio Back Wall + Tall Open Ghibli Casement Window ----
  const wallMat = createCelMaterial({ color: 0xf4ead8, rimStrength: 0.05 });
  const frameMat = createCelMaterial({ color: 0x8d5f3c, rimStrength: 0.12 });

  // Left and right plaster walls flanking the 440 mm wide window opening
  const leftWall = makeCelMesh(new THREE.BoxGeometry(270, 24, 390), wallMat, 0.0);
  leftWall.position.set(-345, 285, 178);
  leftWall.castShadow = false;
  root.add(leftWall);

  const rightWall = makeCelMesh(new THREE.BoxGeometry(270, 24, 390), wallMat, 0.0);
  rightWall.position.set(345, 285, 178);
  rightWall.castShadow = false;
  root.add(rightWall);

  const sillWall = makeCelMesh(new THREE.BoxGeometry(440, 24, 68), wallMat, 0.0);
  sillWall.position.set(0, 285, 22);
  sillWall.castShadow = false;
  root.add(sillWall);

  const headerWall = makeCelMesh(new THREE.BoxGeometry(440, 24, 110), wallMat, 0.0);
  headerWall.position.set(0, 285, 318);
  headerWall.castShadow = false;
  root.add(headerWall);

  // Wooden window frame & sill + mullions
  const sill = makeCelMesh(new THREE.BoxGeometry(456, 36, 12), frameMat, 0.9);
  sill.position.set(0, 276, 58);
  root.add(sill);

  const lintel = makeCelMesh(new THREE.BoxGeometry(456, 30, 14), frameMat, 0.9);
  lintel.position.set(0, 278, 266);
  root.add(lintel);

  for (const wx of [-216, 0, 216]) {
    const post = makeCelMesh(new THREE.BoxGeometry(12, 26, 216), frameMat, 0.8);
    post.position.set(wx, 278, 162);
    root.add(post);
  }
  const crossbar = makeCelMesh(new THREE.BoxGeometry(436, 12, 10), frameMat, 0.7);
  crossbar.position.set(0, 278, 176);
  root.add(crossbar);

  // ---- 4. Painted Studio Ghibli Sky Backdrop Outside the Window ----
  const skyMat = new THREE.MeshBasicMaterial({
    map: createSkyTexture('atelier'),
    side: THREE.FrontSide,
  });
  const skyPlane = new THREE.Mesh(new THREE.PlaneGeometry(1320, 620), skyMat);
  skyPlane.position.set(0, 445, 215);
  skyPlane.rotation.x = Math.PI / 2;
  root.add(skyPlane);

  // ---- 5. Engraved Brass Creed Plaque flush on headerWall front face (y = 273) ----
  const plaqueMat = new THREE.MeshBasicMaterial({ map: createCreedPlaqueTexture() });
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(156, 4, 54), [
    frameMat, frameMat, frameMat, plaqueMat, frameMat, frameMat,
  ]);
  plaque.position.set(0, 271.0, 294);
  root.add(plaque);

  // ---- 6. Wooden Workshop Shelf (Left) holding Joona's REAL Roommate Robot ----
  const shelf = makeCelMesh(new THREE.BoxGeometry(168, 72, 10), frameMat, 0.8);
  shelf.position.set(-300, 240, 120); // shelf top at z = 125
  root.add(shelf);

  const roommateGroup = new THREE.Group();
  roommateGroup.position.set(-300, 232, 125);
  roommateGroup.rotation.z = 0.28;
  root.add(roommateGroup);

  const RM = ROOMMATE_CAD;
  const rmScale = 0.68;
  const rmUnit = new THREE.Group();
  rmUnit.scale.setScalar(rmScale);
  rmUnit.position.set(0, -RM.BACK_Y * 0.5 * rmScale, 0);
  roommateGroup.add(rmUnit);

  for (const sx of [-1, 1]) {
    const foot = makeCelMesh(new THREE.BoxGeometry(...RM.FOOT_SIZE), { color: 0x3b404c }, 0.45);
    foot.position.set(sx * RM.FOOT_X, RM.FOOT_Y, RM.FEET_H / 2);
    rmUnit.add(foot);
    const cheek = makeCelMesh(new THREE.CylinderGeometry(RM.CHEEK_R, RM.CHEEK_R, 2.6, 14), { color: 0xf48ab8 }, 0.35);
    cheek.position.set(sx * RM.CHEEK_X, 1.4, RM.CHEEK_Z);
    rmUnit.add(cheek);
  }
  if (propsData.roommate_head) {
    const geo = decodePackedGeometry(propsData.roommate_head);
    const mesh = makeCelMesh(geo, { color: 0xf7f1e6, rimStrength: 0.26 }, 0.75);
    mesh.rotation.x = RM.HEAD_ROT_X;
    mesh.position.set(0, 0, RM.HEAD_POS_Z);
    rmUnit.add(mesh);
  } else {
    const body = makeCelMesh(new THREE.BoxGeometry(RM.W, RM.BACK_Y, RM.H), { color: 0xf7f1e6 }, 0.8);
    body.position.set(0, RM.BACK_Y / 2, RM.HEAD_POS_Z);
    rmUnit.add(body);
  }
  // Glowing blue 16x2 LCD, PIR dome eye, green nose & pink antenna seated in exact head.stl cutouts!
  const lcdScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(64.5, 17.5),
    new THREE.MeshBasicMaterial({ map: createLcdTexture('HELLO JOONA :)', 'ATELIER ONLINE') })
  );
  lcdScreen.position.set(0, 0.1, RM.LCD_Z);
  lcdScreen.rotation.x = Math.PI / 2;
  rmUnit.add(lcdScreen);

  const shelfPir = makeCelMesh(
    new THREE.SphereGeometry(RM.PIR_DOME_R, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    { color: 0xfaf7ef },
    0.45
  );
  shelfPir.rotation.x = Math.PI;
  shelfPir.position.set(0, 1.0, RM.PIR_Z);
  rmUnit.add(shelfPir);

  const shelfNose = makeCelMesh(new THREE.CylinderGeometry(RM.NOSE_CAP_R, RM.NOSE_CAP_R, 8.0, 14), { color: 0x2c9c69 }, 0.4);
  shelfNose.position.set(0, 2.0, RM.NOSE_Z);
  rmUnit.add(shelfNose);

  const antennaStem = makeCelMesh(new THREE.CylinderGeometry(2.0, 2.0, RM.ANTENNA_STALK_H + 1, 12), { color: 0xf4efe4 }, 0.4);
  antennaStem.rotation.x = Math.PI / 2;
  antennaStem.position.set(0, RM.ANTENNA_Y, RM.ANTENNA_STALK_Z0 + RM.ANTENNA_STALK_H / 2);
  rmUnit.add(antennaStem);
  const antennaBob = makeCelMesh(new THREE.SphereGeometry(RM.ANTENNA_BALL_R, 16, 12), { color: 0xf582b4 }, 0.55);
  antennaBob.position.set(0, RM.ANTENNA_Y, RM.ANTENNA_BALL_Z);
  rmUnit.add(antennaBob);

  // ---- 7. Right Pegboard holding Joona's REAL Kipinä 75 Micro Drone Frame ----
  const pegboard = makeCelMesh(
    new THREE.BoxGeometry(155, 8, 140),
    createCelMaterial({ color: 0xdfb98a, rimStrength: 0.08 }),
    0.85
  );
  pegboard.position.set(308, 268, 160); // front face at y = 264
  root.add(pegboard);

  // Two wooden pegs anchoring Kipinä 75 physically onto the pegboard
  for (const px of [284, 332]) {
    const peg = makeCelMesh(new THREE.CylinderGeometry(2.8, 2.8, 20, 10), frameMat, 0.35);
    peg.position.set(px, 255, 162);
    root.add(peg);
  }
  if (propsData.kipina75) {
    const kGeo = decodePackedGeometry(propsData.kipina75);
    const kipina = makeCelMesh(
      kGeo,
      { color: 0xff8a3d, transparent: true, opacity: 0.92, rimStrength: 0.35 },
      0.65
    );
    // rotX = +PI/2 maps local +Z (0..17) to -Y, so placing y = 263.5 seats rear flush on pegboard (y = 264)!
    kipina.position.set(308, 263.5, 162);
    kipina.rotation.x = Math.PI / 2;
    kipina.rotation.z = 0.25;
    kipina.scale.setScalar(0.95);
    root.add(kipina);
  }

  // ---- 8. Tactile Desk Props (Outside the Cutting Mat) ----
  // Wooden Miuzei parts tray (back-left)
  const trayGroup = new THREE.Group();
  trayGroup.position.set(-295, 92, 0);
  trayGroup.rotation.z = 0.14;
  root.add(trayGroup);
  const trayBase = makeCelMesh(new THREE.BoxGeometry(102, 74, 16), frameMat, 0.7);
  trayBase.position.z = 8;
  trayGroup.add(trayBase);
  const trayInner = makeCelMesh(new THREE.BoxGeometry(92, 64, 14), { color: 0xf1e5cf }, 0.0);
  trayInner.position.z = 10.5;
  trayGroup.add(trayInner);
  const trayDiv = makeCelMesh(new THREE.BoxGeometry(92, 4, 14), frameMat, 0.4);
  trayDiv.position.set(0, 0, 12);
  trayGroup.add(trayDiv);
  // Colorful spare parts tucked in tray
  for (const [px, py, col] of [[-26, 16, 0xf25c78], [-10, 18, 0x3ec98e], [8, 16, 0x4b93f2], [24, 18, 0xffc845]]) {
    const bulb = makeCelMesh(new THREE.SphereGeometry(4.2, 12, 10), { color: col, emissive: col, emissiveIntensity: 0.15 }, 0.35);
    bulb.position.set(px, py, 19);
    trayGroup.add(bulb);
  }
  for (const [bx, by] of [[-24, -16], [-12, -18], [4, -15], [18, -17]]) {
    const insert = makeCelMesh(new THREE.CylinderGeometry(3.2, 3.2, 7, 10), { color: 0xe3b84c }, 0.35);
    insert.rotation.x = Math.PI / 2;
    insert.position.set(bx, by, 18);
    trayGroup.add(insert);
  }

  // Joona's REAL Cyborg Tendon Hand cradling the 40 mm Orange TPU Honeycomb Ball (back-right)
  const handGroup = new THREE.Group();
  handGroup.position.set(295, 105, 0);
  handGroup.rotation.z = -0.55;
  root.add(handGroup);
  if (propsData.cyborg_hand) {
    const hGeo = decodePackedGeometry(propsData.cyborg_hand);
    const handMesh = makeCelMesh(
      hGeo,
      { color: 0x38b2ac, transparent: true, opacity: 0.9, rimStrength: 0.36 },
      0.65
    );
    handMesh.scale.setScalar(0.85);
    handGroup.add(handMesh);
    const b = propsData.cyborg_hand.bbox;
    const handTopZ = (b[1][2] - b[0][2]) * 0.85;
    const deskBall = makeCelMesh(new THREE.SphereGeometry(17, 24, 18), { color: 0xff9436, rimStrength: 0.32 }, 0.65);
    deskBall.position.set(0, 2, handTopZ + 4); // nestled cleanly down inside the curled tendon fingers!
    handGroup.add(deskBall);
  }

  // Coiled rosin solder spool (right-rear)
  const spoolGroup = new THREE.Group();
  spoolGroup.position.set(295, -24, 0);
  root.add(spoolGroup);
  const spoolFlangeBot = makeCelMesh(new THREE.CylinderGeometry(24, 24, 3, 24), { color: 0x3c6ca8 }, 0.6);
  spoolFlangeBot.rotation.x = Math.PI / 2;
  spoolFlangeBot.position.z = 1.5;
  spoolGroup.add(spoolFlangeBot);
  const spoolCore = makeCelMesh(new THREE.CylinderGeometry(18, 18, 22, 24), { color: 0xd0d5dc }, 0.5);
  spoolCore.rotation.x = Math.PI / 2;
  spoolCore.position.z = 13;
  spoolGroup.add(spoolCore);
  const spoolFlangeTop = makeCelMesh(new THREE.CylinderGeometry(24, 24, 3, 24), { color: 0x3c6ca8 }, 0.6);
  spoolFlangeTop.rotation.x = Math.PI / 2;
  spoolFlangeTop.position.z = 25;
  spoolGroup.add(spoolFlangeTop);

  // Carpenter pencil beside the mat (right-front)
  const pencil = new THREE.Group();
  pencil.position.set(272, -108, 4.5);
  pencil.rotation.z = 0.32;
  root.add(pencil);
  const pencilBody = makeCelMesh(new THREE.CylinderGeometry(3.8, 3.8, 118, 6), { color: 0xf6c343 }, 0.5);
  pencilBody.position.set(0, 0, 0);
  pencil.add(pencilBody);
  const pencilTip = makeCelMesh(new THREE.ConeGeometry(3.8, 14, 6), { color: 0xeed5b4 }, 0.45);
  pencilTip.position.set(0, 66, 0);
  pencil.add(pencilTip);
  const pencilEraser = makeCelMesh(new THREE.CylinderGeometry(3.9, 3.9, 10, 12), { color: 0xf48fb1 }, 0.45);
  pencilEraser.position.set(0, -64, 0);
  pencil.add(pencilEraser);

  // ---- 9. Articulated Brass Atelier Desk Lamp (Hierarchical joint chain — 0.00 mm joint gaps!) ----
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-285, 178, 0);
  lampGroup.rotation.z = -0.58;
  root.add(lampGroup);
  const brassMat = createCelMaterial({ color: 0xd8ae52, rimStrength: 0.32 });
  const lampShadeMat = createCelMaterial({ color: 0xf582b4, rimStrength: 0.28, side: THREE.DoubleSide }); // LoveSpark Sakura shade!
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });

  const lampBase = makeCelMesh(new THREE.CylinderGeometry(28, 34, 12, 24), brassMat, 0.75);
  lampBase.rotation.x = Math.PI / 2;
  lampBase.position.z = 6;
  lampGroup.add(lampBase);

  // Lower brass shoulder joint centered on top of lampBase (z = 12)
  const lampShoulder = new THREE.Group();
  lampShoulder.position.set(0, 0, 12);
  lampShoulder.rotation.x = -0.26; // tilts back slightly (+Y) before elbow reaches forward (-Y)!
  lampGroup.add(lampShoulder);
  lampShoulder.add(makeCelMesh(new THREE.SphereGeometry(6.8, 14, 12), brassMat, 0.45));

  const arm1Len = 114;
  const arm1 = makeCelMesh(new THREE.CylinderGeometry(4.5, 4.5, arm1Len, 12), brassMat, 0.55);
  arm1.rotation.x = Math.PI / 2;
  arm1.position.set(0, 0, arm1Len / 2);
  lampShoulder.add(arm1);

  // Elbow knuckle cleanly at top of arm1 (z = arm1Len)
  const lampElbow = new THREE.Group();
  lampElbow.position.set(0, 0, arm1Len);
  lampElbow.rotation.x = 1.24; // bends gracefully forward (-Y) over the workbench!
  lampShoulder.add(lampElbow);
  lampElbow.add(makeCelMesh(new THREE.SphereGeometry(6.2, 14, 12), brassMat, 0.45));

  const arm2Len = 104;
  const arm2 = makeCelMesh(new THREE.CylinderGeometry(4.0, 4.0, arm2Len, 12), brassMat, 0.55);
  arm2.rotation.x = Math.PI / 2;
  arm2.position.set(0, 0, arm2Len / 2);
  lampElbow.add(arm2);

  // Lamp head swivel attached seamlessly at tip of arm2 (z = arm2Len); total X angle -0.44 rad aims shade open mouth (-Z) forward-down onto mat!
  const lampHead = new THREE.Group();
  lampHead.position.set(0, 0, arm2Len);
  lampHead.rotation.x = -1.42;
  lampElbow.add(lampHead);

  const shadeCap = makeCelMesh(new THREE.CylinderGeometry(9.5, 11, 14, 18), brassMat, 0.5);
  shadeCap.rotation.x = Math.PI / 2;
  shadeCap.position.z = 5;
  lampHead.add(shadeCap);
  const shade = makeCelMesh(new THREE.ConeGeometry(34, 42, 24, 1, true), lampShadeMat, 0.7);
  shade.rotation.x = Math.PI / 2;
  shade.position.z = -18;
  lampHead.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(11, 16, 12), lampBulbMat);
  bulb.position.z = -18;
  lampHead.add(bulb);

  // ---- 10. Sparky Cel-Shaded Desk Companion (gazes toward camera!) ----
  const sparkyGroup = new THREE.Group();
  sparkyGroup.position.set(-275, -105, 0);
  root.add(sparkyGroup);

  const sparkyBase = makeCelMesh(new THREE.CylinderGeometry(20, 23, 8, 20), { color: 0xf5ead8 }, 0.65);
  sparkyBase.rotation.x = Math.PI / 2;
  sparkyBase.position.z = 4;
  sparkyGroup.add(sparkyBase);

  const sparkyNeck = makeCelMesh(new THREE.CylinderGeometry(10, 12, 6, 16), { color: 0xf5ead8 }, 0.45);
  sparkyNeck.rotation.x = Math.PI / 2;
  sparkyNeck.position.z = 10;
  sparkyGroup.add(sparkyNeck);

  const sparkyHead = new THREE.Group();
  sparkyHead.position.set(0, 0, 29);
  sparkyGroup.add(sparkyHead);

  const sparkyBody = makeCelMesh(new THREE.SphereGeometry(19, 24, 18), { color: 0xffa6cf, rimStrength: 0.34 }, 0.75);
  sparkyHead.add(sparkyBody);

  // Cute anime cat/spark ears
  for (const sx of [-11, 11]) {
    const ear = makeCelMesh(new THREE.ConeGeometry(6.5, 14, 12), { color: 0xff7fb6 }, 0.55);
    ear.rotation.x = Math.PI / 2;
    ear.rotation.z = sx < 0 ? 0.35 : -0.35;
    ear.position.set(sx, 0, 18);
    sparkyHead.add(ear);
  }
  // Big glossy anime eyes facing +Y (we rotate sparkyHead toward camera each frame!)
  for (const ex of [-6.8, 6.8]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(3.5, 14, 10), new THREE.MeshBasicMaterial({ color: 0x241a21 }));
    eye.position.set(ex, -16.8, 2.5);
    sparkyHead.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(1.3, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    glint.position.set(ex + 1.1, -19.6, 4.0);
    sparkyHead.add(glint);
    const blush = new THREE.Mesh(new THREE.SphereGeometry(2.8, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff5c9a }));
    blush.scale.set(1.2, 0.35, 0.65);
    blush.position.set(ex * 1.45, -16.2, -3.5);
    sparkyHead.add(blush);
  }
  // Floating golden spark star above Sparky
  const haloStar = makeCelMesh(new THREE.OctahedronGeometry(5.2, 0), { color: 0xffd75e, emissive: 0xffbe3b, emissiveIntensity: 0.4 }, 0.45);
  haloStar.position.set(0, 0, 29);
  sparkyHead.add(haloStar);

  // ---- 11. Floating Sunbeam Dust Motes / Aizome Night Fireflies ----
  const moteCount = 54;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds = [];
  for (let i = 0; i < moteCount; i++) {
    const x = (Math.random() - 0.5) * 620;
    const y = (Math.random() - 0.5) * 420 + 60;
    const z = 18 + Math.random() * 210;
    motePositions[i * 3] = x;
    motePositions[i * 3 + 1] = y;
    motePositions[i * 3 + 2] = z;
    moteSeeds.push({ x, y, z, phase: Math.random() * Math.PI * 2, speed: 0.3 + Math.random() * 0.5 });
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xfff5cc,
    size: 4.5,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  root.add(motes);

  let sparkyHop = 0;

  return {
    root,
    lights: { hemi, sun, windowLight, deskLampLight },
    triggerCelebrate() {
      sparkyHop = 1.0;
    },
    applyTheme(themeKey, palette) {
      skyMat.map?.dispose();
      skyMat.map = createSkyTexture(themeKey);
      skyMat.needsUpdate = true;

      matSurfaceMat.map?.dispose();
      matSurfaceMat.map = createCuttingMatTexture(themeKey);
      matSurfaceMat.needsUpdate = true;

      woodMat.map?.dispose();
      woodMat.map = createWoodTexture(themeKey);
      woodMat.needsUpdate = true;

      hemi.color.setHex(palette.hemiSky);
      hemi.groundColor.setHex(palette.hemiGround);
      hemi.intensity = palette.hemiIntensity;
      sun.color.setHex(palette.sunColor);
      sun.intensity = palette.sunIntensity;
      deskLampLight.color.setHex(palette.lampColor);
      deskLampLight.intensity = palette.lampIntensity;
      lampBulbMat.color.setHex(themeKey === 'aizome' ? 0xffd578 : 0xfff6dd);
      moteMat.color.setHex(themeKey === 'aizome' ? 0xffd166 : themeKey === 'bubblegum' ? 0xffb3d9 : 0xfff5cc);
      moteMat.size = themeKey === 'aizome' ? 6.2 : 4.2;
      moteMat.opacity = themeKey === 'aizome' ? 0.85 : 0.52;
    },
    update(t, camera, reducedMotion = false) {
      // Sparky gazes smoothly at the viewer camera (CLAUDE.md gaze rule!)
      const dx = camera.position.x - sparkyGroup.position.x;
      const dy = camera.position.y - sparkyGroup.position.y;
      const targetYaw = Math.atan2(dx, -dy);
      sparkyHead.rotation.z = THREE.MathUtils.lerp(sparkyHead.rotation.z, targetYaw, 0.08);

      if (!reducedMotion) {
        // Stepped "on twos" cozy anime bob for Sparky & halo star
        const t2 = Math.floor(t * 12) / 12;
        haloStar.rotation.z = t2 * 1.4;
        haloStar.position.z = 29 + Math.sin(t2 * 3.0) * 2.2;
        if (sparkyHop > 0) {
          sparkyHop = Math.max(0, sparkyHop - 0.025);
        }
        sparkyHead.position.z = 29 + Math.sin(t2 * 2.1) * 1.1 + Math.sin(sparkyHop * Math.PI) * 12;

        // Gentle Lamp head nod
        lampHead.rotation.z = Math.sin(t * 0.5) * 0.08;

        // Drift dust motes / fireflies softly
        const arr = moteGeo.getAttribute('position').array;
        for (let i = 0; i < moteCount; i++) {
          const s = moteSeeds[i];
          arr[i * 3] = s.x + Math.sin(t * s.speed + s.phase) * 12;
          arr[i * 3 + 1] = s.y + Math.cos(t * s.speed * 0.8 + s.phase) * 8;
          arr[i * 3 + 2] = s.z + Math.sin(t * s.speed * 0.6 + s.phase) * 6;
        }
        moteGeo.getAttribute('position').needsUpdate = true;
      }
    },
  };
}
