/**
 * Exact 0.00 mm CAD body-frame constants and inverse print-bed transforms for
 * every imported LoveSpark Robot Lab STL (`robot_fleet.json` & `atelier_props.json`).
 *
 * Every packed STL was exported in Bambu Lab A1 print-bed orientation (`print_rot`),
 * XY-centered, and floored at z = 0 (`cadkit.py` + `tools/import_robot_lab.py`).
 * Applying `rot` (Euler XYZ, rad) and `pos` (mm) restores each mesh to its exact
 * `cad.py` body frame to <= 0.01 mm accuracy.
 */
const PI = Math.PI;
const HPI = Math.PI / 2;

export const ROOMMATE_CAD = {
  W: 140.0,
  D: 60.0,
  H: 104.0,
  WALL: 2.4,
  FEET_H: 8.0,
  Z0: 8.0,
  HEAD_ROT_X: -HPI,
  HEAD_POS_Z: 60.0,       // Z0 + H/2 = 8 + 52 = 60 -> spans z = [8, 112], y = [0, 57.6]
  FRONT_Y: 0.0,
  BACK_Y: 57.6,           // D - WALL
  LCD_Z: 42.0,            // Z0 + 34.0
  LCD_BEZEL: [71.2, 7.0, 24.2],
  NOSE_Z: 67.0,           // Z0 + 59.0
  NOSE_CAP_R: 5.75,
  PIR_Z: 88.0,            // Z0 + 80.0
  PIR_DOME_R: 11.3,
  CHEEK_X: 50.0,
  CHEEK_Z: 36.0,          // Z0 + 28.0
  CHEEK_R: 7.4,
  ANTENNA_Y: 30.0,        // D / 2
  ANTENNA_STALK_Z0: 109.6, // Z0 + H - WALL
  ANTENNA_STALK_H: 14.0,
  ANTENNA_BALL_Z: 129.6,  // Z0 + H + 11.6 + 6.0
  ANTENNA_BALL_R: 6.0,
  FOOT_X: 37.5,
  FOOT_Y: 30.0,           // 14 + 32 / 2
  FOOT_SIZE: [30.0, 32.0, 8.0],
};

export const P02_CAD = {
  SCALE_ACT4: 1.35,
  BASE_H: 18.4,
  SHAFT_OFF: 5.3,
  YOKE_Z0: 30.5,
  TILT_Z: 62.0,
  SERVO_Y: -25.1,
  PIVOT_Y: 16.0,
  CRADLE_W: 30.0,
  PLATE_X: 19.0,
  PLATE_OUTER_X: 22.0,
  // Packed STL -> exact body-frame transforms
  BASE_POS: [5.3, 0.0, 0.0],
  YOKE_POS: [0.0, -4.55, 30.5],
  CRADLE_ROT: [0.0, -HPI, 0.0],
  CRADLE_POS_IN_TILT: [22.0, 0.0, 0.0],
};

export const P03_CAD = {
  SCALE_ACT6: 1.15,
  HALF: 85.0,             // pivot to rotor axis (x = +-85.0 mm)
  ARM_T: 8.0,
  Z0: -4.0,               // arm underside in arm frame (M3 pivot bore is at z = 0)
  POD_OD: 12.5,
  POD_H: 16.0,
  MOTOR_CAN_D: 8.5,
  MOTOR_CAN_L: 20.0,
  PROP_D: 65.0,
  PROP_R: 32.5,
  RING_ID: 71.0,
  RING_H: 26.0,
  PROP_Z: 19.0,           // Z0 + POD_H + 7.0 (in arm pivot frame)
  PIVOT_H: 95.0,          // M3 axle height above stand base bottom
  POST_Y: 13.0,           // inner face of each stand post
  POST_T: 6.0,
  // Packed STL -> exact body-frame transforms
  STAND_POS: [0.0, 0.0, 0.0],
  ARM_POS_IN_PIVOT: [0.0, 0.0, -4.0],
};

export const P04_CAD = {
  WHEEL_D: 65.0,
  WHEEL_W: 12.0,
  R: 32.5,
  HALF_W: 34.0,
  WHEEL_Y: 42.0,          // HALF_W + 2.0 + WHEEL_W/2
  PLATE_Z: 5.0,
  PLATE_T: 3.0,
  CHASSIS_ROT: [-PI, 0.0, 0.0],
  CHASSIS_POS: [-32.5, 0.0, 8.0],
  WHEEL_L_ROT: [-HPI, 0.0, 0.0],
  WHEEL_L_POS: [0.0, 36.0, 0.0],    // centers wheel at y = +42.0 (dish outward +Y)
  WHEEL_R_ROT: [HPI, 0.0, 0.0],
  WHEEL_R_POS: [0.0, -36.0, 0.0],   // centers wheel at y = -42.0 (dish outward -Y)
  SENSOR_POS: [15.0, 0.0, 8.0],
};

export const P05_CAD = {
  R: 32.5,
  WHEEL_W: 12.0,
  HALF_W: 34.0,
  WHEEL_Y: 42.0,
  DECK_Z: [5.0, 48.0, 91.0],
  DECK_T: 3.0,
  STANDOFF_H: 40.0,
  CORNERS: [
    [-19.0, -28.0],
    [19.0, -28.0],
    [-19.0, 28.0],
    [19.0, 28.0],
  ],
  MOTOR_DECK_ROT: [-PI, 0.0, 0.0],
  MOTOR_DECK_POS: [0.0, 0.0, 8.0],
  MID_DECK_POS: [0.0, 0.0, 48.0],
  TOP_DECK_POS: [0.0, 0.0, 91.0],
  WHEEL_L_ROT: [-HPI, 0.0, 0.0],
  WHEEL_L_LOCAL_POS: [0.0, -6.0, 0.0],
  WHEEL_R_ROT: [HPI, 0.0, 0.0],
  WHEEL_R_LOCAL_POS: [0.0, 6.0, 0.0],
};

export const P06_CAD = {
  AXIS: [0.0, 10.0],
  PALM_H: 18.4,
  JAW_Z0: 30.5,
  PALM_POS: [25.5, 1.5, 0.0],
  JAW_POS_IN_PALM: [38.0, 10.0, 30.5],
};

export const P07_CAD = {
  BASE_H: 30.6,
  TUR_Z0: 44.4,
  SHO_Z: 87.4,
  L1: 100.0,
  L2: 90.0,
  BASE_POS: [-10.0, 0.0, 0.0],
  TURRET_POS: [0.0, -5.0, 44.4],
  UPPER_ROT: [-HPI, 0.0, 0.0],
  UPPER_POS_IN_SHO: [53.0, 13.8, 0.0],
  FOREARM_ROT: [-HPI, 0.0, 0.0],
  FOREARM_POS_IN_ELB: [38.0, -5.0, 0.0],
  GRIP_SHIFT: [124.0, 12.0, -9.0],
};

export const P08_CAD = {
  LINK: 60.0,
  SOLE_H_BELOW_ANKLE: 18.0,
  ROD_X: -30.0,
  ROD_Y: 20.0,
  STAND_BASE_POS: [5.0, 0.0, 0.0],
  STAND_DECK_Z: 6.0,
  CARRIAGE_ROT: [-PI, 0.0, 0.0],
  CARRIAGE_POS_IN_HIP: [-12.65, 0.0, 27.0],
  LEG_LINK_ROT: [0.0, -HPI, 0.0],
  LEG_LINK_POS_IN_JOINT: [12.7, 0.0, -20.5],
  FOOT_POS_IN_ANKLE: [8.0, 0.0, -18.0],
};

export const P09_CAD = {
  SCALE_ACT7: 0.50,
  HIP_Y: 35.0,
  PITCH_Z: -41.5,
  LINK: 60.0,
  SOLE_H_BELOW_ANKLE: 18.0,
  DECK_TOP_Z: 30.0,       // trunk deck top in trunk body frame
  TRUNK_ROT: [-PI, 0.0, 0.0],
  TRUNK_POS: [0.0, 0.0, 30.0],
  HIP_FORK_ROT: [-PI, 0.0, 0.0],
  HIP_FORK_POS: [0.0, 0.0, 9.0],
  LEG_LINK_ROT: [0.0, -HPI, 0.0],
  LEG_LINK_POS: [12.7, 0.0, -20.5],
  FOOT_POS: [8.0, 0.0, -18.0],
  // Straight-leg standing height from floor (z=0) to hip-roll axis
  STAND_HIP_ROLL_Z: 18.0 + 60.0 + 60.0 + 41.5, // 179.5 mm
};
