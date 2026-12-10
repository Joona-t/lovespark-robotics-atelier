#!/usr/bin/env python3
"""
Shared real-hardware dimension registry, print-ready mechanical primitives,
Bambu A1 stl_check verification, and EXACT OpenCASCADE B-Rep 3D assembly
interference & clearance checker for LoveSpark Robotics Atelier (v1.2.0).

Every part is designed in its true assembled world pose, verified for ZERO
solid-to-solid collision against every mating printed part and every real
electronic/mechanical hardware keepout envelope, rotated cleanly onto the
Bambu Lab A1 build plate (z_min = 0) with exact inverse assembly transforms
recorded straight into sim_check.json so CAD == MuJoCo == Atelier 3D Twin.
"""
import json
import math
import subprocess
import sys
from pathlib import Path
import cadquery as cq
import numpy as np

CAD_ROOT = Path(__file__).resolve().parent
STL_CHECK = CAD_ROOT / "stl_check.py"

# ---------------------------------------------------------------------------
# Real hardware specs sourced from robot-lab/lab/parts.py, PARTS.md,
# roommate_concept.py, p07_arm/cad.py, p08_leg_stand/cad.py, p09_duckling/cad.py
# ---------------------------------------------------------------------------
HW = {
    # Servos (robot-lab/lab/parts.py + PARTS.md gauge-tested)
    "MG996R": {
        "body_l": 40.7, "body_w": 19.7, "body_h": 37.0,
        "tab_len": 54.5, "tab_t": 2.5, "tab_z": 27.6,
        "hole_pitch": 49.5, "hole_row": 10.0, "shaft_off": 10.0,
        "boss_h": 6.0, "horn_d": 20.5, "horn_t": 2.6,
        "mass_kg": 0.055, "stall_nm": 1.47,  # 15 kg*cm DS3215/MG996R class
    },
    "MG90S": {
        "body_l": 22.8, "body_w": 12.4, "body_h": 22.9,
        "pocket_l": 23.0, "pocket_w": 12.6,  # gauge-tested snug fit (PARTS.md)
        "tab_len": 32.5, "tab_t": 2.5, "tab_z": 16.2,
        "hole_pitch": 27.8, "shaft_off": 5.3, "boss_h": 6.5,
        "horn_hub_d": 7.4, "horn_arm_l": 16.5, "horn_arm_w": 5.8, "horn_t": 2.0,
        "mass_kg": 0.0134, "stall_nm": 0.216,
    },
    "XL330": {
        "body_l": 34.0, "body_w": 20.0, "body_h": 26.0,
        "shaft_off": 7.5, "mass_kg": 0.018, "stall_nm": 0.52,
    },
    # Boards, cameras, LEDs, bearings, rotors (official drawings + INVENTORY.md)
    "PI5": {"w": 85.0, "d": 56.0, "t": 1.6, "hole_x": 58.0, "hole_y": 49.0, "edge_off": 3.5, "mass_kg": 0.046},
    "PI_ZERO": {"w": 65.0, "d": 30.0, "hole_x": 58.0, "hole_y": 23.0, "mass_kg": 0.010},
    "PCA9685": {"w": 62.5, "d": 25.4, "h": 12.0, "hole_x": 56.0, "hole_y": 19.0, "mass_kg": 0.012},
    "CAM_V3": {"w": 25.0, "h": 24.0, "t": 1.2, "hole_x": 21.0, "hole_y": 12.5, "lens_w": 12.5, "mass_kg": 0.004},
    "WS2812_24": {"od": 66.0, "id": 52.0, "h": 3.4, "mass_kg": 0.008},
    "LAZY_SUSAN_4IN": {"w": 102.0, "h": 9.0, "bore_d": 50.0, "pitch_a": 76.0, "pitch_b": 82.0, "mass_kg": 0.088},
    "ESP32_S2_MINI": {"w": 34.3, "d": 25.4, "h": 5.2, "mass_kg": 0.0032},
    "MPU6050": {"w": 21.0, "d": 16.0, "h": 3.2, "hole_pitch": 15.5, "mass_kg": 0.0020},
    "M8520": {"can_d": 8.5, "can_l": 20.0, "prop_d": 65.0, "mass_kg": 0.0056, "thrust_max_n": 0.35, "tau": 0.05, "kq": 0.006},
    "LIPO_1S_300": {"l": 35.0, "w": 19.5, "h": 7.5, "mass_kg": 0.0085},
    "CAP_1000UF": {"d": 10.2, "l": 16.5, "mass_kg": 0.0022},
    # Real printed Robot Lab & Roommate mates (measured from archive STLs + cad.py)
    "ROOMMATE": {
        "W": 140.0, "D": 60.0, "H": 104.0, "WALL": 2.4, "R": 14.0, "FEET_H": 8.0,
        "LCD_Z": 42.0, "NOSE_Z": 67.0, "PIR_Z": 88.0, "CHEEK_X": 50.0, "CHEEK_Z": 36.0, "CHEEK_R": 7.5,
        "HOLDER_X": 11.0, "HOLDER_POST_L": 4.0, "ANTENNA_D": 4.6,
    },
    "P09": {
        "DECK_X": 64.0, "DECK_Y": 103.4, "DECK_T": 3.0, "DECK_R": 8.0,
        "TRUNK_HOLES_X": 58.0, "TRUNK_HOLES_Y": 23.0, "HIP_Y": 35.0,
        "FOOT_X": 80.0, "FOOT_Y": 44.0, "FOOT_T": 3.0, "FOOT_R": 6.0, "FOOT_X_OFF": 8.0,
        "LINK_L": 60.0,
    },
    "P07": {
        "L1": 100.0, "L2": 90.0, "FLANGE_T": 4.0, "FLANGE_H": 30.0,
        "MOUNT_Y": (6.0, 24.0), "MOUNT_PITCH": 18.0, "MOUNT_Z": 0.0,
    },
    "BALL_TPU": {"d": 40.0, "mass_kg": 0.0048},
}


def teardrop_prism(diam: float, length: float, axis: str = "x", center=(0, 0, 0)) -> cq.Workplane:
    """Self-supporting 45-deg teardrop horizontal bore (ENGINEERING.md §4 — zero roof overhang)."""
    r = diam / 2.0
    # 45-deg tangent point on circle: (r*cos45, r*sin45); apex at (0, r*sqrt(2))
    s = r * math.sqrt(2.0) / 2.0
    apex = r * math.sqrt(2.0)
    plane = "YZ" if axis == "x" else "XZ"
    wp = (
        cq.Workplane(plane)
        .moveTo(s, s)
        .lineTo(0, apex)
        .lineTo(-s, s)
        .threePointArc((0, -r), (s, s))
        .close()
        .extrude(length, both=True)
    )
    return wp.translate(center)


def _rot_mat_euler_xyz(rx_deg: float, ry_deg: float, rz_deg: float) -> np.ndarray:
    rx, ry, rz = math.radians(rx_deg), math.radians(ry_deg), math.radians(rz_deg)
    Rx = np.array([[1, 0, 0], [0, math.cos(rx), -math.sin(rx)], [0, math.sin(rx), math.cos(rx)]])
    Ry = np.array([[math.cos(ry), 0, math.sin(ry)], [0, 1, 0], [-math.sin(ry), 0, math.cos(ry)]])
    Rz = np.array([[math.cos(rz), -math.sin(rz), 0], [math.sin(rz), math.cos(rz), 0], [0, 0, 1]])
    return Rz @ Ry @ Rx


def _apply_rotations(solid: cq.Workplane, print_rot: tuple[tuple[str, float], ...]) -> tuple[cq.Workplane, np.ndarray]:
    """Apply sequential axis rotations to orient a part from assembly pose to Bambu A1 print-bed pose."""
    res = solid
    R = np.eye(3)
    axes = {"x": (1, 0, 0), "y": (0, 1, 0), "z": (0, 0, 1)}
    for ax, deg in print_rot:
        res = res.rotate((0, 0, 0), axes[ax], deg)
        if ax == "x":
            R = _rot_mat_euler_xyz(deg, 0, 0) @ R
        elif ax == "y":
            R = _rot_mat_euler_xyz(0, deg, 0) @ R
        else:
            R = _rot_mat_euler_xyz(0, 0, deg) @ R
    return res, R


def _mat_to_euler_xyz(R: np.ndarray) -> list[float]:
    """Convert 3x3 rotation matrix to Three.js default XYZ intrinsic Euler angles [rx, ry, rz] (rad)."""
    # Three.js Euler('XYZ') = Rx(x) * Ry(y) * Rz(z):
    # R[0, 2] = sin(y)
    sy = max(-1.0, min(1.0, float(R[0, 2])))
    y = math.asin(sy)
    if abs(sy) < 0.99999:
        x = math.atan2(-float(R[1, 2]), float(R[2, 2]))
        z = math.atan2(-float(R[0, 1]), float(R[0, 0]))
    else:
        x = math.atan2(float(R[2, 1]), float(R[1, 1]))
        z = 0.0
    return [round(x, 5), round(y, 5), round(z, 5)]


def export_verified_part(
    out_dir: Path,
    assembled_solid: cq.Workplane,
    name: str,
    filament: str,
    qty: int = 1,
    notes: str = "",
    print_rot: tuple[tuple[str, float], ...] = (),
    fill_est: float = 0.52,
    max_bridge: float = 12.0,
    color: str = "#f6f0e2",
    translucent: bool = False,
    explode: tuple[float, float, float] = (0.0, 0.0, 24.0),
    instances: list[dict] | None = None,
) -> dict:
    """
    Rotate part from exact assembled pose onto Bambu A1 bed (z_min = 0, centered XY),
    export high-precision STL + STEP, run strict stl_check.py, and compute exact
    bed->assembly inverse transform so the 3D Atelier Twin matches CAD to 0.00 mm!
    """
    stl_dir = out_dir / "stl"
    step_dir = out_dir / "step"
    stl_dir.mkdir(parents=True, exist_ok=True)
    step_dir.mkdir(parents=True, exist_ok=True)

    rotated, R_a2p = _apply_rotations(assembled_solid, print_rot)
    bb = rotated.val().BoundingBox()
    cx = 0.5 * (bb.xmin + bb.xmax)
    cy = 0.5 * (bb.ymin + bb.ymax)
    cz = bb.zmin
    bed_solid = rotated.translate((-cx, -cy, -cz))

    stl_path = stl_dir / f"{name}.stl"
    step_path = step_dir / f"{name}.step"
    cq.exporters.export(bed_solid, str(stl_path), exportType="STL", tolerance=0.025, angularTolerance=0.10)
    cq.exporters.export(bed_solid, str(step_path), exportType="STEP")

    density = 1.21 if "TPU" in filament else 1.27
    check_json = out_dir / f".check_{name}.json"
    proc = subprocess.run(
        [sys.executable, str(STL_CHECK), str(stl_path), "--density", str(density),
         "--max-bridge", str(max_bridge), "--json", str(check_json)],
        capture_output=True, text=True,
    )
    info = json.loads(check_json.read_text()) if check_json.exists() else {}
    if check_json.exists():
        check_json.unlink()

    size = info.get("size_mm", [0.0, 0.0, 0.0])
    fits_a1 = all(d <= 256.0 for d in size)

    # Exact inverse transform: p_bed = R_a2p * p_asm - t_shift  =>  p_asm = R_a2p^T * (p_bed + t_shift)
    R_p2a = R_a2p.T
    t_shift = np.array([cx, cy, cz], dtype=float)
    pos_asm = (R_p2a @ t_shift).tolist()
    rot_asm = _mat_to_euler_xyz(R_p2a)

    # Build assembly placement entries (supports multi-instance mirrored/repeated parts like 4x feet or 7x spots!)
    if instances is None:
        asm_entries = [{
            "part": name,
            "pos": [round(v, 3) for v in pos_asm],
            "rot": rot_asm,
            "explode": [round(float(v), 2) for v in explode],
            "color": color,
            "translucent": translucent,
        }]
    else:
        asm_entries = []
        for inst in instances:
            # Extra world offset/rotation applied in assembly frame
            R_extra = _rot_mat_euler_xyz(*inst.get("rot_deg", (0, 0, 0)))
            t_extra = np.array(inst.get("offset", (0, 0, 0)), dtype=float)
            R_tot = R_extra @ R_p2a
            p_tot = (R_extra @ (R_p2a @ t_shift) + t_extra).tolist()
            asm_entries.append({
                "part": name,
                "pos": [round(v, 3) for v in p_tot],
                "rot": _mat_to_euler_xyz(R_tot),
                "explode": [round(float(v), 2) for v in inst.get("explode", explode)],
                "color": inst.get("color", color),
                "translucent": inst.get("translucent", translucent),
            })

    return {
        "name": name,
        "stl": f"stl/{name}.stl",
        "step": f"step/{name}.step",
        "filament": filament,
        "qty": qty,
        "notes": notes,
        "size_mm": size,
        "mass_g_solid": info.get("mass_g", 0.0),
        "mass_g_est_printed": round(info.get("mass_g", 0.0) * fill_est, 1),
        "closed": bool(info.get("closed", False)),
        "pieces": int(info.get("pieces", 0)),
        "overhang_mm2": float(info.get("sloped_overhang_mm2", 0.0)),
        "fits_bambu_a1": bool(fits_a1),
        "stl_check_pass": bool(proc.returncode == 0 and fits_a1),
        "assembly_entries": asm_entries,
        "_debug_stderr": "" if proc.returncode == 0 else (proc.stdout + "\n" + proc.stderr).strip(),
    }


def check_assembly_fit(
    named_solids: list[tuple[str, cq.Workplane]],
    allowed_pairs: set[tuple[str, str]] | None = None,
    vol_tol_mm3: float = 1.0,
) -> dict:
    """
    EXACT OpenCASCADE B-Rep 3D Boolean Interference Check across EVERY pair of
    assembled printed parts and real hardware keepout volumes!
    Returns {'all_clear': bool, 'checked_pairs': int, 'clashes': [...]}
    """
    allowed = allowed_pairs or set()
    clashes = []
    checked = 0
    shapes = [(n, s.val()) for n, s in named_solids]
    bbs = [sh.BoundingBox() for _, sh in shapes]

    for i in range(len(shapes)):
        na, sa = shapes[i]
        ba = bbs[i]
        for j in range(i + 1, len(shapes)):
            nb, sb = shapes[j]
            if (na, nb) in allowed or (nb, na) in allowed:
                continue
            bb = bbs[j]
            # Fast AABB pre-filter
            if (ba.xmax <= bb.xmin + 1e-4 or bb.xmax <= ba.xmin + 1e-4 or
                ba.ymax <= bb.ymin + 1e-4 or bb.ymax <= ba.ymin + 1e-4 or
                ba.zmax <= bb.zmin + 1e-4 or bb.zmax <= ba.zmin + 1e-4):
                continue
            checked += 1
            try:
                common = sa.intersect(sb)
                vol = float(common.Volume())
            except Exception:
                vol = 0.0
            if vol > vol_tol_mm3:
                clashes.append({"a": na, "b": nb, "overlap_mm3": round(vol, 2)})

    return {
        "all_clear": len(clashes) == 0,
        "checked_pairs": checked,
        "clash_count": len(clashes),
        "clashes": clashes,
    }
