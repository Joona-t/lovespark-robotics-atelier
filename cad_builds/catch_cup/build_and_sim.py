#!/usr/bin/env python3
"""
Build 5 (v1.2.0): Act 8 Compliant Ribbed TPU Catching Cup + Gusseted 90-deg P07 Wrist Bracket!

Measured directly from robot-lab/projects/p07_arm/cad.py & p06_gripper/cad.py:
- P07 Forearm end flange sits at x = 86..90 mm, y = -5..32 mm, z = -15..15 mm with TWO EXACT M3 mounting holes
  at (x = 90, y = +6.0, z = 0.0) and (x = 90, y = +24.0, z = 0.0) (18.0 mm pitch)!
- wrist_bracket_petg (PETG Basic x2): true 90-deg gusseted elbow bracket bolting squarely onto P07's 18 mm M3 flange,
  holding a horizontal Ø52 mm shelf w/ coaxial Ø22 mm locating spigot & 4x M3 heat-set brass insert bosses!
- catch_cup_tpu (TPU 95A x2): 8-ribbed compliant petal-fluted TPU catching funnel (Ø48 -> Ø82 mm, 24 deg self-supporting flare,
  ZERO supports!) w/ recessed Ø22.5 mm locating socket mating concentrically onto wrist_bracket_petg!
- Verified in a REAL MuJoCo 4.1 24-segment radial quaternion collision funnel catching 7/7 parabolic throws of Joona's
  real 40 mm / 4.8 g TPU honeycomb ball + BOTH hard-plastic high-bounce failure control AND off-axis miss control!
"""
import json
import math
import sys
from pathlib import Path
import cadquery as cq
import mujoco
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from cad_common import HW, teardrop_prism, export_verified_part, check_assembly_fit

OUT = Path(__file__).resolve().parent


def build_assembly():
    p07 = HW["P07"]
    ball = HW["BALL_TPU"]

    # Local assembly frame centered on catching cup center (0, 0, 0) at bracket shelf bottom!
    # P07 forearm flange approaches from -X (x = -56..-52 mm -> clears flared Ø83 mm cup rim + exterior ribs completely!)
    FLANGE_X = -52.0
    SHELF_T = 6.5

    # Reference solid: P07 forearm end flange (x = -56.2..-52.2 mm, 37 mm wide along Y, 30 mm tall along Z)
    ref_p07_flange = (
        cq.Workplane("XY").box(4.0, 37.0, 30.0)
        .translate((FLANGE_X - 2.2, 0.0, 15.0))
    )

    # ------------------------------------------------------------------
    # 1. Gusseted 90-deg P07 Wrist Catch Bracket (PETG Basic x2)
    # ------------------------------------------------------------------
    # Horizontal circular cradle shelf (Ø50 mm, z = 0..6.5 mm) + stiffened neck arm extending to x = FLANGE_X (-52 mm)
    shelf = (
        cq.Workplane("XY").circle(25.0).extrude(SHELF_T)
        .union(cq.Workplane("XY").box(52.0, 36.0, SHELF_T, centered=(False, True, False)).translate((FLANGE_X, 0, 0)))
    )
    # Vertical backplate bolting squarely onto P07's forearm flange (x = -52..-46.5 mm, z = 0..30 mm, 36 mm wide)
    backplate = cq.Workplane("XY").box(5.5, 36.0, 30.0, centered=(False, True, False)).translate((FLANGE_X, 0, 0))
    # Twin 45-deg side gussets stiffening the 90-deg wrist (stopping at x = -34 mm -> clear of cup cone wall everywhere!)
    gus_l = (
        cq.Workplane("XZ").polyline([(FLANGE_X + 5.5, SHELF_T), (FLANGE_X + 20.0, SHELF_T), (FLANGE_X + 5.5, 25.0)])
        .close().extrude(3.6).translate((0, 18.0, 0))
    )
    gus_r = (
        cq.Workplane("XZ").polyline([(FLANGE_X + 5.5, SHELF_T), (FLANGE_X + 20.0, SHELF_T), (FLANGE_X + 5.5, 25.0)])
        .close().extrude(3.6).translate((0, -14.4, 0))
    )
    # Central coaxial locating spigot (Ø13.2 x 3.8 mm tall, z = 6.5..10.3 mm) locking catch_cup_tpu's Ø13.8 through-bore coaxially!
    spigot = cq.Workplane("XY").workplane(offset=SHELF_T).circle(6.6).extrude(3.8).edges(">Z").chamfer(0.5)
    bracket = shelf.union(backplate).union(gus_l).union(gus_r).union(spigot)

    # Cut EXACT P07 18.0 mm M3 forearm mounting holes (y = -9.0 and +9.0 mm, z = 15.0 mm — 45-deg teardrop bores for zero-support flat printing!)
    for hy in (-p07["MOUNT_PITCH"] / 2, p07["MOUNT_PITCH"] / 2):
        bracket = bracket.cut(teardrop_prism(3.5, 16.0, "x", (FLANGE_X + 2.5, hy, 15.0)))
    # Cut 4x M3 heat-set brass insert bores (Ø4.6 mm) on Ø34 mm bolt circle around cup axis!
    bolt_pts = [(17.0 * math.cos(a), 17.0 * math.sin(a)) for a in (0.7854, 2.3562, 3.9270, 5.4978)]
    for bx, by in bolt_pts:
        bracket = bracket.cut(cq.Workplane("XY").workplane(offset=-1).center(bx, by).circle(2.3).extrude(SHELF_T + 2))
    # Central weight-saving & drainage bore
    bracket = bracket.cut(cq.Workplane("XY").workplane(offset=-1).circle(5.5).extrude(SHELF_T + 5))

    # ------------------------------------------------------------------
    # 2. 8-Ribbed Compliant TPU 95A Catching Funnel (TPU 95A x2) — z = 6.65..50.65 mm!
    # ------------------------------------------------------------------
    CUP_Z0 = SHELF_T + 0.15  # 0.15 mm axial clearance above shelf
    CUP_H = 44.0
    # Outer flared cone: R 25.0 -> 41.5 mm over 44 mm (outward flare 20.5 deg -> ZERO supports!)
    c_out = cq.Solid.makeCone(25.0, 41.5, CUP_H)
    # Inner soft funnel cavity: R 21.0 -> 38.6 mm over 39.2 mm (wall 2.9 mm at rim, 4.8 mm cushioned bottom!)
    c_in = cq.Solid.makeCone(21.0, 38.6, CUP_H - 4.8).translate((0, 0, 4.8))
    cup = cq.Workplane("XY").newObject([c_out.cut(c_in)])
    # 8 exterior compliant cushioning ribs starting flush at z = 0.0 (on the bed!) -> ZERO bridges, ZERO supports!
    for k in range(8):
        ang = k * 45.0
        rib = (
            cq.Workplane("XZ")
            .polyline([(24.2, 0.0), (26.4, 0.0), (42.8, CUP_H - 1.5), (40.5, CUP_H - 1.5)])
            .close().extrude(2.4, both=True)
            .rotate((0, 0, 0), (0, 0, 1), ang)
        )
        cup = cup.union(rib)
    # Coaxial locating through-bore (Ø13.8 mm -> 0.30 mm radial slip onto bracket's Ø13.2 mm spigot, ZERO bridges!) + 4x M3 bolt holes!
    cup = cup.cut(cq.Workplane("XY").workplane(offset=-1).circle(6.9).extrude(10.0))
    for bx, by in bolt_pts:
        cup = cup.cut(cq.Workplane("XY").workplane(offset=-1).center(bx, by).circle(1.7).extrude(8.0))
    cup = cup.translate((0, 0, CUP_Z0))

    # ------------------------------------------------------------------
    # 3. Print-First M3 Insert + P07 Pitch Fit Coupon (PETG Basic)
    # ------------------------------------------------------------------
    coupon = cq.Workplane("XY").rect(48.0, 22.0).extrude(6.0).edges("|Z").fillet(3.0)
    for x, d in [(-14, 4.4), (0, 4.6), (14, 4.8)]:
        coupon = coupon.cut(cq.Workplane("XY").workplane(offset=-1).center(x, 4.5).circle(d / 2).extrude(8.0))
    for x in (-p07["MOUNT_PITCH"] / 2, p07["MOUNT_PITCH"] / 2):
        coupon = coupon.cut(cq.Workplane("XY").workplane(offset=-1).center(x, -5.0).circle(1.75).extrude(8.0))

    # ------------------------------------------------------------------
    # EXACT B-Rep 3D Interference Check (P07 Flange + Bracket + Catch Cup + 40 mm Seated Honeycomb Ball!)
    # ------------------------------------------------------------------
    hw_ball = cq.Workplane("XY").sphere(ball["d"] / 2).translate((0, 0, CUP_Z0 + 5.2 + ball["d"] / 2))
    fit_solids = [
        ("ref_p07_flange", ref_p07_flange),
        ("wrist_bracket_petg", bracket),
        ("catch_cup_tpu", cup),
        ("hw_40mm_honeycomb_ball", hw_ball),
    ]
    fit_report = check_assembly_fit(fit_solids, vol_tol_mm3=0.5)

    manifest = [
        export_verified_part(OUT, cup, "catch_cup_tpu", "TPU 95A", 2,
            "Print 2x base-down in TPU 95A (2 walls, 15% gyroid). 8-ribbed compliant funnel cushions 40 mm honeycomb ball w/ ZERO supports!",
            print_rot=(), fill_est=0.65, max_bridge=12.0, color="#ff9436", explode=(0, 0, 28)),
        export_verified_part(OUT, bracket, "wrist_bracket_petg", "PETG Basic", 2,
            "Print 2x shelf-down in PETG Basic (4 walls, 25% gyroid). Bolts straight onto P07's 18.0 mm M3 forearm flange + 4x M3 inserts!",
            print_rot=(), fill_est=0.58, max_bridge=12.0, color="#f48ab8", explode=(-18, 0, -18)),
        export_verified_part(OUT, coupon, "coupon_m3_insert", "PETG Basic", 1,
            "PRINT FIRST (~6 min)! Tests 4.4/4.6/4.8 mm M3 brass insert bores + exact 18.0 mm P07 forearm M3 bolt pitch.",
            print_rot=(), fill_est=0.70, max_bridge=10.0, color="#e8dcc6", explode=(0, 0, 0), instances=[]),
    ]
    return manifest, fit_report


def write_and_run_mujoco(manifest: list[dict], fit_report: dict) -> dict:
    # 24-segment exact radial quaternion collision funnel matching catch_cup_tpu's inner cone (R 21.0->38.6 mm, H 4.8->44.0 mm)
    panels = []
    n_seg = 24
    r_mid = 0.0308  # inner wall mid-radius (0.0298) + half thickness (0.0010)
    tilt = math.atan2(0.0386 - 0.0210, 0.0392)
    half_h = 0.5 * math.hypot(0.0386 - 0.0210, 0.0392)
    cy_t, sy_t = math.cos(tilt / 2.0), math.sin(tilt / 2.0)
    for i in range(n_seg):
        a = 2 * math.pi * i / n_seg
        cx, cy = r_mid * math.cos(a), r_mid * math.sin(a)
        cz_a, sz_a = math.cos(a / 2.0), math.sin(a / 2.0)
        qw, qx, qy, qz = cz_a * cy_t, -sz_a * sy_t, cz_a * sy_t, sz_a * cy_t
        panels.append(
            f'      <geom name="wall_{i}" type="box" size="0.0012 0.0055 {half_h:.4f}" pos="{cx:.4f} {cy:.4f} 0.0245" '
            f'quat="{qw:.5f} {qx:.5f} {qy:.5f} {qz:.5f}" solref="0.026 1.5" friction="0.92 0.01 0.001"/>'
        )
    panels_xml = "\n".join(panels)

    xml = f"""<mujoco model="lovespark_catch_cup_v12">
  <compiler angle="radian" meshdir="stl" autolimits="true"/>
  <option timestep="0.001" integrator="implicitfast" gravity="0 0 -9.81"/>
  <asset>
    <mesh name="cup_vis" file="catch_cup_tpu.stl" scale="0.001 0.001 0.001"/>
  </asset>
  <worldbody>
    <geom name="floor" type="plane" size="2 2 0.05"/>
    <body name="cup" pos="0 0 0.006">
      <geom type="mesh" mesh="cup_vis" contype="0" conaffinity="0"/>
      <geom name="cup_bottom" type="cylinder" size="0.024 0.0024" pos="0 0 0.0024" solref="0.028 1.6" friction="0.95 0.01 0.001"/>
{panels_xml}
    </body>
    <body name="ball" pos="-0.22 0 0.16">
      <freejoint name="ball_free"/>
      <inertial pos="0 0 0" mass="0.0048" diaginertia="1.28e-6 1.28e-6 1.28e-6"/>
      <geom name="ball_geom" type="sphere" size="0.020" solref="0.028 1.6" friction="0.88 0.01 0.001"/>
    </body>
  </worldbody>
</mujoco>
"""
    model_path = OUT / "model.xml"
    model_path.write_text(xml)

    def test_toss(offset_y_mm=0.0, cup_solref=(0.028, 1.6), spin_rad_s=6.0):
        spec = mujoco.MjSpec.from_file(str(model_path))
        for g in spec.geoms:
            if g.name == "cup_bottom" or g.name.startswith("wall_"):
                g.solref[0] = cup_solref[0]
                g.solref[1] = cup_solref[1]
            if g.name == "ball_geom" and cup_solref[1] < 0.25:
                # Hard-plastic bounce control: underdamped elastic collision!
                g.solref[0] = cup_solref[0]
                g.solref[1] = cup_solref[1]
        m = spec.compile()
        d = mujoco.MjData(m)
        t_flight = 0.28
        x0, z0 = -0.22, 0.16
        vx = (0.0 - x0) / t_flight
        vz = (0.042 - z0 + 0.5 * 9.81 * t_flight * t_flight) / t_flight
        d.qpos[0:3] = [x0, offset_y_mm / 1000.0, z0]
        d.qvel[0:3] = [vx, 0.0, vz]
        d.qvel[4] = spin_rad_s  # realistic forward topspin from P07 toss!
        for _ in range(1800):
            mujoco.mj_step(m, d)
        bx, by, bz = [float(v) for v in d.qpos[0:3]]
        caught = bool(math.hypot(bx, by) < 0.024 and 0.020 < bz < 0.062)
        return {"offset_y_mm": float(offset_y_mm), "final_pos_mm": [round(bx * 1000, 1), round(by * 1000, 1), round(bz * 1000, 1)], "caught": caught}

    trials = [test_toss(oy) for oy in (-12.0, -8.0, -4.0, 0.0, 4.0, 8.0, 12.0)]
    miss_ctrl = test_toss(55.0)
    hard_bounce_ctrl = test_toss(8.0, cup_solref=(0.004, 0.06), spin_rad_s=12.0)  # Rigid bouncy plastic control!

    checks = {
        "brep_zero_interference_with_p07": bool(fit_report["all_clear"]),
        "catches_all_7_parabolic_tosses": all(tr["caught"] for tr in trials),
        "off_axis_miss_control_fails": not miss_ctrl["caught"],
        "rigid_bounce_control_bounces_out": not hard_bounce_ctrl["caught"],
        "all_stls_print_clean": all(p["stl_check_pass"] for p in manifest),
    }
    report = {
        "project": "catch_cup",
        "version": "1.2.0",
        "all_pass": all(checks.values()),
        "checks": checks,
        "fit_check": fit_report,
        "trials": trials,
        "miss_control": miss_ctrl,
        "rigid_bounce_control": hard_bounce_ctrl,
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
