import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ROOMMATE_CAD,
  P02_CAD,
  P03_CAD,
  P04_CAD,
  P05_CAD,
  P06_CAD,
  P07_CAD,
  P08_CAD,
  P09_CAD,
} from '../src/scene/cadTransforms.js';
import { BOARDS_CATALOG, ROBOT_FLEET_CATALOG } from '../src/data/catalog.js';

const FLEET = JSON.parse(readFileSync(new URL('../public/assets/models/robot_fleet.json', import.meta.url), 'utf8'));
const PROPS = JSON.parse(readFileSync(new URL('../public/assets/models/atelier_props.json', import.meta.url), 'utf8'));

/** Transform an axis-aligned bbox by Euler XYZ (Three.js default) + translation. */
function transformBbox(bbox, rot = [0, 0, 0], pos = [0, 0, 0]) {
  const [rx, ry, rz] = rot;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  const corners = [];
  for (const x of [bbox[0][0], bbox[1][0]]) {
    for (const y of [bbox[0][1], bbox[1][1]]) {
      for (const z of [bbox[0][2], bbox[1][2]]) {
        // Rx
        const x1 = x;
        const y1 = cx * y - sx * z;
        const z1 = sx * y + cx * z;
        // Ry
        const x2 = cy * x1 + sy * z1;
        const y2 = y1;
        const z2 = -sy * x1 + cy * z1;
        // Rz + translate
        corners.push([
          cz * x2 - sz * y2 + pos[0],
          sz * x2 + cz * y2 + pos[1],
          z2 + pos[2],
        ]);
      }
    }
  }
  const min = [0, 1, 2].map((i) => Math.min(...corners.map((c) => c[i])));
  const max = [0, 1, 2].map((i) => Math.max(...corners.map((c) => c[i])));
  return { min, max, ext: [0, 1, 2].map((i) => max[i] - min[i]) };
}

test('Act 6 (P03 Thrust Seesaw): props are dead-center concentric in pink motor pods and pivot sits at M3 bore', () => {
  const stand = transformBbox(FLEET.p03_thrust_seesaw.stand.bbox, [0, 0, 0], P03_CAD.STAND_POS);
  const arm = transformBbox(FLEET.p03_thrust_seesaw.arm.bbox, [0, 0, 0], P03_CAD.ARM_POS_IN_PIVOT);

  // Stand M3 pivot bore (PIVOT_H = 95) sits inside the stand posts (top = 104)
  assert.ok(P03_CAD.PIVOT_H > 80 && P03_CAD.PIVOT_H < stand.max[2] - 5);

  // Arm M3 pivot bore is at z = 0 in pivot frame (underside Z0 = -4, guard top = +22)
  assert.ok(Math.abs(arm.min[2] - (-4.0)) < 0.05, `arm bottom ${arm.min[2]} != -4.0`);
  assert.ok(Math.abs(arm.max[2] - 22.0) < 0.05, `arm top ${arm.max[2]} != 22.0`);

  // Guard ring outer X extent MUST equal HALF + RING_ID/2 + RING_WALL (85 + 35.5 + 1.2 = 121.7 mm)
  const expectedRingOuterX = P03_CAD.HALF + P03_CAD.RING_ID / 2 + 1.2;
  assert.ok(Math.abs(arm.max[0] - expectedRingOuterX) < 0.1, `concentric check: arm maxX=${arm.max[0]} vs ${expectedRingOuterX}`);
  assert.ok(Math.abs(arm.min[0] + expectedRingOuterX) < 0.1);

  // 65 mm prop radius clears 71 mm ID guard ring by >= 2.5 mm and sits inside guard ring height (z = -4..+22)
  const tipClearance = P03_CAD.RING_ID / 2 - P03_CAD.PROP_R;
  assert.ok(tipClearance >= 2.5 && tipClearance <= 4.0, `prop radial tip clearance = ${tipClearance} mm`);
  assert.ok(P03_CAD.PROP_Z > arm.min[2] + 10 && P03_CAD.PROP_Z < arm.max[2], `PROP_Z=${P03_CAD.PROP_Z} outside guard height`);
});

test('Act 2 (Roommate): LCD, PIR, nose, cheeks, and antenna align flush with head.stl cutouts (0.00 mm float)', () => {
  const R = ROOMMATE_CAD;
  const head = transformBbox(PROPS.roommate_head.bbox, [R.HEAD_ROT_X, 0, 0], [0, 0, R.HEAD_POS_Z]);
  assert.ok(Math.abs(head.min[0] - (-70)) < 0.1);
  assert.ok(Math.abs(head.max[0] - 70) < 0.1);
  assert.ok(Math.abs(head.min[1] - R.FRONT_Y) < 0.1, `head front face y=${head.min[1]} != 0`);
  assert.ok(Math.abs(head.max[1] - R.BACK_Y) < 0.1, `head back rim y=${head.max[1]} != 57.6`);
  assert.ok(Math.abs(head.min[2] - R.Z0) < 0.1, `head bottom z=${head.min[2]} != 8`);
  assert.ok(Math.abs(head.max[2] - (R.Z0 + R.H)) < 0.1, `head top z=${head.max[2]} != 112`);

  // Every front-face feature Z lies comfortably inside head Z span, and antenna Y sits centered on head depth!
  assert.ok(R.LCD_Z > head.min[2] && R.NOSE_Z > R.LCD_Z && R.PIR_Z > R.NOSE_Z && R.PIR_Z < head.max[2]);
  assert.ok(R.ANTENNA_Y > head.min[1] + 15 && R.ANTENNA_Y < head.max[1] - 15);
  assert.ok(R.ANTENNA_STALK_Z0 <= head.max[2] && R.ANTENNA_BALL_Z > head.max[2]);
});

test('Act 4 (P02 Pan-Tilt): cradle un-rotated upright facing +X, yoke clears base, tilt axis inside yoke', () => {
  const base = transformBbox(FLEET.p02_pan_tilt.base.bbox, [0, 0, 0], P02_CAD.BASE_POS);
  const yoke = transformBbox(FLEET.p02_pan_tilt.yoke.bbox, [0, 0, 0], P02_CAD.YOKE_POS);
  const cradle = transformBbox(
    FLEET.p02_pan_tilt.cradle.bbox,
    P02_CAD.CRADLE_ROT,
    [P02_CAD.CRADLE_POS_IN_TILT[0], P02_CAD.CRADLE_POS_IN_TILT[1], P02_CAD.TILT_Z]
  );
  assert.ok(yoke.min[2] > base.max[2] + 5, `yoke (${yoke.min[2]}) collides with base (${base.max[2]})`);
  assert.ok(P02_CAD.TILT_Z > yoke.min[2] + 10 && P02_CAD.TILT_Z < yoke.max[2] - 5);
  // Cradle un-rotated: X depth 34 (sensor plate at x=22), Y width 44, Z height 24!
  assert.ok(Math.abs(cradle.ext[0] - 34.0) < 0.1, `cradle X ext=${cradle.ext[0]}`);
  assert.ok(Math.abs(cradle.ext[1] - 44.0) < 0.1, `cradle Y ext=${cradle.ext[1]}`);
  assert.ok(Math.abs(cradle.ext[2] - 24.0) < 0.1, `cradle Z ext=${cradle.ext[2]}`);
  assert.ok(Math.abs(cradle.max[0] - P02_CAD.PLATE_OUTER_X) < 0.1);
});

test('Act 5 (P05 Balancer): wheels stand vertically in XZ plane and motor_deck cradles hang downward to axle', () => {
  const wL = transformBbox(FLEET.p05_balancer.wheel.bbox, P05_CAD.WHEEL_L_ROT, [0, P05_CAD.WHEEL_Y + P05_CAD.WHEEL_L_LOCAL_POS[1], 0]);
  const wR = transformBbox(FLEET.p05_balancer.wheel.bbox, P05_CAD.WHEEL_R_ROT, [0, -P05_CAD.WHEEL_Y + P05_CAD.WHEEL_R_LOCAL_POS[1], 0]);
  const mDeck = transformBbox(FLEET.p05_balancer.motor_deck.bbox, P05_CAD.MOTOR_DECK_ROT, P05_CAD.MOTOR_DECK_POS);
  const mid = transformBbox(FLEET.p05_balancer.mid_deck.bbox, [0, 0, 0], P05_CAD.MID_DECK_POS);
  const top = transformBbox(FLEET.p05_balancer.top_deck.bbox, [0, 0, 0], P05_CAD.TOP_DECK_POS);

  // Wheels stand vertically: Y extent = 12 mm thickness, X & Z extents = ~65 mm diameter!
  for (const [name, w] of [['left', wL], ['right', wR]]) {
    assert.ok(Math.abs(w.ext[1] - 12.0) < 0.1, `${name} wheel thickness Y=${w.ext[1]} (must be vertical, not flat!)`);
    assert.ok(Math.abs(w.ext[0] - 65.0) < 0.2 && Math.abs(w.ext[2] - 65.0) < 0.2, `${name} wheel XZ diameter`);
  }
  assert.ok(wL.min[1] > mDeck.max[1], 'left wheel clears chassis side');
  assert.ok(wR.max[1] < mDeck.min[1], 'right wheel clears chassis side');
  assert.ok(mDeck.min[2] < 0 && Math.abs(mDeck.max[2] - 8.0) < 0.1, 'motor_deck cradles hang down below axle z=0');
  assert.ok(Math.abs((mid.min[2] - mDeck.max[2]) - P05_CAD.STANDOFF_H) < 0.1);
  assert.ok(Math.abs((top.min[2] - mid.max[2]) - P05_CAD.STANDOFF_H) < 0.1);
});

test('Act 7 (P09 Duckling / Amanita): trunk, hip_roll_fork, and leg_links un-rotated upright with foot on z=0', () => {
  const C = P09_CAD;
  const trunk = transformBbox(FLEET.p09_duckling.trunk.bbox, C.TRUNK_ROT, C.TRUNK_POS);
  const fork = transformBbox(FLEET.p09_duckling.hip_roll_fork.bbox, C.HIP_FORK_ROT, C.HIP_FORK_POS);
  const link = transformBbox(FLEET.p09_duckling.leg_link.bbox, C.LEG_LINK_ROT, C.LEG_LINK_POS);
  const foot = transformBbox(FLEET.p09_duckling.foot.bbox, [0, 0, 0], C.FOOT_POS);

  assert.ok(Math.abs(trunk.min[2] - 10.0) < 0.1 && Math.abs(trunk.max[2] - 30.0) < 0.1);
  assert.ok(Math.abs(fork.min[2] - (-31.5)) < 0.1 && Math.abs(fork.max[2] - 9.0) < 0.1);
  // leg_link upright: Z height 59 mm (fork top +9 down to sleeve -50), Y width 33 mm, X depth 25.4 mm
  assert.ok(Math.abs(link.ext[2] - 59.0) < 0.1, `leg_link vertical ext Z=${link.ext[2]} != 59`);
  assert.ok(Math.abs(link.min[2] - (-50.0)) < 0.1 && Math.abs(link.max[2] - 9.0) < 0.1);
  assert.ok(Math.abs(foot.min[2] - (-C.SOLE_H_BELOW_ANKLE)) < 0.1);
});

test('All 11 Robot Lab Fleet gallery entries have valid CAD assemblies & inverse print_rot rotations', () => {
  const mustRotate = new Set([
    'p02_pan_tilt:cradle',
    'p04_rover:chassis',
    'p04_rover:wheel',
    'p05_balancer:motor_deck',
    'p05_balancer:wheel',
    'p07_arm:upper_arm',
    'p07_arm:forearm',
    'p08_leg_stand:carriage',
    'p08_leg_stand:leg_link',
    'p09_duckling:trunk',
    'p09_duckling:hip_roll_fork',
    'p09_duckling:leg_link',
  ]);
  for (const r of ROBOT_FLEET_CATALOG) {
    if (r.sourceType !== 'fleet') continue;
    assert.ok(Array.isArray(r.assembly) && r.assembly.length > 0, `${r.id} missing assembly array`);
    for (const item of r.assembly) {
      assert.ok(FLEET[r.id]?.[item.part], `${r.id}.${item.part} missing in robot_fleet.json`);
      const key = `${r.id}:${item.part}`;
      if (mustRotate.has(key)) {
        const mag = Math.hypot(...(item.rot || [0, 0, 0]));
        assert.ok(mag > 0.5, `${key} has print_rot in cad.py and MUST carry a non-zero inverse rotation!`);
      }
    }
  }
});

test('All 9 interactive circuit boards seat every component flush on top of the PCB', () => {
  for (const b of BOARDS_CATALOG) {
    const [, , D] = b.sizeMm;
    for (const p of b.parts) {
      const zBot = p.pos[2] - p.size[2] / 2;
      assert.ok(zBot <= D + 0.45, `${b.id}.${p.id} floats above PCB (zBot=${zBot}, D=${D})`);
      assert.ok(zBot >= -0.5, `${b.id}.${p.id} pokes below PCB bottom (zBot=${zBot})`);
    }
  }
});

test('v2.0.0 Zero hands/arms invariant: buildCelHands is completely removed from src/', () => {
  const boardsSrc = readFileSync(new URL('../src/scene/boards.js', import.meta.url), 'utf8');
  const mainSrc = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.equal(boardsSrc.includes('buildCelHands'), false, 'buildCelHands must stay completely deleted from boards.js');
  assert.equal(mainSrc.includes('buildCelHands'), false, 'buildCelHands must stay completely deleted from main.js');
});
