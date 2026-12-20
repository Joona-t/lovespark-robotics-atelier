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




## v1.2.1 (2026-12-10) — P01 Ball & Beam wiring matches Joona's real board

Plan of record (not reopened): the narrated wiring video (`pi/ballbeam/video/narration.json`), `pi/ballbeam/wire_map.py` and `INVENTORY.md` in the Raspberry Pi project. Twin wiring file `prints/twin/ballbeam/wiring.json` rewritten to the same plan (old one kept beside it as `wiring_v2_rows52.json`); the Atelier copy is `public/assets/twins/ballbeam.json` → `wiring`.

### Bugs Fixed
1. **Act 3 steps mixed two layouts (`src/sim/circuit.js` `BALLBEAM_WIRING_STEPS`, `src/ui/blueprints.js`):**
   - *Symptom:* Steps used rows 52/56/60 from the old twin file, with a single "i56 → −T60 2000 Ω" leg labelled as "two 1 kΩ (or one 2 kΩ)"; the wire map drew columns 52/56.
   - *Root Cause:* The steps were copied from the superseded rows-50-60 `wiring.json` (three 1 kΩ resistors, before the kit's ten 2 kΩ were found) and partly edited toward the video, so neither layout was followed.
   - *Fix:* 12 steps in the narrated order: T-board 5V0 → + rail, T-board GND → − rail, 1 kΩ j10 → j15, 2 kΩ i15 → − rail, line 15 (f15) → GPIO26, VCC → + rail, GND → − rail, TRIG → GPIO16, ECHO → line 10 (f10), servo brown/red/orange → − rail / + rail / GPIO18. Hole letters are not given by the video ("any free hole in the line works"); f/i/j on the top half (rows f-j, next to the top rails) are a choice, said so in the steps and `wiring.json`. Wire map SVG redrawn to the same plan.
2. **3D breadboard numbered the wrong way (`src/scene/boards.js` `colX`):**
   - *Root Cause:* Columns counted up away from the T-board; Joona's board counts up toward it (verified on the LCD build, `wire_map.py`).
   - *Fix:* `colX(k) = (32 − k) · 2.54`; T-board seated over lines ~43-63; clickable rings derived from the holes the steps name (no hard-coded column list).
3. **Rails powered with no jumpers (`evaluateCircuit` `tboardPowerRails ?? true`):**
   - *Root Cause:* The solver assumed the T-board feeds the rails; it does not (`wire_map.py` step 1, narration s02).
   - *Fix:* Default `false`; the two jumper steps power the rails. Act 0 gained a "T-board GND → top − rail" step for its LED cathode.
4. **4-band resistor colours (`RESISTOR_BANDS`, boards.js fallback):** the kit's resistors are blue 5-band. Now 1k brown-black-black-brown(-brown), 2k red-black-black-brown(-brown), and the 3D bands are drawn as 4 + tolerance.
5. **Invented T-board pin row (`boards.js` tbPins):** GPIO18/16/26 were drawn side by side. Now placed by real 40-pin header number (3V3 1, 5V0 2, GND 6, GPIO18 12, GPIO25 22, GPIO16 36, GPIO26 37), pairs along the T-board at 2.54 mm. Which row is odd and that pin 1 is at the ribbon end are marked [unverified] against the T-board silkscreen.
6. **ECHO pin ring in the 3V3 colour while labelled 5 V (`ballbeamTwin.js`):** new `sig5` role colour for 5 V signals.
7. **Servo pulse mapping (`ballbeam_physics.js` `servoPulseMs`):** was 1.5 + (tilt/0.30)·0.5 ms (±0.30 rad → 1.0/2.0 ms). SG90-class is ~0.5-2.5 ms over ~180°, so ±0.30 rad ≈ 1.5 ± 0.19 ms; MS18 range marked [unverified]. Beam tilt now clamps at the 0.30 rad limit (was 0.35).
8. **Horn seated for slide −1..+2:** the modelled build (`prints/ballbeam/assembly_check.json`, T = 15.0) seats at −1, 0, +1 only. One `hornSeatedAt()` used by the self-check and the sim.
9. **Axle labelled M3x16 (`ballbeamTwin.js`):** now the real M3x20 self-tapping screw: head on the 6 mm far upright's outer face (y 22), through the 3.4 hole and 1 mm gap, 13 mm into the beam's 2.7 pilot (14 deep).
10. **Servo screws and horn tip:** 2× M2x12 with heads and M2 nuts on the wall's inner face; horn arm ends at x = 16.5 (lab/parts.py HORN, same as the recess), not 17.4.
11. **Run labels and sonar range:** BENCHMARK Run 1 = beam v3 post stop, Run 2 = sliding wall; the v2 wall is the defect Run 1 replaced, the short horn is Run 1 #9. Sonar range in the model 33.5-135.5 mm.

### Checks added (each fails on e70bb8b)
- `tests/sim.test.mjs`: 6 new tests (steps = `wiring.json` holes/GPIOs/ohms; 5-band colours; 3.2-3.4 V on line 15 and GPIO26; rails float without the jumper steps; horn seats at exactly −1..+1; pulse 1.5 ± 0.19 ms at ±0.30 rad and tilt never past 0.30). On e70bb8b's code 7 of 19 fail (the 6 new + the updated divider probe); on this branch 19/19 pass.
- `scripts/verify_visual.py`: Act 3 3D placement check (every step hole has an anchor and a ring, lines count up toward the T-board, lines 10/15 at the free end, T-board pins in header order) and an SVG layout check of the wire map (text on text, text outside the viewBox, a line or dot across text) over 3 themes × 3 fonts, partly and fully wired, plus Act 3 light/dark screenshots. The shipped e70bb8b wire map fails it: 16 issues under OpenDyslexic (text past the viewBox, overlaps), 1 under Atkinson ("GPIO" on "16"); the new map: 0.

### Not done
- The twin viewer (`prints/twin/viewer.html`) still numbers columns away from the T-board and has no `tb` anchors, so its "every wire end found" check cannot pass for T-board ends (true before this change too).

## v1.3.1 (2026-12-11): prints only when physically made and documented

Joona, 2026-12-11: "Only put the prints that I've physically made and taken pictures and videos of, nothing else." and "remove everything i have not physically printed and documented". Also: "Don't remove everything from LoveSpark Atelier": the 9 acts, boards, lessons, sims and Robot Lab CAD teaching twins stay.

### Evidence used
- The record of what Joona has printed and photographed (3d-agentic-studio `data/prints.json`, checked against the A1's print history) lists Pantheon lamp cover, Koi book nook, dragon on a ball, Roman set, Shenron plaque, Bleach bookmarks (two sets), Harribel stand and TPU phone case v1. No robot part is in it.
- The Raspberry Pi archive (`prints/`, `drone/`, `prints/hand/`) holds renders, STLs and sim videos only; no photo or video files of a printed robot part were found. Its docs mention photos in text only (ball-and-beam stand/beam, BENCHMARK.md, 2026-11-15/16; Roommate head "printed (PLA)", ROADMAP.md), with no image file on disk. These stay out until the photos are added to the record.

### Removed
- **Bambu Lab A1 Print Lab:** the 5 builds (lamp_robot, esp_drone_p10, roommate_enclosure, amanita_walker, catch_cup) in `public/assets/models/bambu_builds.json`, their 28 STL downloads in `public/downloads/` (fit coupons included), the `cad_builds/` CAD sources with their 28 STEP files (used only by these builds), `tools/import_bambu_builds.py`, the `import:bambu` script, `buildBambuBuildPreview()`, the "Bambu A1 Prints" sub-tab, build picker and STL download list in `main.js`, and their CSS (`.fil-*`, `.print-part-*`).
- **Atelier room print props** presented as "Joona's REAL 3D-printed": Roommate on the shelf, Kipinä 75 on the pegboard, Cyborg Tendon Hand with the TPU ball. Shelf and pegboard stay as plain decor. Their meshes (`kipina75`, `cyborg_hand`, unused `fit_gauge`) are dropped from `atelier_props.json` and from `tools/import_robot_lab.py`; `roommate_head` stays for the Act 2 teaching twin. The "Roommate Shelf" camera preset now pointed at an empty shelf and is removed.
- **Wording:** "your printed cream-and-pink head", "Printed cream-and-pink enclosure", "Joona's real 3D-printed Robot Lab meshes", "11 real 3D-printed robots", "Real printed head.stl", "catch your 40 mm TPU ball", README's print lab and "real imported 3D prints" lines. "Robots (16)" tab count is now 11.
- Bytes removed from the tree: 18,962,473 (cad_builds 9.04 MB, downloads 5.18 MB, bambu_builds.json 2.94 MB, atelier_props.json 2.70 → 0.90 MB).

### Checks added (each fails on 2389116)
- `scripts/verify_visual.py`: the Robots view must have no STL download link, Bambu picker or collection switcher, exactly 11 twin chips, a "Robots (11)" tab, no `shelf` camera chip, and no visible sentence containing the word "printed". `VERIFY_SHOTS=<dir>` writes screenshots elsewhere; 375 px workbench and robots screenshots added.

### Not done
- If Joona photographs a printed robot part (the ball-and-beam and the Roommate head are the likely ones), add it to `prints.json` first; only then may the Atelier call it a print.

## v2.0.1 (2026-12-20): Work-in-Progress status, site inspiration & real-life roadmap note

Joona (2026-12-20): update Robotics Atelier to state clearly that it is a WIP, credit the site inspiration and the base of his real-life projects, note the Amazon parts delay (ordered nearly a month ago) and current focus on other projects, and set expectations for ramping back up in January 2027.

### Changes
- **Single source of truth (`src/data/catalog.js` `ATELIER_ABOUT`):** Centralizes the WIP status note, Amazon parts delay + January 2027 timeline, site inspirations (`robotics-engineering.fullist.dev` by `@0xKapri` / `@0xCodila`, Bandai Namco × Studio Ghibli aesthetic, Gemini 4 Hydrogen for Robotics + `lovespark-coursekit`), and real-life hardware roadmap base (Roommate, Ball & Beam P01, AI Desk Lamp Robot inspired by InteractionLabs' Ongo, Kipinä 75 Micro Drone, Amanita muscaria Mushroom Walker inspired by Microduck, and Two Robots Playing Catch).
- **UI & Metadata (`index.html`, `styles.css`, `src/main.js`, `README.md`):** Added clickable `WIP` badge in `.brand-pill`, concise always-visible `.wip-banner` at the top of the Workbench card, `#about-modal` dialog (also bound to `I` shortcut and `Escape`), inline status & inspiration section at the top of `Grimoire`, updated `<title>`/`meta` tags, and updated `README.md`.
- **Verification (`tests/sim.test.mjs`, `scripts/verify_visual.py`):** Added L3 unit test for `ATELIER_ABOUT` invariants (including zero unverified `"printed"` claims), automatic Chrome fallback when Playwright's bundled headless shell is missing, and visual/geometry checks on `#wip-badge-btn`, `.wip-banner`, and `#about-modal` at 1440 / 1280 / 768 / 375 px.

## v2.1.0 (2026-12-20): LoveSpark Radio — 6 Bvby Ash Album / Genre Stations (101 Tracks)

Joona (2026-12-20): replace the old procedural sine-wave celesta music loop in `https://lovespark.love/robotics-atelier/` with a real radio station playing our Bvby Ash albums with genre and track switching.

### Changes
- **Shared Audio Library (`Joona-t/lovespark-radio` → `https://lovespark.love/lovespark-radio/`):** Encoded all 6 Bvby Ash album stations (**Low Light Transit** / Jazz House 35, **Horas de Brisa** / Bossa Nova 20, **Empty Avenue** / Lo-Fi & Chillhop 18, **Cozy Season** / Cozy Pop & Soul 10, **Summit at Sunset** / Alpine Electronic 12, **Transmissions** / Club & Orchestral 6 — 101 tracks, 313.6 min) to 112 kbps Apple AudioToolbox AAC (`.m4a`, `+faststart`, `-15.0 LUFS`, per-track `< -0.1 dBTP` true-peak safety gate) + 320×320 WebP covers. Same-origin under `lovespark.love/lovespark-radio/`, zero bloat in `Joona-t.github.io` or `lovespark-robotics-atelier`.
- **Radio Engine & UI (`src/audio/atelierRadio.js`, `src/ui/radioPanel.js`, `src/audio/atelierAudio.js`, `index.html`, `styles.css`, `src/main.js`, `public/assets/radio_catalog.json`):** Removed legacy `toggleMusic()` celesta loop from `AtelierAudio` (SFX-only); replaced `#music-toggle` with `#radio-toggle` (`R` shortcut) opening a non-blocking Ghibli Atelier radio tuner (`#radio-panel`) with 6 genre station tiles, full tracklist picker, Play/Pause, Prev/Next, Shuffle, scrubber, volume/mute, localStorage persistence, and Media Session controls. Upgraded `scripts/serve.mjs` with HTTP `Range` (`206 Partial Content`) and local `/lovespark-radio/` mounting.
- **Verification:** `npm test` (`33/33` incl. 4 new radio tests in `tests/radio.test.mjs`), Biome lint (`0` errors), `ui-layout-audit` (`0` problems in 16 measurements at `1440, 1280, 768, 375`), `npm run verify:visual` (`0` console/page/HTTP/external/layout errors, real audio metadata verification).
- **RSI:** Caught two real issues before scaling/shipping — `aac_at 96k` MDCT inter-sample overshoot (`+2.2 dBTP` on `Empty Avenue`) fixed at source with `112k` + iterative true-peak trim gate in `build_catalog.py`, and wide `768px` tablet drawer stretching (`26% -> 11%` empty space) caught by eye + `ui-layout-audit`.
