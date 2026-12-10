#!/usr/bin/env python3
"""
Build 1: LoveSpark Lamp Robot — Parametric CadQuery CAD + Bambu Lab A1 Print Check + MuJoCo 4.1 Simulation.

Hardware matched to Joona's actual arrived parts (INVENTORY.md 2026-11-30):
- 4-inch lazy-Susan bearing (102 mm square, slotted M3 bolt pattern for +/-3 mm adjustability per ENGINEERING.md §9)
- 15 kg standard metal-gear base/shoulder servo (40.5 x 20.5 x 40.5 mm, stall ~1.47 N*m)
- MG90S micro servos (22.9 x 12.3 mm gauge-tested pocket, stall ~0.18 N*m) for pan/tilt head
- PCA9685 16-ch PWM driver (62.5 x 25.4 mm, 55.9 x 19.0 mm holes)
- Camera Module 3 (25 x 24 mm, 21 x 12.5 mm M2 holes)
- WS2812 24-LED Ring (OD 66 mm, ID 52 mm [unverified: stepped flex clips])
- M3 brass heat-set inserts (4.6 mm boss bore)

Filaments (Bambu Lab A1, 256x256x256 mm bed):
- PETG Basic      : base_plate, turret_yoke, lower_arm, upper_arm, head_housing, coupon_lamp_fit
- PETG Translucent: lamp_shade_diffuser (1.6 mm glowing diffuser dome, 45-deg self-supporting!)
- TPU 95A         : desk_foot_pad (x4 non-slip anti-vibration pads)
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

# ---- Parameters (mm) ----
# Sources: PARTS.md / INVENTORY.md; [unverified] sizes carry adjustment slots per ENGINEERING.md §9
BASE_D = 132.0
BASE_H = 18.0
LAZY_SUSAN_PITCH = 76.0   # 4" square bearing nominal [unverified -> slotted +/-3 mm!]
M3_INSERT_D = 4.6         # M3 heat-set brass insert bore (standard 4.5-4.7 mm)
SERVO15_W = 41.2          # 15 kg servo pocket with clearance
SERVO15_T = 21.0
MG90S_W = 23.0            # gauge-tested MS18/MG90S pocket (PARTS.md: 22.9x12.3)
MG90S_T = 12.4
LOWER_LEN = 135.0
UPPER_LEN = 120.0
SHADE_R_BOT = 37.0        # mates to head_housing OD 74 mm
SHADE_R_TOP = 54.0        # 45-deg flare -> self-supporting on Bambu A1!
SHADE_H = 38.0
SHADE_WALL = 1.8          # glowing translucent PETG wall (4 perimeters at 0.45 mm)


def export_part(solid: cq.Workplane, name: str, filament: str, qty: int = 1, notes: str = "") -> dict:
    STL_DIR.mkdir(parents=True, exist_ok=True)
    STEP_DIR.mkdir(parents=True, exist_ok=True)
    stl_path = STL_DIR / f"{name}.stl"
    step_path = STEP_DIR / f"{name}.step"
    # Seat z_min = 0 on the Bambu A1 build plate!
    bb = solid.val().BoundingBox()
    seated = solid.translate((0, 0, -bb.zmin))
    cq.exporters.export(seated, str(stl_path), exportType="STL", tolerance=0.05, angularTolerance=0.15)
    cq.exporters.export(seated, str(step_path), exportType="STEP")

    density = 1.21 if "TPU" in filament else 1.27
    check_json = OUT / f".check_{name}.json"
    proc = subprocess.run(
        [sys.executable, str(STL_CHECK), str(stl_path), "--density", str(density), "--max-bridge", "12", "--json", str(check_json)],
        capture_output=True, text=True,
    )
    info = json.loads(check_json.read_text()) if check_json.exists() else {}
    if check_json.exists():
        check_json.unlink()
    size = info.get("size_mm", [0, 0, 0])
    fits_a1 = all(d <= 256.0 for d in size)
    return {
        "name": name,
        "stl": f"stl/{name}.stl",
        "step": f"step/{name}.step",
        "filament": filament,
        "qty": qty,
        "notes": notes,
        "size_mm": size,
        "mass_g_solid": info.get("mass_g", 0),
        "mass_g_est_printed": round(info.get("mass_g", 0) * 0.42, 1),
        "closed": info.get("closed", False),
        "pieces": info.get("pieces", 0),
        "fits_bambu_a1": fits_a1,
        "stl_check_pass": proc.returncode == 0 and fits_a1,
    }


def build_parts() -> list[dict]:
    manifest = []

    # 1. Base Plate (PETG Basic) — weighted base, lazy-Susan slotted bolts, zero >10 mm bridges!
    base = (
        cq.Workplane("XY")
        .circle(BASE_D / 2)
        .extrude(BASE_H)
        # Top recess ring leaving solid 86x86 lazy-Susan center pedestal flush at z = BASE_H
        .faces(">Z").workplane()
        .circle(BASE_D / 2 - 7.0).cutBlind(-6.0)
        .faces(">Z").workplane(offset=-6.0)
        .rect(86, 86).extrude(6.0)
        # 4 slotted M3 brass insert holes for 4" lazy-Susan bearing (+/-3 mm adjustment!)
        .faces(">Z").workplane()
        .pushPoints([(dx, dy) for dx in (-LAZY_SUSAN_PITCH / 2, LAZY_SUSAN_PITCH / 2)
                              for dy in (-LAZY_SUSAN_PITCH / 2, LAZY_SUSAN_PITCH / 2)])
        .slot2D(9.5, M3_INSERT_D, 0)
        .cutBlind(-10.0)
        # Center cable bore
        .faces(">Z").workplane()
        .circle(11.0).cutThruAll()
    )
    # 4 compact 9.0 mm locating sockets on bottom face (bridge = 9 mm <= 10 mm -> 0 supports!)
    base = (
        base.faces("<Z").workplane()
        .pushPoints([(48 * math.cos(a), 48 * math.sin(a)) for a in (0.785, 2.356, 3.927, 5.498)])
        .circle(4.5).cutBlind(-2.5)
    )
    manifest.append(export_part(base, "base_plate", "PETG Basic", 1,
        "0.20 mm Standard, 4 walls, 25% gyroid (heavy base stability). Zero supports."))

    # 2. Turret Yoke (PETG Basic) — bolts to lazy-Susan top plate, holds 15 kg shoulder servo upright
    turret = (
        cq.Workplane("XY")
        .rect(86, 86).extrude(8.0)
        .faces(">Z").workplane()
        # Two sturdy upright servo ears (printed upright, zero overhangs!)
        .pushPoints([(-24, 0), (24, 0)])
        .rect(10, 44).extrude(42.0)
        # Slotted lazy-Susan mounting holes in base flange
        .faces("<Z").workplane()
        .pushPoints([(dx, dy) for dx in (-LAZY_SUSAN_PITCH / 2, LAZY_SUSAN_PITCH / 2)
                              for dy in (-LAZY_SUSAN_PITCH / 2, LAZY_SUSAN_PITCH / 2)])
        .slot2D(9.5, 3.4, 0).cutThruAll()
    )
    turret = turret.faces("<Z").workplane().circle(10.0).cutThruAll()
    # 45-deg diamond M3 pivot bore (ENGINEERING.md §4: horizontal holes self-supporting, 0 sloped overhang!)
    turret = (
        turret.faces(">X").workplane(centerOption="CenterOfBoundBox")
        .center(0, 12.0).polygon(4, 4.8).cutThruAll()
    )
    manifest.append(export_part(turret, "turret_yoke", "PETG Basic", 1,
        "0.20 mm Standard, 4 walls, 30% gyroid. 45-deg diamond M3 axle bore = zero supports."))

    # 3. Lower Arm (PETG Basic) — printed FLAT on bed for max strength along bending axis!
    lower_arm = (
        cq.Workplane("XY")
        .slot2D(LOWER_LEN + 26.0, 26.0, 0).extrude(14.0)
        # Weight-saving truss pockets
        .faces(">Z").workplane()
        .pushPoints([(-32, 0), (0, 0), (32, 0)])
        .slot2D(24.0, 11.0, 0).cutThruAll()
        # End pivot bores (vertical on print bed -> round & accurate!)
        .faces(">Z").workplane()
        .pushPoints([(-LOWER_LEN / 2, 0), (LOWER_LEN / 2, 0)])
        .circle(M3_INSERT_D / 2).cutThruAll()
        # Servo horn mounting holes around shoulder pivot
        .faces(">Z").workplane()
        .pushPoints([(-LOWER_LEN / 2 + 8 * math.cos(a), 8 * math.sin(a)) for a in (0, math.pi / 2, math.pi, 1.5 * math.pi)])
        .circle(1.3).cutThruAll()
    )
    manifest.append(export_part(lower_arm, "lower_arm", "PETG Basic", 1,
        "Print FLAT on bed! 4 walls, 25% gyroid. Zero supports, vertical round bores."))

    # 4. Upper Arm (PETG Basic) — lighter forearm carrying wrist MG90S servo pocket
    upper_arm = (
        cq.Workplane("XY")
        .slot2D(UPPER_LEN + 22.0, 22.0, 0).extrude(12.0)
        .faces(">Z").workplane()
        .pushPoints([(-22, 0), (10, 0)])
        .slot2D(24.0, 9.0, 0).cutThruAll()
        # Elbow pivot + wrist MG90S pocket (gauge-tested 23.0 x 12.4 mm!)
        .faces(">Z").workplane()
        .pushPoints([(-UPPER_LEN / 2, 0)]).circle(M3_INSERT_D / 2).cutThruAll()
        .faces(">Z").workplane()
        .center(UPPER_LEN / 2 - 14.0, 0).rect(MG90S_W, MG90S_T).cutThruAll()
        # MG90S ear screw holes (pitch 27.8 mm gauge-tested!)
        .faces(">Z").workplane()
        .pushPoints([(UPPER_LEN / 2 - 14.0 - 13.9, 0), (UPPER_LEN / 2 - 14.0 + 13.9, 0)])
        .circle(1.1).cutThruAll()
    )
    manifest.append(export_part(upper_arm, "upper_arm", "PETG Basic", 1,
        "Print FLAT on bed! Gauge-tested MG90S pocket (23.0 x 12.4 mm, 27.8 mm screw pitch)."))

    # 5. Head Housing (PETG Basic) — holds Camera Module 3 centered inside WS2812 24-LED Ring!
    head = (
        cq.Workplane("XY")
        .circle(SHADE_R_BOT).extrude(16.0)
        # Rear cavity for Camera Module 3 PCB + ribbon exit
        .faces(">Z").workplane()
        .circle(SHADE_R_BOT - 3.0).cutBlind(-11.0)
        # Center lens aperture (12 mm clear opening for Camera Module 3 autofocus lens)
        .faces("<Z").workplane()
        .circle(7.5).cutThruAll()
        # Camera Module 3 4-hole mounting bosses (21 x 12.5 mm M2)
        .faces("<Z").workplane()
        .pushPoints([(dx, dy) for dx in (-10.5, 10.5) for dy in (-6.25, 6.25)])
        .circle(1.25).cutThruAll()
        # 4 outer M2.5 mounting holes for diffuser collar
        .faces("<Z").workplane()
        .pushPoints([(30 * math.cos(a), 30 * math.sin(a)) for a in (0.785, 2.356, 3.927, 5.498)])
        .circle(1.5).cutThruAll()
    )
    manifest.append(export_part(head, "head_housing", "PETG Basic", 1,
        "Flat back-down on bed. Holds Camera Module 3 centered inside WS2812 24-LED ring."))

    # 6. Translucent Lamp Shade Diffuser (PETG Translucent!) — 45-deg self-supporting Ghibli lamp cone!
    outer_cone = cq.Solid.makeCone(SHADE_R_BOT, SHADE_R_TOP, SHADE_H)
    inner_cone = cq.Solid.makeCone(SHADE_R_BOT - SHADE_WALL, SHADE_R_TOP - SHADE_WALL, SHADE_H).translate((0, 0, 2.0))
    # Leave bottom collar ring open for Camera + WS2812 LEDs
    center_hole = cq.Solid.makeCylinder(SHADE_R_BOT - 6.0, 10.0)
    shade = cq.Workplane("XY").newObject([outer_cone.cut(inner_cone).cut(center_hole)])
    manifest.append(export_part(shade, "lamp_shade_diffuser", "PETG Translucent", 1,
        "Print narrow-end DOWN in Translucent PETG (orange/teal/clear). 45-deg flare = 0 supports, dreamy WS2812 glow!"))

    # 7. Non-Slip Desk Foot Pad (TPU 95A, x4) — 8.8 mm locating peg mates cleanly into base_plate 9 mm sockets!
    foot = (
        cq.Workplane("XY")
        .circle(11.0).extrude(4.5)
        .faces(">Z").workplane()
        .circle(4.35).extrude(2.3)
    )
    manifest.append(export_part(foot, "desk_foot_pad", "TPU 95A", 4,
        "Print 4x flat-bottom-down in TPU 95A (20% gyroid). 8.7 mm peg press-fits into base_plate underside."))

    # 8. Mandatory Fit Coupon (ENGINEERING.md §3) — print BEFORE full parts (~14 min!)
    coupon = (
        cq.Workplane("XY")
        .rect(58, 38).extrude(6.5)
        # 3x M3 brass insert test bores: 4.5, 4.6, 4.7 mm
        .faces(">Z").workplane()
        .pushPoints([(-18, 10), (-6, 10), (6, 10)])
        .circle(2.25).cutThruAll()
    )
    # Exact distinct diameters on separate cuts
    coupon = (
        cq.Workplane("XY")
        .rect(60, 42).extrude(6.5)
        .faces(">Z").workplane().center(-20, 11).circle(4.5 / 2).cutThruAll()
        .faces(">Z").workplane().center(-8, 11).circle(4.6 / 2).cutThruAll()
        .faces(">Z").workplane().center(4, 11).circle(4.7 / 2).cutThruAll()
        # Gauge-tested MG90S servo pocket + 27.8 mm screw pitch
        .faces(">Z").workplane().center(-4, -8).rect(MG90S_W, MG90S_T).cutThruAll()
        .faces(">Z").workplane().pushPoints([(-4 - 13.9, -8), (-4 + 13.9, -8)]).circle(1.1).cutThruAll()
        # Camera Module 3 hole pair check (21 mm spacing)
        .faces(">Z").workplane().pushPoints([(21, -8), (21, 4.5)]).circle(1.25).cutThruAll()
    )
    manifest.append(export_part(coupon, "coupon_lamp_fit", "PETG Basic", 1,
        "PRINT FIRST (~14 min)! Verifies M3 brass inserts (4.5/4.6/4.7 mm), MG90S pocket, and Camera M2 pitch."))

    return manifest


def write_and_run_mujoco(manifest: list[dict]) -> dict:
    """Build real MuJoCo 4.1 MJCF loading our actual exported STLs and run acceptance + control-fail checks."""
    xml = """<mujoco model="lovespark_lamp_robot">
  <compiler angle="radian" meshdir="stl" autolimits="true"/>
  <option timestep="0.002" integrator="implicitfast" gravity="0 0 -9.81"/>
  <asset>
    <mesh name="base_plate" file="base_plate.stl" scale="0.001 0.001 0.001" inertia="exact"/>
    <mesh name="turret_yoke" file="turret_yoke.stl" scale="0.001 0.001 0.001" inertia="exact"/>
    <mesh name="lower_arm" file="lower_arm.stl" scale="0.001 0.001 0.001" inertia="exact"/>
    <mesh name="upper_arm" file="upper_arm.stl" scale="0.001 0.001 0.001" inertia="exact"/>
    <mesh name="head_housing" file="head_housing.stl" scale="0.001 0.001 0.001" inertia="exact"/>
    <mesh name="lamp_shade_diffuser" file="lamp_shade_diffuser.stl" scale="0.001 0.001 0.001" inertia="exact"/>
  </asset>
  <worldbody>
    <geom name="desk" type="plane" size="1 1 0.05" friction="0.95 0.01 0.001"/>
    <body name="lamp_base" pos="0 0 0.006">
      <freejoint name="base_free"/>
      <!-- Effective printed PETG density (42% fill + 4 walls ~ 540 kg/m^3) + 150g ballast/bearing/Pi hardware -->
      <geom name="base_mesh" type="mesh" mesh="base_plate" density="540" contype="0" conaffinity="0"/>
      <geom name="base_col" type="cylinder" size="0.066 0.009" pos="0 0 0.009" mass="0.22" friction="0.95 0.01 0.001"/>
      <body name="turret" pos="0 0 0.018">
        <joint name="base_yaw" type="hinge" axis="0 0 1" range="-2.6 2.6" damping="0.04"/>
        <geom type="mesh" mesh="turret_yoke" density="540" contype="0" conaffinity="0"/>
        <geom type="box" size="0.02 0.01 0.02" pos="0 0 0.028" mass="0.055" contype="0" conaffinity="0"/> <!-- 15 kg servo -->
        <body name="shoulder_arm" pos="0 0 0.042">
          <joint name="shoulder_pitch" type="hinge" axis="0 1 0" range="-0.9 0.9" damping="0.05"/>
          <geom type="mesh" mesh="lower_arm" pos="0 0 0.0675" euler="0 1.5708 0" density="540" contype="0" conaffinity="0"/>
          <body name="elbow_arm" pos="0 0 0.135">
            <joint name="elbow_pitch" type="hinge" axis="0 1 0" range="-1.4 1.4" damping="0.03"/>
            <geom type="mesh" mesh="upper_arm" pos="0.06 0 0" density="540" contype="0" conaffinity="0"/>
            <body name="head" pos="0.120 0 0">
              <joint name="head_pan" type="hinge" axis="0 0 1" range="-1.2 1.2" damping="0.01"/>
              <joint name="head_tilt" type="hinge" axis="0 1 0" range="-0.8 0.8" damping="0.01"/>
              <geom type="mesh" mesh="head_housing" euler="0 1.5708 0" density="540" contype="0" conaffinity="0"/>
              <geom type="mesh" mesh="lamp_shade_diffuser" pos="0.016 0 0" euler="0 1.5708 0" density="540" contype="0" conaffinity="0"/>
              <geom name="head_electronics" type="box" size="0.012 0.012 0.008" pos="0.005 0 0" mass="0.028" contype="0" conaffinity="0"/>
            </body>
          </body>
        </body>
      </body>
    </body>
  </worldbody>
  <actuator>
    <position name="act_yaw" joint="base_yaw" kp="4.5" kv="0.25" forcerange="-1.47 1.47"/>
    <position name="act_shoulder" joint="shoulder_pitch" kp="8.0" kv="0.45" forcerange="-1.47 1.47"/>
    <position name="act_elbow" joint="elbow_pitch" kp="4.0" kv="0.25" forcerange="-0.95 0.95"/>
    <position name="act_head_pan" joint="head_pan" kp="1.2" kv="0.08" forcerange="-0.18 0.18"/>
    <position name="act_head_tilt" joint="head_tilt" kp="1.2" kv="0.08" forcerange="-0.18 0.18"/>
  </actuator>
</mujoco>
"""
    model_path = OUT / "model.xml"
    model_path.write_text(xml)

    def simulate(extra_head_mass_kg=0.0):
        spec = mujoco.MjSpec.from_file(str(model_path))
        if extra_head_mass_kg > 0:
            for g in spec.geoms:
                if g.name == "head_electronics":
                    g.mass += extra_head_mass_kg
        m = spec.compile()
        d = mujoco.MjData(m)
        # Pose: slight forward lamp stance + expressive nod yes & shake no!
        peak_shoulder_nm = 0.0
        peak_wrist_nm = 0.0
        max_base_tilt_deg = 0.0
        nod_errors = []
        shake_errors = []

        def smooth_target(t, waypoints):
            # Smooth cosine-ramped trajectory (realistic servo velocity profile, no infinite-jerk jumps!)
            cur = waypoints[0][1]
            for (t0, v0), (t1, v1) in zip(waypoints, waypoints[1:]):
                if t < t0:
                    return cur
                if t0 <= t <= t1:
                    u = (t - t0) / max(1e-6, t1 - t0)
                    return v0 + (v1 - v0) * 0.5 * (1.0 - math.cos(math.pi * u))
                cur = v1
            return cur

        pan_wp = [(0.0, 0.0), (0.8, 0.0), (1.3, 0.55), (2.1, 0.55), (2.6, -0.55), (3.4, -0.55), (3.8, 0.0)]
        tilt_wp = [(0.0, 0.0), (0.4, 0.0), (0.9, 0.38), (1.5, 0.38), (2.0, -0.32), (2.8, -0.32), (3.3, 0.0)]

        for step in range(2000):  # 4.0 s real physics!
            t = step * m.opt.timestep
            d.ctrl[0] = 0.15 * math.sin(t * 1.0)
            d.ctrl[1] = -0.25  # graceful lean back
            d.ctrl[2] = 0.35   # lamp neck forward
            target_pan = smooth_target(t, pan_wp)
            target_tilt = smooth_target(t, tilt_wp)
            d.ctrl[3] = target_pan
            d.ctrl[4] = target_tilt
            mujoco.mj_step(m, d)

            q = d.qpos[3:7]
            cz = max(-1.0, min(1.0, 1.0 - 2.0 * (q[1] ** 2 + q[2] ** 2)))
            tilt_deg = math.degrees(math.acos(cz))
            max_base_tilt_deg = max(max_base_tilt_deg, tilt_deg)

            if step > 250:
                peak_shoulder_nm = max(peak_shoulder_nm, abs(float(d.actuator_force[1])))
                peak_wrist_nm = max(peak_wrist_nm, abs(float(d.actuator_force[4])))
            if abs(t - 1.45) < 0.02 or abs(t - 2.75) < 0.02:
                nod_errors.append(abs(math.degrees(float(d.qpos[11]) - target_tilt)))
            if abs(t - 2.05) < 0.02 or abs(t - 3.35) < 0.02:
                shake_errors.append(abs(math.degrees(float(d.qpos[10]) - target_pan)))

        return {
            "total_mass_g": round(float(np.sum(m.body_mass)) * 1000.0, 1),
            "max_base_tilt_deg": round(max_base_tilt_deg, 2),
            "peak_shoulder_pct_stall": round(peak_shoulder_nm / 1.47 * 100.0, 1),
            "peak_mg90s_pct_stall": round(peak_wrist_nm / 0.18 * 100.0, 1),
            "nod_err_deg": round(float(np.mean(nod_errors)), 2),
            "shake_err_deg": round(float(np.mean(shake_errors)), 2),
        }

    nom = simulate(0.0)
    overload = simulate(0.95)  # Proven failure control (+950 g overweight brick on MG90S wrist!)

    checks = {
        "no_base_tipover": nom["max_base_tilt_deg"] < 3.0,
        "shoulder_torque_safe_lt_50pct": nom["peak_shoulder_pct_stall"] < 50.0,
        "wrist_mg90s_torque_safe_lt_55pct": nom["peak_mg90s_pct_stall"] < 55.0,
        "nod_yes_tracks_lt_3deg": nom["nod_err_deg"] < 3.0,
        "shake_no_tracks_lt_3deg": nom["shake_err_deg"] < 3.0,
        "overload_control_fails_as_expected": overload["peak_mg90s_pct_stall"] > 80.0 or overload["nod_err_deg"] > 5.0,
        "all_stls_print_clean": all(p["stl_check_pass"] for p in manifest),
    }
    report = {
        "project": "lamp_robot",
        "all_pass": all(checks.values()),
        "checks": checks,
        "nominal": nom,
        "overload_control": overload,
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
