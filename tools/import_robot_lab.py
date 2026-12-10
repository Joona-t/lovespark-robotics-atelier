#!/usr/bin/env python3
"""
Read-only CAD & Digital Twin importer for LoveSpark Robotics Atelier.
Reads Joona's real Robot Lab STLs, Ball & Beam twin, and personal print designs
(Roommate head, Cyborg Tendon Hand, Kipina 75) and exports compact indexed JSON
meshes with welded smoothed vertex normals for split-free anime cel outlines.

NEVER modifies source files in iCloud or external repos.
"""
import base64
import json
import os
import struct
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT_MODELS = ROOT / "public" / "assets" / "models"
OUT_TWINS = ROOT / "public" / "assets" / "twins"

HOME = Path.home()
RPI_ARCHIVE = HOME / "Library/Mobile Documents/com~apple~CloudDocs/MacBook Archive 2026-12-03/Desktop/Raspberry Pi"
FABLE_ROBOTICS = HOME / "Library/Mobile Documents/com~apple~CloudDocs/Claude Fable robotics"
COURSEKIT_JSON = HOME / "lovespark-coursekit/examples/robotics/course.json"


def read_stl_triangles(path: Path) -> np.ndarray:
    """Parse binary or ASCII STL into (N, 3, 3) float32 triangles."""
    data = path.read_bytes()
    if len(data) >= 84:
        tri_count = struct.unpack_from("<I", data, 80)[0]
        if 84 + tri_count * 50 == len(data):
            dt = np.dtype([
                ("normal", "<3f4"),
                ("v0", "<3f4"),
                ("v1", "<3f4"),
                ("v2", "<3f4"),
                ("attr", "<u2"),
            ])
            arr = np.frombuffer(data, dtype=dt, offset=84, count=tri_count)
            tris = np.stack([arr["v0"], arr["v1"], arr["v2"]], axis=1).astype(np.float32)
            return tris
    # Fallback ASCII STL
    verts = []
    for line in data.decode("utf-8", errors="ignore").splitlines():
        s = line.strip()
        if s.startswith("vertex"):
            parts = s.split()
            verts.append([float(parts[1]), float(parts[2]), float(parts[3])])
    arr = np.array(verts, dtype=np.float32)
    return arr.reshape(-1, 3, 3)


def pack_mesh(tris: np.ndarray, weld_tol: float = 1e-3, max_tris: int = 0) -> dict:
    """
    Weld vertices, compute both sharp face-weighted normals AND smooth welded
    averaged normals (for continuous anime inverted-hull outlines without splits).
    """
    if max_tris and len(tris) > max_tris:
        # Uniform stride sampling is destructive for topology; instead quantize grid mildly
        # only for ultra-dense meshes if needed; for clean CAD STLs we keep full fidelity.
        pass

    v0, v1, v2 = tris[:, 0], tris[:, 1], tris[:, 2]
    face_n = np.cross(v1 - v0, v2 - v0)
    lens = np.linalg.norm(face_n, axis=1)
    valid = lens > 1e-10
    tris = tris[valid]
    face_n = face_n[valid]  # area-weighted!

    # Welded smooth vertex table (quantized to weld_tol mm)
    flat = tris.reshape(-1, 3)
    keys = np.round(flat / weld_tol).astype(np.int64)
    # Unique welded vertices
    _, inv, counts = np.unique(keys, axis=0, return_inverse=True, return_counts=True)
    n_unique = len(counts)

    # Average welded positions
    pos_unique = np.zeros((n_unique, 3), dtype=np.float64)
    np.add.at(pos_unique, inv, flat)
    pos_unique /= counts[:, None]
    pos_unique = pos_unique.astype(np.float32)

    # Accumulate area-weighted face normals onto welded vertices -> continuous smooth normals!
    smooth_n = np.zeros((n_unique, 3), dtype=np.float64)
    tri_idx = inv.reshape(-1, 3)
    np.add.at(smooth_n, tri_idx[:, 0], face_n)
    np.add.at(smooth_n, tri_idx[:, 1], face_n)
    np.add.at(smooth_n, tri_idx[:, 2], face_n)
    sn_len = np.linalg.norm(smooth_n, axis=1, keepdims=True)
    smooth_n = np.where(sn_len > 1e-10, smooth_n / np.maximum(sn_len, 1e-10), np.array([0.0, 0.0, 1.0])).astype(np.float32)

    indices = tri_idx.astype(np.uint32).reshape(-1)
    bmin = pos_unique.min(axis=0).tolist()
    bmax = pos_unique.max(axis=0).tolist()

    return {
        "v_count": int(n_unique),
        "t_count": int(len(tris)),
        "bbox": [bmin, bmax],
        "v": base64.b64encode(pos_unique.tobytes()).decode("ascii"),
        "sn": base64.b64encode(smooth_n.tobytes()).decode("ascii"),
        "f": base64.b64encode(indices.tobytes()).decode("ascii"),
    }


def load_stl_packed(path: Path, recenter_xy: bool = False, z_floor: bool = False) -> dict:
    tris = read_stl_triangles(path)
    if recenter_xy or z_floor:
        flat = tris.reshape(-1, 3)
        bmin = flat.min(axis=0)
        bmax = flat.max(axis=0)
        shift = np.zeros(3, dtype=np.float32)
        if recenter_xy:
            shift[0] = -0.5 * (bmin[0] + bmax[0])
            shift[1] = -0.5 * (bmin[1] + bmax[1])
        if z_floor:
            shift[2] = -bmin[2]
        tris = tris + shift
    return pack_mesh(tris)


def export_ballbeam_twin():
    p01_sim = RPI_ARCHIVE / "prints/ballbeam/robot-lab/projects/p01_ball_beam/sim"
    p01_print = RPI_ARCHIVE / "prints/ballbeam/robot-lab/projects/p01_ball_beam/print"
    twin_dir = RPI_ARCHIVE / "prints/twin/ballbeam"

    meshes = {
        "beam_v3_post": load_stl_packed(p01_sim / "beam.stl"),
        "stand_v3": load_stl_packed(p01_sim / "stand.stl"),
        "servo_wall": load_stl_packed(p01_sim / "servo_wall.stl"),
    }
    # Also load v2 wall-stop beam in sim frame if present (align to v3 bbox)
    v2_path = p01_print / "beam_v2_printed_wall.stl"
    if v2_path.exists():
        tris_v2 = read_stl_triangles(v2_path)
        tris_v3 = read_stl_triangles(p01_sim / "beam.stl")
        # Align v2 print-bed mesh onto v3 sim-frame orientation/bounds
        v2_flat = tris_v2.reshape(-1, 3)
        v3_flat = tris_v3.reshape(-1, 3)
        v2_span = v2_flat.max(axis=0) - v2_flat.min(axis=0)
        v3_span = v3_flat.max(axis=0) - v3_flat.min(axis=0)
        # Check if already aligned along X (longest axis)
        if np.argmax(v2_span) == np.argmax(v3_span):
            # Center X/Y and align Z min to v3 Z min
            shift = np.array([
                0.5 * (v3_flat[:, 0].min() + v3_flat[:, 0].max()) - 0.5 * (v2_flat[:, 0].min() + v2_flat[:, 0].max()),
                0.5 * (v3_flat[:, 1].min() + v3_flat[:, 1].max()) - 0.5 * (v2_flat[:, 1].min() + v2_flat[:, 1].max()),
                v3_flat[:, 2].min() - v2_flat[:, 2].min(),
            ], dtype=np.float32)
            meshes["beam_v2_wall"] = pack_mesh(tris_v2 + shift)

    wiring = json.loads((twin_dir / "wiring.json").read_text())
    scene_meta = json.loads((twin_dir / "scene.json").read_text())

    out = {
        "project": "p01_ball_beam",
        "source": "LoveSpark Robot Lab p01_ball_beam + prints/twin/ballbeam (read-only import)",
        "units": "mm",
        "extras": scene_meta.get("extras", {}),
        "physics": {
            "pivot_pos": [0.0, 0.0, 50.0],
            "servo_pos": [0.0, -32.55, 44.70],
            "sonar_site": [91.5, 0.0, 24.33],
            "ball_radius_mm": 20.0,
            "ball_mass_kg": 0.0048,
            "ball_inertia_factor": 0.6667,
            "travel_mm": [-64.0, 38.0],
            "tilt_range_rad": [-0.30, 0.30],
            "servo_kp": 1.173,
            "servo_kv": 0.0306,
            "servo_max_torque_nm": 0.176,
            "sonar_hz": 25.0,
            "sonar_noise_std_mm": 3.0,
            "setpoints_mm": [-35.0, 0.0, 22.0],
            "acceptance_tol_mm": 3.1,
        },
        "meshes": meshes,
        "wiring": wiring,
    }
    OUT_TWINS.mkdir(parents=True, exist_ok=True)
    target = OUT_TWINS / "ballbeam.json"
    target.write_text(json.dumps(out))
    print(f"Exported {target.relative_to(ROOT)} ({target.stat().st_size / 1024:.1f} KB)")


def export_atelier_props():
    """Import Joona's signature desk props (Roommate head, Cyborg Hand, Kipina 75)."""
    props = {}
    candidates = {
        "roommate_head": (RPI_ARCHIVE / "prints/head.stl", True, True),
        "cyborg_hand": (RPI_ARCHIVE / "prints/hand/cyborg_A_tendon.stl", True, True),
        "kipina75": (RPI_ARCHIVE / "drone/kipina75.stl", True, True),
        "fit_gauge": (RPI_ARCHIVE / "prints/ballbeam/fit_gauge.stl", True, True),
    }
    for key, (path, recenter, zf) in candidates.items():
        if path.exists():
            props[key] = load_stl_packed(path, recenter_xy=recenter, z_floor=zf)
            print(f"  prop {key}: {props[key]['t_count']} tris")

    OUT_MODELS.mkdir(parents=True, exist_ok=True)
    target = OUT_MODELS / "atelier_props.json"
    target.write_text(json.dumps(props))
    print(f"Exported {target.relative_to(ROOT)} ({target.stat().st_size / 1024:.1f} KB)")


def export_robot_fleet_preview():
    """Import compact real CAD hero parts for the Robots gallery (P02-P10)."""
    stls_root = FABLE_ROBOTICS / "STLs to print"
    fleet = {}
    mapping = {
        "p02_pan_tilt": ("02 Pan-tilt head", ["base.stl", "yoke.stl", "cradle.stl"]),
        "p03_thrust_seesaw": ("03 Thrust seesaw", ["stand.stl", "arm.stl"]),
        "p04_rover": ("04 Rover", ["chassis.stl", "wheel.stl", "sensor_bracket.stl"]),
        "p05_balancer": ("05 Balancing robot", ["motor_deck.stl", "mid_deck.stl", "top_deck.stl", "wheel.stl"]),
        "p06_gripper": ("06 Gripper", ["palm.stl", "jaw.stl"]),
        "p07_arm": ("07 Desktop arm", ["base.stl", "turret.stl", "upper_arm.stl", "forearm.stl", "palm.stl", "jaw.stl"]),
        "p08_leg_stand": ("08 Leg test stand", ["stand_base.stl", "carriage.stl", "leg_link.stl", "foot.stl"]),
        "p09_duckling": ("09 Duckling biped", ["trunk.stl", "hip_roll_fork.stl", "leg_link.stl", "foot.stl"]),
        "p10_micro_quad": ("10 Micro quad", ["frame.stl"]),
    }
    for proj_id, (folder, files) in mapping.items():
        parts = {}
        for fn in files:
            p = stls_root / folder / fn
            if p.exists():
                parts[fn.replace(".stl", "")] = load_stl_packed(p, recenter_xy=True, z_floor=True)
        if parts:
            fleet[proj_id] = parts
            print(f"  fleet {proj_id}: {list(parts.keys())}")

    target = OUT_MODELS / "robot_fleet.json"
    target.write_text(json.dumps(fleet))
    print(f"Exported {target.relative_to(ROOT)} ({target.stat().st_size / 1024:.1f} KB)")


def export_grimoire():
    """Extract clean summary units from lovespark-coursekit/examples/robotics/course.json."""
    if not COURSEKIT_JSON.exists():
        print("Skipping grimoire: course.json not found")
        return
    raw = json.loads(COURSEKIT_JSON.read_text())
    units = []
    for u in raw.get("units", []):
        units.append({
            "id": u.get("id", ""),
            "title": u.get("title", ""),
            "summary": u.get("summary", ""),
            "motivation": u.get("motivation", ""),
            "key_concepts": (u.get("key_concepts") or [])[:5],
            "sections": [s.get("title", "") for s in (u.get("sections") or [])[:6]],
        })
    target = ROOT / "public" / "assets" / "grimoire.json"
    target.write_text(json.dumps({"units": units}, indent=2))
    print(f"Exported {target.relative_to(ROOT)} ({len(units)} units, {target.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    export_ballbeam_twin()
    export_atelier_props()
    export_robot_fleet_preview()
    export_grimoire()
