#!/usr/bin/env python3
"""
Build 2: ESP-Drone P10 Scratch Micro Quad — Parametric CadQuery CAD + Bambu A1 Print Check + MuJoCo 4.1 Hover Sim.

Matched to Joona's 2026-12-02 drone/plan.md decision:
- 80 mm motor-to-motor diagonal/square layout, 65 mm props (35.5 mm inner guard clearance)
- 4x 8520 brushed coreless motors (8.5 mm nominal OD -> 8.60 mm split-pinch PETG sleeves + 4-size fit coupon!)
- ESP32-S2 Mini (34.3 x 25.4 mm) + MPU-6050 (20.5 x 15.8 mm) on vibration-damping TPU 95A saddle
- Underslung 1S 300 mAh BT2.0 LiPo (36 x 20 x 7.5 mm) in elastic TPU 95A sleeve
- 1000 uF capacitor + 4x AO3400 MOSFET bay
- Target all-up weight ~56-62 g, thrust-to-weight >= 2.1 (4x 8520 @ ~35 g max thrust each = 140 g total!)
"""
import json
import math
import subprocess
import sys
from pathlib import Path
import cadquery as cq
import mujoco
import numpy as np

OUT = Path(__file__).resolve().parent
STL_DIR = OUT / "stl"
STEP_DIR = OUT / "step"
STL_CHECK = OUT.parent / "stl_check.py"

ARM_HALF = 40.0         # 80 mm motor spacing (X and Y) -> 113 mm diagonal
GUARD_R_IN = 34.4       # clears 65 mm props (R = 32.5 mm + 1.9 mm tip clearance!)
GUARD_WALL = 1.4        # lightweight thin-wall 2-perimeter PETG guard!
GUARD_H = 5.6
MOTOR_BORE = 8.60       # 8520 brushed motor (8.5 mm nominal + 0.10 mm PETG clearance)
MOTOR_WALL = 1.3
MOTOR_H = 11.5
HUB_W = 42.0            # holds ESP32-S2 Mini (34.3x25.4) + MPU-6050 + MOSFET pads
HUB_D = 34.0
HUB_H = 2.0


def export_part(solid: cq.Workplane, name: str, filament: str, qty: int = 1, notes: str = "") -> dict:
    STL_DIR.mkdir(parents=True, exist_ok=True)
    STEP_DIR.mkdir(parents=True, exist_ok=True)
    stl_path = STL_DIR / f"{name}.stl"
    step_path = STEP_DIR / f"{name}.step"
    bb = solid.val().BoundingBox()
    seated = solid.translate((0, 0, -bb.zmin))
    cq.exporters.export(seated, str(stl_path), exportType="STL", tolerance=0.05, angularTolerance=0.15)
    cq.exporters.export(seated, str(step_path), exportType="STEP")

    density = 1.21 if "TPU" in filament else 1.27
    check_json = OUT / f".check_{name}.json"
    proc = subprocess.run(
        [sys.executable, str(STL_CHECK), str(stl_path), "--density", str(density), "--max-bridge", "10", "--json", str(check_json)],
        capture_output=True, text=True,
    )
    info = json.loads(check_json.read_text()) if check_json.exists() else {}
    if check_json.exists():
        check_json.unlink()
    size = info.get("size_mm", [0, 0, 0])
    fits_a1 = all(d <= 256.0 for d in size)
    # Thin drone walls print nearly 100% solid (3 walls)
    fill_est = 0.85 if name == "frame_p10_s2" else 0.72
    return {
        "name": name,
        "stl": f"stl/{name}.stl",
        "step": f"step/{name}.step",
        "filament": filament,
        "qty": qty,
        "notes": notes,
        "size_mm": size,
        "mass_g_solid": info.get("mass_g", 0),
        "mass_g_est_printed": round(info.get("mass_g", 0) * fill_est, 1),
        "closed": info.get("closed", False),
        "pieces": info.get("pieces", 0),
        "fits_bambu_a1": fits_a1,
        "stl_check_pass": proc.returncode == 0 and fits_a1,
    }


def build_parts() -> list[dict]:
    manifest = []
    motor_pts = [(sx * ARM_HALF, sy * ARM_HALF) for sx in (-1, 1) for sy in (-1, 1)]

    # 1. One-Piece Guarded P10 ESP32-S2 Frame (PETG Translucent Orange / PETG Basic)
    frame = cq.Workplane("XY").rect(HUB_W, HUB_D).extrude(HUB_H)
    # Diagonal X-arms + outer prop-guard rings + motor pods + radial spokes
    for mx, my in motor_pts:
        angle = math.degrees(math.atan2(my, mx))
        arm_len = math.hypot(mx, my)
        arm = (
            cq.Workplane("XY")
            .rect(arm_len, 3.6).extrude(HUB_H)
            .translate((arm_len / 2, 0, 0))
            .rotate((0, 0, 0), (0, 0, 1), angle)
        )
        frame = frame.union(arm)

        # Prop guard ring
        guard = (
            cq.Workplane("XY").center(mx, my)
            .circle(GUARD_R_IN + GUARD_WALL)
            .circle(GUARD_R_IN)
            .extrude(GUARD_H)
        )
        frame = frame.union(guard)

        # 2 light spokes bracing motor pod to prop guard (outer + perpendicular)
        for sp_ang in (angle, angle + 120, angle - 120):
            spoke = (
                cq.Workplane("XY")
                .rect(GUARD_R_IN + 0.8, 1.6).extrude(HUB_H)
                .translate(((GUARD_R_IN + 0.8) / 2, 0, 0))
                .rotate((0, 0, 0), (0, 0, 1), sp_ang)
                .translate((mx, my, 0))
            )
            frame = frame.union(spoke)

        # 8520 motor clamp pod
        pod = cq.Workplane("XY").center(mx, my).circle(MOTOR_BORE / 2 + MOTOR_WALL).extrude(MOTOR_H)
        frame = frame.union(pod)

    # Cut clean 8520 bores + split pinch flex slots + hub mounting/lightening holes
    for mx, my in motor_pts:
        bore = cq.Workplane("XY").center(mx, my).circle(MOTOR_BORE / 2).extrude(MOTOR_H + 2).translate((0, 0, -1))
        frame = frame.cut(bore)
        # Outward flex slit (1.2 mm) so 8520 motor pushes in smoothly and grips tight!
        ang = math.degrees(math.atan2(my, mx))
        slit = (
            cq.Workplane("XY")
            .rect(MOTOR_WALL + 4.0, 1.2).extrude(MOTOR_H + 2)
            .translate((MOTOR_BORE / 2, 0, -1))
            .rotate((0, 0, 0), (0, 0, 1), ang)
            .translate((mx, my, 0))
        )
        frame = frame.cut(slit)

    # 4 M2 mounting holes + center weight-cutout + zip-tie slots for 1000 uF cap & battery cradle
    frame = (
        frame.faces(">Z").workplane()
        .pushPoints([(dx, dy) for dx in (-16, 16) for dy in (-13, 13)])
        .circle(1.15).cutThruAll()
        .faces(">Z").workplane()
        .rect(18, 12).cutThruAll()
        .faces(">Z").workplane()
        .pushPoints([(-15, 0), (15, 0)])
        .slot2D(10.0, 2.2, 90).cutThruAll()
    )
    manifest.append(export_part(frame, "frame_p10_s2", "PETG Translucent", 1,
        "0.16 mm Optimal, 3 walls, 100% solid thin arms (~18-21 g). Print flat, ZERO supports!"))

    # 2. Vibration-Damping Flight Controller Tray (TPU 95A) — cradles ESP32-S2 Mini + MPU-6050!
    fc_tray = (
        cq.Workplane("XY")
        .rect(39.0, 30.0).extrude(5.5)
        .faces(">Z").workplane()
        .rect(34.8, 25.8).cutBlind(-3.5)
        .faces("<Z").workplane()
        .pushPoints([(dx, dy) for dx in (-16, 16) for dy in (-13, 13)])
        .circle(1.15).cutThruAll()
        .faces("<Z").workplane()
        .rect(20, 14).cutThruAll()
    )
    manifest.append(export_part(fc_tray, "fc_damping_tray_tpu", "TPU 95A", 1,
        "Print in TPU 95A (15% gyroid). Isolates MPU-6050 gyro from 8520 brushed motor vibration!"))

    # 3. Underslung 1S 300 mAh BT2.0 Battery Cradle (TPU 95A)
    bat = (
        cq.Workplane("XY")
        .rect(36.0, 25.0).extrude(11.0)
        .faces(">Z").workplane()
        .rect(36.2, 20.4).cutBlind(-8.5)
        .faces("<Z").workplane()
        .pushPoints([(-12, 0), (12, 0)])
        .slot2D(12.0, 2.5, 90).cutThruAll()
    )
    manifest.append(export_part(bat, "battery_cradle_tpu", "TPU 95A", 1,
        "Print flat in TPU 95A. Grips 1S 300 mAh BT2.0 pack tightly underneath center hub."))

    # 4. Clip-On Prop Guard Wall Bumper (TPU 95A, x4)
    bumper = (
        cq.Workplane("XY")
        .circle(GUARD_R_IN + GUARD_WALL + 2.8)
        .circle(GUARD_R_IN + GUARD_WALL - 0.1)
        .extrude(8.0)
        .cut(cq.Workplane("XY").rect(100, 100).extrude(10).translate((-50, 0, -1)))
        .cut(cq.Workplane("XY").rect(100, 100).extrude(10).translate((0, -50, -1)))
    )
    manifest.append(export_part(bumper, "prop_bumper_tpu", "TPU 95A", 4,
        "Print 4x in TPU 95A for soft indoor wall bounces."))

    # 5. Mandatory 8520 Motor Bore Fit Coupon (PETG, ~8 min print!)
    coupon = cq.Workplane("XY").rect(54, 16).extrude(10.0)
    for x, diam in [(-18, 8.40), (-6, 8.50), (6, 8.60), (18, 8.70)]:
        coupon = coupon.faces(">Z").workplane().center(x, 0).circle(diam / 2).cutThruAll()
    manifest.append(export_part(coupon, "coupon_8520_fit", "PETG Basic", 1,
        "PRINT FIRST (~8 min)! Tests 8.40 / 8.50 / 8.60 / 8.70 mm bores on your real 8520 motors."))

    return manifest


def write_and_run_mujoco(manifest: list[dict]) -> dict:
    # Real mass budget from drone/plan.md (8520 x4 = 20 g, S2 Mini 3.2 g, MPU-6050 1.5 g, 1S 300 mAh 8.5 g, wires/MOSFET/cap 4.5 g)
    frame_est_g = next(p["mass_g_est_printed"] for p in manifest if p["name"] == "frame_p10_s2")
    tpu_g = sum(p["mass_g_est_printed"] for p in manifest if p["name"] in ("fc_damping_tray_tpu", "battery_cradle_tpu"))
    elec_g = 20.0 + 3.2 + 1.5 + 8.5 + 4.5
    # Cap printed frame density so MuJoCo exact inertia matches real printed mass
    total_target_kg = (frame_est_g + tpu_g + elec_g) / 1000.0
    max_thrust_per_motor_n = 0.036 * 9.81  # 36 g thrust per 8520 w/ 65 mm prop on 1S = 144 g total!

    xml = f"""<mujoco model="lovespark_esp_drone_p10">
  <compiler angle="radian" meshdir="stl" autolimits="true"/>
  <option timestep="0.002" integrator="implicitfast" gravity="0 0 -9.81"/>
  <asset>
    <mesh name="frame" file="frame_p10_s2.stl" scale="0.001 0.001 0.001" inertia="exact"/>
  </asset>
  <worldbody>
    <geom name="floor" type="plane" size="2 2 0.05" friction="0.9 0.01 0.001"/>
    <body name="quad" pos="0 0 0.010">
      <freejoint name="root"/>
      <geom name="frame_vis" type="mesh" mesh="frame" mass="{frame_est_g/1000.0:.4f}" contype="0" conaffinity="0"/>
      <geom name="payload" type="box" size="0.020 0.016 0.006" pos="0 0 0.006" mass="{(tpu_g + elec_g)/1000.0:.4f}" contype="0" conaffinity="0"/>
      <!-- 4 landing skids beneath motor pods so landing contact is exact and upright -->
      <geom name="skid_fl" type="sphere" size="0.005" pos="-0.040  0.040 0.005" mass="0.0005"/>
      <geom name="skid_fr" type="sphere" size="0.005" pos=" 0.040  0.040 0.005" mass="0.0005"/>
      <geom name="skid_bl" type="sphere" size="0.005" pos="-0.040 -0.040 0.005" mass="0.0005"/>
      <geom name="skid_br" type="sphere" size="0.005" pos=" 0.040 -0.040 0.005" mass="0.0005"/>
      <site name="m_fl" pos="-0.040  0.040 0.010"/>
      <site name="m_fr" pos=" 0.040  0.040 0.010"/>
      <site name="m_bl" pos="-0.040 -0.040 0.010"/>
      <site name="m_br" pos=" 0.040 -0.040 0.010"/>
    </body>
  </worldbody>
  <actuator>
    <motor name="t_fl" site="m_fl" gear="0 0 1 0 0  0.012" ctrlrange="0 {max_thrust_per_motor_n:.4f}"/>
    <motor name="t_fr" site="m_fr" gear="0 0 1 0 0 -0.012" ctrlrange="0 {max_thrust_per_motor_n:.4f}"/>
    <motor name="t_bl" site="m_bl" gear="0 0 1 0 0 -0.012" ctrlrange="0 {max_thrust_per_motor_n:.4f}"/>
    <motor name="t_br" site="m_br" gear="0 0 1 0 0  0.012" ctrlrange="0 {max_thrust_per_motor_n:.4f}"/>
  </actuator>
</mujoco>
"""
    model_path = OUT / "model.xml"
    model_path.write_text(xml)

    def simulate(dead_motor_idx=-1):
        m = mujoco.MjModel.from_xml_path(str(model_path))
        d = mujoco.MjData(m)
        mass_kg = float(np.sum(m.body_mass))
        hover_t = mass_kg * 9.81 / 4.0
        # Small initial roll/pitch disturbance (5 deg) to verify closed-loop attitude stabilization!
        d.qpos[3:7] = [math.cos(0.045), math.sin(0.045), 0.0, 0.0]

        errs_mm = []
        z_target = 0.50
        for step in range(2600):  # 5.2 s flight (hover then gentle land!)
            t = step * m.opt.timestep
            if t < 3.6:
                z_sp = z_target
            elif t < 4.7:
                z_sp = max(0.005, z_target * (1.0 - (t - 3.6) / 1.1))
            else:
                z_sp = 0.005
            z = float(d.qpos[2])
            vz = float(d.qvel[2])
            # Quaternion -> roll/pitch
            qw, qx, qy, qz = d.qpos[3:7]
            roll = math.atan2(2 * (qw * qx + qy * qz), 1 - 2 * (qx * qx + qy * qy))
            pitch = math.asin(max(-1.0, min(1.0, 2 * (qw * qy - qz * qx))))
            wx, wy, wz = d.qvel[3:6]

            # Cascaded altitude + attitude PD mixer (right-hand rule: tau_x = r_y*f, tau_y = -r_x*f)
            if t >= 4.75 and z < 0.018:
                cmds = [0.0, 0.0, 0.0, 0.0]
            else:
                fz = hover_t + 0.55 * (z_sp - z) - 0.28 * vz
                tx = -0.35 * roll - 0.065 * wx
                ty = -0.35 * pitch - 0.065 * wy
                tz = -0.05 * wz
                cmds = [
                    fz + tx + ty + tz,  # FL (-x, +y): +roll, +pitch, +yaw
                    fz + tx - ty - tz,  # FR (+x, +y): +roll, -pitch, -yaw
                    fz - tx + ty - tz,  # BL (-x, -y): -roll, +pitch, -yaw
                    fz - tx - ty + tz,  # BR (+x, -y): -roll, -pitch, +yaw
                ]
            if 0 <= dead_motor_idx < 4:
                cmds[dead_motor_idx] = 0.0
            for i in range(4):
                d.ctrl[i] = max(0.0, min(max_thrust_per_motor_n, cmds[i]))
            mujoco.mj_step(m, d)
            if 1.8 <= t <= 3.5:
                errs_mm.append((z - z_target) * 1000.0)

        qw, qx, qy, qz = d.qpos[3:7]
        cz = max(-1.0, min(1.0, 1.0 - 2.0 * (qx * qx + qy * qy)))
        final_tilt_deg = math.degrees(math.acos(cz))
        rms_mm = float(np.sqrt(np.mean(np.square(errs_mm)))) if errs_mm else 999.0
        return {
            "all_up_mass_g": round(mass_kg * 1000.0, 1),
            "thrust_to_weight": round((4 * max_thrust_per_motor_n) / (mass_kg * 9.81), 2),
            "hover_rms_mm": round(rms_mm, 2),
            "landing_tilt_deg": round(final_tilt_deg, 2),
        }

    nom = simulate(-1)
    dead = simulate(0)  # Proven failure control: motor 0 MOSFET failure!

    checks = {
        "tw_ratio_ge_2_0": nom["thrust_to_weight"] >= 2.0,
        "hover_rms_lt_9mm": nom["hover_rms_mm"] < 9.0,
        "lands_upright_lt_8deg": nom["landing_tilt_deg"] < 8.0,
        "dead_motor_control_fails": dead["hover_rms_mm"] > 50.0 or dead["landing_tilt_deg"] > 20.0,
        "all_stls_print_clean": all(p["stl_check_pass"] for p in manifest),
    }
    report = {
        "project": "esp_drone_p10",
        "all_pass": all(checks.values()),
        "checks": checks,
        "nominal": nom,
        "dead_motor_control": dead,
        "parts": manifest,
    }
    (OUT / "sim_check.json").write_text(json.dumps(report, indent=2))
    return report


if __name__ == "__main__":
    parts = build_parts()
    rep = write_and_run_mujoco(parts)
    print(json.dumps({k: v for k, v in rep.items() if k != "parts"}, indent=2))
    for p in parts:
        print(f"  [{'PASS' if p['stl_check_pass'] else 'FAIL'}] {p['name']} ({p['filament']}) {p['size_mm']} mm ~{p['mass_g_est_printed']} g")
    if not rep["all_pass"]:
        sys.exit(1)
