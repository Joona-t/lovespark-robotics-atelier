#!/usr/bin/env python3
"""
Pack all 5 MuJoCo-verified + OpenCASCADE B-Rep zero-interference Bambu Lab A1
printable robot builds (v1.2.0) into:
  1. public/assets/models/bambu_builds.json (welded smooth-normal 3D meshes + EXACT CAD assembly transforms + B-Rep & MuJoCo proofs)
  2. public/downloads/bambu_a1/<build_id>/*.stl (28 ready-to-slice Bambu Studio STLs)

1-to-1 Digital Twin (ENGINEERING.md §8): assembly poses are read DIRECTLY from
cad_common.py's exact inverse bed->world transforms inside sim_check.json — NEVER hand-typed!
"""
import json
import shutil
from pathlib import Path

from import_robot_lab import read_stl_triangles, pack_mesh

ROOT = Path(__file__).resolve().parent.parent
CAD_ROOT = ROOT / "cad_builds"
OUT_JSON = ROOT / "public" / "assets" / "models" / "bambu_builds.json"
OUT_DL = ROOT / "public" / "downloads" / "bambu_a1"

BUILD_META = [
    {
        "id": "lamp_robot",
        "title": "Desk Lamp Robot (Full Build v1.2)",
        "short": "Lamp Robot",
        "act": "Act 4",
        "play_act": "act4",
        "subtitle": "Pixar / Ghibli Desk Companion · 8 Precision Parts · 0 B-Rep Clashes",
        "summary": "Tiered weighted pedestal base w/ PCA9685 bay, ballast pockets & dual 76/82 mm 4\" lazy-Susan slots; gusseted MG996R 15 kg shoulder turret; diamond-truss lower & upper arms w/ disc horn recess & cable spine; Camera Module 3 + WS2812 24-LED bell head; 12-fluted Translucent PETG lantern shade; 4 TPU desk pads.",
        "sim_headline": "0 B-Rep clashes · 621.3 g · 0.06° base tilt · 7.5% shoulder / 41.3% elbow / 13.5% wrist stall · 0.97° nod (+950 g control tips 180°)",
        "coupon": "coupon_lamp_fit",
        "unverified_note": "Print coupon_lamp_fit (~12 min) first; verify 4\" lazy-Susan pitch (76/82 mm dual slots) & WS2812 ring OD (66 mm pocket).",
    },
    {
        "id": "esp_drone_p10",
        "title": "ESP-Drone P10 Micro Quad (v1.2)",
        "short": "ESP-Drone P10",
        "act": "Act 6",
        "play_act": "act6",
        "subtitle": "80 mm T-Ribbed Shrouded 1S Quad · 5 Precision Parts · 0 B-Rep Clashes",
        "summary": "14.7 g translucent PETG T-ribbed shrouded airframe (70 mm ID prop ducts clearing 65 mm props by 2.5 mm/side, split-pinch 8520 pods w/ wire-exit floors, elevated M2 standoffs), TPU 95A gyro tray w/ USB-C cutout for ESP32-S2 Mini + MPU-6050, underslung TPU 1S 300 mAh BT2.0 holster, and 4 clip-on TPU bumpers.",
        "sim_headline": "0 B-Rep clashes (incl. 4x 65 mm props!) · 65.4 g AUW · 2.18 T/W · 4.99 mm hover RMS · 0.0° gust & landing tilt (dead motor fails at 469 mm)",
        "coupon": "coupon_8520_fit",
        "unverified_note": "Print coupon_8520_fit (~8 min) first to test 8.40 / 8.50 / 8.60 / 8.70 mm split-pinch fit on your real 8520 motors.",
    },
    {
        "id": "roommate_enclosure",
        "title": "Roommate Complete Printed Kit (v1.2)",
        "short": "Roommate Kit",
        "act": "Act 2",
        "play_act": "act2",
        "subtitle": "Exact 3D Mate to Your Printed head.stl · 7 Precision Parts · 0 B-Rep Clashes",
        "summary": "Every missing part from roommate_concept.py: flush R=14 mm-matched translucent teal back cover w/ Pi cooling vents & Ø12 mm cable port, M2.5 nose switch holder bracket (exact 22 mm posts!), 2 translucent blushing cheek LED diffusers, faceted crystal antenna finial, exact 58×49 mm Pi 5 sled, and 96 mm V-tread anti-tip TPU ski-feet.",
        "sim_headline": "0 B-Rep clashes w/ real head.stl · 2.67° tilt & 0.95 mm slide on 2.4 N nose press (slick feet slide 413 mm; short feet tip 180°)",
        "coupon": "coupon_roommate_fit",
        "unverified_note": "Print coupon_roommate_fit (~6 min) first to check the 22.0 mm switch post pitch & Ø15.6 mm cheek diffuser fit on your head.stl.",
    },
    {
        "id": "amanita_walker",
        "title": "Amanita Mushroom Walker Kit (P09/P11 v1.2)",
        "short": "Amanita P11",
        "act": "Act 7",
        "play_act": "act7",
        "subtitle": "Exact Mate to P09 Duckling Trunk & Feet · 5 Precision Parts · 0 B-Rep Clashes",
        "summary": "3-tier organic ≤43° red translucent PETG mushroom cap (~16.9 g, zero supports!), 7 zero-AMS-waste chamfered white PETG spots, 16-blade glowing translucent gills plate bolting directly to P09's exact 58×23 mm M2.5 trunk holes w/ 8 mm Pi Zero standoffs, and V-tread wrap-around TPU boots snapping straight onto P09's exact 80×44×3 mm feet.",
        "sim_headline": "0 B-Rep clashes w/ P09 CAD · 29.3 g shell · 8-DOF biped walks upright (14.7° max tilt through 1.15 N shove; heavy cap topples 135°, slick soles slip 140 mm)",
        "coupon": "coupon_amanita_fit",
        "unverified_note": "Print coupon_amanita_fit (~6 min) first to confirm your printed P09 trunk's 58.0 × 23.0 mm M2.5 hole pitch.",
    },
    {
        "id": "catch_cup",
        "title": "Act 8 Compliant Catch Cup + P07 Bracket (v1.2)",
        "short": "Catch Cup",
        "act": "Act 8",
        "play_act": "act8",
        "subtitle": "Exact Mate to P07 Forearm 18 mm Flange · 3 Precision Parts · 0 B-Rep Clashes",
        "summary": "Gusseted 90° rigid PETG catching wrist bracket bolting straight onto Robot Lab P07 forearm's exact 18.0 mm M3 flange (w/ coaxial Ø13.2 mm spigot & 4× M3 brass insert bosses) paired with an 8-ribbed flared compliant TPU 95A funnel sized for your 40 mm / 4.8 g orange TPU honeycomb ball.",
        "sim_headline": "0 B-Rep clashes w/ P07 flange · catches 7/7 parabolic topspin throws (-12..+12 mm); BOTH rigid high-bounce plastic & 55 mm wide miss fail!",
        "coupon": "coupon_m3_insert",
        "unverified_note": "Print coupon_m3_insert (~6 min) first to dial in 4.4 / 4.6 / 4.8 mm M3 brass inserts & P07's 18.0 mm M3 bolt pitch.",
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
        assembly_out = []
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
            # Consume EXACT bed->assembly transforms directly from sim_check.json!
            for entry in p.get("assembly_entries", []):
                assembly_out.append(entry)

        needed_names = sorted({item["part"] for item in assembly_out})
        for pname in needed_names:
            tris = read_stl_triangles(CAD_ROOT / bid / "stl" / f"{pname}.stl")
            packed_meshes[pname] = pack_mesh(tris, weld_tol=1e-3)

        output["builds"].append({
            "id": bid,
            "version": sim_data.get("version", "1.2.0"),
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
            "fit_check": sim_data.get("fit_check", {}),
            "checks": sim_data["checks"],
            "parts": parts_out,
            "assembly": assembly_out,
            "meshes": packed_meshes,
        })

    OUT_JSON.write_text(json.dumps(output, separators=(",", ":")))
    size_kb = OUT_JSON.stat().st_size / 1024
    print(f"Wrote {OUT_JSON} ({size_kb:.1f} KB) with {len(output['builds'])} v1.2.0 Bambu A1 builds and {sum(len(b['parts']) for b in output['builds'])} downloadable STLs.")


if __name__ == "__main__":
    main()
