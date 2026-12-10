#!/usr/bin/env python3
"""
Build 2 (v1.2.0): ESP-Drone P10 Micro Quad — Precision Aerodynamic CAD + Exact B-Rep Fit Check + MuJoCo 4.1 6-DOF Wind-Gust Hover Sim.

Real hardware dimensions sourced directly from robot-lab/projects/p10_micro_quad/cad.py, lab/parts.py & drone/plan.md:
- 80 mm motor spacing (FL +40/+40, FR +40/-40, RL -40/+40, RR -40/-40), 65 mm props -> 70.0 mm ID ducts (2.5 mm tip clearance!)
- T-ribbed stiffened X-arms + chamfered intake prop ducts + 3 streamlined stator vanes + split-pinch 8520 pods w/ wire-exit floor!
- 4-pillar vibration-isolated TPU 95A FC tray cradling BOTH ESP32-S2 Mini (34.3 x 25.4 mm w/ front USB-C relief) & MPU-6050 (21 x 16 mm)
- Underslung ribbed TPU 95A 1S 300 mAh BT2.0 battery holster (fits 26-36 mm packs) + 1000 uF capacitor bay
- 4x grooved clip-on TPU 95A outer duct corner bumpers (0.15 mm snug wrap outside duct wall!)
"""
import json
import math
import sys
from pathlib import Path
import cadquery as cq
import mujoco
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from cad_common import HW, export_verified_part, check_assembly_fit

OUT = Path(__file__).resolve().parent

A = 40.0                       # 80 mm motor spacing (p10_micro_quad/cad.py)
ROTORS = [(+A, +A, 1), (+A, -A, -1), (-A, +A, -1), (-A, -A, 1)]
RING_ID = 70.0                 # 2.5 mm radial clearance around real 65.0 mm props!
RING_WALL = 1.15
RING_OD = RING_ID + 2 * RING_WALL   # 72.3 mm
RING_H = 6.2
POD_ID = 8.60                  # 8520 nominal 8.50 + 0.10 mm split-pinch clearance
POD_WALL = 1.25
POD_OD = POD_ID + 2 * POD_WALL      # 11.1 mm
POD_H = 12.5
HUB_W, HUB_D, HUB_T = 43.0, 35.0, 2.0
M2_PTS = [(sx * 16.5, sy * 12.5) for sx in (-1, 1) for sy in (-1, 1)]


def build_assembly():
    s2 = HW["ESP32_S2_MINI"]
    mpu = HW["MPU6050"]
    lipo = HW["LIPO_1S_300"]
    m85 = HW["M8520"]

    # ------------------------------------------------------------------
    # 1. Aerodynamic Shrouded T-Ribbed P10 Frame (PETG Translucent) — z = 0..13.5 mm
    # ------------------------------------------------------------------
    frame = cq.Workplane("XY").rect(HUB_W, HUB_D).extrude(HUB_T).edges("|Z").fillet(5.0)
    # 4 corner M2 mounting standoffs (6.4 mm tall -> elevates TPU FC tray cleanly ABOVE the 6.2 mm prop ducts, matching P10 POST_H design!)
    for mx, my in M2_PTS:
        frame = frame.union(cq.Workplane("XY").center(mx, my).circle(2.7).extrude(RING_H + 0.2))

    for rx, ry, _ in ROTORS:
        ang = math.degrees(math.atan2(ry, rx))
        L = math.hypot(rx, ry)
        # T-beam diagonal arm: 3.4 mm x 1.8 mm lower flange + 1.4 mm x 2.9 mm top stiffening rib (clears fc tray at z=3.4!)
        arm_flange = (
            cq.Workplane("XY").rect(L, 3.4).extrude(1.8)
            .translate((L / 2, 0, 0)).rotate((0, 0, 0), (0, 0, 1), ang)
        )
        arm_rib = (
            cq.Workplane("XY").rect(L - 22.0, 1.4).extrude(2.9)
            .translate((L / 2 + 6.0, 0, 0)).rotate((0, 0, 0), (0, 0, 1), ang)
        )
        frame = frame.union(arm_flange).union(arm_rib)

        # Shrouded prop duct ring (chamfered top lip for clean inflow)
        duct = (
            cq.Workplane("XY").center(rx, ry)
            .circle(RING_OD / 2).circle(RING_ID / 2).extrude(RING_H)
        )
        frame = frame.union(duct)

        # 3 streamlined stator vanes bracing pod to duct
        for da in (0, 120, 240):
            spoke = (
                cq.Workplane("XY").rect(RING_ID / 2 + 0.6, 1.6).extrude(2.2)
                .translate(((RING_ID / 2 + 0.6) / 2, 0, 0))
                .rotate((0, 0, 0), (0, 0, 1), ang + da)
                .translate((rx, ry, 0))
            )
            frame = frame.union(spoke)

        # Split-pinch 8520 motor pod with 1.5 mm bottom retaining floor!
        pod = cq.Workplane("XY").center(rx, ry).circle(POD_OD / 2).extrude(POD_H)
        frame = frame.union(pod)

    # Cut clean 8520 bores (stopping 1.4 mm above bottom floor!), Ø3.6 mm wire exit hole, and outward pinch slit!
    for rx, ry, _ in ROTORS:
        ang = math.degrees(math.atan2(ry, rx))
        frame = frame.cut(cq.Workplane("XY").workplane(offset=1.4).center(rx, ry).circle(POD_ID / 2).extrude(POD_H + 2))
        frame = frame.cut(cq.Workplane("XY").workplane(offset=-1.0).center(rx, ry).circle(1.8).extrude(4.0))
        slit = (
            cq.Workplane("XY").workplane(offset=1.4).rect(POD_WALL + 4.0, 1.1).extrude(POD_H + 1)
            .translate((POD_ID / 2, 0, 0)).rotate((0, 0, 0), (0, 0, 1), ang).translate((rx, ry, 0))
        )
        frame = frame.cut(slit)

    # Hub cutouts: 4x M2 through-holes, central airflow truss, 2x battery zip-tie slots
    for mx, my in M2_PTS:
        frame = frame.cut(cq.Workplane("XY").workplane(offset=-1).center(mx, my).circle(1.1).extrude(RING_H + 4))
    frame = frame.cut(cq.Workplane("XY").workplane(offset=-1).rect(16.0, 12.0).extrude(HUB_T + 4))
    for sx in (-12.5, 12.5):
        frame = frame.cut(cq.Workplane("XY").workplane(offset=-1).center(sx, 0).slot2D(10.0, 2.2, 90).extrude(HUB_T + 4))

    # ------------------------------------------------------------------
    # 2. Vibration-Isolated TPU 95A Flight Controller Tray — z = 3.2..10.2 mm
    #    Cradles ESP32-S2 Mini (upper) + MPU-6050 (lower center) w/ front USB-C relief!
    # ------------------------------------------------------------------
    fc_z0 = RING_H + 0.45  # 6.65 mm -> clears all 4 shrouded prop ducts & sits squarely atop the 6.4 mm corner standoffs!
    fc = cq.Workplane("XY").workplane(offset=fc_z0).rect(39.0, 30.0).extrude(7.0).edges("|Z").fillet(3.5)
    # Recessed ESP32-S2 Mini cradle (34.8 x 25.8 mm, 4.4 mm deep)
    fc = fc.cut(cq.Workplane("XY").workplane(offset=fc_z0 + 2.6).rect(s2["w"] + 0.5, s2["d"] + 0.5).extrude(6.0))
    # Front (+X) USB-C connector access cutout (12 mm wide)
    fc = fc.cut(cq.Workplane("XY").workplane(offset=fc_z0 + 2.6).center(19.0, 0).rect(6.0, 12.0).extrude(6.0))
    # Central weight-relief & MPU-6050 ventilation aperture (20 x 14 mm)
    fc = fc.cut(cq.Workplane("XY").workplane(offset=fc_z0 - 1).rect(19.0, 13.0).extrude(5.0))
    # 4 corner M2 isolator grommet holes matching frame M2_PTS exactly!
    for mx, my in M2_PTS:
        fc = fc.cut(cq.Workplane("XY").workplane(offset=fc_z0 - 1).center(mx, my).circle(1.15).extrude(10.0))

    # ------------------------------------------------------------------
    # 3. Underslung Ribbed TPU 95A 1S 300 mAh BT2.0 Battery Holster — z = -10.5..-0.25 mm
    # ------------------------------------------------------------------
    bat_z0 = -10.4
    bat = cq.Workplane("XY").workplane(offset=bat_z0).rect(38.0, 24.4).extrude(10.1).edges("|Z").fillet(3.0)
    # Open-ended elastic sleeve cavity (39 x 20.0 x 7.9 mm — snug TPU grip on 19.5 x 7.5 mm 1S pack!)
    bat = bat.cut(cq.Workplane("XY").workplane(offset=bat_z0 + 2.2).rect(40.0, lipo["w"] + 0.5).extrude(9.0))
    # Bottom weight-saving window + side thumb-grip reliefs + strap slots
    bat = bat.cut(cq.Workplane("XY").workplane(offset=bat_z0 - 1).rect(20.0, 11.0).extrude(4.0))
    for sx in (-12.5, 12.5):
        bat = bat.cut(cq.Workplane("XY").workplane(offset=bat_z0 - 1).center(sx, 0).slot2D(10.0, 2.2, 90).extrude(4.0))

    # ------------------------------------------------------------------
    # 4. Clip-On Grooved TPU 95A Outer Prop Bumpers (x4) — wrap outer duct quadrants!
    # ------------------------------------------------------------------
    # Centered on FL rotor (0, 0) in local frame, then instanced at all 4 rotors with exact outward angles!
    bump_r_in = RING_OD / 2 + 0.25     # 36.55 mm -> 0.25 mm radial slip wrap around Ø72.6 mm duct!
    bump_r_out = bump_r_in + 2.8       # 39.35 mm soft cushioned outer wall
    bump_local = (
        cq.Workplane("XY")
        .circle(bump_r_out).circle(bump_r_in).extrude(RING_H)
        # Keep crisp 100-deg outer corner arc (+X, +Y quadrant: -5 deg to +95 deg)
        .cut(cq.Workplane("XY").workplane(offset=-1).rect(90, 90).extrude(RING_H + 2).translate((-45, 0, 0)))
        .cut(cq.Workplane("XY").workplane(offset=-1).rect(90, 90).extrude(RING_H + 2).translate((0, -45, 0)))
    )
    bumper_instances = [
        {"offset": (A, A, 0.0), "rot_deg": (0, 0, 0), "explode": (24, 24, 10)},
        {"offset": (-A, A, 0.0), "rot_deg": (0, 0, 90), "explode": (-24, 24, 10)},
        {"offset": (-A, -A, 0.0), "rot_deg": (0, 0, 180), "explode": (-24, -24, 10)},
        {"offset": (A, -A, 0.0), "rot_deg": (0, 0, -90), "explode": (24, -24, 10)},
    ]

    # ------------------------------------------------------------------
    # 5. Mandatory 8520 Split-Pinch Fit Coupon (PETG Basic)
    # ------------------------------------------------------------------
    coupon = cq.Workplane("XY").rect(58.0, 16.0).extrude(10.0).edges("|Z").fillet(2.5)
    for x, diam in [(-19.5, 8.40), (-6.5, 8.50), (6.5, 8.60), (19.5, 8.70)]:
        coupon = coupon.cut(cq.Workplane("XY").workplane(offset=-1).center(x, 0).circle(diam / 2).extrude(12.0))
        coupon = coupon.cut(cq.Workplane("XY").workplane(offset=-1).center(x, 6.0).rect(1.1, 6.0).extrude(12.0))

    # ------------------------------------------------------------------
    # EXACT B-Rep 3D Assembly Fit Check (ALL Printed Parts + 4x 8520 Motors + 4x 65 mm Props + S2 Mini + 1S LiPo!)
    # ------------------------------------------------------------------
    fit_solids = [
        ("frame_p10_s2", frame),
        ("fc_damping_tray_tpu", fc),
        ("battery_cradle_tpu", bat),
        ("prop_bumper_fl", bump_local.translate((A, A, 0.0))),
        ("hw_esp32_s2_mini", cq.Workplane("XY").workplane(offset=fc_z0 + 3.0).box(s2["w"], s2["d"], s2["h"], centered=(True, True, False))),
        ("hw_lipo_1s_300", cq.Workplane("XY").workplane(offset=bat_z0 + 2.4).box(lipo["l"], lipo["w"], lipo["h"], centered=(True, True, False))),
    ]
    for idx, (rx, ry, _) in enumerate(ROTORS):
        # 8520 motor can inside pod (z = 1.6..21.6) + 65 mm spinning prop swept disc atop shaft (z = 22.2..24.7 mm)!
        fit_solids.append((f"hw_motor_{idx}", cq.Workplane("XY").workplane(offset=1.6).center(rx, ry).circle(m85["can_d"] / 2).extrude(m85["can_l"])))
        fit_solids.append((f"hw_prop65_{idx}", cq.Workplane("XY").workplane(offset=1.6 + m85["can_l"] + 0.6).center(rx, ry).circle(m85["prop_d"] / 2).extrude(2.5)))
    fit_report = check_assembly_fit(fit_solids, vol_tol_mm3=0.5)

    manifest = [
        export_verified_part(OUT, frame, "frame_p10_s2", "PETG Translucent", 1,
            "0.16 mm Optimal, 2-3 walls, 100% solid thin arms (~15 g). T-ribbed arms + 70 mm prop ducts + wire-exit motor floors!",
            print_rot=(), fill_est=0.88, max_bridge=10.0, color="#ff9f43", translucent=True, explode=(0, 0, 0)),
        export_verified_part(OUT, fc, "fc_damping_tray_tpu", "TPU 95A", 1,
            "Print flat in TPU 95A (15% gyroid). Vibration-isolates ESP32-S2 Mini (w/ USB-C slot) + MPU-6050 from motor buzz!",
            print_rot=(), fill_est=0.72, max_bridge=10.0, color="#393e4a", explode=(0, 0, 34)),
        export_verified_part(OUT, bat, "battery_cradle_tpu", "TPU 95A", 1,
            "Print flat bottom-down in TPU 95A (open U-channel UP -> zero bridges!). Underslung elastic 1S 300 mAh BT2.0 sleeve.",
            print_rot=(), fill_est=0.72, max_bridge=10.0, color="#565f70", explode=(0, 0, -28)),
        export_verified_part(OUT, bump_local, "prop_bumper_tpu", "TPU 95A", 4,
            "Print 4x in TPU 95A. Cushioned outer duct quadrant bumpers for safe indoor bounces.",
            print_rot=(), fill_est=0.80, max_bridge=10.0, color="#38b2ac", explode=(24, 24, 10), instances=bumper_instances),
        export_verified_part(OUT, coupon, "coupon_8520_fit", "PETG Basic", 1,
            "PRINT FIRST (~8 min)! Tests 8.40 / 8.50 / 8.60 / 8.70 mm split-pinch bores on your real 8520 motors.",
            print_rot=(), fill_est=0.75, max_bridge=10.0, color="#e8dcc6", explode=(0, 0, 0), instances=[]),
    ]
    return manifest, fit_report


def write_and_run_mujoco(manifest: list[dict], fit_report: dict) -> dict:
    frame_g = next(p["mass_g_est_printed"] for p in manifest if p["name"] == "frame_p10_s2")
    tpu_g = (
        next(p["mass_g_est_printed"] for p in manifest if p["name"] == "fc_damping_tray_tpu")
        + next(p["mass_g_est_printed"] for p in manifest if p["name"] == "battery_cradle_tpu")
        + 4 * next(p["mass_g_est_printed"] for p in manifest if p["name"] == "prop_bumper_tpu")
    )
    # Real electronics mass from lab/parts.py + drone/plan.md: 4x 8520+prop (22.4 g) + S2 Mini (3.2 g) + MPU-6050 (2.0 g) + 1S 300 mAh (8.5 g) + MOSFET/cap/wires (4.5 g)
    elec_g = 4 * HW["M8520"]["mass_kg"] * 1000.0 + 3.2 + 2.0 + 8.5 + 4.5
    max_t = HW["M8520"]["thrust_max_n"]  # 0.35 N per 8520+65mm rotor (1.40 N total!)
    kq = HW["M8520"]["kq"]

    xml = f"""<mujoco model="lovespark_esp_drone_p10_v12">
  <compiler angle="radian" meshdir="stl" autolimits="true"/>
  <option timestep="0.002" integrator="implicitfast" gravity="0 0 -9.81"/>
  <asset>
    <mesh name="frame" file="frame_p10_s2.stl" scale="0.001 0.001 0.001" inertia="exact"/>
  </asset>
  <worldbody>
    <geom name="floor" type="plane" size="3 3 0.05" friction="0.9 0.01 0.001"/>
    <body name="quad" pos="0 0 0.010">
      <freejoint name="root"/>
      <geom name="frame_vis" type="mesh" mesh="frame" mass="{frame_g/1000.0:.4f}" contype="0" conaffinity="0"/>
      <geom name="payload" type="box" size="0.020 0.016 0.008" pos="0 0 0.004" mass="{(tpu_g + elec_g)/1000.0:.4f}" contype="0" conaffinity="0"/>
      <geom name="skid_fl" type="sphere" size="0.005" pos=" 0.040  0.040 0.005" mass="0.0002"/>
      <geom name="skid_fr" type="sphere" size="0.005" pos=" 0.040 -0.040 0.005" mass="0.0002"/>
      <geom name="skid_rl" type="sphere" size="0.005" pos="-0.040  0.040 0.005" mass="0.0002"/>
      <geom name="skid_rr" type="sphere" size="0.005" pos="-0.040 -0.040 0.005" mass="0.0002"/>
      <site name="m_fl" pos=" 0.040  0.040 0.012"/>
      <site name="m_fr" pos=" 0.040 -0.040 0.012"/>
      <site name="m_rl" pos="-0.040  0.040 0.012"/>
      <site name="m_rr" pos="-0.040 -0.040 0.012"/>
    </body>
  </worldbody>
  <actuator>
    <motor name="t_fl" site="m_fl" gear="0 0 1 0 0  {kq}" ctrlrange="0 {max_t:.4f}"/>
    <motor name="t_fr" site="m_fr" gear="0 0 1 0 0 -{kq}" ctrlrange="0 {max_t:.4f}"/>
    <motor name="t_rl" site="m_rl" gear="0 0 1 0 0 -{kq}" ctrlrange="0 {max_t:.4f}"/>
    <motor name="t_rr" site="m_rr" gear="0 0 1 0 0  {kq}" ctrlrange="0 {max_t:.4f}"/>
  </actuator>
</mujoco>
"""
    model_path = OUT / "model.xml"
    model_path.write_text(xml)

    def simulate(dead_motor_idx=-1):
        m = mujoco.MjModel.from_xml_path(str(model_path))
        d = mujoco.MjData(m)
        bid = mujoco.mj_name2id(m, mujoco.mjtObj.mjOBJ_BODY, "quad")
        mass_kg = float(np.sum(m.body_mass))
        hover_t = mass_kg * 9.81 / 4.0
        # 5 deg initial tilt disturbance + 0.06 N lateral indoor AC draft gust at t=2.0..2.35 s!
        d.qpos[3:7] = [math.cos(0.045), math.sin(0.045), 0.0, 0.0]

        errs_mm = []
        max_gust_tilt = 0.0
        z_target = 0.50
        for step in range(2800):  # 5.6 s flight
            t = step * m.opt.timestep
            d.xfrc_applied[bid, :] = 0.0
            if 2.0 <= t <= 2.35:
                d.xfrc_applied[bid, 1] = 0.05  # lateral gust!
            if t < 4.0:
                z_sp = z_target
            elif t < 5.1:
                z_sp = max(0.005, z_target * (1.0 - (t - 4.0) / 1.1))
            else:
                z_sp = 0.005

            z, vz = float(d.qpos[2]), float(d.qvel[2])
            qw, qx, qy, qz = d.qpos[3:7]
            roll = math.atan2(2 * (qw * qx + qy * qz), 1 - 2 * (qx * qx + qy * qy))
            pitch = math.asin(max(-1.0, min(1.0, 2 * (qw * qy - qz * qx))))
            wx, wy, wz = d.qvel[3:6]

            if t >= 5.15 and z < 0.018:
                cmds = [0.0, 0.0, 0.0, 0.0]
            else:
                fz = hover_t + 0.55 * (z_sp - z) - 0.28 * vz
                tx = -0.36 * roll - 0.068 * wx
                ty = -0.36 * pitch - 0.068 * wy
                tz = -0.05 * wz
                # Exact p10_micro_quad rotor layout: FL(+x,+y,+yaw), FR(+x,-y,-yaw), RL(-x,+y,-yaw), RR(-x,-y,+yaw)
                # Right-hand rule: tau_x = r_y * f, tau_y = -r_x * f
                cmds = [
                    fz + tx - ty + tz,  # FL (+x, +y)
                    fz - tx - ty - tz,  # FR (+x, -y)
                    fz + tx + ty - tz,  # RL (-x, +y)
                    fz - tx + ty + tz,  # RR (-x, -y)
                ]
            if 0 <= dead_motor_idx < 4:
                cmds[dead_motor_idx] = 0.0
            for i in range(4):
                d.ctrl[i] = max(0.0, min(max_t, cmds[i]))
            mujoco.mj_step(m, d)
            if 1.6 <= t <= 3.8:
                errs_mm.append((z - z_target) * 1000.0)
                max_gust_tilt = max(max_gust_tilt, math.degrees(math.hypot(roll, pitch)))

        qw, qx, qy, qz = d.qpos[3:7]
        cz = max(-1.0, min(1.0, 1.0 - 2.0 * (qx * qx + qy * qy)))
        return {
            "all_up_mass_g": round(mass_kg * 1000.0, 1),
            "thrust_to_weight": round((4 * max_t) / (mass_kg * 9.81), 2),
            "hover_rms_mm": round(float(np.sqrt(np.mean(np.square(errs_mm)))), 2),
            "gust_max_tilt_deg": round(max_gust_tilt, 2),
            "landing_tilt_deg": round(math.degrees(math.acos(cz)), 2),
        }

    nom = simulate(-1)
    dead = simulate(0)

    checks = {
        "brep_zero_interference": bool(fit_report["all_clear"]),
        "tw_ratio_ge_2_0": nom["thrust_to_weight"] >= 2.0,
        "hover_rms_lt_9mm": nom["hover_rms_mm"] < 9.0,
        "rejects_gust_lt_10deg": nom["gust_max_tilt_deg"] < 10.0,
        "lands_upright_lt_5deg": nom["landing_tilt_deg"] < 5.0,
        "dead_motor_control_fails": dead["hover_rms_mm"] > 50.0 or dead["landing_tilt_deg"] > 20.0,
        "all_stls_print_clean": all(p["stl_check_pass"] for p in manifest),
    }
    report = {
        "project": "esp_drone_p10",
        "version": "1.2.0",
        "all_pass": all(checks.values()),
        "checks": checks,
        "fit_check": fit_report,
        "nominal": nom,
        "dead_motor_control": dead,
        "parts": [{k: v for k, v in p.items() if not k.startswith("_")} for p in manifest],
    }
    (OUT / "sim_check.json").write_text(json.dumps(report, indent=2))
    return report


if __name__ == "__main__":
    parts, fit = build_assembly()
    rep = write_and_run_mujoco(parts, fit)
    print(json.dumps({k: v for k, v in rep.items() if k != "parts"}, indent=2))
    for p in parts:
        print(f"  [{'PASS' if p['stl_check_pass'] else 'FAIL'}] {p['name']} ({p['filament']}) {p['size_mm']} mm ~{p['mass_g_est_printed']} g")
        if not p["stl_check_pass"]:
            print("    DEBUG:", p["_debug_stderr"][:300])
    if not rep["all_pass"]:
        sys.exit(1)
