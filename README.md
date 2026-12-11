# LoveSpark Robotics Atelier (v1.3.1)

A free, local-first, MIT-licensed **Bandai Namco × Studio Ghibli cozy 3D robotics learning game** built directly on Joona's Robot Lab CAD/MuJoCo teaching twins, Raspberry Pi 5 + Miuzei kit hardware roadmap, `@0xKapri`'s interactive 3D workbench, and Google's **Gemini 4 Hydrogen** vision-to-action robotics paradigm.

## Feature Set (v1.3.1)

Prints: the Atelier offers no printable files and shows no print props. Only pieces Joona has physically printed and photographed belong here, and no robot part is in that record yet (2026-12-11). The robots below are CAD teaching twins, not prints.

- **Sunlit Bandai Namco × Studio Ghibli 3D Atelier:** Honey-oak workbench, sage ESD cutting mat, open casement window onto a painted cerulean cumulus sky (shifting to starlit **Aizome Lantern Night** lit by a warm amber desk lamp with drifting fireflies), engraved brass Creed archway plaque, plain wooden shelf and pegboard, and a camera-gazing cel Sparky companion.
- **All 9 Playable Acts (First LED → Two Robots Playing Catch):**
  - **Act 0 — Morning at the Workbench:** Multimeter rail probing + protected LED with 220 Ω resistor (catches 0 Ω overcurrent & reversed polarity).
  - **Act 1 — Sparks, Buttons & State:** Frosted RGB diffuser dome + tactile pushbutton + PIR wave ring running a deterministic 4-state FSM (`idle → armed → active → fault`) with per-channel resistor current checks.
  - **Act 2 — Hello, Roommate!:** The cream-and-pink Roommate head CAD twin with a **live 16×2 blue LCD** (editable greeting, V0 contrast pot, PIR trigger, DHT11 temp/humidity, exact `RS 25 / E 24 / D4–7` pins, 220 Ω backlight safety check, and Roommate `LCD Wire Map` SVG).
  - **Act 3 — The Balancing Beam (P01):** Real `beam_v3_post`, `beam_v2_wall`, `stand_v3`, and dovetail `servo_wall` STLs, Gaussian-elimination nodal breadboard solver catching 5 V HC-SR04 `ECHO` → 3.3 V Pi `GPIO26` over-voltage & Roommate GPIO pin conflicts, interactive `BENCHMARK.md` mechanical puzzles, live PWM/sonar oscilloscope, and **10-seed Kalman + PID acceptance benchmark** (`≤ 3.1 mm`).
  - **Act 4 — The Listening Lamp (P02):** Real Pan-Tilt CAD + WS2812 glow ring + PCA9685 + 5 V 10 A supply (catches **missing Common GND** & **1000 µF cap brownout**) + live **Camera Module 3** visual-servoing reticle tracking an orbiting honeycomb ball (`≤ 0.56° RMS`).
  - **Act 5 — Wheels & Equilibrium (P05):** Real imported Self-Balancing Robot CAD with nonlinear inverted-pendulum physics, tunable LQR gains (`Kθ`, `Kω`), and `"Give It a Shove!"` impulse recovery.
  - **Act 6 — Wings of Kipinä (P03 & P10):** ESP32-S2 Mini + AO3400 MOSFET + **1N5819 flyback diode** live oscilloscope (pulling the diode shows the real `+42.6 V` inductive kickback spike!) + P03 Thrust Seesaw **PID vs Trained PPO Policy** comparison.
  - **Act 7 — The Walking Mushroom (P09 / P11):** Real imported P09 Duckling CAD + toggleable **Amanita muscaria red-spotted mushroom cap**, 10-DOF hip-yaw RL gait animation, knee stall torque meter (`≤ 19%`), and shove recovery.
  - **Act 8 Finale — Two Robots Playing Catch:** Two facing P07 Desktop Arms solving live analytical **2-link Inverse Kinematics** to toss & catch a 40 mm orange honeycomb ball with embodied goal commands.
- **Boards (9) Explorer:** Pi 5, ESP32-S2 Mini, Arduino Uno/Nano/Mega, ESP32 DevKit, Pi Pico, STM32 Blue Pill, and PCA9685 with **anti-overlap 3D projected callout labels**, cursor hover tooltips, `Find Part`, and `Assemble` exploded rebuild.
- **Robots (11) Gallery & Grimoire:** Inspect all 11 imported CAD teaching twins with a `0–100%` Exploded CAD slider, browse all 10 `lovespark-coursekit` robotics units + Gemini 4 Hydrogen vision-to-action guide, and track earned **Atelier Craft Stamps** (`localStorage` + **SparkyBridge JSON** export).
- **Accessibility & Zero Slop:** 3 switchable themes (**Ghibli Atelier**, **Bubblegum**, **Aizome Night**) × 3 local fonts (**Rounded**, **OpenDyslexic**, **Atkinson Hyperlegible**), visible keyboard `:focus-visible` rings, keyboard shortcuts (`1–5`, `B`, `M`, `Space`, `Esc`), zero external network requests, zero tracking.

## Run Locally & Deploy

```bash
npm test               # 26/26 deterministic electrical & physics unit tests across Acts 0–8
npm run serve          # starts http://127.0.0.1:4180
npm run verify:visual  # headless Chromium QA audit across all acts, themes, fonts & 4 widths
```

Static deployment: the entire repository root (`index.html`, `styles.css`, `src/`, `public/`) is 100% static with relative paths and zero build step — ready to publish straight to GitHub Pages (`lovespark.love/robotics-atelier/`).
