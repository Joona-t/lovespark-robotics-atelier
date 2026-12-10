# Bambu Lab A1 Print Guide — 5 MuJoCo-Verified Robot Builds

Every part below was generated parametrically in **CadQuery 2.8**, verified for zero-support printability on a **Bambu Lab A1 (`256 × 256 × 256 mm`)** using strict mesh hygiene (`stl_check.py`: closed manifold, single piece, zero sloped overhangs past `45°`, clean bridges `≤ 12 mm`), and verified in **MuJoCo 4.1** with a proven failure control showing each test genuinely fails when overloaded or broken.

**Matched directly to your current filament spools:**
- **PETG Basic** — structural frames, arms, base plates, Pi sleds, press-fit spots, fit coupons
- **PETG Translucent** — glowing lamp shade diffuser, guarded micro-quad frame, Roommate back cover, Amanita mushroom cap & gills collar
- **TPU (95A)** — high-grip desk feet & walker soles, flight-controller gyro vibration tray, elastic 1S LiPo cradle, prop wall bumpers, compliant ball-catching cup

---

## Global Bambu Studio A1 Settings (0.4 mm Nozzle, Textured PEI Plate)

| Filament | Nozzle | Bed | Layer | Walls | Infill | Speed / Notes |
| --- | --- | --- | --- | --- | --- | --- |
| **PETG Basic** | `245 °C` | `70 °C` | `0.20 mm` Standard | `3–4` | `20–30%` Gyroid | Aux/part fan `30–50%`; **0 supports needed** |
| **PETG Translucent** | `250 °C` | `70 °C` | `0.16–0.20 mm` | `3–4` | `15%` or solid thin wall | Slow outer wall `60 mm/s` for crystal-clear light diffusion; **0 supports** |
| **TPU 95A** | `230 °C` | `35–40 °C` | `0.20 mm` | `2–3` | `15–25%` Gyroid | **Feed directly from rear spool (NOT AMS Lite!)**; max volumetric speed `3.2 mm³/s`, retraction `0.4 mm` |

> **Golden Rule (ENGINEERING.md §3): Always print the build's Fit Coupon first (~5–14 min)!** Check real caliper fit on your physical motors, brass inserts, servos, and already-printed parts before committing a full plate.

---

## Recommended Print Order by Filament (Minimize Spool Swaps)

### Plate A — Fit Coupons First (`PETG Basic`, ~35 min total for all 5 coupons!)
1. `lamp_robot/stl/coupon_lamp_fit.stl` (`60 × 42 × 6.5 mm`, ~8.5 g) — tests M3 brass inserts (`4.5 / 4.6 / 4.7 mm`), MG90S pocket, Camera Module 3 M2 pitch.
2. `esp_drone_p10/stl/coupon_8520_fit.stl` (`54 × 16 × 10.0 mm`, ~6.5 g) — tests `8.40 / 8.50 / 8.60 / 8.70 mm` bores on your real 8520 brushed motors.
3. `roommate_enclosure/stl/coupon_cover_lip.stl` (`34 × 34 × 7.8 mm`, ~3.3 g) — tests `0.25 mm/side` snap-lip corner clearance inside your already-printed `head.stl`.
4. `amanita_walker/stl/coupon_amanita_fit.stl` (`42 × 16 × 2.6 mm`, ~1.5 g) — tests `34 mm` M3 trunk pitch.
5. `catch_cup/stl/coupon_m3_insert.stl` (`40 × 14 × 6.0 mm`, ~2.6 g) — tests `4.4 / 4.6 / 4.8 mm` M3 brass insert bores.

---

## Build 1 — Desk Lamp Robot (Pixar / Ghibli Companion)
- **Hardware Ready:** PCA9685, 15 kg base/shoulder servo, MG90S nod/shake wrist servos, 4" lazy-Susan bearing, Camera Module 3, WS2812 24-LED ring, 5 V 10 A brick, M2/M3 brass inserts.
- **MuJoCo 4.1 Verification (`cad_builds/lamp_robot/sim_check.json`):**
  - Total mass `540.3 g` · Max base tilt `2.4°` · Peak shoulder `4.1%` stall · Peak MG90S wrist `15.4%` stall · Nod error `0.34°` · Shake error `0.02°`
  - **Failure control proven:** `+950 g` overloaded head tips `180.0°` and saturates servos at `100%` stall.
- **Parts (8 STLs — ALL PASS `stl_check.py`, 0 supports):**
  - `base_plate.stl` (`PETG Basic` ×1, `132×132×18 mm`, ~115.1 g) — 4 walls, 25% gyroid for weighted stability; slotted `[unverified]` 4" lazy-Susan bolt pattern (`±41 mm` pitch, `6 mm` adjustment slots).
  - `turret_yoke.stl` (`PETG Basic` ×1, `86×86×50 mm`, ~49.3 g) — 45° diamond M3 axle bore (zero supports!).
  - `lower_arm.stl` (`PETG Basic` ×1, `161×26×14 mm`, ~24.4 g) — print flat on bed.
  - `upper_arm.stl` (`PETG Basic` ×1, `142×22×12 mm`, ~14.9 g) — gauge-tested `23.0 × 12.4 mm` MG90S pocket.
  - `head_housing.stl` (`PETG Basic` ×1, `74×74×16 mm`, ~14.8 g) — centers Camera Module 3 (`21 × 12.5 mm` M2 holes) inside `[unverified]` WS2812 24-LED ring (`~68–72 mm` OD channel).
  - `lamp_shade_diffuser.stl` (`PETG Translucent` ×1, `108×108×38 mm`, ~15.9 g) — print narrow-end down; 45° self-supporting flare diffuses the 24-LED ring into a warm Ghibli lantern!
  - `desk_foot_pad.stl` (`TPU 95A` ×4, `22×22×6.8 mm`, ~0.9 g ea) — 8.7 mm locating peg press-fits into base underside.
  - `coupon_lamp_fit.stl` (`PETG Basic` ×1, `60×42×6.5 mm`, ~8.5 g) — **PRINT FIRST**.

---

## Build 2 — ESP-Drone P10 Scratch Micro Quad
- **Hardware Match (`drone/plan.md`):** ESP32-S2 Mini, MPU-6050, 4× AO3400 MOSFET + 1N5819 flyback diodes, 1000 µF cap, 4× 8520 motors + 65 mm props, 1S 300 mAh BT2.0 LiPo.
- **MuJoCo 4.1 Verification (`cad_builds/esp_drone_p10/sim_check.json`):**
  - All-up mass `58.9 g` · **Thrust-to-Weight `2.44`** · Hover RMS `3.8 mm` · Upright landing tilt `0.0°`
  - **Failure control proven:** 1 dead MOSFET motor crashes at `472.9 mm` RMS and `180.0°` tumble.
- **Parts (5 STLs — ALL PASS `stl_check.py`, 0 supports):**
  - `frame_p10_s2.stl` (`PETG Translucent` ×1, `151.6×151.6×11.5 mm`, ~13.8 g) — `0.16 mm` layer height, 2–3 walls; split-pinch `8.60 mm` 8520 motor pods (`[unverified]` motor OD — verify with `coupon_8520_fit` first!).
  - `fc_damping_tray_tpu.stl` (`TPU 95A` ×1, `39×30×5.5 mm`, ~2.3 g) — isolates MPU-6050 gyro from brushed motor vibration!
  - `battery_cradle_tpu.stl` (`TPU 95A` ×1, `36×25×11 mm`, ~3.1 g) — underslung elastic cradle for 1S 300 mAh BT2.0 pack.
  - `prop_bumper_tpu.stl` (`TPU 95A` ×4, `38.6×38.6×8 mm`, ~1.2 g ea) — clip-on indoor bounce guards.
  - `coupon_8520_fit.stl` (`PETG Basic` ×1, `54×16×10 mm`, ~6.5 g) — **PRINT FIRST**.

---

## Build 3 — Roommate Back Cover, Pi 5 Sled & Anti-Tip TPU Ski-Feet
- **Hardware Match (`prints/roommate_concept.py`):** Completes your already-printed `head.stl` (`140 × 104 × 60 mm`, `2.4 mm` wall, `R = 14 mm`, `FEET_H = 8.0 mm`).
- **MuJoCo 4.1 Verification (`cad_builds/roommate_enclosure/sim_check.json`):**
  - **Real engineering win:** MuJoCo caught that under-body X-bar feet tip over backwards (`180°`) during a real `2.2 N` nose-button press! Redesigning to **96 mm front-to-back TPU 95A ski-feet** dropped tilt to **`0.04°`** and desk slide to **`0.55 mm`**.
  - **Failure control proven:** Hard-plastic low-friction feet slide **`380.7 mm`** under the exact same button push.
- **Parts (4 STLs — ALL PASS `stl_check.py`, 0 supports):**
  - `back_cover.stl` (`PETG Translucent` ×1, `140×104×8 mm`, ~31.6 g) — left-side convection slots keep Pi 5 exhaust far from right-side DHT11 sensor; bottom USB-C cable notch.
  - `pi5_sled.stl` (`PETG Basic` ×1, `90×62×7.5 mm`, ~10.1 g) — exact `58 × 49 mm` Raspberry Pi 5 M2.5 standoffs.
  - `roommate_foot_tpu.stl` (`TPU 95A` ×2, `18×96×8 mm`, ~8.7 g ea) — 96 mm anti-tip ski-feet matching `FEET_H = 8.0 mm`.
  - `coupon_cover_lip.stl` (`PETG Basic` ×1, `34×34×7.8 mm`, ~3.3 g) — **PRINT FIRST**.

---

## Build 4 — Amanita muscaria Mushroom Walker Shell & Grip Boot Soles (P11)
- **Design Decision (2026-11-13):** Featherlight anime mushroom cap + zero-AMS-waste press-fit white spots + glowing translucent gills + high-grip TPU soles so RL walking policies never slip on hard desks.
- **MuJoCo 4.1 Verification (`cad_builds/amanita_walker/sim_check.json`):**
  - Total shell mass **`27.9 g`** (cap + gills + spots) · Recovers upright from `11.5°` mid-stride single-stance tilt.
  - **Failure control proven:** Heavy `307.9 g` solid cap topples to **`179.9°`** under the exact same mid-stride perturbation.
- **Parts (5 STLs — ALL PASS `stl_check.py`, 0 supports):**
  - `amanita_cap.stl` (`PETG Translucent` ×1, `104×104×52 mm`, ~15.2 g) — print rim-down in Red PETG Translucent (`≤ 43°` 2-tier pagoda cone = zero supports!).
  - `amanita_spot.stl` (`PETG Basic` ×7, `15×15×1.4 mm`, ~0.2 g ea) — print 7× flat in White PETG Basic (~6 min, zero AMS purge waste!).
  - `amanita_gills_collar.stl` (`PETG Translucent` ×1, `103×103×2.4 mm`, ~8.7 g) — spoked translucent underside collar (`34 × 34 mm` M3 biped trunk mount; add an LED inside for cozy glow!).
  - `walker_grip_sole_tpu.stl` (`TPU 95A` ×2, `62×38×4.5 mm`, ~6.0 g ea) — high-friction TPU boot soles (`[unverified]` P09/P11 foot bolt spacing — check with caliper!).
  - `coupon_amanita_fit.stl` (`PETG Basic` ×1, `42×16×2.6 mm`, ~1.5 g) — **PRINT FIRST**.

---

## Build 5 — Act 8 Compliant TPU Catching Cup & P07 Wrist Flange
- **Dream Goal Match:** Turns two Robot Lab P07 arms into live ball-catching partners sized specifically for your real **40 mm / 4.8 g orange TPU honeycomb ball**.
- **MuJoCo 4.1 Verification (`cad_builds/catch_cup/sim_check.json`):**
  - Catches **5/5** parabolic tosses across `-10, -5, 0, +5, +10 mm` lateral offsets (ball settles cleanly inside cradle at `z = 25.2 mm`, within `6.7 mm` of center).
  - **Failure control proven:** `50 mm` off-axis throw misses and rolls away (`(311.8, 724.2) mm`).
- **Parts (3 STLs — ALL PASS `stl_check.py`, 0 supports):**
  - `catch_cup_tpu.stl` (`TPU 95A` ×2, `76×76×42 mm`, ~26.2 g ea) — print base-down (`20.8°` outward flare = zero supports!), cushions 40 mm ball bounce.
  - `wrist_flange_petg.stl` (`PETG Basic` ×2, `48×48×6 mm`, ~8.5 g ea) — heat-set 4× M3 brass inserts; slotted M3 P07 wrist mount (`[unverified]` exact P07 wrist holes — slots allow `±2.75 mm` adjustment).
  - `coupon_m3_insert.stl` (`PETG Basic` ×1, `40×14×6 mm`, ~2.6 g) — **PRINT FIRST**.

---

## `[unverified]` Caliper Checklist Before Full-Plate Printing
Per `ENGINEERING.md` §1 & §5, verify these 4 real-world hardware dimensions with calipers or the included fit coupon:
1. **4" Lazy-Susan bearing hole pitch** (`lamp_robot/base_plate.stl` uses `±41 mm` slots with `6 mm` travel — measure your bearing plate!).
2. **WS2812 24-LED ring exact OD** (`lamp_robot/head_housing.stl` pockets `72 mm` OD / `53 mm` ID).
3. **8520 motor actual OD** (`esp_drone_p10/coupon_8520_fit.stl` tests `8.40 / 8.50 / 8.60 / 8.70 mm` in 8 minutes).
4. **P07 wrist & P09/P11 foot M3/M2 bolt pitch** (flanges include adjustment slots; check against your printed Robot Lab limbs).
