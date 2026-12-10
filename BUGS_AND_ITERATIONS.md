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

