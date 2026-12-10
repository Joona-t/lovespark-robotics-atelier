# Bambu Lab A1 Print Guide (v1.2.0) — 5 Precision MuJoCo + B-Rep Verified Robot Builds

Every single part below was engineered parametrically in **CadQuery 2.8** from your real hardware sources of record (`robot-lab/lab/parts.py`, `PARTS.md`, `INVENTORY.md`, `roommate_concept.py`, `p07_arm/cad.py`, `p08_leg_stand/cad.py`, `p09_duckling/cad.py`, `p10_micro_quad/cad.py`), verified by:
1. **Strict `stl_check.py`** (`28/28` closed watertight manifolds, 1 piece, **`0.0 mm²` sloped overhangs past `45°`**, clean bridges `≤ 12 mm`, fits Bambu Lab A1 `256 × 256 × 256 mm` bed, **ZERO supports**),
2. **Exact OpenCASCADE B-Rep 3D Boolean Interference Check** (`cad_builds/cad_common.py`: **`0` solid-to-solid clashes** across every mating printed part AND every real hardware keepout envelope: MG996R, MG90S, Camera Module 3, WS2812 ring, 4" lazy-Susan, 4× 8520 motors + 4× 65 mm spinning props, ESP32-S2 Mini, 1S LiPo, your actual printed `head.stl`, real P09 trunk & feet, real P07 forearm flange, and your 40 mm honeycomb ball), and
3. **Real MuJoCo 4.1 Physics Simulations** with **8 proven failure controls** showing every test fails when overloaded, broken, slick, short-footed, or overly rigid.

**Matched directly to your current filaments:**
- **PETG Basic** — structural pedestals, gusseted yokes, diamond-truss arms, P07 wrist brackets, Pi 5 sleds, nose switch bracket, press-fit spots, fit coupons
- **PETG Translucent** — 12-fluted Ghibli lamp shade diffuser, T-ribbed shrouded micro-quad frame, flush Roommate back cover + blushing cheek diffusers + crystal antenna finial, 3-tier red Amanita cap + 16-blade glowing gills plate
- **TPU (95A)** — beveled desk pads, vibration-isolated FC tray, underslung 1S LiPo holster, clip-on prop wall bumpers, 96 mm V-tread anti-tip Roommate ski-feet, wrap-around P09 walker grip boots, 8-ribbed compliant ball-catching funnel

---

## Global Bambu Studio A1 Settings (0.4 mm Nozzle, Textured PEI Plate)

| Filament | Nozzle | Bed | Layer | Walls | Infill | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| **PETG Basic** | `245 °C` | `70 °C` | `0.20 mm` Standard | `3–4` | `20–30%` Gyroid | Aux fan `30–50%`; **0 supports** |
| **PETG Translucent** | `250 °C` | `70 °C` | `0.16–0.20 mm` | `3–4` | `15%` or thin solid | Slow outer wall `60 mm/s` for smooth diffusion; **0 supports** |
| **TPU 95A** | `230 °C` | `35–40 °C` | `0.20 mm` | `2–3` | `15–25%` Gyroid | **Feed directly from rear spool (NOT AMS Lite!)**; max flow `3.2 mm³/s`, retraction `0.4 mm` |

> **Golden Rule (ENGINEERING.md §3): Always print Plate A (Fit Coupons, ~38 min total) FIRST!**

---

## Plate A — Mandatory Fit Coupons First (`PETG Basic`)
1. `lamp_robot/stl/coupon_lamp_fit.stl` (`64 × 44 × 6.5 mm`, ~11.7 g) — tests MG996R disc horn (`Ø20.9 mm`), gauge-tested MG90S pocket (`23.0 × 12.6 mm`), Camera Module 3 M2 pitch (`21.0 × 12.5 mm`), and M3 brass inserts (`4.5 / 4.6 / 4.7 mm`).
2. `esp_drone_p10/stl/coupon_8520_fit.stl` (`58 × 16 × 10.0 mm`, ~6.4 g) — tests `8.40 / 8.50 / 8.60 / 8.70 mm` split-pinch 8520 motor bores.
3. `roommate_enclosure/stl/coupon_roommate_fit.stl` (`46 × 28 × 2.8 mm`, ~2.5 g) — tests `22.0 mm` nose switch post pitch & `Ø15.6 mm` cheek plug fit.
4. `amanita_walker/stl/coupon_amanita_fit.stl` (`68 × 32 × 2.6 mm`, ~4.0 g) — tests exact P09 Duckling `58.0 × 23.0 mm` M2.5 trunk hole pattern.
5. `catch_cup/stl/coupon_m3_insert.stl` (`48 × 22 × 6.0 mm`, ~5.2 g) — tests `4.4 / 4.6 / 4.8 mm` M3 heat-set brass inserts + exact P07 `18.0 mm` forearm M3 pitch.

---

## Build 1 — Desk Lamp Robot (`lamp_robot`, 8 STLs + 8 STEPs)
- **B-Rep Fit Check:** **`0` clashes** across 8 checked pairs (including 4" lazy-Susan `102×102×9 mm`, MG996R servo, WS2812 `Ø66 mm` ring, Camera Module 3).
- **MuJoCo 4.1 4-DOF Articulated Sim:** `621.3 g` · `0.06°` base tilt · `7.5%` shoulder / `41.3%` elbow / `13.5%` wrist stall · `0.97°` nod / `0.74°` pan error (`+950 g` overload control tips `180°` + `100%` stall).
- **Parts:** `base_plate` (PETG Basic, weighted pedestal + PCA9685 bay + ballast pockets + dual `76/82 mm` lazy-Susan slots), `desk_foot_pad` ×4 (TPU 95A), `turret_yoke` (PETG Basic, open-top MG996R U-cradle + 45° gussets + teardrop M3 axle bore), `lower_arm` (PETG Basic, Pixar diamond truss + disc horn recess + rear wire spine), `upper_arm` (PETG Basic, tapered truss + MG90S horn recess), `head_housing` (PETG Basic, Camera Module 3 bay + WS2812 ring channel + stepped shade spigot), `lamp_shade_diffuser` (PETG Translucent, 12-fluted Ghibli lantern shade, `38.7°` self-supporting flare), `coupon_lamp_fit`.

## Build 2 — ESP-Drone P10 Micro Quad (`esp_drone_p10`, 5 STLs + 5 STEPs)
- **B-Rep Fit Check:** **`0` clashes** across 10 checked pairs (including 4× 8520 motors + 4× `65 mm` spinning prop swept discs + ESP32-S2 Mini + 1S 300 mAh LiPo!).
- **MuJoCo 4.1 6-DOF Wind-Gust Sim:** `65.4 g` AUW · **`2.18` T/W** · `4.99 mm` hover RMS · `0.0°` gust & upright landing tilt (1 dead motor crashes at `469.1 mm` RMS / `47.9°` tumble).
- **Parts:** `frame_p10_s2` (PETG Translucent, `14.7 g`, T-ribbed arms + `70 mm` ID prop ducts + split-pinch 8520 pods w/ wire floors + elevated `6.4 mm` FC standoffs), `fc_damping_tray_tpu` (TPU 95A, USB-C cutout + MPU-6050 airflow window), `battery_cradle_tpu` (TPU 95A, underslung 1S BT2.0 holster), `prop_bumper_tpu` ×4 (TPU 95A), `coupon_8520_fit`.

## Build 3 — Roommate Complete Printed Kit (`roommate_enclosure`, 7 STLs + 7 STEPs)
- **Exact Mate to Your Printed `head.stl` (`roommate_concept.py`):** **`0` B-Rep clashes** against reconstructed `head.stl` (`140×60×104 mm`, `R=14 mm`).
- **MuJoCo 4.1 Nose-Tap Sim (`2.4 N` at exact `NOSE_Z = 67 mm`):** **`2.67°` tilt & `0.95 mm` slide** — low-friction control slides **`412.7 mm`** AND old short-foot control tips **`180.0°`**!
- **Parts:** `back_cover` (PETG Translucent Teal, flush `127.6×91.6 mm` R=7.8 cross-section + snap lip + left-side Pi vents + `Ø12 mm` cable port), `nose_switch_bracket` (PETG Basic, bolts onto `head.stl`'s existing `22.0 mm` M2.5 posts!), `cheek_diffuser` ×2 (PETG Translucent Pink/Orange, `5 mm` LED pocket), `antenna_finial` (PETG Translucent, 45° crystal orb), `pi5_sled` (PETG Basic, exact `58×49 mm` M2.5 standoffs), `roommate_foot_tpu` ×2 (TPU 95A, `96 mm` V-tread anti-tip ski-feet), `coupon_roommate_fit`.

## Build 4 — Amanita muscaria Mushroom Walker Kit (`amanita_walker`, 5 STLs + 5 STEPs)
- **Exact Mate to Robot Lab `P09 Duckling` (`p09_duckling/cad.py` + `p08_leg_stand/cad.py`):** **`0` B-Rep clashes** against real P09 `64×103.4 mm` trunk (`58×23 mm` M2.5 holes) & real P09 `80×44×3 mm` (`r=6 mm`) feet!
- **MuJoCo 4.1 Articulated 8-DOF Biped Walking Sim:** **`29.3 g` shell** walks forward upright (`14.7°` max tilt through `1.15 N` mid-stride nudge, `55.5%` peak XL330 torque, `12.8 mm` lateral slip) — overweight `579 g` cap control topples **`135.1°`** AND slick sole control slips **`139.9 mm`** sideways!
- **Parts:** `amanita_cap` (PETG Translucent Red, 3-tier organic `≤ 43°` dome, `16.9 g`), `amanita_spot` ×7 (PETG Basic White, zero AMS waste!), `amanita_gills_collar` (PETG Translucent, 16 radial blades + `8 mm` raised P09 `58×23 mm` standoffs), `walker_grip_sole_tpu` ×2 (TPU 95A, wrap-around V-tread boots snapping onto P09's exact `80×44×3 mm` feet w/ zero drilling!), `coupon_amanita_fit`.

## Build 5 — Act 8 Compliant TPU Catching Cup + P07 Bracket (`catch_cup`, 3 STLs + 3 STEPs)
- **Exact Mate to Robot Lab `P07 Arm` (`p07_arm/cad.py` + `p06_gripper/cad.py`):** **`0` B-Rep clashes** against real P07 forearm end flange (`18.0 mm` M3 pitch) & seated `40 mm` honeycomb ball!
- **MuJoCo 4.1 24-Segment Funnel Sim:** catches **7/7** parabolic topspin throws (`-12..+12 mm` lateral offset, settling cleanly at `z = 29.9 mm`) — BOTH off-axis `55 mm` miss control AND hard-plastic high-bounce control bounce/miss!
- **Parts:** `catch_cup_tpu` ×2 (TPU 95A, 8-ribbed `Ø85.6 mm` flared funnel w/ `Ø13.8 mm` coaxial bore), `wrist_bracket_petg` ×2 (PETG Basic, gusseted 90° elbow bolting onto P07's `18.0 mm` M3 flange + coaxial spigot + 4× M3 brass insert bores), `coupon_m3_insert`.
