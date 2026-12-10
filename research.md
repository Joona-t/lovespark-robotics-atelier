# Research: Benchmarking Against `robotics-engineering.fullist.dev` & Designing a SOTA Robotics Atelier

Conducted 2026-12-10 before writing UI or 3D scene code, per `CLAUDE.md` §2 ("research first, reimplement the best ideas cleanly in our own code, surpass the frontier").

## 1. Frontier Reference Studied
- **URL:** `https://robotics-engineering.fullist.dev/#uno` (shared by `@0xKapri` / `@0xCodila`, Dec 2026)
- **What works well (patterns worth elevating):**
  1. Tactile green ESD cutting mat on a wooden workbench framed by warm cream-parchment cards with deep ink borders and zero-blur offset shadows.
  2. Single shared inverted-hull outline shader using smoothed vertex normals with clamped line width so outlines stay crisp up close and don't stall shader compilation.
  3. Quantized toon shading with warm shadow tinting instead of muddy grey shadows.
  4. Unified interactive modes: Board Explorer (`3/4`, `Top`, `Bottom`, `Front`, `Rotate`, `Labels`, `Find the part`, `Assemble it`), Breadboard Workbench, Robot Hangar (`Exploded view` slider + subsystem breakdown), and persistent Web Audio lo-fi studio music.
- **Concrete defects & sloppiness observed (where we MUST beat it):**
  1. **Critical Header/HUD Overlaps:** Centered `Boards | Robots` pill collides with camera preset buttons (`Side`, `Back`, `Top`, `Iso`) and brand/music pills at `1440×900`; `Exit assembly` appears in three places at once; floating part popovers clip off the right viewport edge.
  2. **Zero Real Electrical Simulation:** Wiring 5 V directly into a 3.3 V GPIO pin or omitting a current-limiting LED resistor causes no fault; serial output is canned text; there is no nodal voltage/current solver or live multimeter/oscilloscope.
  3. **Zero Real Control Physics:** Robot showcase uses arcade kinematics instead of genuine rigid-body/actuator dynamics, sensor noise, or PID/LQR/RL feedback benchmarks.
  4. **Incomplete/Broken UI States:** Blank instruction headings in Build mode, `...` unreadable Music button before first click, `404` avatar network error, broken mobile dock overflow, and wrong panel direction copy ("on the left" while palette sits on the right).
  5. **Accessibility Gaps:** Single serif font (`Fraunces`) forced on dense technical pin tables and tiny HUD chips; no OpenDyslexic / Atkinson Hyperlegible option; no switchable dark/light themes; overlapping 3D label pins.
  6. **Disconnected From Real Hardware:** Generic commercial humanoids and abstract toys rather than 1-of-1 printable digital twins you can build on a real desk.

## 2. How LoveSpark Robotics Atelier Surpasses the Frontier (SOTA Bar)
1. **Bandai Namco × Studio Ghibli 3D Sunlit Atelier:** Full sunlit workshop diorama with an open casement window looking onto a painted cerulean cumulus sky (shifting into a starlit **Aizome Lantern Night** lit by your warm brass desk lamp / Lamp Robot), warm honey-oak desk grain, sage cutting mat, drifting dust motes, cel-shaded articulated hands, Sparky camera-gazing companion, engraved Creed brass archway plaque, and Joona's actual 3D-printed props (`Roommate` on the shelf, `Kipinä 75` on the pegboard, `Cyborg Tendon Hand` + `40 mm TPU Honeycomb Ball` on the bench).
2. **Real Welded-Smooth-Normal Outlines on Real CAD:** Every STL imported read-only from Robot Lab P01–P10 + Roommate + Cyborg Hand + Kipinä 75 gets welded area-weighted smooth normals (`sn`) at import time so inverted-hull cel outlines never split across sharp CAD corners.
3. **Real Deterministic Nodal Circuit Solver (`src/sim/circuit.js`):** Real 830-pt breadboard strip/rail connectivity + Gaussian-elimination nodal voltage solver + live multimeter + live oscilloscope. Proven by unit tests to catch real hardware faults (5 V HC-SR04 `ECHO` → 3.3 V Pi GPIO26 without divider, rail shorts, missing LED resistor, reversed LED polarity, Roommate GPIO pin conflicts).
4. **Real MuJoCo-Matched Physics & `BENCHMARK.md` Puzzles (`src/sim/ballbeam_physics.js`):** Real rolling hollow-sphere dynamics (`I/(mr²) = 2/3`), Miuzei MS18 saturating servo dynamics, 25 Hz ±3 mm noisy HC-SR04 sonar, and Joona's actual real-world misses playable as interactive self-checks (backwards HC-SR04, Beam v2 wall-stop blinding sonar at 19 mm vs Beam v3 post-stop, vernier sliding servo wall alignment), scored across a **10-seed noise stress test** against the `3.1 mm` Robot Lab acceptance threshold.
5. **Zero-Overlap Grid Shell + LoveSpark Accessibility:** Strict CSS grid zones (top bar never overlaps canvas toolbars), 3 complete themes (`Ghibli Sunlit Atelier`, `LoveSpark Bubblegum`, `Aizome Lantern Night`) × 3 locally bundled fonts (`Theme Rounded`, `OpenDyslexic`, `Atkinson Hyperlegible`), zero external network requests, verified mechanically by `scripts/verify_visual.py` across 1440 / 1280 / 768 / 375 px.

## 3. Embodied AI & Vision-to-Action Reference (`Gemini 4 Hydrogen for Robotics`)
- **Source:** Google Developers Blog (`https://developers.googleblog.com/gemini-hydrogen-for-robotics/`, Nov 2026).
- **Key Takeaways for Our Curriculum & Roadmap:**
  - Modern robotics pairs fast **spatial & embodied reasoning** (camera view + plain-language goal → 3D trajectory & closed-loop code) with deterministic low-level physics and actuators.
  - Connects directly to Joona's **Act 4 (Pan-Tilt Head + Lamp Robot with Camera Module 3)** and **Act 8 (P07 Desktop Arm + Two Robots Playing Catch)** — added to the Workshop Grimoire while keeping runtime 100% local-first with zero paid APIs.
  - Google's official Antigravity **Robotics plugin** (`antigravity-plugins-official/plugin/robotics`) provides MuJoCo simulation, visual servoing, and sim2real workflows that pair directly with Phases 2–5.

