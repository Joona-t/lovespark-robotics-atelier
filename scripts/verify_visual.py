#!/usr/bin/env python3
"""
Automated Visual, Layout, Accessibility, and Functional QA Audit for
LoveSpark Robotics Atelier (runs in headless Chromium via Playwright).

Checks:
- 0 console errors, 0 page errors, 0 failed/404 network requests, 0 external CDN calls
- 0 horizontal overflow across 1440, 1280, 768, 375 px
- 0 overlapping bounding boxes between top bar, left card, right telemetry, and bottom docks
- Interactive verification of real 5V->3.3V fault catch, 10-seed PID acceptance test,
  LCD wire map modal, 9-board explorer, and real Robot Lab CAD exploded view
- Saves screenshots across all 3 themes + OpenDyslexic + mobile for human/agent eye inspection!
"""
import os
import subprocess
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / ".verify-shots"
PORT = 4187
URL = f"http://127.0.0.1:{PORT}/"


def check_layout_geometry(page, label):
    """Measure key shell boxes and fail on overlap or horizontal overflow."""
    res = page.evaluate("""() => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const overflowX = document.documentElement.scrollWidth > vw + 1;
        const rectOf = (sel) => {
            const el = document.querySelector(sel);
            if (!el) return null;
            const st = getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden') return null;
            const r = el.getBoundingClientRect();
            return { x: r.x, y: r.y, r: r.right, b: r.bottom, w: r.width, h: r.height };
        };
        const boxes = {
            topBar: rectOf('.top-bar'),
            leftCard: rectOf('#left-card'),
            rightToast: rectOf('#right-toast'),
            bottomDock: rectOf('.bottom-dock'),
        };
        const overlaps = [];
        const pairs = [
            ['topBar', 'leftCard'],
            ['topBar', 'rightToast'],
            ['leftCard', 'bottomDock'],
            ['leftCard', 'rightToast'],
            ['rightToast', 'bottomDock'],
        ];
        for (const [a, b] of pairs) {
            const ra = boxes[a], rb = boxes[b];
            if (!ra || !rb || ra.w < 2 || rb.w < 2 || ra.h < 2 || rb.h < 2) continue;
            const ox = Math.min(ra.r, rb.r) - Math.max(ra.x, rb.x);
            const oy = Math.min(ra.b, rb.b) - Math.max(ra.y, rb.y);
            if (ox > 2 && oy > 2) {
                overlaps.push(`${a} overlaps ${b} by ${ox.toFixed(0)}x${oy.toFixed(0)}px`);
            }
        }
        // Check clipped buttons inside top-bar
        const clipped = [];
        for (const el of document.querySelectorAll('.top-bar button, .top-bar select, .dock-row button')) {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && (r.right > vw + 2 || r.left < -2)) {
                clipped.push(`${el.textContent?.trim().slice(0, 20)} clipped at x=${r.left.toFixed(0)}..${r.right.toFixed(0)} (vw=${vw})`);
            }
        }
        return { vw, vh, overflowX, overlaps, clipped };
    }""")
    issues = []
    if res["overflowX"]:
        issues.append(f"{label}: horizontal scroll overflow at {res['vw']}px")
    for o in res["overlaps"]:
        issues.append(f"{label}: {o}")
    for c in res["clipped"]:
        issues.append(f"{label}: {c}")
    return issues


def main():
    SHOTS.mkdir(exist_ok=True)
    env = os.environ.copy()
    env["PORT"] = str(PORT)
    proc = subprocess.Popen(
        ["node", "scripts/serve.mjs"],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    time.sleep(0.8)

    console_errors = []
    page_errors = []
    failed_reqs = []
    external_reqs = []
    layout_issues = []

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                args=[
                    "--use-gl=angle",
                    "--use-angle=swiftshader",
                    "--enable-webgl",
                    "--ignore-gpu-blocklist",
                ],
            )
            context = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
            page = context.new_page()

            page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
            page.on("pageerror", lambda err: page_errors.append(str(err)))
            page.on("requestfailed", lambda req: failed_reqs.append(f"{req.url} ({req.failure})"))
            page.on(
                "response",
                lambda res: failed_reqs.append(f"HTTP {res.status} {res.url}") if res.status >= 400 else None,
            )
            page.on(
                "request",
                lambda req: external_reqs.append(req.url)
                if not req.url.startswith(f"http://127.0.0.1:{PORT}") and not req.url.startswith("data:") and not req.url.startswith("blob:")
                else None,
            )

            page.goto(URL, wait_until="networkidle")
            page.wait_for_function("() => Boolean(window.__ATELIER__ && window.__ATELIER__.state.twinData)", timeout=15000)
            page.wait_for_timeout(900)

            # 1) Hero Workbench 1440 (Ghibli Atelier Daylight)
            layout_issues += check_layout_geometry(page, "1440-atelier-workbench")
            page.screenshot(path=str(SHOTS / "01_workbench_atelier_1440.png"))

            # 2) Test real 5V -> GPIO26 electrical fault catch!
            page.click("#act3-test-5v")
            page.wait_for_timeout(400)
            fault_txt = page.locator(".status-banner.fault").inner_text()
            assert "3.3 V" in fault_txt or "5.00 V" in fault_txt, f"Expected 3.3V fault, got: {fault_txt}"
            page.screenshot(path=str(SHOTS / "02_fault_5v_catch_1440.png"))

            # 3) Wire All + Run 10-Seed Acceptance Test on PID Scope!
            page.click("#act3-wire-all")
            page.wait_for_timeout(350)
            page.click("[data-bench-tab='tune']")
            page.wait_for_timeout(700)
            page.click("#run-bench-btn")
            page.wait_for_timeout(500)
            bench_txt = page.locator(".status-banner.ok").last.inner_text()
            assert "10/10" in bench_txt, f"Expected 10/10 PID pass, got: {bench_txt}"
            page.screenshot(path=str(SHOTS / "03_pid_scope_passed_1440.png"))

            # 4) Open LCD Wire Map modal
            page.click("#blueprint-btn")
            page.wait_for_timeout(350)
            page.screenshot(path=str(SHOTS / "04_lcd_wire_map_modal.png"))
            page.click("#close-blueprint")
            page.wait_for_timeout(250)

            # 5) Switch to Aizome Lantern Night theme + OpenDyslexic font!
            page.select_option("#theme-select", "aizome")
            page.select_option("#font-select", "opendyslexic")
            page.click("[data-cam='hero']")
            page.wait_for_timeout(900)
            layout_issues += check_layout_geometry(page, "1440-aizome-opendyslexic")
            page.screenshot(path=str(SHOTS / "05_aizome_night_opendyslexic_1440.png"))

            # 6) Switch to Boards (9) mode + LoveSpark Bubblegum theme + Assemble It!
            page.select_option("#theme-select", "bubblegum")
            page.select_option("#font-select", "atkinson")
            page.click("[data-mode='boards']")
            page.wait_for_timeout(900)
            layout_issues += check_layout_geometry(page, "1440-bubblegum-boards")
            page.screenshot(path=str(SHOTS / "06_boards_pi5_bubblegum_1440.png"))

            # 7) Switch to Robots (11) mode (P09 Duckling real CAD exploded!) in Ghibli Atelier
            page.select_option("#theme-select", "atelier")
            page.select_option("#font-select", "theme")
            page.click("[data-mode='robots']")
            page.wait_for_timeout(700)
            page.click("[data-pick-robot='p09_duckling']")
            page.wait_for_timeout(500)
            page.evaluate("() => { const s = document.getElementById('robot-explode-slider'); s.value = '0.45'; s.dispatchEvent(new Event('input')); }")
            page.wait_for_timeout(450)
            layout_issues += check_layout_geometry(page, "1440-robots-duckling")
            page.screenshot(path=str(SHOTS / "07_robots_duckling_exploded_1440.png"))

            # 8) Roommate Shelf camera check
            page.click("[data-mode='workbench']")
            page.wait_for_timeout(400)
            page.click("[data-cam='shelf']")
            page.wait_for_timeout(900)
            page.screenshot(path=str(SHOTS / "08_roommate_shelf_creed_1440.png"))

            # 9) Responsive layout check at 1280, 768, and 375 px
            for vw, vh in [(1280, 800), (768, 1024), (375, 812)]:
                page.set_viewport_size({"width": vw, "height": vh})
                page.click("[data-cam='hero']")
                page.wait_for_timeout(500)
                layout_issues += check_layout_geometry(page, f"{vw}x{vh}-workbench")
                if vw == 375:
                    page.screenshot(path=str(SHOTS / "09_mobile_375.png"))

            browser.close()
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=3)
        except Exception:
            proc.kill()

    print("=== VISUAL & FUNCTIONAL AUDIT REPORT ===")
    print(f"Console errors : {len(console_errors)}", console_errors[:3])
    print(f"Page errors    : {len(page_errors)}", page_errors[:3])
    print(f"Failed HTTP    : {len(failed_reqs)}", failed_reqs[:3])
    print(f"External calls : {len(external_reqs)}", external_reqs[:3])
    print(f"Layout issues  : {len(layout_issues)}", layout_issues)

    if console_errors or page_errors or failed_reqs or external_reqs or layout_issues:
        sys.exit(1)
    print("ALL CHECKS PASSED (0 errors, 0 overlaps, 0 external calls, 10/10 PID verified!)")


if __name__ == "__main__":
    main()
