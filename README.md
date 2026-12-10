# LoveSpark Robotics Atelier (v1.1.0)

A free, local-first, MIT-licensed **Bandai Namco × Studio Ghibli cozy 3D robotics learning game & Bambu Lab A1 Printable CAD Studio** built directly on Joona's real Robot Lab CAD/MuJoCo twins, Raspberry Pi 5 + Miuzei kit hardware roadmap, `@0xKapri`'s interactive 3D workbench, and Google's **Gemini 4 Hydrogen** vision-to-action robotics paradigm.

## Ship-Ready Feature Set (v1.1.0)

- **Bambu Lab A1 Print Lab (5 Full MuJoCo-Verified Builds, 25 Ready-to-Slice STLs):** Built specifically for **PETG Basic**, **PETG Translucent**, and **TPU 95A** (`256 × 256 × 256 mm` bed, **zero supports**, strict `stl_check.py` pass + real **MuJoCo 4.1** physics pass + proven failure controls + quick Fit Coupons first!). Inspect every build in cel-shaded 3D with Exploded View and click **STL** to download straight from the `Robots (16)` tab — full slicing guide in [`cad_builds/BAMBU_A1_PRINT_GUIDE.md`](cad_builds/BAMBU_A1_PRINT_GUIDE.md):
  1. **Desk Lamp Robot (8 STLs)** — weighted PETG base, 45° diamond-bore yoke, flat arms, Camera Module 3 + WS2812 ring head, glowing translucent PETG diffuser shade, 4 TPU desk pads (`540.3 g`, `2.4°` tilt, `4.1%` shoulder / `15.4%` MG90S stall, `0.34°` nod error).
  2. **ESP-Drone P10 Micro Quad (5 STLs)** — `13.8 g` translucent PETG 80 mm guarded frame, TPU 95A gyro damping tray, underslung TPU 1S BT2.0 LiPo cradle, TPU wall bumpers (`58.9 g` AUW, **`2.44` T/W**, `3.8 mm` hover RMS, `0.0°` upright landing).
  3. **Roommate Back Cover, Pi 5 Sled & Anti-Tip TPU Ski-Feet (4 STLs)** — translucent teal back cover, `58 × 49 mm` Pi 5 sled, and `96 mm` anti-tip TPU ski-feet (`0.04°` tilt, `0.55 mm` slide on `2.2 N` nose tap).
  4. **Amanita muscaria Mushroom Walker Shell & Grip Boot Soles (5 STLs)** — featherlight `27.9 g` ≤43° red translucent PETG cap + zero-AMS-waste white spots + spoked glowing gills + TPU grip soles (recovers from `11.5°` single-stance tilt).
  5. **Act 8 Compliant TPU Catching Cup & P07 Wrist Flange (3 STLs)** — flared TPU 95A funnel + rigid PETG M3 brass-insert flange catching **5/5** parabolic tosses of a `40 mm / 4.8 g` honeycomb ball.

- **Sunlit Bandai Namco × Studio Ghibli 3D Atelier:** Honey-oak workbench, sage ESD cutting mat, open casement window onto a painted cerulean cumulus sky (shifting to starlit **Aizome Lantern Night** lit by a warm amber desk lamp with drifting fireflies), engraved brass Creed archway plaque, camera-gazing cel Sparky companion, sculpted cel-shaded anime hands, and real imported 3D prints (**Roommate**, **Kipinä 75**, **Cyborg Tendon Hand** cradling the 40 mm orange TPU honeycomb ball).
- **All 9 Playable Acts (First LED → Two Robots Playing Catch):**
  - **Act 0 — Morning at the Workbench:** Multimeter rail probing + protected LED with 220 Ω resistor (catches 0 Ω overcurrent & reversed polarity).
  - **Act 1 — Sparks, Buttons & State:** Frosted RGB diffuser dome + tactile pushbutton + PIR wave ring running a deterministic 4-state FSM (`idle → armed → active → fault`) with per-channel resistor current checks.
  - **Act 2 — Hello, Roommate!:** Your real printed cream-and-pink Roommate head with a **live 16×2 blue LCD** (editable greeting, V0 contrast pot, PIR trigger, DHT11 temp/humidity, exact `RS 25 / E 24 / D4–7` pins, 220 Ω backlight safety check, and Roommate `LCD Wire Map` SVG).
  - **Act 3 — The Balancing Beam (P01):** Real `beam_v3_post`, `beam_v2_wall`, `stand_v3`, and dovetail `servo_wall` STLs, Gaussian-elimination nodal breadboard solver catching 5 V HC-SR04 `ECHO` → 3.3 V Pi `GPIO26` over-voltage & Roommate GPIO pin conflicts, interactive `BENCHMARK.md` mechanical puzzles, live PWM/sonar oscilloscope, and **10-seed Kalman + PID acceptance benchmark** (`≤ 3.1 mm`).
  - **Act 4 — The Listening Lamp (P02):** Real Pan-Tilt CAD + WS2812 glow ring + PCA9685 + 5 V 10 A supply (catches **missing Common GND** & **1000 µF cap brownout**) + live **Camera Module 3** visual-servoing reticle tracking an orbiting honeycomb ball (`≤ 0.56° RMS`).
  - **Act 5 — Wheels & Equilibrium (P05):** Real imported Self-Balancing Robot CAD with nonlinear inverted-pendulum physics, tunable LQR gains (`Kθ`, `Kω`), and `"Give It a Shove!"` impulse recovery.
  - **Act 6 — Wings of Kipinä (P03 & P10):** ESP32-S2 Mini + AO3400 MOSFET + **1N5819 flyback diode** live oscilloscope (pulling the diode shows the real `+42.6 V` inductive kickback spike!) + P03 Thrust Seesaw **PID vs Trained PPO Policy** comparison.
  - **Act 7 — The Walking Mushroom (P09 / P11):** Real imported P09 Duckling CAD + toggleable **Amanita muscaria red-spotted mushroom cap**, 10-DOF hip-yaw RL gait animation, knee stall torque meter (`≤ 19%`), and shove recovery.
  - **Act 8 Finale — Two Robots Playing Catch:** Two facing P07 Desktop Arms solving live analytical **2-link Inverse Kinematics** to toss & catch your 40 mm orange TPU honeycomb ball with embodied goal commands.
- **Boards (9) Explorer:** Pi 5, ESP32-S2 Mini, Arduino Uno/Nano/Mega, ESP32 DevKit, Pi Pico, STM32 Blue Pill, and PCA9685 with **anti-overlap 3D projected callout labels**, cursor hover tooltips, `Find Part`, and `Assemble` exploded rebuild.
- **Robots (11) Gallery & Grimoire:** Inspect all 11 real imported CAD twins with a `0–100%` Exploded CAD slider, browse all 10 `lovespark-coursekit` robotics units + Gemini 4 Hydrogen vision-to-action guide, and track earned **Atelier Craft Stamps** (`localStorage` + **SparkyBridge JSON** export).
- **Accessibility & Zero Slop:** 3 switchable themes (**Ghibli Atelier**, **Bubblegum**, **Aizome Night**) × 3 local fonts (**Rounded**, **OpenDyslexic**, **Atkinson Hyperlegible**), visible keyboard `:focus-visible` rings, keyboard shortcuts (`1–5`, `B`, `M`, `Space`, `Esc`), zero external network requests, zero tracking.

## Run Locally & Deploy

```bash
npm test               # 13/13 deterministic electrical & physics unit tests across Acts 0–8
npm run serve          # starts http://127.0.0.1:4180
npm run verify:visual  # headless Chromium QA audit across all acts, themes, fonts & 4 widths
```

Static deployment: the entire repository root (`index.html`, `styles.css`, `src/`, `public/`) is 100% static with relative paths and zero build step — ready to publish straight to GitHub Pages (`lovespark.love/robotics-atelier/`).
