#!/usr/bin/env python3
"""
Pack all 5 MuJoCo-verified Bambu Lab A1 printable robot builds into:
  1. public/assets/models/bambu_builds.json (welded smooth-normal 3D meshes + assembly poses + sim metrics)
  2. public/downloads/bambu_a1/<build_id>/*.stl (ready-to-slice Bambu Studio STLs)

Reads strictly from local cad_builds/*/sim_check.json and cad_builds/*/stl/*.stl.
"""
import base64
import json
import math
import shutil
from pathlib import Path
import numpy as np

from import_robot_lab import read_stl_triangles, pack_mesh

ROOT = Path(__file__).resolve().parent.parent
CAD_ROOT = ROOT / "cad_builds"
OUT_JSON = ROOT / "public" / "assets" / "models" / "bambu_builds.json"
OUT_DL = ROOT / "public" / "downloads" / "bambu_a1"

BUILD_META = [
    {
        "id": "lamp_robot",
        "title": "Desk Lamp Robot (Full Build)",
        "short": "Lamp Robot",
        "act": "Act 4",
        "play_act": "act4",
        "subtitle": "Pixar / Ghibli Desk Companion · 8 Printable Parts",
        "summary": "Weighted PETG base with slotted 4\" lazy-Susan mount, 45° diamond-bore yoke, flat-print arms, Camera Module 3 + WS2812 24-LED head, glowing translucent PETG diffuser shade, and 4 press-fit TPU desk pads.",
        "sim_headline": "540.3 g · 2.4° base tilt · 4.1% shoulder / 15.4% MG90S stall · 0.34° nod error (+950 g overload control tips 180°)",
        "coupon": "coupon_lamp_fit",
        "unverified_note": "Check 4\" lazy-Susan pitch (±41 mm, 6 mm slots) and WS2812 ring OD (72 mm pocket) with calipers.",
        "assembly": [
            {"part": "base_plate", "pos": [0, 0, 5], "rot": [0, 0, 0], "explode": [0, 0, -24], "color": "#f6f0e2"},
            {"part": "desk_foot_pad", "pos": [44, 44, 0], "rot": [0, 0, 0], "explode": [20, 20, -30], "color": "#3c414d"},
            {"part": "desk_foot_pad", "pos": [-44, 44, 0], "rot": [0, 0, 0], "explode": [-20, 20, -30], "color": "#3c414d"},
            {"part": "desk_foot_pad", "pos": [44, -44, 0], "rot": [0, 0, 0], "explode": [20, -20, -30], "color": "#3c414d"},
            {"part": "desk_foot_pad", "pos": [-44, -44, 0], "rot": [0, 0, 0], "explode": [-20, -20, -30], "color": "#3c414d"},
            {"part": "turret_yoke", "pos": [0, 0, 23], "rot": [0, 0, 0], "explode": [0, 0, 10], "color": "#f48ab8"},
            {"part": "lower_arm", "pos": [-7, 0, 128], "rot": [0, -1.5708, 0], "explode": [-18, 0, 26], "color": "#f6f0e2"},
            {"part": "upper_arm", "pos": [48, 0, 198], "rot": [0, -0.22, 0], "explode": [18, 0, 44], "color": "#38b2ac"},
            {"part": "head_housing", "pos": [108, 0, 212], "rot": [0, 1.5708, 0], "explode": [38, 0, 52], "color": "#f48ab8"},
            {"part": "lamp_shade_diffuser", "pos": [123, 0, 212], "rot": [0, 1.5708, 0], "explode": [62, 0, 58], "color": "#ffb347", "translucent": True},
        ],
    },
    {
        "id": "esp_drone_p10",
        "title": "ESP-Drone P10 Micro Quad",
        "short": "ESP-Drone P10",
        "act": "Act 6",
        "play_act": "act6",
        "subtitle": "80 mm Guarded Brushed 1S Quad · 5 Printable Parts",
        "summary": "13.8 g translucent PETG one-piece guarded frame with split-pinch 8520 motor pods, TPU 95A gyro damping tray for ESP32-S2 Mini + MPU-6050, underslung TPU 1S 300 mAh BT2.0 cradle, and soft TPU wall bumpers.",
        "sim_headline": "58.9 g AUW · 2.44 T/W · 3.8 mm hover RMS · 0.0° upright landing (1 dead motor crashes at 473 mm / 180°)",
        "coupon": "coupon_8520_fit",
        "unverified_note": "Print coupon_8520_fit (~8 min) first to check 8.40 / 8.50 / 8.60 / 8.70 mm bore fit on your 8520 motors.",
        "assembly": [
            {"part": "frame_p10_s2", "pos": [0, 0, 10], "rot": [0, 0, 0], "explode": [0, 0, 0], "color": "#ff9f43", "translucent": True},
            {"part": "fc_damping_tray_tpu", "pos": [0, 0, 13], "rot": [0, 0, 0], "explode": [0, 0, 34], "color": "#3c414d"},
            {"part": "battery_cradle_tpu", "pos": [0, 0, -2], "rot": [0, 0, 0], "explode": [0, 0, -28], "color": "#586070"},
            {"part": "prop_bumper_tpu", "pos": [40, 40, 11], "rot": [0, 0, 0], "explode": [24, 24, 10], "color": "#38b2ac"},
            {"part": "prop_bumper_tpu", "pos": [-40, 40, 11], "rot": [0, 0, 1.5708], "explode": [-24, 24, 10], "color": "#38b2ac"},
            {"part": "prop_bumper_tpu", "pos": [-40, -40, 11], "rot": [0, 0, 3.1416], "explode": [-24, -24, 10], "color": "#38b2ac"},
            {"part": "prop_bumper_tpu", "pos": [40, -40, 11], "rot": [0, 0, -1.5708], "explode": [24, -24, 10], "color": "#38b2ac"},
        ],
    },
    {
        "id": "roommate_enclosure",
        "title": "Roommate Back Cover & Anti-Tip Feet",
        "short": "Roommate Kit",
        "act": "Act 2",
        "play_act": "act2",
        "subtitle": "Completes Your Printed head.stl · 4 Printable Parts",
        "summary": "Translucent teal PETG snap-lip back cover with left-side convection vents (away from the DHT11 sensor), exact 58×49 mm Pi 5 mounting sled, and 96 mm anti-tip TPU 95A ski-feet redesigned after MuJoCo caught nose-tap tip-over.",
        "sim_headline": "0.04° max tilt & 0.55 mm slide on 2.2 N nose tap (hard-plastic low-friction control slides 380.7 mm)",
        "coupon": "coupon_cover_lip",
        "unverified_note": "Print coupon_cover_lip (~7 min) first to test 0.25 mm/side clearance inside your printed head.stl.",
        "assembly": [
            {"part": "back_cover", "pos": [0, 26, 60], "rot": [1.5708, 0, 0], "explode": [0, 34, 0], "color": "#38d9c0", "translucent": True},
            {"part": "pi5_sled", "pos": [0, 0, 56], "rot": [1.5708, 0, 0], "explode": [0, -18, 12], "color": "#f6f0e2"},
            {"part": "roommate_foot_tpu", "pos": [-48, 0, 0], "rot": [0, 0, 0], "explode": [-20, 0, -24], "color": "#3c414d"},
            {"part": "roommate_foot_tpu", "pos": [48, 0, 0], "rot": [0, 0, 0], "explode": [20, 0, -24], "color": "#3c414d"},
        ],
    },
    {
        "id": "amanita_walker",
        "title": "Amanita Mushroom Walker Shell (P11)",
        "short": "Amanita P11",
        "act": "Act 7",
        "play_act": "act7",
        "subtitle": "Featherlight 27.9 g Shell + TPU Grip Soles · 5 Parts",
        "summary": "Self-supporting ≤43° red translucent PETG mushroom cap (zero supports!), 7 zero-AMS-waste press-fit white PETG spots, glowing spoked translucent gills collar, and high-friction TPU 95A walker boot soles.",
        "sim_headline": "27.9 g total shell · recovers upright from 11.5° single-stance tilt (308 g overweight control topples 179.9°)",
        "coupon": "coupon_amanita_fit",
        "unverified_note": "Check P09/P11 foot plate M2 hole spacing and 34×34 mm trunk bolt pattern with calipers.",
        "assembly": [
            {"part": "amanita_cap", "pos": [0, 0, 48], "rot": [0, 0, 0], "explode": [0, 0, 38], "color": "#e5484d", "translucent": True},
            {"part": "amanita_gills_collar", "pos": [0, 0, 45], "rot": [0, 0, 0], "explode": [0, 0, 14], "color": "#fff4e0", "translucent": True},
            # Spots computed directly from upper cone surface (r = 30 - 24/28*(z-24), outward slope 40.6 deg -> ZYX rot)
            {"part": "amanita_spot", "pos": [21.5, 0, 82], "rot": [0, 0.86, 0], "explode": [30, 0, 54], "color": "#ffffff"},
            {"part": "amanita_spot", "pos": [-21.5, 0, 82], "rot": [0, -0.86, 0], "explode": [-30, 0, 54], "color": "#ffffff"},
            {"part": "amanita_spot", "pos": [0, -21.5, 82], "rot": [0.86, 0, 0], "explode": [0, -30, 54], "color": "#ffffff"},
            {"part": "amanita_spot", "pos": [0, 21.5, 82], "rot": [-0.86, 0, 0], "explode": [0, 30, 54], "color": "#ffffff"},
            {"part": "amanita_spot", "pos": [30.0, -30.0, 58], "rot": [0.62, 0.62, 0], "explode": [36, -36, 44], "color": "#ffffff"},
            {"part": "amanita_spot", "pos": [-30.0, -30.0, 58], "rot": [0.62, -0.62, 0], "explode": [-36, -36, 44], "color": "#ffffff"},
            {"part": "walker_grip_sole_tpu", "pos": [-34, 0, 0], "rot": [0, 0, 1.5708], "explode": [-20, 0, -22], "color": "#3c414d"},
            {"part": "walker_grip_sole_tpu", "pos": [34, 0, 0], "rot": [0, 0, 1.5708], "explode": [20, 0, -22], "color": "#3c414d"},
        ],
    },
    {
        "id": "catch_cup",
        "title": "Act 8 Compliant TPU Catching Cup",
        "short": "Catch Cup",
        "act": "Act 8",
        "play_act": "act8",
        "subtitle": "Sized for Your 40 mm / 4.8 g Honeycomb Ball · 3 Parts",
        "summary": "Self-supporting flared TPU 95A compliant catching funnel that cushions parabolic throws without bouncing out, bolted via M3 brass inserts onto a slotted rigid PETG P07 wrist flange.",
        "sim_headline": "Catches 5/5 parabolic tosses (-10..+10 mm offset, settled at z=25.2 mm); 50 mm off-axis control misses",
        "coupon": "coupon_m3_insert",
        "unverified_note": "Print coupon_m3_insert (~5 min) first to dial in 4.4 / 4.6 / 4.8 mm M3 heat-set brass insert fit.",
        "assembly": [
            {"part": "wrist_flange_petg", "pos": [0, 0, 0], "rot": [0, 0, 0], "explode": [0, 0, -24], "color": "#f48ab8"},
            {"part": "catch_cup_tpu", "pos": [0, 0, 7], "rot": [0, 0, 0], "explode": [0, 0, 26], "color": "#ff9436"},
        ],
    },
]


def main():
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    if OUT_DL.exists():
        shutil.rmtree(OUT_DL)
    OUT_DL.mkdir(parents=True, exist_ok=True)

    output = {"builds": []}
    for meta in BUILD_META:
        bid = meta["id"]
        sim_path = CAD_ROOT / bid / "sim_check.json"
        sim_data = json.loads(sim_path.read_text())
        assert sim_data.get("all_pass") is True, f"{bid} did not pass all checks!"

        dl_dir = OUT_DL / bid
        dl_dir.mkdir(parents=True, exist_ok=True)

        packed_meshes = {}
        parts_out = []
        for p in sim_data["parts"]:
            src_stl = CAD_ROOT / bid / p["stl"]
            dst_stl = dl_dir / f"{p['name']}.stl"
            shutil.copy2(src_stl, dst_stl)
            parts_out.append({
                "name": p["name"],
                "filament": p["filament"],
                "qty": p["qty"],
                "size_mm": p["size_mm"],
                "mass_g": p["mass_g_est_printed"],
                "notes": p["notes"],
                "stl_pass": p["stl_check_pass"],
                "download_url": f"./public/downloads/bambu_a1/{bid}/{p['name']}.stl",
                "is_coupon": p["name"] == meta["coupon"],
            })

        # Pack unique STLs referenced in the 3D hero assembly (keep payload lean!)
        needed_names = sorted({item["part"] for item in meta["assembly"]})
        for pname in needed_names:
            tris = read_stl_triangles(CAD_ROOT / bid / "stl" / f"{pname}.stl")
            packed_meshes[pname] = pack_mesh(tris, weld_tol=1e-3)

        output["builds"].append({
            "id": bid,
            "title": meta["title"],
            "short": meta["short"],
            "act": meta["act"],
            "play_act": meta["play_act"],
            "subtitle": meta["subtitle"],
            "summary": meta["summary"],
            "sim_headline": meta["sim_headline"],
            "coupon": meta["coupon"],
            "unverified_note": meta["unverified_note"],
            "all_pass": sim_data["all_pass"],
            "checks": sim_data["checks"],
            "parts": parts_out,
            "assembly": meta["assembly"],
            "meshes": packed_meshes,
        })

    OUT_JSON.write_text(json.dumps(output, separators=(",", ":")))
    size_kb = OUT_JSON.stat().st_size / 1024
    print(f"Wrote {OUT_JSON} ({size_kb:.1f} KB) with {len(output['builds'])} verified Bambu A1 builds and {sum(len(b['parts']) for b in output['builds'])} downloadable STLs.")


if __name__ == "__main__":
    main()
