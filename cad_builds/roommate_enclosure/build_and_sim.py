#!/usr/bin/env python3
"""
Build 3: Roommate Back Cover, Pi 5 Sled & TPU Desk Feet — Completes Joona's Printed head.stl!

Matched directly to prints/roommate_concept.py:
- Outer head W=140.0, H=104.0, WALL=2.4 mm, outer fillet R=14.0 mm -> inner cavity 135.2 x 99.2 mm
- Snap-lip clearance 0.25 mm/side -> lip 134.7 x 98.7 mm (plus quick 40 mm fit coupon first!)
- Vertical convection vents keeping Pi 5 heat away from side DHT11 sensor + bottom USB-C cable notch
- Pi 5 sled with exact 58 x 49 mm M2.5 mounting pattern
- TPU 95A high-friction feet matching FEET_H = 8.0 mm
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

W, H, WALL, R = 140.0, 104.0, 2.4, 14.0
LIP_CLEAR = 0.25
INNER_W = W - 2 * WALL - 2 * LIP_CLEAR   # 134.7 mm
INNER_H = H - 2 * WALL - 2 * LIP_CLEAR   # 98.7 mm
INNER_R = R - WALL - LIP_CLEAR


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
    return {
        "name": name,
        "stl": f"stl/{name}.stl",
        "step": f"step/{name}.step",
        "filament": filament,
        "qty": qty,
        "notes": notes,
        "size_mm": size,
        "mass_g_solid": info.get("mass_g", 0),
        "mass_g_est_printed": round(info.get("mass_g", 0) * 0.55, 1),
        "closed": info.get("closed", False),
        "pieces": info.get("pieces", 0),
        "fits_bambu_a1": fits_a1,
        "stl_check_pass": proc.returncode == 0 and fits_a1,
    }


def rounded_rect_plate(w, h, r, thick):
    return cq.Workplane("XY").rect(w, h).extrude(thick).edges("|Z").fillet(r)


def build_parts() -> list[dict]:
    manifest = []

    # 1. Roommate Back Cover (PETG Translucent Teal / PETG Basic) — prints flat outside-down, 0 supports!
    outer = rounded_rect_plate(W, H, R, 2.8)
    lip = (
        rounded_rect_plate(INNER_W, INNER_H, INNER_R, 5.2)
        .cut(rounded_rect_plate(INNER_W - 4.8, INNER_H - 4.8, INNER_R - 2.4, 6.0).translate((0, 0, -0.4)))
        .translate((0, 0, 2.8))
    )
    cover = outer.union(lip)
    # Convection cooling slots on the LEFT side (far from right-side DHT11 vents!)
    for i in range(6):
        cover = cover.faces(">Z").workplane().center(-42 + i * 9, 10).slot2D(46, 3.6, 90).cutThruAll()
    # Bottom USB-C / power cable exit notch + 4x M3 corner screw holes
    cover = (
        cover.faces(">Z").workplane().center(0, -H / 2 + 5).rect(18, 12).cutThruAll()
        .faces(">Z").workplane()
        .pushPoints([(dx, dy) for dx in (-56, 56) for dy in (-38, 38)])
        .circle(1.7).cutThruAll()
    )
    manifest.append(export_part(cover, "back_cover", "PETG Translucent", 1,
        "Print flat outside-down in Translucent Teal PETG! 0.20 mm Standard, zero supports."))

    # 2. Internal Raspberry Pi 5 Mounting Sled (PETG Basic) — exact 58 x 49 mm M2.5 pattern
    sled = (
        cq.Workplane("XY").rect(90, 62).extrude(3.0)
        .faces(">Z").workplane()
        .pushPoints([(dx, dy) for dx in (-29, 29) for dy in (-24.5, 24.5)])
        .circle(3.4).extrude(4.5)
        .faces(">Z").workplane()
        .pushPoints([(dx, dy) for dx in (-29, 29) for dy in (-24.5, 24.5)])
        .circle(1.35).cutThruAll()
        .faces(">Z").workplane().rect(36, 26).cutThruAll()
    )
    manifest.append(export_part(sled, "pi5_sled", "PETG Basic", 1,
        "Exact Raspberry Pi 5 58x49 mm M2.5 standoffs with central airflow cutout."))

    # 3. Non-Slip Anti-Tip Roommate Desk Ski-Feet (TPU 95A, x2) — matches FEET_H = 8.0 mm from roommate_concept.py!
    # Running front-to-back (96 mm span, extending 18 mm past the 60 mm shell) prevents backward tip-over on a 2.2 N nose tap!
    foot = (
        cq.Workplane("XY").slot2D(96, 18, 90).extrude(8.0)
        .faces(">Z").workplane()
        .pushPoints([(0, -22), (0, 22)])
        .circle(1.7).cutThruAll()
    )
    manifest.append(export_part(foot, "roommate_foot_tpu", "TPU 95A", 2,
        "Print 2x in TPU 95A (20% gyroid). 96 mm anti-tip ski-feet (FEET_H = 8.0 mm) stop nose-tap tip-over & sliding!"))

    # 4. Snap-Lip Corner Fit Coupon (PETG, ~7 min print!)
    coupon = (
        cq.Workplane("XY").rect(34, 34).extrude(2.8)
        .union(cq.Workplane("XY").rect(28, 28).extrude(5.0).translate((0, 0, 2.8))
               .cut(cq.Workplane("XY").rect(22, 22).extrude(6.0).translate((0, 0, 2.4))))
    )
    manifest.append(export_part(coupon, "coupon_cover_lip", "PETG Basic", 1,
        "PRINT FIRST (~7 min)! Tests snap-lip corner clearance inside your already-printed head.stl."))

    return manifest


def write_and_run_mujoco(manifest: list[dict]) -> dict:
    xml = """<mujoco model="lovespark_roommate_enclosure">
  <compiler angle="radian" meshdir="stl" autolimits="true"/>
  <option timestep="0.002" integrator="implicitfast" gravity="0 0 -9.81"/>
  <asset>
    <mesh name="back_cover" file="back_cover.stl" scale="0.001 0.001 0.001" inertia="exact"/>
    <mesh name="foot" file="roommate_foot_tpu.stl" scale="0.001 0.001 0.001" inertia="exact"/>
  </asset>
  <worldbody>
    <geom name="desk" type="plane" size="1 1 0.05" friction="0.95 0.01 0.001"/>
    <body name="roommate" pos="0 0 0.001">
      <freejoint name="root"/>
      <!-- Two front-to-back anti-tip TPU ski-feet (96 mm span along Y, mounted at x = +/-48 mm; priority=1 overrides desk friction!) -->
      <geom name="foot_l" type="box" size="0.009 0.048 0.004" pos="-0.048 0 0.004" mass="0.014" priority="1" friction="0.95 0.01 0.001"/>
      <geom name="foot_r" type="box" size="0.009 0.048 0.004" pos=" 0.048 0 0.004" mass="0.014" priority="1" friction="0.95 0.01 0.001"/>
      <!-- Head shell + LCD + Pi 5 + printed back cover -->
      <geom name="head_body" type="box" size="0.070 0.030 0.052" pos="0 0 0.060" mass="0.295" contype="0" conaffinity="0"/>
      <geom name="cover_mesh" type="mesh" mesh="back_cover" pos="0 0.030 0.060" euler="1.5708 0 0" mass="0.032" contype="0" conaffinity="0"/>
    </body>
  </worldbody>
</mujoco>
"""
    model_path = OUT / "model.xml"
    model_path.write_text(xml)

    def simulate(foot_friction=0.95, tap_force_n=2.2):
        spec = mujoco.MjSpec.from_file(str(model_path))
        for g in spec.geoms:
            if g.name in ("foot_l", "foot_r"):
                g.friction[0] = foot_friction
        m = spec.compile()
        d = mujoco.MjData(m)
        bid = mujoco.mj_name2id(m, mujoco.mjtObj.mjOBJ_BODY, "roommate")
        max_tilt = 0.0
        for step in range(800):  # 1.6 s: apply crisp 0.15 s nose-button tap at t = 0.3 s!
            t = step * m.opt.timestep
            d.xfrc_applied[bid, :] = 0.0
            if 0.30 <= t <= 0.45:
                d.xfrc_applied[bid, 1] = tap_force_n  # push along +Y into front nose button
            mujoco.mj_step(m, d)
            q = d.qpos[3:7]
            cz = max(-1.0, min(1.0, 1.0 - 2.0 * (q[1] ** 2 + q[2] ** 2)))
            max_tilt = max(max_tilt, math.degrees(math.acos(cz)))
        slide_mm = abs(float(d.qpos[1])) * 1000.0
        return {"max_tilt_deg": round(max_tilt, 2), "slide_mm": round(slide_mm, 2)}

    nom = simulate(foot_friction=0.95, tap_force_n=2.2)
    slippery_ctrl = simulate(foot_friction=0.10, tap_force_n=2.2)  # Proven failure control: hard plastic vs TPU!

    checks = {
        "no_tipover_on_button_tap": nom["max_tilt_deg"] < 8.0,
        "tpu_feet_hold_under_2mm_slide": nom["slide_mm"] < 2.0,
        "low_friction_control_slides": slippery_ctrl["slide_mm"] > 10.0,
        "all_stls_print_clean": all(p["stl_check_pass"] for p in manifest),
    }
    report = {
        "project": "roommate_enclosure",
        "all_pass": all(checks.values()),
        "checks": checks,
        "nominal": nom,
        "low_friction_control": slippery_ctrl,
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
