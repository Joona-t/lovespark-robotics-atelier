# LoveSpark Robotics Atelier

A free, local-first, MIT-licensed **Bandai Namco × Studio Ghibli cozy 3D robotics learning game** built directly on Joona's real Robot Lab CAD/MuJoCo twins, Raspberry Pi 5 + Miuzei kit hardware roadmap, and `@0xKapri`'s interactive 3D robotics workbench.

## What's Inside (v0.1.0 — Phase 0 + Phase 1 Vertical Slice)

- **Sunlit Ghibli 3D Atelier Workbench:** Honey-oak bench, sage ESD cutting mat, open casement window onto a painted cerulean cloud sky (transforming into **Aizome Lantern Night** lit by a warm desk lamp), drifting dust motes/fireflies, cel-shaded articulated hands, Sparky camera-gazing desk buddy, engraved brass Creed archway plaque, and your real imported 3D prints on the shelf & desk (`Roommate`, `Kipinä 75`, `Cyborg Tendon Hand` cradling the 40 mm orange TPU honeycomb ball).
- **Real Welded-Smooth-Normal Cel Outlines (`src/render/celShader.js`):** 3-band colored-shadow toon shader (never muddy grey) + distance-clamped inverted-hull sumi-ink outlines using precomputed welded smooth normals so CAD STLs never split at corners.
- **Playable Act 0 (*First LED*) & Act 3 (*Compact Ball & Beam P01*):**
  - **Real Deterministic Nodal Circuit Solver (`src/sim/circuit.js`):** Models an 830-pt breadboard + Pi 5 40-pin T-board + Gaussian-elimination resistor networks; genuinely catches 5 V HC-SR04 `ECHO` → 3.3 V Pi `GPIO26` over-voltage, rail shorts, missing LED current-limiting resistors, reversed LEDs, and Roommate GPIO pin conflicts.
  - **Live Multimeter & Mini Oscilloscope:** Probe any 3D pin for exact voltage + continuity beep; watch live 50 Hz MS18 servo PWM, HC-SR04 echo pulse width, and ball position trace.
  - **Real `BENCHMARK.md` Hardware Puzzles:** Toggle Beam v2 wall-stop (blinds sonar at 19 mm!) vs Beam v3 post-stop, flip HC-SR04 inward/outward, and slide the vernier servo wall (`-4..+4 mm`) until the physical self-checks go 4/4 green.
  - **10-Seed Acceptance Benchmark:** Real MuJoCo-matched rolling hollow-sphere physics (`I/(mr²) = 2/3`), 25 Hz ±3 mm noisy sonar, physics-informed Kalman predictor, and critically damped PID scored against Robot Lab's `3.1 mm` spec across all 10 noise seeds.
  - **Realistic `LCD Wire Map` Blueprint Overlay:** Matches the exact numbered-column, top `+`/`−` rail, "Do these in order" style.
- **9 Interactive 3D Circuit Boards:** Raspberry Pi 5, ESP32-S2 Mini, Arduino Uno R3, Nano, Mega 2560, ESP32 DevKit, Pi Pico, STM32 Blue Pill, and PCA9685 — with component inspection, `Find the Part`, and `Assemble It`.
- **11 Real Imported Robot Lab CAD Twins (`Robots` Tab):** Inspect your real STLs (`P01`–`P10` + `Roommate`) with a live `0–100%` Exploded CAD View slider.
- **Accessibility & Zero Slop:** 3 switchable themes (**Ghibli Sunlit Atelier**, **LoveSpark Bubblegum**, **Aizome Lantern Night**) × 3 locally bundled fonts (**Rounded**, **OpenDyslexic**, **Atkinson Hyperlegible**), WCAG ≥ 4.5:1 contrast, zero external network calls, zero tracking.

## Run Locally

```bash
npm test            # 7/7 deterministic circuit, twin self-check, and 10-seed physics tests
npm run serve       # starts http://127.0.0.1:4180
npm run verify:visual  # headless Chromium layout, theme, font, and functional QA audit
```

## Re-Import CAD Twins (Read-Only)

```bash
npm run import:twins
```

Reads STLs strictly read-only from the local robotics archive and writes compact indexed JSON meshes with welded smooth normals into `public/assets/`.
