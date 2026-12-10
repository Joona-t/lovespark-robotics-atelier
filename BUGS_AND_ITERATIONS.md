# Bugs & Iterations Log — LoveSpark Robotics Atelier

## v0.1.0 (2026-12-10) — Phase 0 + Phase 1 Vertical Slice

### Decisions & Research
- Studied `https://robotics-engineering.fullist.dev/#uno` via browser research agent and recorded 6 concrete sloppiness flaws to beat (header/HUD overlap collisions, fake electrical/serial theater, broken Build headings, unreadable `...` Music button, 404 avatar, single serif font with no dyslexia/dark-mode options) in `research.md`.
- Incorporated Google's **Gemini 4 Hydrogen for Robotics** embodied spatial-reasoning / vision-to-action paradigm into the Workshop Grimoire and Act 4/8 progression.
- Built read-only `tools/import_robot_lab.py` exporting Joona's real Robot Lab STLs (`P01`–`P10`, `beam_v2_wall`, `beam_v3_post`, `stand_v3`, `servo_wall`, `Roommate`, `Cyborg Tendon Hand`, `Kipinä 75`) with welded area-weighted smooth normals (`sn`) so inverted-hull cel outlines never split on sharp CAD edges.

### Bugs Caught & Fixed During Build
1. **Ball & Beam Double-Integrator Observer Phase Lag (Root Cause Fixed):**
   - *Symptom:* Initial alpha-beta filter without control-input acceleration model lagged by ~150 ms during braking on the 25 Hz ±3 mm noisy sonar, causing 43.45 mm limit-cycle oscillation in `npm test`.
   - *Root Cause:* Double-integrator plant ($\ddot{x} = 5886\sin\theta\text{ mm/s}^2$) requires feeding the known servo tilt acceleration into the observer's prediction step (steady-state Kalman predictor) so velocity stays phase-aligned without peeking at ground-truth ball state.
   - *Fix:* Upgraded `BallBeamSim.step()` to a physics-informed steady-state Kalman predictor (`alpha = 0.30, beta = 0.055`) + critically damped PID (`kp = 0.0028, ki = 0.00015, kd = 0.0021`), verified passing **10/10 noise seeds** within Robot Lab's `3.1 mm` spec while still failing cleanly on Beam v2 wall-stop (`npm test`: 7/7 pass).
2. **Multi-Material Array Crash in Board Explorer (`makeCelMesh`):**
   - *Symptom:* `scripts/verify_visual.py` caught 23 WebGL page errors (`Cannot read properties of undefined (reading 'elements')`) when switching to `Boards (9)`, freezing the canvas.
   - *Root Cause:* `buildInteractiveBoard()` passed a 6-face material array (`[sideMat, ..., pcbMat, sideMat]`) into `makeCelMesh()`, which only checked `instanceof THREE.Material` and passed the array into `createCelMaterial()`.
   - *Fix:* Added `Array.isArray(materialOptions)` guard in `src/render/celShader.js`. Re-verified: **0 console errors, 0 page errors, 0 failed HTTP, 0 external calls**.
3. **Mobile 375 px Tab Clipping & LCD Wire Map Dot-on-Text Overlap:**
   - *Symptom:* Playwright audit flagged `8-Act Path` and `Grimoire` clipped past 375 px in `.mode-nav`, and eye inspection caught the `2 kΩ` dot touching the `top − rail` label text in the SVG blueprint.
   - *Fix:* Made `.mode-nav` flex-wrap neatly at `≤ 900 px` and centered rail labels at `x = 260` clear of every vertical jumper drop. Re-verified across `1440`, `1280`, `768`, and `375 px`: **0 layout issues**.

## v1.0.0 (2026-12-10) — Ship-Ready Release (All 9 Playable Acts + Full Polish)

### Upgrades Shipped
- Added deterministic electrical & physics engines (`src/sim/acts_engine.js`) and articulated real-CAD 3D twins (`src/scene/actTwins.js`) for **Acts 1, 2, 4, 5, 6, 7, and 8** (RGB FSM Beacon, live 16×2 LCD Roommate + Roommate Wire Map SVG, Lamp Robot Pan-Tilt Camera Module 3 visual servoing + Common GND check, P05 Self-Balancing LQR + Shove, ESP32-S2 Mini MOSFET + 1N5819 42.6 V kickback scope + P03 PID vs PPO, Amanita muscaria Mushroom Walker 10-DOF RL gait, and Act 8 Two Robots Playing Catch via analytical 2-link IK!).
- Added anti-overlap 3D projected callout labels on `Boards (9)`, live 3D hover tooltips, Atelier Craft Stamp Book (`localStorage` + SparkyBridge JSON export), keyboard shortcuts & `:focus-visible` accessibility rings, inline SVG favicon (`public/favicon.svg`), and OpenGraph metadata.

### Bugs Caught & Fixed Before Release
1. **Act 6 Thrust Seesaw Integral Windup:**
   - *Symptom:* 30° step (`-15° → +15°`) overshot to `17.59°` in `tests/sim.test.mjs`.
   - *Root Cause:* Unclamped integral accumulation during large step transition saturated the torque bias.
   - *Fix:* Added conditional anti-windup (`|err| < 6°`) + critical derivative damping (`kd = 0.56`); verified **13/13** unit tests passing cleanly.
2. **Roommate Print-Bed Orientation, Act 4 Lamp Facing & Duplicate Board Callout Text (Caught by Eye QA):**
   - *Symptom:* `head.stl` rendered face-down on the mat (its print-bed orientation), Act 4's WS2812 ring faced away (`+Y`), and Pi 5 callouts 6 & 7 both shortened to `"Dual"`.
   - *Fix:* Rotated `head.stl` upright (`rotation.x = -Math.PI/2`) across Act 2, the atelier shelf, and the Robots gallery; oriented Act 4's Camera Module 3 lens & WS2812 glow ring forward (`-Y`) toward the viewer & orbiting ball; changed board callouts to 2-word distinct names (`Dual USB`, `Dual MIPI`).



