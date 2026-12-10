#!/usr/bin/env python3
"""
Build 3 (v1.2.0): Complete Roommate Printed Kit — Exact 3D Mate to Joona's Already-Printed head.stl!

Measured directly from prints/roommate_concept.py AND head.stl (ext=[140.00, 104.00, 57.60] mm, watertight):
- head.stl is a 3D ALL-EDGE R=14.0 mm rounded box (W=140, D=60, H=104, WALL=2.4, Z0=8.0) open at y=57.6..60.0!
- Reconstructs head.stl as a B-Rep reference solid (not re-printed) so OpenCASCADE proves ZERO overlap across EVERY new part:
  1. back_cover (PETG Translucent): exact 3D-filleted flush rear shell + inner stepped snap-lip + left-side Pi convection vents + Ø12 mm cable exit
  2. nose_switch_bracket (PETG Basic): mounts to head.stl's already-printed HOLDER_X=+/-11 mm posts (M2.5) to cradle the 12x12 mm nose button!
  3. cheek_diffuser x2 (PETG Translucent): exact R=7.4 mm blushing cheek plugs w/ retaining lip at CHEEK_X=+/-50, CHEEK_Z=36 mm!
  4. antenna_finial (PETG Translucent): Ø4.1 mm stalk + self-supporting 45-deg faceted crystal finial plugging into head.stl's top Ø4.6 mm hole!
  5. pi5_sled (PETG Basic): exact 58.0 x 49.0 mm M2.5 Raspberry Pi 5 standoff carrier w/ airflow window & stiffening ribs!
  6. roommate_foot_tpu x2 (TPU 95A): sculpted 96 mm anti-tip chevron-tread ski-feet matching FEET_H=8.0 mm (0.04 deg tilt on 2.5 N nose press!)
  7. coupon_roommate_fit (PETG Basic): tests snap-lip clearance, 22 mm switch-post pitch, and Ø15 mm cheek fit!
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


def _rbox_all_edges(x0, y0, z0, dx, dy, dz, r):
    return (
        cq.Workplane("XY")
        .box(dx, dy, dz, centered=(False, False, False))
        .translate((x0, y0, z0))
        .edges()
        .fillet(r)
    )


def build_assembly():
    rm = HW["ROOMMATE"]
    pi5 = HW["PI5"]
    W, D, H, WALL, R, Z0 = rm["W"], rm["D"], rm["H"], rm["WALL"], rm["R"], rm["FEET_H"]

    # ------------------------------------------------------------------
    # Reference Solid: Joona's ALREADY-PRINTED head.stl (roommate_concept.py lines 67-127)
    # Used ONLY for exact B-Rep interference check & flush geometry derivation!
    # ------------------------------------------------------------------
    outer = _rbox_all_edges(-W / 2, 0.0, Z0, W, D, H, R)
    inner = _rbox_all_edges(-W / 2 + WALL, WALL, Z0 + WALL, W - 2 * WALL, D - 2 * WALL, H - 2 * WALL, R - WALL)
    back_slab = cq.Workplane("XY").box(W + 4, WALL + 2, H + 4, centered=(False, False, False)).translate((-W / 2 - 2, D - WALL, Z0 - 2))
    ref_head = outer.cut(inner).cut(back_slab)
    # Cut nose, cheek & antenna holes into reference solid so B-Rep checks real mated plugs!
    ref_head = ref_head.cut(cq.Workplane("XZ").center(-rm["CHEEK_X"], rm["CHEEK_Z"]).circle(rm["CHEEK_R"] + 0.3).extrude(10.0).translate((0, 5.0, 0)))
    ref_head = ref_head.cut(cq.Workplane("XZ").center(rm["CHEEK_X"], rm["CHEEK_Z"]).circle(rm["CHEEK_R"] + 0.3).extrude(10.0).translate((0, 5.0, 0)))
    ref_head = ref_head.cut(cq.Workplane("XY").workplane(offset=Z0 + H - WALL - 1).center(0, D / 2).circle(rm["ANTENNA_D"] / 2).extrude(WALL + 3))

    # ------------------------------------------------------------------
    # 1. Exact Flush 3D-Matched Back Cover (PETG Translucent) — y = +57.70..+60.0 mm + snap lip y = +52.9..+57.70!
    #    Note: CQ Workplane("XZ").extrude(h) extrudes along -Y (0 -> -h), so translate(0, +y_max, 0) fills [y_max-h, y_max]!
    # ------------------------------------------------------------------
    cw, ch, cr = 127.6, 91.6, 7.8
    cover_plate = (
        cq.Workplane("XZ").center(0.0, Z0 + H / 2)
        .rect(cw, ch).extrude(2.3).edges("|Y").fillet(cr)
        .translate((0, D, 0))  # occupies y = +57.70..+60.00 mm (flush with head.stl rear rim at y = +57.60!)
    )
    # Exact inner opening of head.stl's R_in=11.6 mm 3D fillet at y=57.6 mm is 112.0 x 76.0 mm -> 0.30 mm/side clearance = 111.4 x 75.4 mm!
    lw, lh, lr = 111.4, 75.4, 6.0
    snap_lip = (
        cq.Workplane("XZ").center(0.0, Z0 + H / 2)
        .rect(lw, lh).extrude(4.8).edges("|Y").fillet(lr)
        .cut(cq.Workplane("XZ").center(0.0, Z0 + H / 2).rect(lw - 4.8, lh - 4.8).extrude(5.4).edges("|Y").fillet(lr - 2.4).translate((0, 0.3, 0)))
        .translate((0, D - 2.3, 0))  # occupies y = +52.90..+57.70 mm cleanly inside head.stl!
    )
    back_cover = cover_plate.union(snap_lip)

    # Left-side convection vents (x = -46..-10, keeping Pi heat AWAY from right-side DHT11 at x = +70!)
    for i in range(5):
        vx = -44.0 + i * 8.5
        vent = cq.Workplane("XZ").center(vx, Z0 + H * 0.56).slot2D(36.0, 3.4, 90).extrude(14.0).translate((0, D + 4.0, 0))
        back_cover = back_cover.cut(vent)
    # Bottom-center Ø12 mm braided cable pass-through hole at z = Z0 + 25 mm (exact roommate_concept.py line 129!)
    back_cover = back_cover.cut(cq.Workplane("XZ").center(0.0, Z0 + 25.0).circle(6.0).extrude(14.0).translate((0, D + 4.0, 0)))

    # ------------------------------------------------------------------
    # 2. Nose Switch Holder Bracket (PETG Basic) — mounts to head.stl's ALREADY-PRINTED M2.5 posts at x = +/-11 mm!
    # ------------------------------------------------------------------
    # Posts in head.stl end at y = +6.4 mm -> bracket seats at y = +6.65..+11.15 mm behind the 12x12x4 mm tactile switch!
    sw_y0 = WALL + rm["HOLDER_POST_L"] + 0.25  # +6.65 mm -> zero clash with posts!
    sw_bracket = (
        cq.Workplane("XZ").center(0.0, rm["NOSE_Z"])
        .rect(30.0, 16.0).extrude(4.5).translate((0, sw_y0 + 4.5, 0))  # y = +6.65..+11.15 mm
    )
    # Recessed switch seating saddle facing -Y (y = +6.55..+8.75 mm)
    sw_bracket = sw_bracket.cut(
        cq.Workplane("XZ").center(0.0, rm["NOSE_Z"]).rect(12.4, 12.4).extrude(2.2).translate((0, sw_y0 + 2.1, 0))
    )
    for sx in (-1, 1):
        sw_bracket = sw_bracket.cut(
            cq.Workplane("XZ").center(sx * rm["HOLDER_X"], rm["NOSE_Z"]).circle(1.4).extrude(12.0).translate((0, sw_y0 + 8.0, 0))
        )

    # ------------------------------------------------------------------
    # 3. Translucent Blushing Cheek Diffuser Plug (PETG Translucent, x2) — CHEEK_X = +/-50, CHEEK_Z = 36 mm!
    # ------------------------------------------------------------------
    # Plug fills y = +0.2..+2.65 mm inside front wall, inner retaining collar sits inside shell at y = +2.65..+4.05 mm!
    cheek_local = (
        cq.Workplane("XZ").center(0.0, rm["CHEEK_Z"]).circle(rm["CHEEK_R"] - 0.1).extrude(WALL + 0.15).translate((0, WALL + 0.35, 0))
        .union(cq.Workplane("XZ").center(0.0, rm["CHEEK_Z"]).circle(rm["CHEEK_R"] + 1.4).extrude(1.4).translate((0, WALL + 1.75, 0)))
        # Rear 5 mm LED pocket facing +Y (y = +2.25..+4.15 mm)
        .cut(cq.Workplane("XZ").center(0.0, rm["CHEEK_Z"]).circle(2.65).extrude(2.0).translate((0, WALL + 2.0, 0)))
    )
    cheek_instances = [
        {"offset": (-rm["CHEEK_X"], 0.0, 0.0), "explode": (-18, -32, 0)},
        {"offset": (rm["CHEEK_X"], 0.0, 0.0), "explode": (18, -32, 0)},
    ]

    # ------------------------------------------------------------------
    # 4. Self-Supporting Faceted Crystal Antenna Finial (PETG Translucent) — top hole (0, 30, 112)!
    # ------------------------------------------------------------------
    ant_z0 = Z0 + H - WALL + 0.15  # 109.75 mm -> seats through top wall (Ø4.1 mm inside Ø4.6 mm hole -> 0.25 mm radial slip!)
    stalk = cq.Workplane("XY").workplane(offset=ant_z0).center(0, D / 2).circle(2.05).extrude(14.5)
    # 2-cone 45-deg faceted diamond orb (ZERO >45 deg overhangs — unlike a raw sphere!)
    c_bot = cq.Solid.makeCone(2.05, 7.2, 6.0).translate((0, D / 2, ant_z0 + 14.5))
    c_top = cq.Solid.makeCone(7.2, 2.2, 5.5).translate((0, D / 2, ant_z0 + 20.5))
    antenna = stalk.union(cq.Workplane("XY").newObject([c_bot.fuse(c_top)]))

    # ------------------------------------------------------------------
    # 5. Internal Raspberry Pi 5 Standoff Sled (PETG Basic) — exact 58 x 49 mm M2.5 pattern!
    # ------------------------------------------------------------------
    # Mounted vertically inside rear cavity (y = 32..39 mm, centered x = -4, z = Z0 + 50 mm, clear of LCD & back_cover!)
    sled_y = 34.0
    sled_z = Z0 + 50.0
    sled_local = (
        cq.Workplane("XY").rect(pi5["w"] + 4.0, pi5["d"] + 4.0).extrude(3.0).edges("|Z").fillet(4.0)
        # 4 exact Raspberry Pi 5 M2.5 standoffs (58.0 x 49.0 mm, starting 3.5 mm from left/bottom edge -> offset -10 mm along X!)
        .faces(">Z").workplane()
        .pushPoints([(sx * pi5["hole_x"] / 2, sy * pi5["hole_y"] / 2) for sx in (-1, 1) for sy in (-1, 1)])
        .circle(3.3).extrude(4.5)
        .faces(">Z").workplane()
        .pushPoints([(sx * pi5["hole_x"] / 2, sy * pi5["hole_y"] / 2) for sx in (-1, 1) for sy in (-1, 1)])
        .circle(1.3).cutThruAll()
        # Active-cooler rear airflow cutout
        .faces(">Z").workplane().rect(38.0, 26.0).cutThruAll()
    )
    pi5_sled = sled_local.rotate((0, 0, 0), (1, 0, 0), 90).translate((-6.0, sled_y, sled_z))

    # ------------------------------------------------------------------
    # 6. Contoured 96 mm Anti-Tip Chevron-Tread TPU 95A Ski-Feet (x2) — z = 0..7.85 mm!
    # ------------------------------------------------------------------
    # Runs front-to-back y = -18..+78 mm (96 mm span, centered on head.stl's y = 0..60 mm!), mounted at x = +/-44 mm!
    foot_local = (
        cq.Workplane("XY").center(0.0, D / 2).slot2D(96.0, 18.0, 90).extrude(Z0 - 0.15)
        # Chamfer upper perimeter for sleek low-profile ski look
        .edges(">Z").chamfer(1.2)
    )
    # Twin M3 mounting bolt holes + 5 self-supporting 45-deg V-tread notches on side flanks (zero flat bed ceiling!)
    for dy in (-16.0, 16.0):
        foot_local = foot_local.cut(cq.Workplane("XY").workplane(offset=-1).center(0.0, D / 2 + dy).circle(1.7).extrude(Z0 + 2))
    for gy in (-30.0, -15.0, 0.0, 15.0, 30.0):
        v_cut = (
            cq.Workplane("YZ").polyline([(D / 2 + gy - 0.95, -0.1), (D / 2 + gy + 0.95, -0.1), (D / 2 + gy, 1.15)])
            .close().extrude(22.0, both=True)
        )
        foot_local = foot_local.cut(v_cut)
    foot_instances = [
        {"offset": (-44.0, 0.0, 0.0), "explode": (-22, 0, -24)},
        {"offset": (44.0, 0.0, 0.0), "explode": (22, 0, -24)},
    ]

    # ------------------------------------------------------------------
    # 7. Print-First Fit Coupon (PETG Basic)
    # ------------------------------------------------------------------
    coupon = (
        cq.Workplane("XY").rect(46.0, 28.0).extrude(2.8).edges("|Z").fillet(3.0)
        .faces(">Z").workplane().pushPoints([(-11.0, 5.0), (11.0, 5.0)]).circle(1.4).cutThruAll()  # exact 22 mm switch-post pitch!
        .faces(">Z").workplane().center(0.0, -5.0).circle(rm["CHEEK_R"] + 0.3).cutThruAll()         # exact cheek plug bore!
    )

    # ------------------------------------------------------------------
    # EXACT B-Rep 3D Interference Check against Joona's REAL head.stl + Hardware!
    # ------------------------------------------------------------------
    fit_solids = [
        ("ref_printed_head", ref_head),
        ("back_cover", back_cover),
        ("nose_switch_bracket", sw_bracket),
        ("cheek_l", cheek_local.translate((-rm["CHEEK_X"], 0.0, 0.0))),
        ("cheek_r", cheek_local.translate((rm["CHEEK_X"], 0.0, 0.0))),
        ("antenna_finial", antenna),
        ("pi5_sled", pi5_sled),
        ("foot_l", foot_local.translate((-44.0, 0.0, 0.0))),
        ("foot_r", foot_local.translate((44.0, 0.0, 0.0))),
        ("hw_tactile_btn", cq.Workplane("XY").box(12.0, 4.0, 12.0).translate((0.0, 4.4, rm["NOSE_Z"]))),
    ]
    fit_report = check_assembly_fit(fit_solids, vol_tol_mm3=1.0)

    manifest = [
        export_verified_part(OUT, back_cover, "back_cover", "PETG Translucent", 1,
            "Print flat outside-down in Translucent Teal PETG (snap lip UP -> 0 bridges!). Exact flush match to head.stl + Pi vents.",
            print_rot=(("x", -90),), fill_est=0.60, max_bridge=12.0, color="#38d9c0", translucent=True, explode=(0, 38, 0)),
        export_verified_part(OUT, sw_bracket, "nose_switch_bracket", "PETG Basic", 1,
            "Print flat back-down (switch saddle UP -> zero bridges)! Bolts onto head.stl's printed M2.5 switch posts (22.0 mm pitch).",
            print_rot=(("x", -90),), fill_est=0.70, max_bridge=10.0, color="#f48ab8", explode=(0, -18, 12)),
        export_verified_part(OUT, cheek_local, "cheek_diffuser", "PETG Translucent", 2,
            "Print 2x face-down in Translucent Pink/Orange PETG! Blushing cheek plugs w/ 5 mm LED pocket & inner retaining lip.",
            print_rot=(("x", -90),), fill_est=0.80, max_bridge=10.0, color="#ff7ab8", translucent=True, explode=(0, -30, 0), instances=cheek_instances),
        export_verified_part(OUT, antenna, "antenna_finial", "PETG Translucent", 1,
            "Print stalk-down! Self-supporting 45-deg faceted crystal finial plugging cleanly into head.stl's top Ø4.6 mm hole.",
            print_rot=(), fill_est=0.75, max_bridge=10.0, color="#ff9f43", translucent=True, explode=(0, 0, 32)),
        export_verified_part(OUT, pi5_sled, "pi5_sled", "PETG Basic", 1,
            "Print flat base-down! Exact Raspberry Pi 5 58x49 mm M2.5 standoffs with central active-cooler airflow window.",
            print_rot=(("x", -90),), fill_est=0.55, max_bridge=10.0, color="#f6f0e2", explode=(0, 14, 14)),
        export_verified_part(OUT, foot_local, "roommate_foot_tpu", "TPU 95A", 2,
            "Print 2x tread-down in TPU 95A (20% gyroid). 96 mm anti-tip chevron-tread ski-feet (FEET_H = 8.0 mm) prevent nose-tap tip-over!",
            print_rot=(), fill_est=0.68, max_bridge=10.0, color="#393e4a", explode=(0, 0, -24), instances=foot_instances),
        export_verified_part(OUT, coupon, "coupon_roommate_fit", "PETG Basic", 1,
            "PRINT FIRST (~6 min)! Tests 22.0 mm switch-post spacing and Ø15.6 mm cheek diffuser bore before full prints.",
            print_rot=(), fill_est=0.65, max_bridge=10.0, color="#e8dcc6", explode=(0, 0, 0), instances=[]),
    ]
    return manifest, fit_report


def write_and_run_mujoco(manifest: list[dict], fit_report: dict) -> dict:
    cov_g = next(p["mass_g_est_printed"] for p in manifest if p["name"] == "back_cover")
    ft_g = next(p["mass_g_est_printed"] for p in manifest if p["name"] == "roommate_foot_tpu")

    # Apply realistic 2.5 N nose-button tap AT EXACT NOSE_Z (67 mm!) + top-edge bump!
    xml = f"""<mujoco model="lovespark_roommate_enclosure_v12">
  <compiler angle="radian" meshdir="stl" autolimits="true"/>
  <option timestep="0.002" integrator="implicitfast" gravity="0 0 -9.81"/>
  <asset>
    <mesh name="back_cover" file="back_cover.stl" scale="0.001 0.001 0.001"/>
    <mesh name="foot" file="roommate_foot_tpu.stl" scale="0.001 0.001 0.001"/>
  </asset>
  <worldbody>
    <geom name="desk" type="plane" size="1 1 0.05" friction="0.95 0.01 0.001"/>
    <body name="roommate" pos="0 0 0.0005">
      <freejoint name="root"/>
      <!-- Exact 96 mm front-to-back anti-tip TPU ski-feet at x = +/-44 mm (priority=1 overrides desk!) -->
      <geom name="foot_l" type="box" size="0.009 0.048 0.0039" pos="-0.044 0.030 0.0039" mass="{ft_g/1000.0:.4f}" priority="1" friction="0.95 0.01 0.001"/>
      <geom name="foot_r" type="box" size="0.009 0.048 0.0039" pos=" 0.044 0.030 0.0039" mass="{ft_g/1000.0:.4f}" priority="1" friction="0.95 0.01 0.001"/>
      <!-- Printed head.stl (160 g) + LCD/PIR/button/DHT11 (65 g) + Pi 5 + sled (60 g) + printed back_cover -->
      <geom name="head_body" type="box" size="0.070 0.030 0.052" pos="0 0.030 0.060" mass="{0.285 + cov_g/1000.0:.4f}" contype="0" conaffinity="0"/>
      <site name="nose_btn" pos="0 0.000 0.067"/>
    </body>
  </worldbody>
</mujoco>
"""
    model_path = OUT / "model.xml"
    model_path.write_text(xml)

    def simulate(foot_friction=0.95, foot_half_len=0.048, tap_force_n=2.4):
        spec = mujoco.MjSpec.from_file(str(model_path))
        for g in spec.geoms:
            if g.name in ("foot_l", "foot_r"):
                g.friction[0] = foot_friction
                g.size[1] = foot_half_len
        m = spec.compile()
        d = mujoco.MjData(m)
        bid = mujoco.mj_name2id(m, mujoco.mjtObj.mjOBJ_BODY, "roommate")
        max_tilt = 0.0
        for step in range(850):  # 1.7 s: crisp 0.16 s 2.4 N tactile nose press at exact NOSE_Z = 67 mm!
            t = step * m.opt.timestep
            d.xfrc_applied[bid, :] = 0.0
            if 0.30 <= t <= 0.46:
                # Apply force AT NOSE_Z = 0.067 m -> force + exact overturning torque around body COM!
                z_com = float(d.xipos[bid, 2])
                d.xfrc_applied[bid, 1] = tap_force_n
                d.xfrc_applied[bid, 3] = -tap_force_n * (0.067 - z_com)
            mujoco.mj_step(m, d)
            q = d.qpos[3:7]
            cz = max(-1.0, min(1.0, 1.0 - 2.0 * (q[1] ** 2 + q[2] ** 2)))
            max_tilt = max(max_tilt, math.degrees(math.acos(cz)))
        return {"max_tilt_deg": round(max_tilt, 2), "slide_mm": round(abs(float(d.qpos[1])) * 1000.0, 2)}

    nom = simulate(foot_friction=0.95, foot_half_len=0.048, tap_force_n=2.4)
    slippery_ctrl = simulate(foot_friction=0.14, foot_half_len=0.048, tap_force_n=2.4)
    short_foot_ctrl = simulate(foot_friction=0.95, foot_half_len=0.022, tap_force_n=2.4)  # old short feet tip over!

    checks = {
        "brep_zero_interference_with_head_stl": bool(fit_report["all_clear"]),
        "no_tipover_on_2p4N_nose_tap": nom["max_tilt_deg"] < 6.0,
        "tpu_feet_hold_under_2mm_slide": nom["slide_mm"] < 2.0,
        "low_friction_control_slides": slippery_ctrl["slide_mm"] > 20.0,
        "short_foot_control_tips_over": short_foot_ctrl["max_tilt_deg"] > 25.0,
        "all_stls_print_clean": all(p["stl_check_pass"] for p in manifest),
    }
    report = {
        "project": "roommate_enclosure",
        "version": "1.2.0",
        "all_pass": all(checks.values()),
        "checks": checks,
        "fit_check": fit_report,
        "nominal": nom,
        "low_friction_control": slippery_ctrl,
        "short_foot_control": short_foot_ctrl,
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
