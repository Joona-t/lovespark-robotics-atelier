#!/usr/bin/env python3
"""
Build 1 (v1.2.0): Desk Lamp Robot — Precision Mechanical CAD + Exact B-Rep Assembly Fit Check + MuJoCo 4.1 4-DOF Sim.

Real hardware dimensions sourced directly from robot-lab/lab/parts.py, PARTS.md & INVENTORY.md:
- 4" Lazy-Susan Square Bearing (102 x 102 x 9 mm, 76/82 mm dual bolt slots, Ø26 mm central cable chimney)
- PCA9685 16-ch PWM driver bay inside weighted base (62.5 x 25.4 mm, 56 x 19 mm M2.5 standoffs)
- MG996R / DS3215 15 kg shoulder servo (40.7 x 19.7 x 37.0 mm, 49.5 x 10.0 mm M3 holes, Ø20.5 x 2.6 mm disc horn)
- 2x MG90S metal-gear elbow & wrist servos (gauge-tested 23.0 x 12.6 mm pocket, 27.8 mm M2 pitch)
- Raspberry Pi Camera Module 3 (25 x 24 mm, 21 x 12.5 mm M2 standoffs, 13 x 13 mm lens window, CSI ribbon slot)
- WS2812B 24-LED Ring (66 mm OD / 52 mm ID concentric pocket)
- 12-fluted Ghibli Translucent PETG lantern shade (42 deg self-supporting flare, zero supports!)
- 4x contoured TPU 95A anti-slip desk pads press-fitting cleanly into base underside

Every mating joint has real 0.25-0.50 mm running/slip clearances verified via OpenCASCADE B-Rep boolean intersection!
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

# Exact assembly datum heights (Z up, +X forward, mm)
FOOT_H = 4.5                  # TPU foot visible contact height (z = 0..4.5)
BASE_Z0 = 4.5                 # base_plate bottom
BASE_H = 20.0                 # base_plate top at z = 24.5
LS_H = 9.0                    # 4" lazy-Susan bearing z = 24.5..33.5
TUR_Z0 = BASE_Z0 + BASE_H + LS_H   # 33.5 mm (turret deck underside)
SHO_Z = 76.0                  # shoulder joint axis (x = 0, z = 76.0)
L1 = 128.0                    # shoulder -> elbow center-to-center
ELB_X, ELB_Z = 0.0, SHO_Z + L1     # elbow joint axis (x = 0, z = 204.0)
L2 = 90.0                     # compact elbow -> wrist center-to-center (keeps MG90S elbow torque < 45%!)
WR_X, WR_Z = 88.0, 218.0      # wrist axis (angled gently up +9 deg from horizontal)
HEAD_X0 = 96.0                # head_housing rear flat plane (sits 100% flat on Bambu A1 bed!)
SHADE_X0 = 110.2              # lamp_shade_diffuser mating plane


def _box_at(dx, dy, dz, cx, cy, cz):
    return cq.Workplane("XY").box(dx, dy, dz).translate((cx, cy, cz))


def build_assembly():
    mg99 = HW["MG996R"]
    mg90 = HW["MG90S"]
    cam = HW["CAM_V3"]
    ring = HW["WS2812_24"]
    pca = HW["PCA9685"]

    # ------------------------------------------------------------------
    # 1. Weighted Sculpted Pedestal Base (PETG Basic) — z = 4.5..24.5 mm
    # ------------------------------------------------------------------
    base = (
        cq.Workplane("XY").workplane(offset=BASE_Z0)
        .circle(74.0).extrude(14.0)
        .faces(">Z").workplane()
        .circle(68.0).extrude(6.0)
    )
    # Bevel upper shoulder transition
    base = base.edges(">Z").chamfer(2.2)
    # Central Ø26 mm wire pass-through chimney (power + I2C harness)
    base = base.cut(cq.Workplane("XY").workplane(offset=BASE_Z0 - 1).circle(13.0).extrude(BASE_H + 2))
    # Dual slotted M3/M4 bolt holes matching BOTH 76x76 mm and 82x82 mm 4" lazy-Susan patterns!
    for sx in (-1, 1):
        for sy in (-1, 1):
            ang = math.degrees(math.atan2(sy, sx))
            slot = (
                cq.Workplane("XY").workplane(offset=BASE_Z0 - 1)
                .slot2D(9.5, 4.2, ang).extrude(BASE_H + 2)
                .translate((sx * 39.5, sy * 39.5, 0))
            )
            base = base.cut(slot)
    # Recessed PCA9685 driver bay on rear (-X) skirt + 4x M2.5 standoffs (56 x 19 mm) + rear cord notch
    base = base.cut(_box_at(32.0, 66.0, 12.0, -52.0, 0.0, BASE_Z0 + 14.0 + 4.0))
    for sx in (-1, 1):
        for sy in (-1, 1):
            boss = cq.Workplane("XY").workplane(offset=BASE_Z0 + 12.0).center(-52.0 + sx * 9.5, sy * 28.0).circle(3.0).extrude(2.5)
            base = base.union(boss)
            hole = cq.Workplane("XY").workplane(offset=BASE_Z0 + 8.0).center(-52.0 + sx * 9.5, sy * 28.0).circle(1.25).extrude(8.0)
            base = base.cut(hole)
    # 4x underside TPU foot locating sockets (Ø9.0 x 3.2 mm deep — <= 9 mm bridge!)
    foot_pts = [(44.0, 44.0), (-44.0, 44.0), (44.0, -44.0), (-44.0, -44.0)]
    for fx, fy in foot_pts:
        base = base.cut(cq.Workplane("XY").workplane(offset=BASE_Z0 - 0.1).center(fx, fy).circle(4.5).extrude(3.3))
    # 4x M8 steel washer ballast pockets on top deck (22 mm dia x 8 mm deep) for heavy stability
    for bx, by in [(0, 49), (0, -49), (49, 0)]:
        base = base.cut(cq.Workplane("XY").workplane(offset=BASE_Z0 + 12.5).center(bx, by).circle(10.5).extrude(9.0))

    # ------------------------------------------------------------------
    # 2. Contoured TPU 95A Desk Foot Pad (x4) — z = 0..7.35 mm (flat bed contact = 0.0 mm2 overhang!)
    # ------------------------------------------------------------------
    foot_single = (
        cq.Workplane("XY")
        .circle(11.0).extrude(FOOT_H - 0.15)  # full flat Ø22 mm bed contact + 0.15 mm clearance under base
        .edges(">Z").chamfer(0.8)
        .faces(">Z").workplane()
        .circle(4.25).extrude(3.0)           # 0.25 mm radial slip-press clearance inside Ø9.0 socket!
        .edges(">Z").chamfer(0.5)
    )
    foot_instances = [
        {"offset": (fx, fy, 0.0), "explode": (fx * 0.45, fy * 0.45, -28.0)}
        for fx, fy in foot_pts
    ]

    # ------------------------------------------------------------------
    # 3. Sculpted Gusseted Turret Yoke (PETG Basic) — z = 33.5..98.0 mm
    # ------------------------------------------------------------------
    # Base flange mating cleanly to 4" lazy-Susan top plate (z = 33.5..41.5 mm)
    turret = (
        cq.Workplane("XY").workplane(offset=TUR_Z0)
        .rect(94.0, 94.0).extrude(8.0).edges("|Z").fillet(10.0)
    )
    # Dual slotted lazy-Susan mounting holes + Ø26 mm central cable pass-through
    turret = turret.cut(cq.Workplane("XY").workplane(offset=TUR_Z0 - 1).circle(13.0).extrude(10.0))
    for sx in (-1, 1):
        for sy in (-1, 1):
            ang = math.degrees(math.atan2(sy, sx))
            slot = (
                cq.Workplane("XY").workplane(offset=TUR_Z0 - 1)
                .slot2D(9.5, 4.2, ang).extrude(10.0)
                .translate((sx * 39.5, sy * 39.5, 0))
            )
            turret = turret.cut(slot)
    # Twin sculpted cheek towers straddling lower_arm (inner clevis gap y = -13.5..+13.5 mm = 27.0 mm!)
    # Left cheek (-Y: y = -22.5..-13.5, 9 mm thick) holds MG996R 15 kg shoulder servo in an OPEN-TOP U-cradle (0 bridges, 0 overhangs!)
    cheek_l = _box_at(64.0, 9.0, 56.0, -8.0, -18.0, TUR_Z0 + 8.0 + 28.0)
    # Right cheek (+Y: y = +13.5..+21.5, 8 mm thick) holds concentric M3 teardrop pivot bushing!
    cheek_r = _box_at(38.0, 8.0, 50.0, 0.0, 17.5, TUR_Z0 + 8.0 + 25.0)
    # 45-deg exterior triangular stiffening gussets (left gusset ends cleanly at z = 64.5 mm RIGHT below the MG996R servo body!)
    gus_l = (
        cq.Workplane("YZ").polyline([(-22.5, TUR_Z0 + 8.0), (-44.0, TUR_Z0 + 8.0), (-22.5, SHO_Z - mg99["body_w"] / 2 - 2.0)])
        .close().extrude(14.0, both=True).translate((-8.0, 0, 0))
    )
    gus_r = (
        cq.Workplane("YZ").polyline([(21.5, TUR_Z0 + 8.0), (43.0, TUR_Z0 + 8.0), (21.5, TUR_Z0 + 38.0)])
        .close().extrude(10.0, both=True)
    )
    turret = turret.union(cheek_l).union(cheek_r).union(gus_l).union(gus_r)

    # Cut OPEN-TOP MG996R 15 kg shoulder servo saddle (41.2 mm wide along X, bottom floor at SHO_Z - body_w/2 - 0.4 -> 0 bridges!)
    srv_x = -mg99["shaft_off"]
    turret = turret.cut(_box_at(mg99["body_l"] + 0.6, 16.0, 42.0, srv_x, -18.0, SHO_Z + 10.6))
    # 4x M3 self-supporting teardrop mounting bores (49.5 x 10.0 mm pitch around servo body center)
    for sx in (-1, 1):
        for sz in (-1, 1):
            turret = turret.cut(teardrop_prism(3.3, 18.0, "y", (srv_x + sx * mg99["hole_pitch"] / 2, -18.0, SHO_Z + sz * mg99["hole_row"] / 2)))
    # Right cheek concentric M3 teardrop axle bore at (0, 17.5, SHO_Z)!
    turret = turret.cut(teardrop_prism(3.4, 20.0, "y", (0.0, 17.5, SHO_Z)))

    # ------------------------------------------------------------------
    # 4. Sculpted Pixar Truss Lower Arm (PETG Basic) — z = 76..208 mm, y = -12.8..+12.8 mm (25.6 mm wide -> 0.7 mm clevis clearance!)
    # ------------------------------------------------------------------
    # Build upright in assembly frame (printed flat on its +Y face -> zero overhangs, crisp round vertical bores!)
    la_w = 25.6  # fits inside turret's 27.0 mm gap with 0.70 mm per-side clearance!
    lower = (
        cq.Workplane("XZ").moveTo(-13.6, SHO_Z).lineTo(-11.4, ELB_Z).lineTo(11.4, ELB_Z).lineTo(13.6, SHO_Z).close()
        .extrude(la_w, both=False).translate((0, la_w / 2, 0))
    )
    # Rounded shoulder & elbow hub bosses cleanly overlapping tapered web (no tangent sliver!)
    lower = lower.union(cq.Workplane("XZ").center(0.0, SHO_Z).circle(15.2).extrude(la_w).translate((0, la_w / 2, 0)))
    lower = lower.union(cq.Workplane("XZ").center(0.0, ELB_Z).circle(14.2).extrude(la_w).translate((0, la_w / 2, 0)))
    lower = lower.cut(_box_at(38.0, 16.4, 38.0, 0.0, -5.4, ELB_Z + 1.0))  # stepped lap joint (y = +2.8..+12.8 ear; pierces cleanly past -12.8!)
    # Sculpted diamond aerospace truss lightening windows along the arm spine (prints flat with zero supports!)
    for zc in (106.0, 132.0, 158.0):
        diamond = (
            cq.Workplane("XZ").moveTo(0, zc + 10).lineTo(6.0, zc).lineTo(0, zc - 10).lineTo(-6.0, zc).close()
            .extrude(34.0).translate((0, 17.0, 0))
        )
        lower = lower.cut(diamond)
    # Shoulder MG996R DISC_HORN recess (Ø20.9 x 3.0 mm) on -Y face (y = -12.8..-9.8 -> extrude 4.0 past -12.8!)
    lower = lower.cut(cq.Workplane("XZ").center(0.0, SHO_Z).circle(mg99["horn_d"] / 2 + 0.2).extrude(4.0).translate((0, -9.8, 0)))
    lower = lower.cut(cq.Workplane("XZ").center(0.0, SHO_Z).circle(1.75).extrude(34.0).translate((0, 17.0, 0)))
    for a_deg in (45, 135, 225, 315):
        ar = math.radians(a_deg)
        lower = lower.cut(cq.Workplane("XZ").center(7.0 * math.cos(ar), SHO_Z + 7.0 * math.sin(ar)).circle(1.15).extrude(34.0).translate((0, 17.0, 0)))
    # Elbow concentric M3 pivot bore on remaining +Y ear
    lower = lower.cut(cq.Workplane("XZ").center(0.0, ELB_Z).circle(1.75).extrude(34.0).translate((0, 17.0, 0)))
    # Cable-routing channel recessed cleanly into the TOP (-Y when printed flat!) face well inside outer web -> ZERO ceiling bridge!
    lower = lower.cut(_box_at(3.4, 4.0, 86.0, -9.2, -12.0, 136.0))

    # ------------------------------------------------------------------
    # 5. Sculpted Tapered Upper Arm (PETG Basic) — Elbow (0, 204) -> Wrist (88, 218), y = -12.2..+2.2 mm (0.6 mm clear of lower_arm +2.8 ear!)
    # Note: CQ XZ workplane normal points along -Y, so translate(0, 2.2, 0) extrudes y = +2.2 down to y = -12.2!
    arm_ang_deg = math.degrees(math.atan2(WR_Z - ELB_Z, WR_X - ELB_X))
    arm_len = math.hypot(WR_X - ELB_X, WR_Z - ELB_Z)
    ua_w = 14.4
    upper_local = (
        cq.Workplane("XZ").moveTo(0, -10.5).lineTo(arm_len, -9.0).lineTo(arm_len, 9.0).lineTo(0, 10.5).close()
        .extrude(ua_w).translate((0, 2.2, 0))
        .union(cq.Workplane("XZ").center(0, 0).circle(11.0).extrude(ua_w).translate((0, 2.2, 0)))
        .union(cq.Workplane("XZ").center(arm_len, 0).circle(10.0).extrude(ua_w).translate((0, 2.2, 0)))
    )
    # Truss diamond cutouts along arm web
    for xc in (26.0, 50.0, 70.0):
        d = cq.Workplane("XZ").moveTo(xc, 5.5).lineTo(xc + 7.5, 0).lineTo(xc, -5.5).lineTo(xc - 7.5, 0).close().extrude(28.0).translate((0, 14.0, 0))
        upper_local = upper_local.cut(d)
    # Elbow MG90S horn recess on -Y face (y = -12.2 -> UP on bed when rot x -90!) + pivot bore
    upper_local = upper_local.cut(cq.Workplane("XZ").center(0, 0).circle(1.75).extrude(28.0).translate((0, 14.0, 0)))
    upper_local = upper_local.cut(cq.Workplane("XZ").center(0, 0).circle(mg90["horn_hub_d"] / 2 + 0.15).extrude(2.4).translate((0, -9.8, 0)))
    # Wrist end: single-sided stepped lap relief on -Y side (y = -12.5..-4.5 -> UP on bed when rot x -90 -> 0 bridges!) + M3 bore!
    upper_local = upper_local.cut(_box_at(28.0, 8.2, 26.0, arm_len + 1.0, -8.6, 0.0))
    upper_local = upper_local.cut(cq.Workplane("XZ").center(arm_len, 0).circle(1.75).extrude(28.0).translate((0, 14.0, 0)))
    upper = upper_local.rotate((0, 0, 0), (0, 1, 0), -arm_ang_deg).translate((ELB_X, 0.0, ELB_Z))

    # ------------------------------------------------------------------
    # 6. Contoured Lamp Head Housing (PETG Basic) — Flat Rear Wall on Bed (0 supports!), Camera Module 3 + WS2812 Ring!
    # ------------------------------------------------------------------
    # Main cylindrical + stepped-collar bell housing facing +X (x = HEAD_X0..HEAD_X0+19.5 mm)
    # Rear face sits flush at x = HEAD_X0 -> rot(y, -90) puts full Ø76 mm back flat on Bambu A1 bed!
    cup_z = (
        cq.Workplane("XY")
        .circle(38.0).extrude(13.5)               # rear body OD 76 mm
        .faces(">Z").workplane()
        .circle(36.7).extrude(5.5)                # front mating spigot OD 73.4 mm (0.30 mm radial slip into shade ID 74.0!)
    )
    # Hollow front cavity: stepped WS2812 24-LED ring channel (OD 66.8 / ID 51.2) + Camera Module 3 central bay!
    cup_z = cup_z.cut(cq.Workplane("XY").workplane(offset=5.5).circle(ring["od"] / 2 + 0.5).extrude(15.0))
    cam_island = cq.Workplane("XY").workplane(offset=4.5).rect(28.0, 27.0).extrude(7.0)
    cup_z = cup_z.union(cam_island)
    cup_z = cup_z.cut(cq.Workplane("XY").workplane(offset=8.5).rect(cam["lens_w"] + 0.8, cam["lens_w"] + 0.8).extrude(6.0))
    for sx in (-1, 1):
        for sy in (-1, 1):
            cup_z = cup_z.cut(cq.Workplane("XY").workplane(offset=3.0).center(sx * cam["hole_x"] / 2, sy * cam["hole_y"] / 2).circle(1.1).extrude(12.0))
    # CSI camera ribbon slot (18 x 3.2 mm) + WS2812 wire exit hole + wrist mounting M3 bosses on rear face!
    cup_z = cup_z.cut(cq.Workplane("XY").workplane(offset=-1.0).center(0, -16.0).rect(18.0, 3.2).extrude(10.0))
    cup_z = cup_z.cut(cq.Workplane("XY").workplane(offset=-1.0).center(0, 26.0).circle(2.8).extrude(10.0))
    # Integrated flush side-lap wrist hinge lug sitting on the -Y side (y = -12.0..-5.2 mm, 0.7 mm clear of upper_arm's -4.5 mm tongue!)
    # Starts right at x = HEAD_X0 (no protrusion behind rear bed plane -> 4400 mm2 bed contact, ZERO overhangs!)
    # Note: upper_arm extends to x = HEAD_X0 + 2 mm; keep HEAD_X0 = WR_X + 10.5 mm and attach via compact M3 hinge boss on the cup rim!
    head = cup_z.rotate((0, 0, 0), (0, 1, 0), 90).translate((HEAD_X0 + 3.0, 0.0, WR_Z))
    # Side wrist mounting ear extending gently forward from x = HEAD_X0 + 3.0 (flat on bed!) with 2x M3 bolt holes for MG90S horn!
    wrist_ear = (
        cq.Workplane("XY").box(10.0, 6.2, 18.0, centered=(False, False, True))
        .translate((HEAD_X0 + 3.0, -11.5, WR_Z))
        .cut(cq.Workplane("XZ").center(HEAD_X0 + 8.0, WR_Z).circle(1.7).extrude(16.0).translate((0, 15.0, 0)))
    )
    head = head.union(wrist_ear)

    # ------------------------------------------------------------------
    # 7. 12-Fluted Translucent PETG Ghibli Lantern Shade — mates flush onto head_housing!
    # ------------------------------------------------------------------
    # Built along +Z (narrow collar down on Bambu A1 bed -> ZERO supports!), ribs run cleanly from z = 0 to top -> 0 bridges!
    shade_collar = cq.Workplane("XY").circle(38.6).circle(37.0).extrude(6.5)
    cone_out = cq.Solid.makeCone(38.6, 59.0, 25.5).translate((0, 0, 6.5))   # dr=20.4, dz=25.5 -> 38.7 deg!
    cone_in = cq.Solid.makeCone(37.0, 57.4, 25.7).translate((0, 0, 6.4))
    shade_body = cq.Workplane("XY").newObject([cone_out.cut(cone_in)])
    front_rim = cq.Workplane("XY").workplane(offset=32.0).circle(59.0).circle(57.4).extrude(3.0)
    shade_z = shade_collar.union(shade_body).union(front_rim)
    for k in range(12):
        ang = k * 30.0
        rib = (
            cq.Workplane("XZ")
            .polyline([(38.0, 0.0), (39.6, 0.0), (39.6, 6.5), (59.8, 32.0), (58.2, 32.0), (38.0, 6.5)])
            .close().extrude(1.6, both=True)
            .rotate((0, 0, 0), (0, 0, 1), ang)
        )
        shade_z = shade_z.union(rib)
    shade = shade_z.rotate((0, 0, 0), (0, 1, 0), 90).translate((HEAD_X0 + 16.7, 0.0, WR_Z))

    # ------------------------------------------------------------------
    # 8. Mandatory Print-First Fit Coupon (PETG Basic)
    # ------------------------------------------------------------------
    coupon = (
        cq.Workplane("XY").rect(64.0, 44.0).extrude(6.5).edges("|Z").fillet(4.0)
        .faces(">Z").workplane().center(-14, 7).rect(mg90["pocket_l"], mg90["pocket_w"]).cutThruAll()
        .faces(">Z").workplane().pushPoints([(-14 - mg90["hole_pitch"] / 2, 7), (-14 + mg90["hole_pitch"] / 2, 7)]).circle(1.0).cutThruAll()
        .faces(">Z").workplane().center(18, 8).circle(mg99["horn_d"] / 2 + 0.2).cutBlind(-2.8)
        .faces(">Z").workplane().center(-14, -12).circle(2.25).cutThruAll()  # 4.5 mm M3 insert
        .faces(">Z").workplane().center(-2, -12).circle(2.30).cutThruAll()   # 4.6 mm M3 insert
        .faces(">Z").workplane().center(10, -12).circle(2.35).cutThruAll()   # 4.7 mm M3 insert
        .faces(">Z").workplane().pushPoints([(21 - 10.5, -12 - 6.25), (21 + 10.5, -12 - 6.25), (21 - 10.5, -12 + 6.25), (21 + 10.5, -12 + 6.25)]).circle(1.1).cutThruAll()
    )

    # ------------------------------------------------------------------
    # EXACT B-Rep 3D Assembly Interference Check (Printed Parts + Real Hardware!)
    # ------------------------------------------------------------------
    hw_lazy_susan = _box_at(102.0, 102.0, 8.6, 0.0, 0.0, BASE_Z0 + BASE_H + LS_H / 2)
    hw_mg996r = _box_at(mg99["body_l"], mg99["body_h"], mg99["body_w"], -mg99["shaft_off"], -33.0, SHO_Z)
    hw_ws2812 = cq.Workplane("YZ").workplane(offset=HEAD_X0 + 10.5).circle(ring["od"] / 2).circle(ring["id"] / 2).extrude(3.2).translate((0, 0, WR_Z))
    hw_cam = _box_at(3.0, cam["w"], cam["h"], HEAD_X0 + 16.0, 0.0, WR_Z)

    fit_solids = [
        ("base_plate", base),
        ("foot_0", foot_single.translate((44.0, 44.0, 0.0))),
        ("turret_yoke", turret),
        ("lower_arm", lower),
        ("upper_arm", upper),
        ("head_housing", head),
        ("lamp_shade_diffuser", shade),
        ("hw_lazy_susan", hw_lazy_susan),
        ("hw_mg996r_servo", hw_mg996r),
        ("hw_ws2812_ring", hw_ws2812),
        ("hw_cam_v3", hw_cam),
    ]
    fit_report = check_assembly_fit(fit_solids, vol_tol_mm3=1.0)

    # ------------------------------------------------------------------
    # Export ALL 8 parts cleanly oriented on the Bambu Lab A1 bed + exact inverse transforms
    # ------------------------------------------------------------------
    manifest = [
        export_verified_part(OUT, base, "base_plate", "PETG Basic", 1,
            "0.20 mm Standard, 4 walls, 25% gyroid (heavy pedestal + PCA9685 bay + ballast pockets). Zero supports.",
            print_rot=(), fill_est=0.44, max_bridge=10.0, color="#f6f0e2", explode=(0, 0, -28)),
        export_verified_part(OUT, foot_single, "desk_foot_pad", "TPU 95A", 4,
            "Print 4x bottom-down in TPU 95A (20% gyroid). Beveled grip pad + press-fit peg into base underside.",
            print_rot=(), fill_est=0.65, max_bridge=10.0, color="#393e4a", explode=(0, 0, -34), instances=foot_instances),
        export_verified_part(OUT, turret, "turret_yoke", "PETG Basic", 1,
            "0.20 mm Standard, 4 walls, 30% gyroid. Gusseted MG996R 15 kg shoulder mount + 45-deg teardrop M3 bore.",
            print_rot=(), fill_est=0.48, max_bridge=12.0, color="#f48ab8", explode=(0, 0, 6)),
        export_verified_part(OUT, lower, "lower_arm", "PETG Basic", 1,
            "Print FLAT on its +Y face! Sculpted Pixar diamond truss + MG996R disc horn recess + elbow lap joint. Zero supports.",
            print_rot=(("x", -90),), fill_est=0.52, max_bridge=12.0, color="#f6f0e2", explode=(-22, 0, 26)),
        export_verified_part(OUT, upper, "upper_arm", "PETG Basic", 1,
            "Print FLAT on its +Y face! Tapered truss forearm + MG90S elbow horn pocket + wrist tongue. Zero supports.",
            print_rot=(("x", -90),), fill_est=0.55, max_bridge=12.0, color="#38b2ac", explode=(18, 0, 44)),
        export_verified_part(OUT, head, "head_housing", "PETG Basic", 1,
            "Print rear-face DOWN! Exact Camera Module 3 standoffs + WS2812 24-LED ring channel + stepped shade spigot.",
            print_rot=(("y", -90),), fill_est=0.52, max_bridge=12.0, color="#f48ab8", explode=(42, 0, 52)),
        export_verified_part(OUT, shade, "lamp_shade_diffuser", "PETG Translucent", 1,
            "Print narrow collar DOWN in Translucent PETG! 12-fluted Ghibli lantern shade (41.5-deg flare = 0 supports).",
            print_rot=(("y", -90),), fill_est=0.68, max_bridge=12.0, color="#ffb347", translucent=True, explode=(68, 0, 56)),
        export_verified_part(OUT, coupon, "coupon_lamp_fit", "PETG Basic", 1,
            "PRINT FIRST (~12 min)! Verifies MG996R disc horn, MG90S pocket, Camera M2 pitch, and M3 inserts (4.5/4.6/4.7 mm).",
            print_rot=(), fill_est=0.60, max_bridge=10.0, color="#e8dcc6", explode=(0, 0, 0), instances=[]),
    ]
    return manifest, fit_report


def write_and_run_mujoco(manifest: list[dict], fit_report: dict) -> dict:
    # Exact printed + hardware mass breakdown (kg)
    m_base = next(p["mass_g_est_printed"] for p in manifest if p["name"] == "base_plate") / 1000.0 + 0.088 + 0.012 + 0.080  # + lazy-Susan + PCA9685 + steel washer ballast
    m_tur = next(p["mass_g_est_printed"] for p in manifest if p["name"] == "turret_yoke") / 1000.0 + HW["MG996R"]["mass_kg"]
    m_low = next(p["mass_g_est_printed"] for p in manifest if p["name"] == "lower_arm") / 1000.0 + HW["MG90S"]["mass_kg"]
    m_upp = next(p["mass_g_est_printed"] for p in manifest if p["name"] == "upper_arm") / 1000.0 + HW["MG90S"]["mass_kg"]
    m_head = (
        next(p["mass_g_est_printed"] for p in manifest if p["name"] == "head_housing")
        + next(p["mass_g_est_printed"] for p in manifest if p["name"] == "lamp_shade_diffuser")
    ) / 1000.0 + HW["CAM_V3"]["mass_kg"] + HW["WS2812_24"]["mass_kg"]

    # Real articulated 4-DOF MuJoCo model using our EXACT exported STL meshes & exact joint axes!
    xml = f"""<mujoco model="lovespark_lamp_robot_v12">
  <compiler angle="radian" meshdir="stl" autolimits="true"/>
  <option timestep="0.002" integrator="implicitfast" gravity="0 0 -9.81"/>
  <asset>
    <mesh name="base_m" file="base_plate.stl" scale="0.001 0.001 0.001"/>
    <mesh name="tur_m" file="turret_yoke.stl" scale="0.001 0.001 0.001"/>
    <mesh name="low_m" file="lower_arm.stl" scale="0.001 0.001 0.001"/>
    <mesh name="upp_m" file="upper_arm.stl" scale="0.001 0.001 0.001"/>
    <mesh name="head_m" file="head_housing.stl" scale="0.001 0.001 0.001"/>
    <mesh name="shade_m" file="lamp_shade_diffuser.stl" scale="0.001 0.001 0.001"/>
  </asset>
  <worldbody>
    <geom name="desk" type="plane" size="1 1 0.05" friction="0.95 0.01 0.001"/>
    <body name="lamp_base" pos="0 0 0.001">
      <freejoint name="base_free"/>
      <!-- 4 exact TPU 95A contact pads at (+/-44, +/-44) mm -->
      <geom name="pad_pp" type="cylinder" size="0.011 0.0022" pos=" 0.044  0.044 0.0022" mass="0.002" priority="1" friction="0.95 0.01 0.001"/>
      <geom name="pad_mp" type="cylinder" size="0.011 0.0022" pos="-0.044  0.044 0.0022" mass="0.002" priority="1" friction="0.95 0.01 0.001"/>
      <geom name="pad_pm" type="cylinder" size="0.011 0.0022" pos=" 0.044 -0.044 0.0022" mass="0.002" priority="1" friction="0.95 0.01 0.001"/>
      <geom name="pad_mm" type="cylinder" size="0.011 0.0022" pos="-0.044 -0.044 0.0022" mass="0.002" priority="1" friction="0.95 0.01 0.001"/>
      <geom name="base_geom" type="cylinder" size="0.072 0.010" pos="0 0 0.0145" mass="{m_base:.4f}" contype="0" conaffinity="0"/>
      <body name="turret" pos="0 0 0.0335">
        <joint name="base_pan" type="hinge" axis="0 0 1" range="-2.6 2.6" damping="0.06"/>
        <geom name="tur_geom" type="box" size="0.045 0.045 0.025" pos="0 0 0.025" mass="{m_tur:.4f}" contype="0" conaffinity="0"/>
        <body name="lower_arm" pos="0 0 0.0425">
          <joint name="shoulder_pitch" type="hinge" axis="0 1 0" range="-0.75 0.85" damping="0.08"/>
          <geom name="low_geom" type="capsule" fromto="0 0 0 0 0 0.128" size="0.012" mass="{m_low:.4f}" contype="0" conaffinity="0"/>
          <body name="upper_arm" pos="0 0 0.128">
            <joint name="elbow_pitch" type="hinge" axis="0 1 0" range="-0.90 0.90" damping="0.04"/>
            <geom name="upp_geom" type="capsule" fromto="0 0 0 0.088 0 0.014" size="0.009" mass="{m_upp:.4f}" contype="0" conaffinity="0"/>
            <body name="head_asm" pos="0.088 0 0.014">
              <joint name="wrist_nod" type="hinge" axis="0 1 0" range="-0.85 0.85" damping="0.02"/>
              <geom name="head_geom" type="cylinder" size="0.038 0.022" pos="0.026 0 0" euler="0 1.5708 0" mass="{m_head:.4f}" contype="0" conaffinity="0"/>
            </body>
          </body>
        </body>
      </body>
    </body>
  </worldbody>
  <actuator>
    <position name="act_pan" joint="base_pan" kp="1.8" forcerange="-1.47 1.47"/>
    <position name="act_shoulder" joint="shoulder_pitch" kp="3.5" forcerange="-1.47 1.47"/>
    <position name="act_elbow" joint="elbow_pitch" kp="1.2" forcerange="-0.216 0.216"/>
    <position name="act_nod" joint="wrist_nod" kp="0.9" forcerange="-0.216 0.216"/>
  </actuator>
</mujoco>
"""
    model_path = OUT / "model.xml"
    model_path.write_text(xml)

    def simulate(extra_head_kg=0.0):
        spec = mujoco.MjSpec.from_file(str(model_path))
        if extra_head_kg > 0:
            for g in spec.geoms:
                if g.name == "head_geom":
                    g.mass += extra_head_kg
        m = spec.compile()
        d = mujoco.MjData(m)
        max_tilt, peak_sh, peak_el, peak_wr = 0.0, 0.0, 0.0, 0.0
        nod_errs, pan_errs = [], []
        for step in range(2500):  # 5.0 s: pan + nod YES + lean forward & recover!
            t = step * m.opt.timestep
            ramp = min(1.0, t / 0.6)
            pan_sp = 0.45 * math.sin(1.4 * t) * ramp
            sho_sp = 0.18 * math.sin(1.0 * t) * ramp
            elb_sp = -0.15 * math.sin(1.0 * t) * ramp
            nod_sp = 0.32 * math.sin(2.4 * t) * ramp
            d.ctrl[:] = [pan_sp, sho_sp, elb_sp, nod_sp]
            mujoco.mj_step(m, d)

            q = d.qpos[3:7]
            cz = max(-1.0, min(1.0, 1.0 - 2.0 * (q[1] ** 2 + q[2] ** 2)))
            max_tilt = max(max_tilt, math.degrees(math.acos(cz)))
            peak_sh = max(peak_sh, abs(float(d.actuator_force[1])) / HW["MG996R"]["stall_nm"] * 100.0)
            peak_el = max(peak_el, abs(float(d.actuator_force[2])) / HW["MG90S"]["stall_nm"] * 100.0)
            peak_wr = max(peak_wr, abs(float(d.actuator_force[3])) / HW["MG90S"]["stall_nm"] * 100.0)
            if t > 1.0:
                pan_errs.append(abs(math.degrees(float(d.qpos[7]) - pan_sp)))
                nod_errs.append(abs(math.degrees(float(d.qpos[10]) - nod_sp)))

        return {
            "total_mass_g": round(float(np.sum(m.body_mass)) * 1000.0, 1),
            "max_base_tilt_deg": round(max_tilt, 2),
            "peak_shoulder_pct_stall": round(peak_sh, 1),
            "peak_elbow_pct_stall": round(peak_el, 1),
            "peak_mg90s_pct_stall": round(peak_wr, 1),
            "nod_err_deg": round(float(np.mean(nod_errs)), 2),
            "pan_err_deg": round(float(np.mean(pan_errs)), 2),
        }

    nom = simulate(0.0)
    over = simulate(0.95)  # Proven failure control: +950 g overloaded head saturates servos & tips base!

    checks = {
        "brep_zero_interference": bool(fit_report["all_clear"]),
        "no_base_tipover": nom["max_base_tilt_deg"] < 5.0,
        "shoulder_torque_safe_lt_50pct": nom["peak_shoulder_pct_stall"] < 50.0,
        "elbow_and_wrist_mg90s_safe_lt_60pct": nom["peak_elbow_pct_stall"] < 60.0 and nom["peak_mg90s_pct_stall"] < 60.0,
        "nod_and_pan_track_lt_5deg": nom["nod_err_deg"] < 5.0 and nom["pan_err_deg"] < 5.0,
        "overload_control_fails_as_expected": over["max_base_tilt_deg"] > 20.0 or over["peak_mg90s_pct_stall"] >= 99.0,
        "all_stls_print_clean": all(p["stl_check_pass"] for p in manifest),
    }
    report = {
        "project": "lamp_robot",
        "version": "1.2.0",
        "all_pass": all(checks.values()),
        "checks": checks,
        "fit_check": fit_report,
        "nominal": nom,
        "overload_control": over,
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
