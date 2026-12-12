/**
 * Photo-Authentic Cel-Shaded 3D Electronics & Actuator Component Library.
 *
 * Replaces primitive placeholder boxes with realistic physical geometry:
 * - Dog-bone (pinched-waist) 5-band 1% blue metal-film axial resistors with 90° tinned leads
 * - 5 mm T-1¾ translucent epoxy LED with internal cathode anvil, anode post & flat cathode skirt
 * - Miuzei MS18 / MG90S / SG90 micro servos with translucent polycarbonate gear cap & internal gears
 * - HC-SR04 ultrasonic module with silkscreen PCB, 4.000 MHz quartz crystal, SMD ICs & twin mesh cans
 * - Electrolytic capacitor with silver negative polarity stripe & K-scored aluminum relief vent
 * - PCA9685 16-ch PWM servo driver board (screw terminal, 1000 uF cap, 16x3 yellow/red/black headers)
 * - LOLIN ESP32-S2 Mini purple PCB + AO3400 MOSFET + 1N5819 Schottky flyback diode test stage
 * - DHT11 louvered hygrometer & B10K rotary trimmer potentiometer
 */
import * as THREE from '../../public/vendor/three.bundle.js';
import { createCelMaterial, makeCelMesh } from '../render/celShader.js';
import {
  createHcSr04Texture,
  createPca9685Texture,
  createEsp32S2Texture,
} from '../render/textures.js';
import { RESISTOR_BANDS } from '../sim/circuit.js';
import { tagInspectable } from './inspector.js';

export const BAND_COLORS = {
  black: 0x1c1c20,
  brown: 0x7b4423,
  red: 0xd63638,
  orange: 0xf27d24,
  yellow: 0xf4cf3b,
  green: 0x2c9c58,
  blue: 0x2f6fd6,
  gold: 0xdba93a,
};

// Cached dog-bone LatheGeometry profile for authentic 1/4 W 1% metal-film axial resistor (axis +Y, length 7.4 mm)
let _resistorLatheGeo = null;
function getResistorBodyGeo() {
  if (_resistorLatheGeo) return _resistorLatheGeo;
  const pts = [
    new THREE.Vector2(0.0, -3.7),
    new THREE.Vector2(1.15, -3.7),
    new THREE.Vector2(1.88, -3.25),
    new THREE.Vector2(1.92, -2.35),
    new THREE.Vector2(1.58, -1.65),
    new THREE.Vector2(1.56, 1.65),
    new THREE.Vector2(1.92, 2.35),
    new THREE.Vector2(1.88, 3.25),
    new THREE.Vector2(1.15, 3.7),
    new THREE.Vector2(0.0, 3.7),
  ];
  _resistorLatheGeo = new THREE.LatheGeometry(pts, 18);
  return _resistorLatheGeo;
}

/**
 * Build an authentic 5-band 1% blue metal-film axial resistor (dog-bone ceramic body + 90° tinned leads).
 */
export function buildRealResistor(pa, pb, { id, ohms, label, liveFn, overloaded = false }) {
  const group = new THREE.Group();
  const bodyZ = Math.max(pa.z, pb.z) + 7.4;
  const bendA = new THREE.Vector3(pa.x, pa.y, bodyZ);
  const bendB = new THREE.Vector3(pb.x, pb.y, bodyZ);
  const mid = bendA.clone().add(bendB).multiplyScalar(0.5);

  // Crisp 90° bent tinned-copper wire leads dropping straight into both tie-point holes
  const curve = new THREE.CatmullRomCurve3([
    pa.clone().add(new THREE.Vector3(0, 0, -1.2)),
    pa.clone().add(new THREE.Vector3(0, 0, 2.5)),
    bendA,
    mid,
    bendB,
    pb.clone().add(new THREE.Vector3(0, 0, 2.5)),
    pb.clone().add(new THREE.Vector3(0, 0, -1.2)),
  ]);
  const leadMesh = makeCelMesh(new THREE.TubeGeometry(curve, 28, 0.36, 8, false), { color: 0xd0d6de, rimStrength: 0.3 }, 0.16);
  group.add(leadMesh);

  const dir = pb.clone().sub(pa).setZ(0);
  const bodyGroup = new THREE.Group();
  bodyGroup.position.copy(mid);
  if (dir.length() > 0.1) {
    bodyGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  }

  // Blue 1% metal-film dog-bone ceramic body (glows warm red if dissipating > 250 mW!)
  const bodyMesh = makeCelMesh(
    getResistorBodyGeo(),
    {
      color: overloaded ? 0xe05246 : 0x529cd4,
      emissive: overloaded ? 0xff2b1f : 0x000000,
      emissiveIntensity: overloaded ? 0.65 : 0.0,
      rimStrength: 0.32,
    },
    0.34
  );
  bodyGroup.add(bodyMesh);

  const bands = RESISTOR_BANDS[ohms] || ['brown', 'black', 'black', 'brown', 'brown'];
  // Band 0 & 4 sit on the flared caps (r=1.94), bands 1-3 sit snugly on the pinched waist (r=1.60)
  const bandPos = [-2.72, -1.25, -0.15, 0.95, 2.72];
  const bandRad = [1.94, 1.61, 1.61, 1.61, 1.94];
  bands.forEach((bName, bIdx) => {
    const ring = new THREE.Mesh(
      new THREE.CylinderGeometry(bandRad[bIdx], bandRad[bIdx], 0.56, 16),
      new THREE.MeshBasicMaterial({ color: BAND_COLORS[bName] ?? 0x111111 })
    );
    ring.position.y = bandPos[bIdx];
    bodyGroup.add(ring);
  });
  group.add(bodyGroup);

  const ohmsLabel = ohms >= 1000 ? `${(ohms / 1000).toFixed(ohms % 1000 ? 1 : 0)} kΩ` : `${ohms} Ω`;
  tagInspectable(group, {
    id: `resistor_${id}`,
    name: `${label || ohmsLabel} Metal-Film Resistor`,
    category: 'PASSIVE',
    spec: `${ohmsLabel} ±1% · 0.25 W · 5-band (${bands.join('-')})`,
    role: 'Limits current or divides voltage according to Ohm’s Law (V = I·R).',
    liveFn,
  });

  return group;
}

/**
 * Build a photo-accurate 5 mm T-1¾ clear-tinted epoxy LED showing internal cathode anvil,
 * anode post, flat-edged cathode flange, glowing semiconductor die, and twin metallic leads.
 */
export function buildRealLed5mm({ color = 0xff5a8a, emissive = 0xff2b6d, liveFn } = {}) {
  const group = new THREE.Group();

  // Metallic axial leads into breadboard c24 (+ anode, +2.54 mm) & c26 (- cathode, -2.54 mm)
  for (const [lx, isAnode] of [[2.54, true], [-2.54, false]]) {
    const leg = makeCelMesh(new THREE.CylinderGeometry(0.32, 0.32, 6.8, 8), { color: 0xd0d6de }, 0.14);
    leg.rotation.x = Math.PI / 2;
    leg.position.set(lx, 0, 2.8);
    group.add(leg);
    // Tiny horizontal kink entering the epoxy package
    const elbow = makeCelMesh(new THREE.BoxGeometry(1.4, 0.55, 0.55), { color: 0xd0d6de }, 0.1);
    elbow.position.set(lx * 0.68, 0, 6.0);
    group.add(elbow);
    // Internal metal lead frame visible through the translucent epoxy dome!
    if (isAnode) {
      // Narrow anode post (+ leg)
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 3.8), new THREE.MeshBasicMaterial({ color: 0xc2cbd6 }));
      post.position.set(0.95, 0, 8.2);
      group.add(post);
    } else {
      // Wider cathode reflector cup / anvil (- leg) — real way engineers tell polarity visually!
      const anvil = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 3.6), new THREE.MeshBasicMaterial({ color: 0xb6c0cc }));
      anvil.position.set(-0.65, 0, 8.1);
      group.add(anvil);
    }
  }

  // Glowing semiconductor die sitting inside the reflector cup
  const dieMat = new THREE.MeshBasicMaterial({ color: 0x3a1822 });
  const dieCore = new THREE.Mesh(new THREE.SphereGeometry(1.05, 10, 8), dieMat);
  dieCore.position.set(-0.3, 0, 9.5);
  group.add(dieCore);

  // Rimmed T-1¾ epoxy base collar + translucent cylindrical body + hemispherical top lens
  const domeMat = createCelMaterial({
    color,
    emissive,
    emissiveIntensity: 0.0,
    transparent: true,
    opacity: 0.72,
    rimStrength: 0.42,
  });
  const collar = makeCelMesh(new THREE.CylinderGeometry(3.55, 3.55, 1.1, 18), domeMat, 0.35);
  collar.rotation.x = Math.PI / 2;
  collar.position.z = 6.2;
  group.add(collar);

  const barrel = makeCelMesh(new THREE.CylinderGeometry(2.95, 2.95, 5.2, 18), domeMat, 0.42);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.z = 9.2;
  group.add(barrel);

  const lens = makeCelMesh(new THREE.SphereGeometry(2.95, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), domeMat, 0.42);
  lens.rotation.x = Math.PI / 2;
  lens.position.z = 11.8;
  group.add(lens);

  const glowLight = new THREE.PointLight(0xff4f9a, 0, 120);
  glowLight.position.set(0, 0, 18);
  group.add(glowLight);

  // Subtle smoke puff particles (only visible on overcurrent fault!)
  const smokeGroup = new THREE.Group();
  smokeGroup.visible = false;
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0x626874, transparent: true, opacity: 0.55 });
  const puffs = [];
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(1.8 + i * 0.5, 10, 8), smokeMat);
    puff.position.set((i % 2 ? 1 : -1) * 1.4, 0, 15 + i * 3.8);
    smokeGroup.add(puff);
    puffs.push(puff);
  }
  group.add(smokeGroup);

  tagInspectable(group, {
    id: 'act0_led',
    name: '5 mm T-1¾ Sakura LED',
    category: 'ACTUATOR',
    spec: 'Vf = 2.0 V · Imax = 20 mA · Long leg (+) c24 / Flat anvil (−) c26',
    role: 'Light-emitting diode; requires a series resistor (e.g. 220 Ω) to limit current.',
    liveFn,
  });

  return {
    group,
    setState(lit, fault = false, t = 0) {
      smokeGroup.visible = fault;
      if (fault) {
        domeMat.emissive.setHex(0xff2b1f);
        domeMat.emissiveIntensity = 0.95;
        dieMat.color.setHex(0xff6b4a);
        glowLight.color.setHex(0xff3b2f);
        glowLight.intensity = 1.6;
        puffs.forEach((p, idx) => {
          const ph = ((t * 1.4 + idx * 0.25) % 1);
          p.position.z = 14 + ph * 16;
          p.position.x = Math.sin(t * 4 + idx) * 2.5;
          p.scale.setScalar(0.7 + ph * 1.1);
        });
      } else if (lit) {
        domeMat.emissive.setHex(emissive);
        domeMat.emissiveIntensity = 1.15;
        dieMat.color.setHex(0xfff0f6);
        glowLight.color.setHex(0xff5fa8);
        glowLight.intensity = 1.9;
      } else {
        domeMat.emissiveIntensity = 0.0;
        dieMat.color.setHex(0x3a1822);
        glowLight.intensity = 0;
      }
    },
  };
}

/**
 * Build a photo-accurate Miuzei MS18 / MG90S / SG90 Micro Servo with translucent
 * blue polycarbonate gear cap revealing internal brass reduction gears, mounting ears,
 * M2 screws & nuts, 3-wire brown/red/orange pigtail exit, and spline shaft!
 *
 * Local frame matches `p01_ball_beam` MS18 orientation:
 * - X: width 12.2 mm, Y: depth 22.7 mm (spline shaft points along +Y!), Z: length 22.8 mm (shaft at z = +5.3 mm).
 */
export function buildRealMicroServo({
  name = 'Miuzei MS18 Micro Servo',
  spec = '1.8 kg·cm @ 4.8 V · 50 Hz PWM (1.0–2.0 ms) · 9 g',
  role = 'Closed-loop DC gearmotor with internal potentiometer feedback.',
  includeM2Hardware = true,
  liveFn,
} = {}) {
  const group = new THREE.Group();

  // Lower matte navy-blue DC motor + PCB housing (y = -11.45..-1.0)
  const lowerCase = makeCelMesh(new THREE.BoxGeometry(12.2, 10.4, 22.8), { color: 0x1c4f96, rimStrength: 0.24 }, 0.45);
  lowerCase.position.set(0, -6.25, 0);
  group.add(lowerCase);

  // Mid housing up to flange tabs (y = -1.0..+4.4)
  const midCase = makeCelMesh(new THREE.BoxGeometry(12.2, 5.4, 22.8), { color: 0x2462b5, rimStrength: 0.26 }, 0.45);
  midCase.position.set(0, 1.65, 0);
  group.add(midCase);

  // Translucent cobalt polycarbonate upper gearbox housing showing brass reduction gears inside! (y = +4.4..+11.25)
  const gearCap = makeCelMesh(
    new THREE.BoxGeometry(12.0, 6.8, 22.6),
    { color: 0x2d79d8, transparent: true, opacity: 0.72, rimStrength: 0.36 },
    0.42
  );
  gearCap.position.set(0, 7.8, 0);
  group.add(gearCap);

  // Visible internal brass/nylon gear train inside the translucent gearbox cap!
  for (const [gz, gr, col] of [[5.3, 4.6, 0xd8ae52], [-0.4, 3.6, 0xe4c166], [-5.2, 2.8, 0xf2ede0]]) {
    const gear = new THREE.Mesh(
      new THREE.CylinderGeometry(gr, gr, 3.4, 14),
      createCelMaterial({ color: col, rimStrength: 0.3 })
    );
    gear.position.set(0, 7.6, gz);
    group.add(gear);
  }

  // Mounting flange ears resting on outer wall face (y = +1.95..+4.45)
  const tabs = makeCelMesh(new THREE.BoxGeometry(12.2, 2.5, 32.3), { color: 0x1e529a, rimStrength: 0.22 }, 0.4);
  tabs.position.set(0, 3.2, 0);
  group.add(tabs);

  // Strain-relief grommet + 3-wire flat brown/red/orange servo pigtail exiting the bottom (-Z) edge!
  const grommet = makeCelMesh(new THREE.BoxGeometry(6.8, 3.0, 3.0), { color: 0x22252c }, 0.25);
  grommet.position.set(0, -8.5, -11.6);
  group.add(grommet);
  for (const [wx, col] of [[-2.0, 0x5c3d28], [0, 0xd63638], [2.0, 0xf27d24]]) {
    const lead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 6.5, 8),
      createCelMaterial({ color: col, rimStrength: 0.15 })
    );
    lead.position.set(wx, -9.8, -11.2);
    group.add(lead);
  }

  if (includeM2Hardware) {
    for (const tz of [-13.9, 13.9]) {
      const head = makeCelMesh(new THREE.CylinderGeometry(1.9, 1.9, 1.3, 12), { color: 0x9aa4b2 }, 0.22);
      head.position.set(0, 1.3, tz);
      group.add(head);
      const screw = makeCelMesh(new THREE.CylinderGeometry(1.0, 1.0, 12.0, 10), { color: 0xa6b0be }, 0.2);
      screw.position.set(0, 7.95, tz);
      group.add(screw);
      const nut = makeCelMesh(new THREE.CylinderGeometry(2.3, 2.3, 1.6, 6), { color: 0xbac3cf }, 0.22);
      nut.position.set(0, 11.25, tz);
      group.add(nut);
    }
  }

  // Output gear boss + secondary boss + white 21T splined output shaft at z = +5.3 mm!
  const gearBoss = makeCelMesh(
    new THREE.CylinderGeometry(5.8, 5.8, 4.2, 18),
    { color: 0x2d79d8, transparent: true, opacity: 0.82, rimStrength: 0.28 },
    0.34
  );
  gearBoss.position.set(0, 12.6, 5.3);
  group.add(gearBoss);
  const auxBoss = makeCelMesh(new THREE.CylinderGeometry(2.7, 2.7, 3.2, 12), { color: 0x2462b5 }, 0.26);
  auxBoss.position.set(0, 12.1, -0.4);
  group.add(auxBoss);
  const splineShaft = makeCelMesh(new THREE.CylinderGeometry(2.35, 2.35, 4.4, 16), { color: 0xf8f4e8 }, 0.26);
  splineShaft.position.set(0, 16.0, 5.3);
  group.add(splineShaft);

  tagInspectable(group, {
    id: 'micro_servo',
    name,
    category: 'ACTUATOR',
    spec,
    role,
    liveFn,
  });

  return group;
}

/**
 * Build a photo-accurate HC-SR04 Ultrasonic Ranging Module (45 x 20 mm blue silkscreen PCB,
 * 4.000 MHz metallic oval quartz crystal X1, 3 rear SMD ICs, twin chrome mesh transducer cans,
 * and 4 bent right-angle gold header pins!).
 * Local frame: PCB lies in YZ plane, transducers face -X!
 */
export function buildRealHcSr04({ liveFn } = {}) {
  const group = new THREE.Group();

  const pcbFrontMat = createCelMaterial({ color: 0xffffff, map: createHcSr04Texture(), rimStrength: 0.18 });
  const pcbBlueMat = createCelMaterial({ color: 0x194f9c, rimStrength: 0.18 });
  // Box faces: [+X, -X, +Y, -Y, +Z, -Z]; transducers face -X (index 1)!
  const pcb = makeCelMesh(
    new THREE.BoxGeometry(1.8, 45.0, 20.0),
    [pcbBlueMat, pcbFrontMat, pcbBlueMat, pcbBlueMat, pcbBlueMat, pcbBlueMat],
    0.45
  );
  group.add(pcb);

  // 4.000 MHz HC-49S metallic silver quartz crystal (X1) mounted at top-center on -X face!
  const crystal = makeCelMesh(new THREE.BoxGeometry(3.2, 9.6, 3.8), { color: 0xd8dee6, rimStrength: 0.38 }, 0.3);
  crystal.position.set(-2.4, 0, 6.2);
  group.add(crystal);

  // 3 black SOIC SMD ICs (MAX232, LM324, MCU) on the rear (+X) face of the PCB!
  for (const [iy, iz, ih] of [[-12, 0, 10], [0, -1, 12], [12, 0, 10]]) {
    const ic = makeCelMesh(new THREE.BoxGeometry(1.6, 5.0, ih), { color: 0x22242a }, 0.22);
    ic.position.set(1.6, iy, iz);
    group.add(ic);
  }

  // Twin chrome aluminum ultrasonic transducer barrels (T & R, Ø16 mm, pitch 26 mm) with dark acoustic mesh
  for (const ey of [-13, 13]) {
    const can = makeCelMesh(new THREE.CylinderGeometry(8.0, 8.0, 11.4, 22), { color: 0xd4dae2, rimStrength: 0.36 }, 0.42);
    can.rotation.z = Math.PI / 2;
    can.position.set(-6.4, ey, 0);
    group.add(can);

    const lip = makeCelMesh(new THREE.TorusGeometry(7.3, 0.7, 8, 22), { color: 0xe6ebf2, rimStrength: 0.3 }, 0.25);
    lip.rotation.y = Math.PI / 2;
    lip.position.set(-12.0, ey, 0);
    group.add(lip);

    const grille = new THREE.Mesh(
      new THREE.CylinderGeometry(6.7, 6.7, 0.5, 18),
      new THREE.MeshBasicMaterial({ color: 0x262c36 })
    );
    grille.rotation.z = Math.PI / 2;
    grille.position.set(-11.8, ey, 0);
    group.add(grille);

    const centerDot = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.1, 0.6, 12),
      new THREE.MeshBasicMaterial({ color: 0x5c6675 })
    );
    centerDot.rotation.z = Math.PI / 2;
    centerDot.position.set(-11.95, ey, 0);
    group.add(centerDot);
  }

  // 4-pin right-angle gold header (VCC, TRIG, ECHO, GND) along the bottom edge
  const hdrPlastic = makeCelMesh(new THREE.BoxGeometry(2.8, 11.2, 2.6), { color: 0x1e2026 }, 0.25);
  hdrPlastic.position.set(0, 0, -10.8);
  group.add(hdrPlastic);
  for (const py of [4.5, 1.5, -1.5, -4.5]) {
    const pin = makeCelMesh(new THREE.BoxGeometry(0.7, 0.7, 5.2), { color: 0xe4be52 }, 0.14);
    pin.position.set(0, py, -13.2);
    group.add(pin);
  }

  tagInspectable(group, {
    id: 'hcsr04_sonar',
    name: 'HC-SR04 Ultrasonic Sensor',
    category: 'SENSOR',
    spec: '40 kHz acoustic ping · 5 V logic (ECHO needs 1k/2k divider for Pi 5!) · 25 Hz',
    role: 'Measures distance to the 40 mm ball via time-of-flight echo pulses.',
    liveFn,
  });

  return group;
}

/**
 * Build a realistic aluminum electrolytic capacitor (glossy navy sleeve, silver negative
 * stripe, K-scored brushed aluminum top vent, and twin metallic leads).
 */
export function buildRealElectrolyticCap({
  name = '1000 µF Electrolytic Capacitor',
  spec = '1000 µF · 16 V · Polarized bulk decoupling (silver stripe = GND −)',
  role = 'Absorbs sudden motor/servo stall current surges so the 5 V / 3.3 V rail never browns out.',
  radius = 6.2,
  height = 16.0,
  liveFn,
} = {}) {
  const group = new THREE.Group();

  const body = makeCelMesh(new THREE.CylinderGeometry(radius, radius, height, 20), { color: 0x152c4a, rimStrength: 0.28 }, 0.42);
  body.rotation.x = Math.PI / 2;
  body.position.z = height / 2 + 1.4;
  group.add(body);

  // Brushed aluminum pressure-relief scored top cap
  const topCap = makeCelMesh(new THREE.CylinderGeometry(radius * 0.88, radius * 0.88, 0.8, 18), { color: 0xd4dae2, rimStrength: 0.35 }, 0.22);
  topCap.rotation.x = Math.PI / 2;
  topCap.position.z = height + 1.5;
  group.add(topCap);

  // Signature vertical silver polarity stripe marking the negative (−) cathode side!
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.0, height * 0.94),
    new THREE.MeshBasicMaterial({ color: 0xd8dee6 })
  );
  stripe.position.set(0, -radius + 0.1, height / 2 + 1.4);
  group.add(stripe);

  // Two wire leads beneath
  for (const lx of [-2.5, 2.5]) {
    const leg = makeCelMesh(new THREE.CylinderGeometry(0.45, 0.45, 2.4, 8), { color: 0xc8cfd8 }, 0.14);
    leg.rotation.x = Math.PI / 2;
    leg.position.set(lx, 0, 1.0);
    group.add(leg);
  }

  tagInspectable(group, { id: 'bulk_cap_1000uf', name, category: 'POWER', spec, role, liveFn });
  return group;
}

/**
 * Build a photo-accurate PCA9685 16-Channel 12-Bit I2C PWM Servo Driver Board for Act 4.
 */
export function buildRealPca9685Board({ liveFn } = {}) {
  const group = new THREE.Group();
  const topMat = createCelMaterial({ color: 0xffffff, map: createPca9685Texture(), rimStrength: 0.2 });
  const sideMat = createCelMaterial({ color: 0x1b559c, rimStrength: 0.16 });
  const pcb = makeCelMesh(
    new THREE.BoxGeometry(62.5, 25.4, 1.8),
    [sideMat, sideMat, sideMat, sideMat, topMat, sideMat],
    0.48
  );
  pcb.position.z = 0.9;
  group.add(pcb);

  // TSSOP-28 PCA9685 oscillator IC in center
  const ic = makeCelMesh(new THREE.BoxGeometry(10.0, 5.2, 1.4), { color: 0x22242a }, 0.3);
  ic.position.set(0, 3.0, 2.5);
  group.add(ic);

  // Green 2-pin external 5V 10A V+ screw terminal with slotted brass screw heads
  const term = makeCelMesh(new THREE.BoxGeometry(11.0, 8.2, 10.0), { color: 0x288c58, rimStrength: 0.24 }, 0.4);
  term.position.set(-16.0, 7.2, 6.8);
  group.add(term);
  for (const sx of [-18.5, -13.5]) {
    const screw = makeCelMesh(new THREE.CylinderGeometry(1.8, 1.8, 1.0, 12), { color: 0xdcb44e }, 0.2);
    screw.rotation.x = Math.PI / 2;
    screw.position.set(sx, 7.2, 12.0);
    group.add(screw);
  }

  // Onboard 1000 uF bulk decoupling capacitor (toggled visibly in Act 4!)
  const cap = buildRealElectrolyticCap({ radius: 4.8, height: 11.5, liveFn });
  cap.position.set(16.0, 7.2, 1.8);
  group.add(cap);

  // 16x3 color-coded servo pin header strips: Yellow (PWM), Red (V+), Black (GND) (1 InstancedMesh for all 48 pins!)
  const pcaPinInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.65, 0.65, 5.5),
    createCelMaterial({ color: 0xe3bd4d, rimStrength: 0.25 }),
    48
  );
  const pcaDummy = new THREE.Object3D();
  let pcaPinIdx = 0;
  for (const [ry, col] of [[-2.5, 0xf2c94c], [-5.5, 0xd63638], [-8.5, 0x22252c]]) {
    const strip = makeCelMesh(new THREE.BoxGeometry(44.0, 2.3, 2.6), { color: col }, 0.25);
    strip.position.set(2.0, ry, 3.1);
    group.add(strip);
    for (let ch = 0; ch < 16; ch++) {
      pcaDummy.position.set(-18.5 + ch * 2.75, ry, 5.5);
      pcaDummy.updateMatrix();
      pcaPinInst.setMatrixAt(pcaPinIdx++, pcaDummy.matrix);
    }
  }
  pcaPinInst.instanceMatrix.needsUpdate = true;
  group.add(pcaPinInst);

  // 6-pin I2C header on left edge
  const i2c = makeCelMesh(new THREE.BoxGeometry(3.2, 15.5, 3.0), { color: 0x1e2026 }, 0.28);
  i2c.position.set(-28.5, -1.0, 3.3);
  group.add(i2c);

  // Glowing green power indicator LED
  const pwrLedMat = new THREE.MeshBasicMaterial({ color: 0x4bff91 });
  const pwrLed = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 1.0), pwrLedMat);
  pwrLed.position.set(-23.5, 9.5, 2.3);
  group.add(pwrLed);

  tagInspectable(group, {
    id: 'pca9685_driver',
    name: 'PCA9685 16-Ch PWM Servo Driver',
    category: 'POWER',
    spec: '12-bit hardware PWM @ 50 Hz · I2C 0x40 · Separate V+ 5 V 10 A rail',
    role: 'Generates jitter-free PWM for up to 16 servos while isolating heavy stall currents from Pi 5.',
    liveFn,
  });

  return { group, cap, pwrLedMat };
}

/**
 * Build a photo-accurate purple LOLIN ESP32-S2 Mini + AO3400 MOSFET + 1N5819 Flyback Diode stage for Act 6.
 */
export function buildRealEsp32S2Stage({ liveFn } = {}) {
  const root = new THREE.Group();

  // 1. Purple LOLIN ESP32-S2 Mini Flight Controller (34.3 x 25.4 mm scaled 1.15 for readability)
  const s2Group = new THREE.Group();
  const topMat = createCelMaterial({ color: 0xffffff, map: createEsp32S2Texture(), rimStrength: 0.2 });
  const sideMat = createCelMaterial({ color: 0x5a247a, rimStrength: 0.16 });
  const pcb = makeCelMesh(
    new THREE.BoxGeometry(38.0, 28.0, 1.8),
    [sideMat, sideMat, sideMat, sideMat, topMat, sideMat],
    0.45
  );
  pcb.position.z = 1.6;
  s2Group.add(pcb);

  // QFN-56 ESP32-S2FN4R2 SoC
  const soc = makeCelMesh(new THREE.BoxGeometry(8.5, 8.5, 1.4), { color: 0x22242a }, 0.3);
  soc.position.set(1.0, 0, 3.2);
  s2Group.add(soc);

  // Brushed stainless USB-C port on -X edge
  const usbc = makeCelMesh(new THREE.BoxGeometry(7.8, 9.4, 3.6), { color: 0xd0d6de, rimStrength: 0.35 }, 0.35);
  usbc.position.set(-16.0, 0, 4.3);
  s2Group.add(usbc);

  // Red ceramic 2.4 GHz Wi-Fi chip antenna on +X edge
  const ant = makeCelMesh(new THREE.BoxGeometry(5.0, 11.5, 3.0), { color: 0xd94b3d, rimStrength: 0.28 }, 0.35);
  ant.position.set(15.2, 0, 4.0);
  s2Group.add(ant);

  // BOOT & RST micro tactile switches
  for (const by of [6.5, -6.5]) {
    const sw = makeCelMesh(new THREE.BoxGeometry(4.0, 3.0, 1.8), { color: 0xe6e8ec }, 0.25);
    sw.position.set(-8.5, by, 3.4);
    s2Group.add(sw);
  }

  // Dual-row gold GPIO header pins (1 InstancedMesh for all 24 pins!)
  const s2PinInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.65, 0.65, 4.2),
    createCelMaterial({ color: 0xe3bd4d }),
    24
  );
  const s2Dummy = new THREE.Object3D();
  let s2PinIdx = 0;
  for (const py of [-11.5, 11.5]) {
    const hdr = makeCelMesh(new THREE.BoxGeometry(30.0, 2.4, 2.5), { color: 0x1e2026 }, 0.25);
    hdr.position.set(0, py, 3.6);
    s2Group.add(hdr);
    for (let i = 0; i < 12; i++) {
      s2Dummy.position.set(-13.2 + i * 2.4, py, 5.4);
      s2Dummy.updateMatrix();
      s2PinInst.setMatrixAt(s2PinIdx++, s2Dummy.matrix);
    }
  }
  s2PinInst.instanceMatrix.needsUpdate = true;
  s2Group.add(s2PinInst);

  tagInspectable(s2Group, {
    id: 'esp32_s2_mini',
    name: 'LOLIN ESP32-S2 Mini',
    category: 'MCU',
    spec: 'ESP32-S2FN4R2 240 MHz · 3.3 V GPIO · Native USB-C & Wi-Fi',
    role: 'Generates high-frequency PWM driving the AO3400 low-side motor MOSFETs.',
    liveFn,
  });
  root.add(s2Group);

  // 2. Mini Perfboard MOSFET + 1N5819 Flyback Diode + 1000 uF LiPo Cap Driver Stage beside S2 Mini!
  const drvGroup = new THREE.Group();
  drvGroup.position.set(52, 0, 0);
  root.add(drvGroup);

  const perf = makeCelMesh(new THREE.BoxGeometry(46, 30, 1.8), { color: 0xc2935b, rimStrength: 0.16 }, 0.45);
  perf.position.z = 1.6;
  drvGroup.add(perf);

  // AO3400 / Low-side N-MOSFET package with Gate / Drain / Source legs
  const mosfetGroup = new THREE.Group();
  mosfetGroup.position.set(-11, 0, 2.5);
  const mosBody = makeCelMesh(new THREE.BoxGeometry(9.5, 4.5, 9.0), { color: 0x20232a, rimStrength: 0.25 }, 0.35);
  mosBody.position.z = 7.0;
  mosfetGroup.add(mosBody);
  const mosTab = makeCelMesh(new THREE.BoxGeometry(9.5, 1.2, 5.2), { color: 0xc4ccd6, rimStrength: 0.35 }, 0.25);
  mosTab.position.set(0, 2.2, 13.5);
  mosfetGroup.add(mosTab);
  for (const lx of [-2.6, 0, 2.6]) {
    const leg = makeCelMesh(new THREE.BoxGeometry(0.8, 0.6, 4.0), { color: 0xd0d6de }, 0.15);
    leg.position.set(lx, 0, 1.6);
    mosfetGroup.add(leg);
  }
  tagInspectable(mosfetGroup, {
    id: 'ao3400_mosfet',
    name: 'AO3400 N-Channel Power MOSFET',
    category: 'POWER',
    spec: 'Vds max = 30 V · Id = 5.7 A · Rds(on) = 28 mΩ @ 3.3 V Vgs',
    role: 'Low-side PWM switch for brushed 8520 coreless motors; destroyed by +42.6 V kickback without a flyback diode!',
    liveFn,
  });
  drvGroup.add(mosfetGroup);

  // 1N5819 Schottky Flyback Diode (black axial cylinder + crisp SILVER CATHODE BAND — visibly removable!)
  const diodeGroup = new THREE.Group();
  diodeGroup.position.set(3, 6, 2.5);
  const dBody = makeCelMesh(new THREE.CylinderGeometry(2.0, 2.0, 7.6, 14), { color: 0x1d1e24, rimStrength: 0.25 }, 0.32);
  dBody.rotation.z = Math.PI / 2;
  dBody.position.z = 5.2;
  diodeGroup.add(dBody);
  const cathodeBand = new THREE.Mesh(
    new THREE.CylinderGeometry(2.08, 2.08, 1.5, 14),
    new THREE.MeshBasicMaterial({ color: 0xdce2ea })
  );
  cathodeBand.rotation.z = Math.PI / 2;
  cathodeBand.position.set(2.2, 0, 5.2);
  diodeGroup.add(cathodeBand);
  for (const lx of [-6.0, 6.0]) {
    const dLead = makeCelMesh(new THREE.CylinderGeometry(0.4, 0.4, 5.8, 8), { color: 0xd0d6de }, 0.14);
    dLead.rotation.x = Math.PI / 2;
    dLead.position.set(lx, 0, 2.5);
    diodeGroup.add(dLead);
  }
  const dTopBar = makeCelMesh(new THREE.CylinderGeometry(0.4, 0.4, 12.2, 8), { color: 0xd0d6de }, 0.14);
  dTopBar.rotation.z = Math.PI / 2;
  dTopBar.position.z = 5.2;
  diodeGroup.add(dTopBar);
  tagInspectable(diodeGroup, {
    id: 'diode_1n5819',
    name: '1N5819 Schottky Flyback Diode',
    category: 'POWER',
    spec: 'Vf = 0.35 V · 40 V / 1 A · Silver band (cathode) → +VBAT',
    role: 'Provides a safe recirculation loop for motor inductance L·di/dt when MOSFET switches OFF, clamping +42.6 V to +4.5 V.',
    liveFn,
  });
  drvGroup.add(diodeGroup);

  // 100 Ω Gate Resistor & 10 kΩ Pull-down Resistor on the driver board
  const rGate = buildRealResistor(
    new THREE.Vector3(-19, -9, 2.5),
    new THREE.Vector3(-8, -9, 2.5),
    220,
    'gate_r',
    '100 Ω Gate'
  );
  drvGroup.add(rGate);
  const rPull = buildRealResistor(
    new THREE.Vector3(-5, -9, 2.5),
    new THREE.Vector3(7, -9, 2.5),
    10000,
    'pull_r',
    '10 kΩ Pull-Down'
  );
  drvGroup.add(rPull);

  // 1000 uF 1S LiPo Sag Bulk Capacitor (visibly toggled!)
  const bulkCap = buildRealElectrolyticCap({
    name: '1000 µF 1S LiPo Bulk Capacitor',
    spec: '1000 µF · 10 V low-ESR · Prevents ESP32-S2 LDO brownout on throttle punch',
    radius: 5.2,
    height: 13.0,
  });
  bulkCap.position.set(16, -2, 2.2);
  drvGroup.add(bulkCap);

  // Stylized electric-red inductive kickback arc glow across MOSFET Drain-Source when diode is removed!
  const sparkGroup = new THREE.Group();
  sparkGroup.position.set(-11, 0, 11);
  sparkGroup.visible = false;
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.72 });
  const sparkCore = new THREE.Mesh(new THREE.OctahedronGeometry(7.5, 0), sparkMat);
  sparkGroup.add(sparkCore);
  const sparkHalo = new THREE.Mesh(
    new THREE.SphereGeometry(12.0, 14, 10),
    new THREE.MeshBasicMaterial({ color: 0xff6b35, transparent: true, opacity: 0.28 })
  );
  sparkGroup.add(sparkHalo);
  drvGroup.add(sparkGroup);

  return {
    root,
    diodeGroup,
    bulkCap,
    sparkGroup,
    sparkCore,
    sparkMat,
  };
}

/**
 * Build a photo-accurate DHT11 Blue Louvered Humidity/Temperature Sensor Module (Act 2).
 */
export function buildRealDht11({ liveFn } = {}) {
  const group = new THREE.Group();
  const pcb = makeCelMesh(new THREE.BoxGeometry(16, 18, 1.8), { color: 0x1e5c3a }, 0.35);
  pcb.position.z = 0.9;
  group.add(pcb);
  const shell = makeCelMesh(new THREE.BoxGeometry(12.5, 6.2, 15.8), { color: 0x3293d6, rimStrength: 0.28 }, 0.45);
  shell.position.set(0, 1.5, 9.7);
  group.add(shell);
  // Crisp louver grille slots on front face (-Y)
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const slot = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.5, 2.0),
        new THREE.MeshBasicMaterial({ color: 0x14456a })
      );
      slot.position.set((col - 1) * 3.4, -1.7, 5.2 + row * 2.8);
      group.add(slot);
    }
  }
  for (const px of [-2.54, 0, 2.54]) {
    const pin = makeCelMesh(new THREE.BoxGeometry(0.65, 3.8, 0.65), { color: 0xe3bd4d }, 0.14);
    pin.position.set(px, -9.8, 1.8);
    group.add(pin);
  }
  tagInspectable(group, {
    id: 'dht11_sensor',
    name: 'DHT11 Temperature & Humidity Sensor',
    category: 'SENSOR',
    spec: 'Single-wire digital bus · GPIO4 · 0–50 °C / 20–90% RH',
    role: 'Reads ambient atelier temperature and humidity for Roommate’s 16×2 LCD readout.',
    liveFn,
  });
  return group;
}

/**
 * Build a photo-accurate Blue B10K Rotary Contrast Potentiometer with slotted wiper knob (Act 2).
 */
export function buildRealTrimmerPot({ liveFn } = {}) {
  const group = new THREE.Group();
  const body = makeCelMesh(new THREE.BoxGeometry(12.5, 12.5, 6.2), { color: 0x2462b5, rimStrength: 0.26 }, 0.42);
  body.position.z = 3.1;
  group.add(body);

  const knob = new THREE.Group();
  knob.position.set(0, 0, 6.2);
  const dial = makeCelMesh(new THREE.CylinderGeometry(4.8, 5.2, 8.5, 18), { color: 0xf4c842, rimStrength: 0.28 }, 0.35);
  dial.rotation.x = Math.PI / 2;
  dial.position.z = 4.25;
  knob.add(dial);
  // Crisp pointer notch groove on top of knob so contrast rotation is visually obvious!
  const notch = new THREE.Mesh(new THREE.BoxGeometry(1.2, 6.8, 0.9), new THREE.MeshBasicMaterial({ color: 0x3b2c12 }));
  notch.position.set(0, 1.0, 8.6);
  knob.add(notch);
  group.add(knob);

  tagInspectable(group, {
    id: 'pot_v0',
    name: '10 kΩ Rotary Potentiometer (V0)',
    category: 'PASSIVE',
    spec: 'B10K linear voltage divider · Sweeps LCD Pin 3 (V0) between 0–5 V',
    role: 'Sets liquid-crystal bias voltage so characters stay sharp (25–82%) instead of blank or solid blocks.',
    liveFn,
  });
  return { group, knob };
}
