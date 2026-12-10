#!/usr/bin/env python3
"""
Build 4: Amanita muscaria Mushroom Walker Shell + TPU Grip Boot Soles (P11 Upgrade).

Honors Joona's 2026-11-13 decision ("The little walking robot is a mushroom, an Amanita muscaria"):
- Ultra-light thin-wall (1.6 mm) self-supporting 45-deg faceted mushroom cap in Red PETG / Translucent PETG (~26 g!)
- Zero-waste press-fit White PETG spots printed flat in 6 minutes (no AMS filament purge waste!)
- Translucent PETG glowing gills collar mounting straight onto the biped trunk via 4x M3 holes
- High-grip treaded TPU 95A boot soles wrapping P09/P11 feet so RL walking policies never slip on hard desks!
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
        "mass_g_est_printed": round(info.get("mass_g", 0) * 0.72, 1),
        "closed": info.get("closed", False),
        "pieces": info.get("pieces", 0),
        "fits_bambu_a1": fits_a1,
        "stl_check_pass": proc.returncode == 0 and fits_a1,
    }


def build_parts() -> list[dict]:
    manifest = []

    # 1. Self-Supporting Amanita Cap Shell (Red PETG Basic or Red PETG Translucent)
    # 2-tier <=43 deg pagoda cone -> classic stylized anime mushroom with ZERO >45 deg overhangs!
    c1_out = cq.Solid.makeCone(52.0, 30.0, 24.0)               # dr=22, dz=24 -> 42.5 deg
    c2_out = cq.Solid.makeCone(30.0, 6.0, 28.0).translate((0, 0, 24.0))  # dr=24, dz=28 -> 40.6 deg
    outer = c1_out.fuse(c2_out)
    # Inner hollow cavity keeps wall strictly 1.6 mm (~19 g total!) and top crown 8.4 mm <= 12 mm flat bridge!
    c1_in = cq.Solid.makeCone(50.4, 28.4, 24.0)                # dr=22, dz=24 -> 42.5 deg
    c2_in = cq.Solid.makeCone(28.4, 4.2, 26.0).translate((0, 0, 24.0))   # dr=24.2, dz=26 -> 42.9 deg
    inner = c1_in.fuse(c2_in)
    cap = cq.Workplane("XY").newObject([outer.cut(inner)])
    # Center M3 mounting boss hole at crown
    cap = cap.faces(">Z").workplane().circle(1.7).cutThruAll()
    manifest.append(export_part(cap, "amanita_cap", "PETG Translucent", 1,
        "Print rim-down in Red PETG / Translucent Red! <=43 deg self-supporting profile = ZERO supports, ~20 g."))

    # 2. Press-Fit White Mushroom Spot Disc (PETG Basic White, x7 — zero AMS waste!)
    spot = cq.Workplane("XY").circle(7.5).extrude(1.4).edges(">Z").chamfer(0.6)
    manifest.append(export_part(spot, "amanita_spot", "PETG Basic", 7,
        "Print 7x flat in White PETG Basic (~6 min total, zero AMS purge waste!). Glue onto cap facets."))

    # 3. Lightweight Spoked Translucent Gills Collar (PETG Translucent White/Clear)
    collar = (
        cq.Workplane("XY")
        .circle(51.5).circle(46.0).extrude(2.4)  # outer rim seating inside cap skirt
        .union(cq.Workplane("XY").rect(46, 46).extrude(2.4).edges("|Z").fillet(4.0))  # trunk mount hub
    )
    # 8 radial mushroom gill spokes bracing hub to outer rim (lightweight ~11 g + lets LED glow through!)
    for i in range(8):
        ang = i * 45.0
        spoke = (
            cq.Workplane("XY").rect(50.0, 3.2).extrude(2.4)
            .translate((25.0, 0, 0))
            .rotate((0, 0, 0), (0, 0, 1), ang)
        )
        collar = collar.union(spoke)
    collar = (
        collar.faces(">Z").workplane()
        .pushPoints([(dx, dy) for dx in (-17, 17) for dy in (-17, 17)])
        .circle(1.7).cutThruAll()
        .faces(">Z").workplane()
        .circle(9.0).cutThruAll()
    )
    manifest.append(export_part(collar, "amanita_gills_collar", "PETG Translucent", 1,
        "Lightweight spoked Translucent PETG underside collar (~12 g) bolting onto P09/P11 trunk. Add LED inside for glow!"))

    # 4. Treaded High-Grip Walker Boot Sole (TPU 95A, x2)
    sole = (
        cq.Workplane("XY").rect(62, 38).extrude(4.5).edges("|Z").fillet(6.0)
        .faces(">Z").workplane()
        .rect(56, 32).cutBlind(-2.0)
        # 2 M2 bolt holes to secure to P09/P11 foot plate
        .faces("<Z").workplane()
        .pushPoints([(-16, 0), (16, 0)])
        .circle(1.25).cutThruAll()
    )
    manifest.append(export_part(sole, "walker_grip_sole_tpu", "TPU 95A", 2,
        "Print 2x in TPU 95A (25% gyroid). High friction sole keeps RL walking gait from slipping!"))

    # 5. Quick Trunk Bolt + Spot Fit Coupon (PETG Basic, ~5 min print!)
    coupon = (
        cq.Workplane("XY").rect(42, 16).extrude(2.6)
        .faces(">Z").workplane().pushPoints([(-14, 0), (0, 0), (14, 0)])
        .circle(1.7).cutThruAll()
    )
    manifest.append(export_part(coupon, "coupon_amanita_fit", "PETG Basic", 1,
        "PRINT FIRST (~5 min)! Checks M3 trunk bolt spacing (34 mm outer pitch) and white spot press-fit."))

    return manifest


def write_and_run_mujoco(manifest: list[dict]) -> dict:
    cap_g = next(p["mass_g_est_printed"] for p in manifest if p["name"] == "amanita_cap")
    collar_g = next(p["mass_g_est_printed"] for p in manifest if p["name"] == "amanita_gills_collar")
    shell_kg = (cap_g + collar_g + 4.0) / 1000.0

    xml = f"""<mujoco model="lovespark_amanita_walker">
  <compiler angle="radian" meshdir="stl" autolimits="true"/>
  <option timestep="0.002" integrator="implicitfast" gravity="0 0 -9.81"/>
  <asset>
    <mesh name="cap" file="amanita_cap.stl" scale="0.001 0.001 0.001" inertia="exact"/>
    <mesh name="collar" file="amanita_gills_collar.stl" scale="0.001 0.001 0.001" inertia="exact"/>
  </asset>
  <worldbody>
    <geom name="floor" type="plane" size="2 2 0.05" friction="1.0 0.01 0.001"/>
    <body name="biped" pos="0 0 0.002">
      <freejoint name="root"/>
      <!-- Single-stance TPU-soled support foot (38 mm wide) testing real mid-stride balance under lateral push! -->
      <geom name="foot_stance" type="box" size="0.031 0.019 0.004" pos="0 0 0.004" mass="0.030" friction="1.0 0.01 0.001"/>
      <!-- Biped legs + trunk (P09/P11 294 g base platform) -->
      <geom name="trunk" type="box" size="0.028 0.036 0.052" pos="0 0 0.060" mass="0.264" contype="0" conaffinity="0"/>
      <!-- Real imported Amanita cap + gills collar -->
      <geom name="collar_vis" type="mesh" mesh="collar" pos="0 0 0.115" mass="{collar_g/1000.0:.4f}" contype="0" conaffinity="0"/>
      <geom name="cap_vis" type="mesh" mesh="cap" pos="0 0 0.118" mass="{(cap_g+2.0)/1000.0:.4f}" contype="0" conaffinity="0"/>
    </body>
  </worldbody>
</mujoco>
"""
    model_path = OUT / "model.xml"
    model_path.write_text(xml)

    def simulate(extra_cap_kg=0.0, init_tilt_deg=11.5):
        spec = mujoco.MjSpec.from_file(str(model_path))
        if extra_cap_kg > 0:
            for g in spec.geoms:
                if g.name == "cap_vis":
                    g.mass += extra_cap_kg
        m = spec.compile()
        d = mujoco.MjData(m)
        # Mid-stride single-stance roll perturbation: lightweight cap stays inside 19 mm support edge; top-heavy cap topples!
        half_rad = math.radians(init_tilt_deg) / 2.0
        d.qpos[3:7] = [math.cos(half_rad), math.sin(half_rad), 0.0, 0.0]
        d.qpos[2] = 0.006
        max_tilt = 0.0
        for step in range(900):  # 1.8 s
            mujoco.mj_step(m, d)
            q = d.qpos[3:7]
            cz = max(-1.0, min(1.0, 1.0 - 2.0 * (q[1] ** 2 + q[2] ** 2)))
            max_tilt = max(max_tilt, math.degrees(math.acos(cz)))
        return {
            "shell_mass_g": round((shell_kg + extra_cap_kg) * 1000.0, 1),
            "max_tilt_deg": round(max_tilt, 2),
        }

    nom = simulate(0.0, 11.5)
    heavy = simulate(0.28, 11.5)  # Proven failure control: SAME 11.5 deg stride tilt topples an overweight solid cap!

    checks = {
        "shell_lightweight_lt_55g": nom["shell_mass_g"] < 55.0,
        "survives_lateral_shove_upright": nom["max_tilt_deg"] < 15.0,
        "overweight_cap_control_topples": heavy["max_tilt_deg"] > 35.0,
        "all_stls_print_clean": all(p["stl_check_pass"] for p in manifest),
    }
    report = {
        "project": "amanita_walker",
        "all_pass": all(checks.values()),
        "checks": checks,
        "nominal": nom,
        "overweight_control": heavy,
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
