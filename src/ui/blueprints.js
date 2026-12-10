/**
 * Realistic LCD-Wire-Map-style SVG Blueprint & Live Oscilloscope Canvas Renderer.
 * Mirrors Joona's exact standing-order diagram style (lcd-wire-map.png):
 * realistic green board bar, numbered breadboard columns, + / - rails on top,
 * voltage divider blocks, and "Do these in order" live checklist.
 */

export function renderBallBeamWireMapSvg(placedStepIds = new Set()) {
  const done = (id) => placedStepIds.has(id);
  const strokeOpacity = (id) => (done(id) ? '1.0' : '0.35');
  const checkMark = (id) => (done(id) ? '✓' : '○');

  return `
    <svg viewBox="0 0 800 355" width="100%" style="background:#f9f5ea;border:2.5px solid #241a21;border-radius:12px;display:block;" role="img" aria-label="Ball and beam breadboard wire map">
      <text x="20" y="30" font-size="18" font-weight="700" fill="#241a21">Ball &amp; Beam Wire Map (Pi 5 T-Board + HC-SR04 + MS18 Servo)</text>
      <text x="20" y="49" font-size="12" fill="#5a4a42">HC-SR04 ECHO outputs 5 V — Pi GPIO max is 3.3 V. R1 (1 kΩ) + R2 (2 kΩ) divides 5 V × 2k/3k = 3.33 V at column 56.</text>

      <!-- Top + rail (5V) -->
      <rect x="48" y="64" width="724" height="22" rx="5" fill="#fde3e3" stroke="#d63638" stroke-width="2" />
      <text x="24" y="80" font-size="18" font-weight="700" fill="#d63638">+</text>
      <text x="260" y="79" text-anchor="middle" font-size="12" font-weight="700" fill="#9c1f21">top + rail = 5 V (via T-Board 5V0)</text>

      <!-- Top - rail (GND) -->
      <rect x="48" y="94" width="724" height="22" rx="5" fill="#e1ecfd" stroke="#2f6fd6" stroke-width="2" />
      <text x="26" y="110" font-size="18" font-weight="700" fill="#2f6fd6">−</text>
      <text x="260" y="109" text-anchor="middle" font-size="12" font-weight="700" fill="#1b4c9e">top − rail = GND (via T-Board GND)</text>

      <!-- Colored jumper traces -->
      <!-- Sensor VCC -> + rail -->
      <line x1="120" y1="75" x2="120" y2="255" stroke="#d64545" stroke-width="4" opacity="${strokeOpacity('step_w1')}" />
      <circle cx="120" cy="75" r="5" fill="#d64545" />
      <!-- Sensor TRIG -> GPIO16 -->
      <line x1="205" y1="158" x2="205" y2="255" stroke="#2c9c69" stroke-width="4" opacity="${strokeOpacity('step_w4')}" />
      <rect x="172" y="128" width="66" height="34" rx="6" fill="#2c7a62" stroke="#241a21" stroke-width="1.8" />
      <text x="205" y="143" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">GPIO</text>
      <text x="205" y="157" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">16</text>

      <!-- Sensor ECHO -> col 52 -> R1 (1k) -> col 56 -> GPIO26 & R2 (2k) -> - rail -->
      <line x1="295" y1="220" x2="295" y2="255" stroke="#e59a28" stroke-width="4" opacity="${strokeOpacity('step_w3')}" />
      <!-- R1 horizontal 52 -> 56 -->
      <line x1="295" y1="220" x2="415" y2="220" stroke="#7b5a2e" stroke-width="3" opacity="${strokeOpacity('step_r1')}" />
      <rect x="330" y="208" width="52" height="24" rx="4" fill="#d9c08a" stroke="#241a21" stroke-width="1.8" opacity="${strokeOpacity('step_r1')}" />
      <text x="356" y="224" text-anchor="middle" font-size="11" font-weight="700" fill="#241a21">1 kΩ</text>

      <!-- col 56 -> GPIO26 -->
      <line x1="415" y1="158" x2="415" y2="220" stroke="#9b59b6" stroke-width="4" opacity="${strokeOpacity('step_w5')}" />
      <rect x="378" y="128" width="74" height="34" rx="6" fill="#6f3e96" stroke="#241a21" stroke-width="1.8" />
      <text x="415" y="143" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">GPIO 26</text>
      <text x="415" y="157" text-anchor="middle" font-size="10.5" font-weight="700" fill="#ffe89e">3.33 V</text>

      <!-- R2 (2k) col 56 -> - rail -->
      <line x1="415" y1="220" x2="500" y2="220" stroke="#7b5a2e" stroke-width="3" opacity="${strokeOpacity('step_r2')}" />
      <line x1="500" y1="105" x2="500" y2="220" stroke="#2f6fd6" stroke-width="3.5" opacity="${strokeOpacity('step_r2')}" />
      <rect x="476" y="148" width="48" height="26" rx="4" fill="#d9c08a" stroke="#241a21" stroke-width="1.8" opacity="${strokeOpacity('step_r2')}" />
      <text x="500" y="165" text-anchor="middle" font-size="11" font-weight="700" fill="#241a21">2 kΩ</text>
      <circle cx="500" cy="105" r="5" fill="#2f6fd6" />

      <!-- Sensor GND -> - rail -->
      <line x1="565" y1="105" x2="565" y2="255" stroke="#2f6fd6" stroke-width="4" opacity="${strokeOpacity('step_w2')}" />
      <circle cx="565" cy="105" r="5" fill="#2f6fd6" />

      <!-- Servo Brown GND, Red 5V, Orange GPIO18 -->
      <line x1="630" y1="105" x2="630" y2="255" stroke="#5c4033" stroke-width="4" opacity="${strokeOpacity('step_w6')}" />
      <circle cx="630" cy="105" r="5" fill="#5c4033" />
      <line x1="680" y1="75" x2="680" y2="255" stroke="#d64545" stroke-width="4" opacity="${strokeOpacity('step_w7')}" />
      <circle cx="680" cy="75" r="5" fill="#d64545" />
      <line x1="734" y1="158" x2="734" y2="255" stroke="#f27829" stroke-width="4" opacity="${strokeOpacity('step_w8')}" />
      <rect x="700" y="128" width="68" height="34" rx="6" fill="#d6651c" stroke="#241a21" stroke-width="1.8" />
      <text x="734" y="143" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">GPIO 18</text>
      <text x="734" y="157" text-anchor="middle" font-size="10.5" font-weight="700" fill="#fff">PWM</text>

      <!-- Numbered Breadboard Columns -->
      ${[
        [120, '+58'], [205, 'T-16'], [295, 'col 52'], [415, 'col 56'],
        [500, 'col 60'], [565, '−55'], [630, '−57'], [680, '+59'], [734, 'T-18'],
      ].map(([x, lbl]) => `
        <rect x="${x - 24}" y="232" width="48" height="22" rx="4" fill="#fffdf8" stroke="#241a21" stroke-width="1.6" />
        <text x="${x}" y="247" text-anchor="middle" font-size="11" font-weight="700" fill="#241a21">${lbl}</text>
      `).join('')}

      <!-- Realistic Green Sensor + Servo Module Bars -->
      <rect x="74" y="260" width="530" height="44" rx="8" fill="#1e6b3f" stroke="#241a21" stroke-width="2" />
      <text x="120" y="286" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">VCC (5V)</text>
      <text x="205" y="286" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">TRIG</text>
      <text x="295" y="286" text-anchor="middle" font-size="12" font-weight="700" fill="#ffe89e">ECHO (5V)</text>
      <text x="415" y="286" text-anchor="middle" font-size="11" font-weight="700" fill="#b7f0d2">DIVIDER MID</text>
      <text x="565" y="286" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">GND</text>

      <rect x="612" y="260" width="160" height="44" rx="8" fill="#1f539e" stroke="#241a21" stroke-width="2" />
      <text x="630" y="286" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">BRN</text>
      <text x="680" y="286" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">RED</text>
      <text x="734" y="286" text-anchor="middle" font-size="11" font-weight="700" fill="#ffe89e">ORG</text>

      <!-- Do these in order footer -->
      <text x="20" y="328" font-size="12" font-weight="700" fill="#241a21">Do these in order: ${checkMark('step_r1')} R1 (1k)  ${checkMark('step_r2')} R2 (2k)  ${checkMark('step_w1')} VCC  ${checkMark('step_w2')} GND  ${checkMark('step_w3')} ECHO→52  ${checkMark('step_w4')} TRIG→16  ${checkMark('step_w5')} 56→26  ${checkMark('step_w6')} Servo GND/5V/PWM</text>
      <text x="20" y="346" font-size="11" fill="#5a4a42">Pins chosen to keep Joona’s Roommate pins free (LCD GPIO 22–25, 5, 6 · Button 27 · PIR 17 · DHT11 4).</text>
    </svg>
  `;
}

/**
 * Draw real-time PWM Servo pulse + HC-SR04 Echo pulse + Ball position trace on the Mini Oscilloscope!
 */
export function drawOscilloscope(canvas, sim, history) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = '#111b22';
  ctx.fillRect(0, 0, w, h);

  // Graticule grid
  ctx.strokeStyle = 'rgba(130, 196, 178, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= w; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = 0; y <= h; y += 24) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  // Top lane: MS18 Servo PWM (50 Hz, 1.0..2.0 ms)
  const pulseMs = sim.servoPulseMs();
  const dutyFrac = Math.max(0.08, Math.min(0.45, (pulseMs - 0.8) / 2.2));
  ctx.strokeStyle = '#ff9436';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x < w; x++) {
    const phase = ((x / 56) % 1);
    const y = sim.powered && phase < dutyFrac ? 14 : 30;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Bottom lane: Ball position vs Setpoint trace
  const mapY = (mm) => h - 14 - ((mm + 70) / 120) * (h - 48);
  const spY = mapY(sim.setpointMm);
  ctx.strokeStyle = 'rgba(91, 224, 164, 0.55)';
  ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(0, spY); ctx.lineTo(w, spY); ctx.stroke();
  ctx.setLineDash([]);

  if (history.length > 1) {
    ctx.strokeStyle = '#ff7fb6';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    history.forEach((pt, idx) => {
      const x = (idx / Math.max(1, history.length - 1)) * w;
      const y = mapY(pt);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  // Crisp scope legends
  ctx.fillStyle = '#ffd18c';
  ctx.font = '700 10px monospace';
  ctx.fillText(`PWM ${pulseMs.toFixed(2)}ms`, 6, 12);
  ctx.fillStyle = '#8ef5c8';
  ctx.fillText(`ECHO ${sim.echoPulseUs().toFixed(0)}µs`, 112, 12);
  ctx.fillStyle = '#ff9ec9';
  ctx.fillText(`BALL ${sim.ballX.toFixed(1)}mm`, 216, 12);
}

/**
 * Roommate 16x2 LCD Wire Map SVG (exact twin of Joona's lcd-wire-map.png!).
 */
export function renderRoommateWireMapSvg(placedStepIds = new Set()) {
  const op = (id) => (placedStepIds.has(id) ? '1.0' : '0.32');
  const ck = (id) => (placedStepIds.has(id) ? '✓' : '○');
  return `
    <svg viewBox="0 0 800 340" width="100%" style="background:#f9f5ea;border:2.5px solid #241a21;border-radius:12px;display:block;" role="img" aria-label="Roommate 16x2 LCD wire map">
      <text x="20" y="28" font-size="18" font-weight="700" fill="#241a21">Roommate LCD 1602A Wire Map (Exact Saved Pi 5 Pins)</text>
      <text x="20" y="47" font-size="12" fill="#5a4a42">Each pin uses its own numbered breadboard line. Backlight Pin 15 (A) ALWAYS takes a 220 Ω resistor to +5 V.</text>

      <rect x="48" y="62" width="724" height="22" rx="5" fill="#fde3e3" stroke="#d63638" stroke-width="2" />
      <text x="24" y="78" font-size="18" font-weight="700" fill="#d63638">+</text>
      <text x="390" y="77" text-anchor="middle" font-size="12" font-weight="700" fill="#9c1f21">top + rail = 5 V</text>

      <rect x="48" y="92" width="724" height="22" rx="5" fill="#e1ecfd" stroke="#2f6fd6" stroke-width="2" />
      <text x="26" y="108" font-size="18" font-weight="700" fill="#2f6fd6">−</text>
      <text x="390" y="107" text-anchor="middle" font-size="12" font-weight="700" fill="#1b4c9e">top − rail = GND</text>

      <!-- VSS(1), VDD(2), V0(3), RS(4), RW(5), E(6), D4(11), D5(12), D6(13), D7(14), A(15), K(16) -->
      <line x1="88" y1="103" x2="88" y2="245" stroke="#2f6fd6" stroke-width="4" opacity="${op('rm_pwr')}" />
      <line x1="142" y1="73" x2="142" y2="245" stroke="#d64545" stroke-width="4" opacity="${op('rm_pwr')}" />
      <line x1="196" y1="158" x2="196" y2="245" stroke="#c47a1f" stroke-width="4" opacity="${op('rm_pot')}" />
      <rect x="166" y="126" width="60" height="34" rx="6" fill="#c47a1f" stroke="#241a21" stroke-width="1.6" />
      <text x="196" y="147" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">POT V0</text>

      <line x1="256" y1="158" x2="256" y2="245" stroke="#2c9c69" stroke-width="4" opacity="${op('rm_ctrl')}" />
      <rect x="228" y="126" width="56" height="34" rx="6" fill="#2c7a62" stroke="#241a21" stroke-width="1.6" />
      <text x="256" y="147" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">GPIO 25</text>

      <line x1="312" y1="103" x2="312" y2="245" stroke="#2f6fd6" stroke-width="4" opacity="${op('rm_pwr')}" />

      <line x1="368" y1="158" x2="368" y2="245" stroke="#2c9c69" stroke-width="4" opacity="${op('rm_ctrl')}" />
      <rect x="340" y="126" width="56" height="34" rx="6" fill="#2c7a62" stroke="#241a21" stroke-width="1.6" />
      <text x="368" y="147" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">GPIO 24</text>

      ${[
        [454, '23', 'D4'], [510, '22', 'D5'], [566, '5', 'D6'], [622, '6', 'D7'],
      ].map(([x, gp]) => `
        <line x1="${x}" y1="158" x2="${x}" y2="245" stroke="#2c9c69" stroke-width="4" opacity="${op('rm_data')}" />
        <rect x="${x - 24}" y="126" width="48" height="34" rx="6" fill="#1e6b3f" stroke="#241a21" stroke-width="1.6" />
        <text x="${x}" y="147" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">GP ${gp}</text>
      `).join('')}

      <line x1="686" y1="73" x2="686" y2="245" stroke="#d64545" stroke-width="4" opacity="${op('rm_bl')}" />
      <rect x="665" y="156" width="42" height="34" rx="5" fill="#d9c08a" stroke="#241a21" stroke-width="1.8" opacity="${op('rm_bl')}" />
      <text x="686" y="177" text-anchor="middle" font-size="11" font-weight="700" fill="#241a21">220 Ω</text>

      <line x1="742" y1="103" x2="742" y2="245" stroke="#2f6fd6" stroke-width="4" opacity="${op('rm_pwr')}" />

      <rect x="54" y="246" width="722" height="44" rx="8" fill="#1e6b3f" stroke="#241a21" stroke-width="2" />
      ${[
        [88, '1 VSS'], [142, '2 VDD'], [196, '3 V0'], [256, '4 RS'], [312, '5 RW'], [368, '6 E'],
        [454, '11 D4'], [510, '12 D5'], [566, '13 D6'], [622, '14 D7'], [686, '15 A'], [742, '16 K'],
      ].map(([x, t]) => `<text x="${x}" y="273" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${t}</text>`).join('')}

      <text x="20" y="315" font-size="12" font-weight="700" fill="#241a21">Do these in order: ${ck('rm_pwr')} Power rails  ${ck('rm_bl')} 220 Ω Backlight  ${ck('rm_pot')} Pot V0  ${ck('rm_ctrl')} RS/E (25,24)  ${ck('rm_data')} D4–D7 (23,22,5,6)  ${ck('rm_sens')} PIR 17 · DHT 4 · BTN 27</text>
    </svg>
  `;
}

/**
 * Draw Act 6 MOSFET + 1N5819 Flyback Kickback Oscilloscope (shows 42.6 V spike when diode missing!).
 */
export function drawMosfetScope(canvas, mosfetRes, t) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#111b22';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(130, 196, 178, 0.14)';
  for (let x = 0; x <= w; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  for (let y = 0; y <= h; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

  // MOSFET Drain voltage waveform (3.7 V 1S rail + inductive turn-off spike!)
  const hasSpike = !mosfetRes.ok && mosfetRes.kickbackV > 20;
  ctx.strokeStyle = hasSpike ? '#ff5c5c' : '#5be0a4';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let x = 0; x < w; x++) {
    const phase = ((x / 64) + t * 0.6) % 1;
    let y = h - 18;
    if (phase < 0.45) y = h - 18; // MOSFET ON -> drain pulled to 0 V
    else if (phase < 0.52 && hasSpike) y = 12 + (phase - 0.45) * 420; // +42.6 V lethal spike!
    else y = h - 38; // Clamped safely at 4.5 V by 1N5819 Schottky diode!
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.fillStyle = hasSpike ? '#ff8e8e' : '#8ef5c8';
  ctx.font = '700 11px monospace';
  ctx.fillText(
    hasSpike ? `DRAIN SPIKE: +${mosfetRes.kickbackV}V (FRIES AO3400!)` : `CLAMPED SAFE: +${mosfetRes.kickbackV}V (1N5819 ACTIVE)`,
    8,
    14
  );
}

/**
 * Draw Act 4 Camera Module 3 live visual-servoing reticle!
 */
export function drawVisionReticle(canvas, tracker, powered) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#121b24';
  ctx.fillRect(0, 0, w, h);

  // Center reticle
  ctx.strokeStyle = 'rgba(91, 224, 164, 0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 14, h / 2); ctx.lineTo(w / 2 + 14, h / 2);
  ctx.moveTo(w / 2, h / 2 - 14); ctx.lineTo(w / 2, h / 2 + 14);
  ctx.stroke();

  const errX = (tracker.targetAz - tracker.pan) * 140;
  const errY = -(tracker.targetEl - tracker.tilt) * 140;
  const bx = Math.max(16, Math.min(w - 16, w / 2 + errX));
  const by = Math.max(16, Math.min(h - 16, h / 2 + errY));

  ctx.fillStyle = '#ff9436';
  ctx.beginPath();
  ctx.arc(bx, by, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = powered ? '#5be0a4' : '#ff6b6b';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(bx - 13, by - 13, 26, 26);

  ctx.fillStyle = '#d9f2ff';
  ctx.font = '700 10px monospace';
  ctx.fillText(`CAM3 TRACK · RMS ${tracker.rmsDeg.toFixed(2)}° (SPEC ≤ 0.56°)`, 8, 13);
}
