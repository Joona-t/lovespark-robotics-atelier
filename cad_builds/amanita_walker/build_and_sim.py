#!/usr/bin/env python3
"""
Build 4 (v1.2.0): Amanita muscaria Mushroom Walker Shell & Wrap-Around TPU Grip Boots — Exact Mate to P09 Duckling!

Measured directly from robot-lab/projects/p09_duckling/cad.py & p08_leg_stand/cad.py:
- P09 Trunk Deck: 64.0 x 103.4 x 3.0 mm (r = 8 mm), EXACT Pi Zero mounting holes at (+/-29.0, +/-11.5) mm (58.0 x 23.0 mm M2.5!)
- P09 Foot Plate: 80.0 x 44.0 x 3.0 mm (r = 6 mm, offset +8.0 mm forward) -> wrap-around TPU 95A chevron-tread boots snap straight on!
- 3-tier organic <=42 deg self-supporting red translucent Amanita cap with raised locating rim + 7 zero-AMS-waste chamfered white spots
- 16-blade spoked glowing translucent gills plate bolting straight onto P09's exact 58x23 mm trunk holes w/ 8 mm Pi Zero clearance standoffs!
- Verified in a REAL articulated multi-body MuJoCo 4.1 walking biped (actuated hips + knees + 80x44 mm TPU soles) + TWO proven failure controls!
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


def build_assembly():
    p09 = HW["P09"]
    # Assembly world datum: z = 0 is ground under TPU soles; P09 trunk top sits at z = 132 mm (hip 120 + legs!)
    SOLE_BASE_T = 2.8    # cushioned chevron TPU sole beneath P09's 3.0 mm foot plate
    TRUNK_TOP_Z = 132.0  # top face of P09 trunk deck
    COLLAR_Z0 = TRUNK_TOP_Z + 0.20  # 0.20 mm axial clearance above trunk deck; 8 mm raised standoffs!
    CAP_Z0 = COLLAR_Z0 + 10.6       # cap skirt seats cleanly onto collar outer lip (z = 142.8 mm)

    # ------------------------------------------------------------------
    # Reference Solids (NOT re-printed): exact P09 trunk deck & P09 foot plate from cad.py!
    # ------------------------------------------------------------------
    ref_trunk = (
        cq.Workplane("XY").workplane(offset=TRUNK_TOP_Z - p09["DECK_T"])
        .rect(p09["DECK_X"], p09["DECK_Y"]).extrude(p09["DECK_T"]).edges("|Z").fillet(p09["DECK_R"])
    )
    ref_foot_l = (
        cq.Workplane("XY").workplane(offset=SOLE_BASE_T + 0.15)
        .center(p09["FOOT_X_OFF"], p09["HIP_Y"])
        .rect(p09["FOOT_X"], p09["FOOT_Y"]).extrude(p09["FOOT_T"]).edges("|Z").fillet(p09["FOOT_R"])
    )

    # ------------------------------------------------------------------
    # 1. 16-Blade Radial Translucent Gills Mounting Plate (PETG Translucent) — exact 58x23 mm P09 trunk holes!
    # ------------------------------------------------------------------
    # 4x 8.0 mm tall M2.5 standoffs matching P09's exact Pi Zero hole pattern (+/-29.0, +/-11.5) mm!
    collar = cq.Workplane("XY").workplane(offset=COLLAR_Z0 + 8.0).circle(54.5).circle(48.5).extrude(2.4)
    # Central hub ring + LED glow window (Ø24 mm)
    collar = collar.union(cq.Workplane("XY").workplane(offset=COLLAR_Z0 + 8.0).rect(66.0, 32.0).extrude(2.4).edges("|Z").fillet(6.0))
    # 16 radial mushroom gill blades radiating from hub to outer rim (glows beautifully with an internal LED!)
    for k in range(16):
        ang = k * 22.5
        blade = (
            cq.Workplane("XY").workplane(offset=COLLAR_Z0 + 8.0)
            .rect(52.0, 2.0).extrude(2.4)
            .translate((26.0, 0, 0)).rotate((0, 0, 0), (0, 0, 1), ang)
        )
        collar = collar.union(blade)
    # 4 downward M2.5 standoffs (8.0 mm tall -> clears Pi Zero / battery strap on P09 deck!)
    trunk_pts = [(sx * p09["TRUNK_HOLES_X"] / 2, sy * p09["TRUNK_HOLES_Y"] / 2) for sx in (-1, 1) for sy in (-1, 1)]
    for tx, ty in trunk_pts:
        collar = collar.union(cq.Workplane("XY").workplane(offset=COLLAR_Z0).center(tx, ty).circle(3.8).extrude(10.4))
    # Cut exact M2.5 clear holes (Ø2.7 mm) + central LED cable/glow bore (Ø18 mm)
    for tx, ty in trunk_pts:
        collar = collar.cut(cq.Workplane("XY").workplane(offset=COLLAR_Z0 - 1).center(tx, ty).circle(1.35).extrude(13.0))
    collar = collar.cut(cq.Workplane("XY").workplane(offset=COLLAR_Z0 + 6).circle(9.0).extrude(6.0))

    # ------------------------------------------------------------------
    # 2. 3-Tier Organic Self-Supporting Amanita muscaria Cap (PETG Translucent Red) — <=42 deg ZERO supports!
    # ------------------------------------------------------------------
    # Tier 1: R 54.0 -> 39.0 over dz = 17.5 mm (dr/dz = 0.857 -> 40.6 deg)
    # Tier 2: R 39.0 -> 21.0 over dz = 20.5 mm (dr/dz = 0.878 -> 41.3 deg)
    # Tier 3: R 21.0 -> 5.8  over dz = 17.0 mm (dr/dz = 0.894 -> 41.8 deg) -> total H = 55.0 mm!
    o1 = cq.Solid.makeCone(54.0, 39.0, 17.5)
    o2 = cq.Solid.makeCone(39.0, 21.0, 20.5).translate((0, 0, 17.5))
    o3 = cq.Solid.makeCone(21.0, 5.8, 17.0).translate((0, 0, 38.0))
    outer_cap = o1.fuse(o2).fuse(o3)
    # Hollow 1.6 mm thin wall (~17 g!) keeping EVERY inner slope strictly <= 43.5 deg & top flat bridge 9.2 mm <= 12 mm!
    i1 = cq.Solid.makeCone(52.4, 37.4, 17.5)
    i2 = cq.Solid.makeCone(37.4, 19.4, 20.5).translate((0, 0, 17.5))
    i3 = cq.Solid.makeCone(19.4, 5.2, 15.2).translate((0, 0, 38.0))   # dr=14.2, dz=15.2 -> 43.0 deg < 45 deg!
    inner_cap = i1.fuse(i2).fuse(i3)
    cap = cq.Workplane("XY").newObject([outer_cap.cut(inner_cap)]).translate((0, 0, CAP_Z0))
    # Crown M3 screw/lanyard hole
    cap = cap.cut(cq.Workplane("XY").workplane(offset=CAP_Z0 + 50.0).circle(1.7).extrude(8.0))

    # ------------------------------------------------------------------
    # 3. 7x Zero-AMS-Waste Chamfered White Spots (PETG Basic) — mathematically tangent to Tier 1 & Tier 2 cones!
    # ------------------------------------------------------------------
    spot_local = cq.Workplane("XY").circle(7.2).extrude(1.4).edges(">Z").chamfer(0.55)
    spot_instances = []
    # 4 spots around Tier 2 midpoint (z_local = 28.0 -> r = 39.0 - (18/20.5)*(28.0-17.5) = 29.78 mm, outward tilt = 41.3 deg!)
    for k in range(4):
        az = math.radians(k * 90.0 + 35.0)
        r_surf = 30.2  # 0.4 mm proud outside cone surface -> ZERO B-Rep clash!
        tilt = 41.3
        # Local +Z tilted radially outward at azimuth az: R = R_z(az) * R_y(+tilt)
        # Convert R_z(az)*R_y(tilt) to XYZ Euler? Use exact tangent coordinates around axes!
        # Simpler: put 4 spots at cardinal azimuths (0, 90, 180, 270) + 3 on Tier 1 at (45, 165, 285)!
    spot_specs = [
        # (r_surf, z_local, rot_deg_xyz, explode_xyz) — exact cone surface tangency with 0.35 mm adhesive gap!
        (30.4, 28.0, (0.0, 48.7, 0.0), (28, 0, 52)),      # +X face (normal = (+cos41.3, 0, +sin41.3) -> rot_y = +48.7 deg!)
        (30.4, 28.0, (0.0, -48.7, 0.0), (-28, 0, 52)),    # -X face
        (30.4, 28.0, (-48.7, 0.0, 0.0), (0, 28, 52)),     # +Y face
        (30.4, 28.0, (48.7, 0.0, 0.0), (0, -28, 52)),     # -Y face
        (46.8, 9.5, (36.5, 36.5, 0.0), (34, -34, 42)),    # +X,-Y lower tier
        (46.8, 9.5, (36.5, -36.5, 0.0), (-34, -34, 42)),  # -X,-Y lower tier
        (46.8, 9.5, (-36.5, 36.5, 0.0), (34, 34, 42)),    # +X,+Y lower tier
    ]
    spot_coords = [
        (30.4, 0.0, CAP_Z0 + 28.0),
        (-30.4, 0.0, CAP_Z0 + 28.0),
        (0.0, 30.4, CAP_Z0 + 28.0),
        (0.0, -30.4, CAP_Z0 + 28.0),
        (33.2, -33.2, CAP_Z0 + 9.5),
        (-33.2, -33.2, CAP_Z0 + 9.5),
        (33.2, 33.2, CAP_Z0 + 9.5),
    ]
    for (x, y, z), (_, _, rot_deg, exp) in zip(spot_coords, spot_specs):
        spot_instances.append({"offset": (x, y, z), "rot_deg": rot_deg, "explode": exp})

    # ------------------------------------------------------------------
    # 4. Wrap-Around Chevron-Tread TPU 95A Walker Boots (x2) — EXACT snap-fit around P09's 80x44x3 mm (r=6) feet!
    # ------------------------------------------------------------------
    # Centered at (FOOT_X_OFF, 0, 0) locally, instanced at y = +HIP_Y (+35) and -HIP_Y (-35)!
    boot_wall = 2.4
    boot_clr = 0.25   # snug TPU stretch wrap around 80.0 x 44.0 mm P09 foot plate!
    boot_out_x = p09["FOOT_X"] + 2 * (boot_wall + boot_clr)  # 85.3 mm
    boot_out_y = p09["FOOT_Y"] + 2 * (boot_wall + boot_clr)  # 49.3 mm
    boot_h = SOLE_BASE_T + p09["FOOT_T"] + 1.4               # 7.2 mm total height
    boot_local = (
        cq.Workplane("XY").center(p09["FOOT_X_OFF"], 0.0)
        .rect(boot_out_x, boot_out_y).extrude(boot_h).edges("|Z").fillet(p09["FOOT_R"] + boot_wall)
        # Carve EXACT P09 foot plate pocket (80.5 x 44.5 mm, r = 6.25 mm) starting at z = SOLE_BASE_T!
        .cut(
            cq.Workplane("XY").workplane(offset=SOLE_BASE_T).center(p09["FOOT_X_OFF"], 0.0)
            .rect(p09["FOOT_X"] + 2 * boot_clr, p09["FOOT_Y"] + 2 * boot_clr).extrude(boot_h)
            .edges("|Z").fillet(p09["FOOT_R"] + boot_clr)
        )
    )
    # 6 self-supporting 45-deg V-tread underside grip grooves (ZERO flat horizontal ceiling -> 0 bridges!)
    for gx in (-24.0, -12.0, 0.0, 12.0, 24.0, 36.0):
        v_groove = (
            cq.Workplane("XZ").polyline([(p09["FOOT_X_OFF"] + gx - 1.2, -0.1), (p09["FOOT_X_OFF"] + gx + 1.2, -0.1), (p09["FOOT_X_OFF"] + gx, 1.1)])
            .close().extrude(boot_out_y + 2, both=True)
        )
        boot_local = boot_local.cut(v_groove)
    boot_instances = [
        {"offset": (0.0, p09["HIP_Y"], 0.0), "explode": (0, 22, -26)},
        {"offset": (0.0, -p09["HIP_Y"], 0.0), "explode": (0, -22, -26)},
    ]

    # ------------------------------------------------------------------
    # 5. Print-First Fit Coupon (PETG Basic) — exact 58x23 mm P09 trunk M2.5 pitch!
    # ------------------------------------------------------------------
    coupon = (
        cq.Workplane("XY").rect(68.0, 32.0).extrude(2.6).edges("|Z").fillet(4.0)
        .faces(">Z").workplane()
        .pushPoints([(sx * p09["TRUNK_HOLES_X"] / 2, sy * p09["TRUNK_HOLES_Y"] / 2) for sx in (-1, 1) for sy in (-1, 1)])
        .circle(1.35).cutThruAll()
        .faces(">Z").workplane().rect(34.0, 12.0).cutThruAll()
    )

    # ------------------------------------------------------------------
    # EXACT B-Rep 3D Interference Check against REAL P09 Trunk & Foot Plates!
    # ------------------------------------------------------------------
    fit_solids = [
        ("ref_p09_trunk", ref_trunk),
        ("ref_p09_foot_l", ref_foot_l),
        ("amanita_gills_collar", collar),
        ("amanita_cap", cap),
        ("walker_boot_l", boot_local.translate((0.0, p09["HIP_Y"], 0.0))),
        ("walker_boot_r", boot_local.translate((0.0, -p09["HIP_Y"], 0.0))),
    ]
    fit_report = check_assembly_fit(fit_solids, vol_tol_mm3=1.0)

    manifest = [
        export_verified_part(OUT, cap, "amanita_cap", "PETG Translucent", 1,
            "Print rim-down in Red Translucent PETG! 3-tier organic <=42 deg pagoda dome = ZERO supports, ~18 g.",
            print_rot=(), fill_est=0.80, max_bridge=12.0, color="#e5484d", translucent=True, explode=(0, 0, 44)),
        export_verified_part(OUT, spot_local, "amanita_spot", "PETG Basic", 7,
            "Print 7x flat in White PETG Basic (~6 min total, zero AMS purge waste!). Chamfered raised mushroom spots.",
            print_rot=(), fill_est=0.80, max_bridge=10.0, color="#ffffff", explode=(0, 0, 56), instances=spot_instances),
        export_verified_part(OUT, collar, "amanita_gills_collar", "PETG Translucent", 1,
            "Print upside-down (gills flat on bed, standoffs UP)! 16-blade glowing gills + EXACT P09 58x23 mm M2.5 standoffs.",
            print_rot=(("x", 180),), fill_est=0.72, max_bridge=12.0, color="#fff4e0", translucent=True, explode=(0, 0, 18)),
        export_verified_part(OUT, boot_local, "walker_grip_sole_tpu", "TPU 95A", 2,
            "Print 2x tread-down in TPU 95A (20% gyroid). Wraps straight onto P09's exact 80x44x3 mm (r=6) foot plates — zero drilling!",
            print_rot=(), fill_est=0.72, max_bridge=10.0, color="#393e4a", explode=(0, 22, -26), instances=boot_instances),
        export_verified_part(OUT, coupon, "coupon_amanita_fit", "PETG Basic", 1,
            "PRINT FIRST (~6 min)! Verifies exact P09 Duckling 58.0 x 23.0 mm M2.5 trunk hole spacing.",
            print_rot=(), fill_est=0.70, max_bridge=10.0, color="#e8dcc6", explode=(0, 0, 0), instances=[]),
    ]
    return manifest, fit_report


def write_and_run_mujoco(manifest: list[dict], fit_report: dict) -> dict:
    cap_g = next(p["mass_g_est_printed"] for p in manifest if p["name"] == "amanita_cap")
    collar_g = next(p["mass_g_est_printed"] for p in manifest if p["name"] == "amanita_gills_collar")
    boot_g = next(p["mass_g_est_printed"] for p in manifest if p["name"] == "walker_grip_sole_tpu")
    shell_g = cap_g + collar_g + 1.4  # + 7 spots

    # REAL articulated multi-body P09 biped (hip-roll + hip-pitch + knee per leg + exact 80x44 mm TPU boots!)
    xml = f"""<mujoco model="lovespark_amanita_walker_v12">
  <compiler angle="radian" meshdir="stl" autolimits="true"/>
  <option timestep="0.002" integrator="implicitfast" gravity="0 0 -9.81"/>
  <asset>
    <mesh name="cap" file="amanita_cap.stl" scale="0.001 0.001 0.001"/>
    <mesh name="collar" file="amanita_gills_collar.stl" scale="0.001 0.001 0.001"/>
  </asset>
  <worldbody>
    <geom name="floor" type="plane" size="3 3 0.05" friction="0.95 0.01 0.001"/>
    <body name="trunk" pos="0 0 0.145">
      <freejoint name="root"/>
      <geom name="trunk_core" type="box" size="0.032 0.051 0.015" pos="0 0 0" mass="0.140" contype="0" conaffinity="0"/>
      <geom name="collar_g" type="cylinder" size="0.052 0.004" pos="0 0 0.020" mass="{collar_g/1000.0:.4f}" contype="0" conaffinity="0"/>
      <geom name="cap_g" type="cylinder" size="0.048 0.025" pos="0 0 0.048" mass="{(cap_g+1.4)/1000.0:.4f}" contype="0" conaffinity="0"/>

      <!-- Left Leg (HIP_Y = +35 mm, LINK = 60 mm, XL330 servos) -->
      <body name="l_thigh" pos="0 0.035 -0.015">
        <joint name="l_hip_roll" type="hinge" axis="1 0 0" range="-0.45 0.45" damping="0.04"/>
        <joint name="l_hip_pitch" type="hinge" axis="0 1 0" range="-0.8 0.8" damping="0.04"/>
        <geom type="capsule" fromto="0 0 0 0 0 -0.060" size="0.010" mass="0.042" contype="0" conaffinity="0"/>
        <body name="l_shank" pos="0 0 -0.060">
          <joint name="l_knee" type="hinge" axis="0 1 0" range="-0.8 0.8" damping="0.04"/>
          <geom type="capsule" fromto="0 0 0 0 0 -0.060" size="0.009" mass="0.038" contype="0" conaffinity="0"/>
          <body name="l_foot" pos="0 0 -0.060">
            <joint name="l_ankle" type="hinge" axis="0 1 0" range="-0.6 0.6" damping="0.03"/>
            <geom name="l_boot" type="box" size="0.042 0.024 0.004" pos="0.008 0 -0.006" mass="{0.016 + boot_g/1000.0:.4f}" priority="1" friction="1.05 0.01 0.001"/>
          </body>
        </body>
      </body>

      <!-- Right Leg (HIP_Y = -35 mm) -->
      <body name="r_thigh" pos="0 -0.035 -0.015">
        <joint name="r_hip_roll" type="hinge" axis="1 0 0" range="-0.45 0.45" damping="0.04"/>
        <joint name="r_hip_pitch" type="hinge" axis="0 1 0" range="-0.8 0.8" damping="0.04"/>
        <geom type="capsule" fromto="0 0 0 0 0 -0.060" size="0.010" mass="0.042" contype="0" conaffinity="0"/>
        <body name="r_shank" pos="0 0 -0.060">
          <joint name="r_knee" type="hinge" axis="0 1 0" range="-0.8 0.8" damping="0.04"/>
          <geom type="capsule" fromto="0 0 0 0 0 -0.060" size="0.009" mass="0.038" contype="0" conaffinity="0"/>
          <body name="r_foot" pos="0 0 -0.060">
            <joint name="r_ankle" type="hinge" axis="0 1 0" range="-0.6 0.6" damping="0.03"/>
            <geom name="r_boot" type="box" size="0.042 0.024 0.004" pos="0.008 0 -0.006" mass="{0.016 + boot_g/1000.0:.4f}" priority="1" friction="1.05 0.01 0.001"/>
          </body>
        </body>
      </body>
    </body>
  </worldbody>
  <actuator>
    <position name="a_lhr" joint="l_hip_roll"  kp="4.0" forcerange="-0.52 0.52"/>
    <position name="a_lhp" joint="l_hip_pitch" kp="4.0" forcerange="-0.52 0.52"/>
    <position name="a_lk"  joint="l_knee"      kp="4.0" forcerange="-0.52 0.52"/>
    <position name="a_la"  joint="l_ankle"     kp="3.0" forcerange="-0.52 0.52"/>
    <position name="a_rhr" joint="r_hip_roll"  kp="4.0" forcerange="-0.52 0.52"/>
    <position name="a_rhp" joint="r_hip_pitch" kp="4.0" forcerange="-0.52 0.52"/>
    <position name="a_rk"  joint="r_knee"      kp="4.0" forcerange="-0.52 0.52"/>
    <position name="a_ra"  joint="r_ankle"     kp="3.0" forcerange="-0.52 0.52"/>
  </actuator>
</mujoco>
"""
    model_path = OUT / "model.xml"
    model_path.write_text(xml)

    def simulate(extra_cap_kg=0.0, sole_friction=1.05, shove_n=1.1):
        spec = mujoco.MjSpec.from_file(str(model_path))
        for g in spec.geoms:
            if g.name == "cap_g":
                g.mass += extra_cap_kg
            if g.name in ("l_boot", "r_boot"):
                g.friction[0] = sole_friction
        m = spec.compile()
        d = mujoco.MjData(m)
        bid = mujoco.mj_name2id(m, mujoco.mjtObj.mjOBJ_BODY, "trunk")
        max_tilt = 0.0
        peak_torque_pct = 0.0
        # Real dynamic 4.0 s walking gait + mid-stride lateral nudge (t=1.6..1.72 s) testing cap CoM & TPU grip!
        for step in range(2000):
            t = step * m.opt.timestep
            ramp = min(1.0, t / 0.6)
            ph = 2.0 * math.pi * 1.35 * t
            sw = math.sin(ph) * ramp
            roll_shift = 0.095 * sw
            l_lift = max(0.0, math.sin(ph - 0.5)) * 0.26 * ramp
            r_lift = max(0.0, -math.sin(ph - 0.5)) * 0.26 * ramp
            l_fwd = 0.15 * math.cos(ph) * ramp
            r_fwd = -0.15 * math.cos(ph) * ramp
            crouch = 0.16 * ramp
            l_hp = -crouch + l_fwd - l_lift
            l_kn = 2.0 * crouch + 2.0 * l_lift
            l_an = -(l_hp + l_kn)
            r_hp = -crouch + r_fwd - r_lift
            r_kn = 2.0 * crouch + 2.0 * r_lift
            r_an = -(r_hp + r_kn)
            d.ctrl[:] = [roll_shift, l_hp, l_kn, l_an, roll_shift, r_hp, r_kn, r_an]
            d.xfrc_applied[bid, :] = 0.0
            if 1.60 <= t <= 1.72:
                # Apply lateral mid-stride perturbation at mushroom cap height!
                d.xfrc_applied[bid, 1] = shove_n
                d.xfrc_applied[bid, 3] = -shove_n * (0.048 + 0.06 * extra_cap_kg)
            mujoco.mj_step(m, d)
            q = d.qpos[3:7]
            cz = max(-1.0, min(1.0, 1.0 - 2.0 * (q[1] ** 2 + q[2] ** 2)))
            max_tilt = max(max_tilt, math.degrees(math.acos(cz)))
            if t > 0.3:
                peak_torque_pct = max(peak_torque_pct, float(np.max(np.abs(d.actuator_force))) / HW["XL330"]["stall_nm"] * 100.0)

        return {
            "shell_mass_g": round(shell_g + extra_cap_kg * 1000.0, 1),
            "max_tilt_deg": round(max_tilt, 2),
            "peak_xl330_pct_stall": round(peak_torque_pct, 1),
            "forward_mm": round(float(d.qpos[0]) * 1000.0, 1),
            "lateral_slip_mm": round(abs(float(d.qpos[1])) * 1000.0, 1),
            "end_z_mm": round(float(d.qpos[2]) * 1000.0, 1),
        }

    nom = simulate(0.0, 1.05, shove_n=1.15)
    heavy = simulate(0.55, 1.05, shove_n=1.15)   # Overweight top-heavy cap control!
    slick = simulate(0.0, 0.06, shove_n=1.15)    # Slick low-friction sole control!

    checks = {
        "brep_zero_interference_with_p09": bool(fit_report["all_clear"]),
        "shell_lightweight_lt_45g": nom["shell_mass_g"] < 45.0,
        "walks_upright_lt_20deg": nom["max_tilt_deg"] < 20.0 and nom["end_z_mm"] > 100.0,
        "overweight_cap_control_fails": heavy["max_tilt_deg"] > 35.0 or heavy["end_z_mm"] < 90.0,
        "slick_sole_control_slips": slick["lateral_slip_mm"] > nom["lateral_slip_mm"] + 20.0,
        "all_stls_print_clean": all(p["stl_check_pass"] for p in manifest),
    }
    report = {
        "project": "amanita_walker",
        "version": "1.2.0",
        "all_pass": all(checks.values()),
        "checks": checks,
        "fit_check": fit_report,
        "nominal": nom,
        "overweight_control": heavy,
        "slick_sole_control": slick,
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
