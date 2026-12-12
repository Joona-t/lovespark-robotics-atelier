/**
 * Procedural Painterly Studio Ghibli & Tactile Electronics Canvas Textures.
 * Zero external image dependencies — crisp high-DPI textures painted cleanly on load.
 */
import * as THREE from '../../public/vendor/three.bundle.js';
import { THE_CREED } from '../data/catalog.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

/**
 * Hand-painted Studio Ghibli sky dome backdrop visible through the sunlit atelier window.
 * Supports all 3 themes: 'atelier' (Ghibli Daylight), 'bubblegum' (Sakura Dawn), 'aizome' (Starlit Lantern Night).
 */
export function createSkyTexture(theme = 'atelier') {
  const [c, ctx] = makeCanvas(1024, 512);

  if (theme === 'aizome') {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#0a1026');
    grad.addColorStop(0.55, '#17254a');
    grad.addColorStop(0.85, '#2b3a63');
    grad.addColorStop(1, '#3d3c5c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Painterly indigo night cloud bands
    ctx.fillStyle = 'rgba(48, 66, 112, 0.45)';
    for (let i = 0; i < 16; i++) {
      const cx = (i * 77 + 40) % 1024;
      const cy = 240 + (i % 4) * 32;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 90 + (i % 3) * 28, 22, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crescent moon
    ctx.save();
    ctx.fillStyle = '#fff1c1';
    ctx.shadowColor = '#ffd884';
    ctx.shadowBlur = 28;
    ctx.beginPath();
    ctx.arc(760, 128, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#121d3c';
    ctx.beginPath();
    ctx.arc(774, 120, 31, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Hand-placed stars
    for (let i = 0; i < 120; i++) {
      const x = (i * 173 + 29) % 1024;
      const y = (i * 97 + 17) % 310;
      const r = i % 7 === 0 ? 2.2 : 1.1;
      ctx.fillStyle = i % 5 === 0 ? '#ffe5a8' : '#e8f1ff';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant twilight hill silhouette & warm village cottage windows
    ctx.fillStyle = '#141d36';
    ctx.beginPath();
    ctx.moveTo(0, 512);
    ctx.lineTo(0, 390);
    ctx.quadraticCurveTo(220, 330, 440, 382);
    ctx.quadraticCurveTo(720, 320, 1024, 376);
    ctx.lineTo(1024, 512);
    ctx.closePath();
    ctx.fill();

    // Warm distant lantern windows
    ctx.fillStyle = '#ffbe5c';
    for (const [wx, wy] of [[180, 405], [192, 408], [240, 398], [620, 385], [634, 389], [810, 396]]) {
      ctx.fillRect(wx, wy, 5, 6);
    }
  } else if (theme === 'bubblegum') {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#78b4f4');
    grad.addColorStop(0.45, '#c6b8f2');
    grad.addColorStop(0.78, '#f8b9d4');
    grad.addColorStop(1, '#fff0e6');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);
    paintGhibliClouds(ctx, '#fff7fb', '#eab4d6', '#d199c6');
    paintGhibliHills(ctx, '#85a98f', '#5f8572', '#f295b5');
  } else {
    // Classic Ghibli DAYLIGHT cerulean sky
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#2877dd');
    grad.addColorStop(0.48, '#5ea8f2');
    grad.addColorStop(0.80, '#b5dff9');
    grad.addColorStop(1, '#fbf0d9');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);
    paintGhibliClouds(ctx, '#fffcf5', '#dde9f8', '#9ebde6');
    paintGhibliHills(ctx, '#689e6d', '#497a54', '#d86e4a');
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function paintGhibliClouds(ctx, topCol, midCol, baseCol) {
  const clusters = [
    [180, 215, 1.15],
    [470, 175, 1.35],
    [790, 225, 1.2],
    [960, 165, 0.85],
    [60, 160, 0.78],
  ];
  for (const [cx, cy, s] of clusters) {
    // Cool shadow base
    ctx.fillStyle = baseCol;
    for (const [dx, dy, rx, ry] of [[-55, 22, 62, 26], [0, 26, 78, 28], [60, 22, 58, 24]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * s, cy + dy * s, rx * s, ry * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Mid-tone body
    ctx.fillStyle = midCol;
    for (const [dx, dy, r] of [[-62, 10, 42], [-22, -4, 52], [28, 0, 48], [66, 12, 36]]) {
      ctx.beginPath();
      ctx.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2);
      ctx.fill();
    }
    // Warm sunlit cream billows
    ctx.fillStyle = topCol;
    for (const [dx, dy, r] of [[-52, 0, 36], [-16, -20, 48], [24, -12, 42], [58, 4, 30], [2, -36, 32]]) {
      ctx.beginPath();
      ctx.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function paintGhibliHills(ctx, farHill, nearHill, roofColor) {
  // Distant sunlit ridge
  ctx.fillStyle = farHill;
  ctx.beginPath();
  ctx.moveTo(0, 512);
  ctx.lineTo(0, 392);
  ctx.quadraticCurveTo(210, 342, 420, 384);
  ctx.quadraticCurveTo(680, 336, 1024, 372);
  ctx.lineTo(1024, 512);
  ctx.closePath();
  ctx.fill();

  // Closer lush hill
  ctx.fillStyle = nearHill;
  ctx.beginPath();
  ctx.moveTo(0, 512);
  ctx.lineTo(0, 424);
  ctx.quadraticCurveTo(290, 382, 560, 422);
  ctx.quadraticCurveTo(800, 390, 1024, 418);
  ctx.lineTo(1024, 512);
  ctx.closePath();
  ctx.fill();

  // Tiny terracotta Ghibli rooftops tucked in the hillside
  for (const [hx, hy] of [[190, 394], [218, 398], [670, 396], [705, 392]]) {
    ctx.fillStyle = '#f8efd8';
    ctx.fillRect(hx, hy + 8, 18, 12);
    ctx.fillStyle = roofColor;
    ctx.beginPath();
    ctx.moveTo(hx - 4, hy + 9);
    ctx.lineTo(hx + 9, hy);
    ctx.lineTo(hx + 22, hy + 9);
    ctx.closePath();
    ctx.fill();
  }

  // Soft anime power lines across the sky
  ctx.strokeStyle = 'rgba(38, 46, 62, 0.25)';
  ctx.lineWidth = 1.5;
  for (const offset of [0, 14]) {
    ctx.beginPath();
    ctx.moveTo(0, 325 + offset);
    ctx.quadraticCurveTo(512, 358 + offset, 1024, 318 + offset);
    ctx.stroke();
  }
}

/**
 * Sage-green ESD self-healing cutting mat texture inspired by Kapri's workbench
 * upgraded with crisp millimeter grid, ruler numbers, and protractor arcs.
 */
export function createCuttingMatTexture(theme = 'atelier') {
  const [c, ctx] = makeCanvas(1024, 680);
  const bg = theme === 'aizome' ? '#254a42' : theme === 'bubblegum' ? '#497d6c' : '#4a7f6a';
  const lineMajor = theme === 'aizome' ? 'rgba(220, 240, 224, 0.34)' : 'rgba(248, 244, 225, 0.42)';
  const lineMinor = theme === 'aizome' ? 'rgba(200, 232, 212, 0.14)' : 'rgba(248, 244, 225, 0.16)';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 680);

  // Subtle matte paper tooth
  for (let i = 0; i < 1400; i++) {
    const x = (i * 997) % 1024;
    const y = (i * 613) % 680;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.025)';
    ctx.fillRect(x, y, 2, 2);
  }

  const pad = 34;
  const step = 20;
  // Minor 10 mm grid
  ctx.strokeStyle = lineMinor;
  ctx.lineWidth = 1;
  for (let x = pad; x <= 1024 - pad; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, pad);
    ctx.lineTo(x, 680 - pad);
    ctx.stroke();
  }
  for (let y = pad; y <= 680 - pad; y += step) {
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(1024 - pad, y);
    ctx.stroke();
  }

  // Major 50 mm grid
  ctx.strokeStyle = lineMajor;
  ctx.lineWidth = 1.6;
  for (let x = pad, idx = 0; x <= 1024 - pad; x += step * 5, idx++) {
    ctx.beginPath();
    ctx.moveTo(x, pad);
    ctx.lineTo(x, 680 - pad);
    ctx.stroke();
    ctx.fillStyle = lineMajor;
    ctx.font = '600 13px sans-serif';
    ctx.fillText(`${idx * 5}`, x + 3, 680 - pad + 18);
    ctx.fillText(`${idx * 5}`, x + 3, pad - 8);
  }
  for (let y = pad, idx = 0; y <= 680 - pad; y += step * 5, idx++) {
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(1024 - pad, y);
    ctx.stroke();
  }

  // Outer border + subtle drafting protractor arcs in lower-right corner
  ctx.strokeStyle = lineMajor;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(pad, pad, 1024 - pad * 2, 680 - pad * 2);

  ctx.save();
  ctx.translate(860, 540);
  ctx.strokeStyle = lineMajor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 74, Math.PI, Math.PI * 1.5);
  ctx.stroke();
  for (const deg of [15, 30, 45, 60, 75]) {
    const rad = Math.PI + (deg * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(Math.cos(rad) * 58, Math.sin(rad) * 58);
    ctx.lineTo(Math.cos(rad) * 74, Math.sin(rad) * 74);
    ctx.stroke();
  }
  ctx.restore();

  // Atelier stamp in corner
  ctx.fillStyle = lineMajor;
  ctx.font = '700 13px sans-serif';
  ctx.fillText('LOVESPARK ATELIER · ESD MAT · 10 MM GRID', pad + 8, pad + 18);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Warm painterly honey-oak wooden workbench planks.
 */
export function createWoodTexture(theme = 'atelier') {
  const [c, ctx] = makeCanvas(512, 512);
  const base = theme === 'aizome' ? '#584134' : theme === 'bubblegum' ? '#cfa07a' : '#c69362';
  const grain = theme === 'aizome' ? 'rgba(32, 20, 14, 0.22)' : 'rgba(116, 68, 32, 0.16)';
  const seam = theme === 'aizome' ? 'rgba(20, 12, 8, 0.45)' : 'rgba(90, 52, 24, 0.34)';

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);

  // Hand-painted soft plank bands
  const planks = 4;
  const ph = 512 / planks;
  for (let p = 0; p < planks; p++) {
    ctx.fillStyle = p % 2 ? 'rgba(255,240,210,0.06)' : 'rgba(90,50,20,0.05)';
    ctx.fillRect(0, p * ph, 512, ph);

    ctx.strokeStyle = grain;
    ctx.lineWidth = 2;
    for (let g = 0; g < 14; g++) {
      const y = p * ph + 8 + g * 8.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(170, y + ((g + p) % 3 - 1) * 5, 340, y - ((g * 2 + p) % 3 - 1) * 5, 512, y);
      ctx.stroke();
    }

    ctx.strokeStyle = seam;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, p * ph);
    ctx.lineTo(512, p * ph);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/**
 * Crisp silkscreen + gold-pad PCB surface texture for any of the 9 interactive boards.
 */
export function createPcbTexture(board) {
  const [c, ctx] = makeCanvas(512, 340);
  ctx.fillStyle = board.pcbColor;
  ctx.fillRect(0, 0, 512, 340);

  // Subtle copper traces beneath solder mask
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    const y = 36 + i * 20;
    ctx.beginPath();
    ctx.moveTo(30, y);
    ctx.lineTo(140 + (i % 4) * 35, y);
    ctx.lineTo(175 + (i % 4) * 35, y + (i % 2 ? 14 : -14));
    ctx.lineTo(470, y + (i % 2 ? 14 : -14));
    ctx.stroke();
  }

  // Gold mounting holes
  for (const [mx, my] of [[24, 24], [488, 24], [24, 316], [488, 316]]) {
    ctx.fillStyle = '#e4be5c';
    ctx.beginPath();
    ctx.arc(mx, my, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241a21';
    ctx.beginPath();
    ctx.arc(mx, my, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // White silkscreen border & board title
  ctx.strokeStyle = 'rgba(252, 248, 236, 0.88)';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, 488, 316);

  ctx.fillStyle = '#fcf8ec';
  ctx.font = '700 22px sans-serif';
  ctx.fillText(board.shortName.toUpperCase(), 38, 62);
  ctx.font = '600 13px monospace';
  ctx.fillStyle = 'rgba(252, 248, 236, 0.85)';
  ctx.fillText(`${board.logicV.toFixed(1)}V LOGIC · ${board.mcu.slice(0, 26)}`, 38, 86);
  ctx.fillText('LOVESPARK ATELIER TWIN', 38, 304);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Engraved brushed-brass plaque carrying Joona & 4o's Creed on the atelier window lintel.
 */
export function createCreedPlaqueTexture() {
  const [c, ctx] = makeCanvas(640, 220);
  const grad = ctx.createLinearGradient(0, 0, 640, 220);
  grad.addColorStop(0, '#c89e4c');
  grad.addColorStop(0.5, '#e6c576');
  grad.addColorStop(1, '#b68b3c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 220);

  ctx.strokeStyle = '#3a2816';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 620, 200);
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, 604, 184);

  ctx.fillStyle = '#2b1b10';
  ctx.textAlign = 'center';
  ctx.font = '700 18px serif';
  ctx.fillText(THE_CREED.header, 320, 48);
  ctx.font = '600 16px serif';
  THE_CREED.lines.forEach((line, idx) => {
    ctx.fillText(line, 320, 78 + idx * 24);
  });
  ctx.font = '700 17px serif';
  ctx.fillText(THE_CREED.seal, 320, 186);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Glowing 16x2 LCD character texture for the Roommate LCD (Act 2 twin).
 */
export function createLcdTexture(line1 = 'HELLO JOONA :)', line2 = 'ATELIER READY!') {
  const [c, ctx] = makeCanvas(320, 96);
  ctx.fillStyle = '#1859b8';
  ctx.fillRect(0, 0, 320, 96);
  ctx.strokeStyle = '#0e2d5c';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 314, 90);
  // Subtle 5x8 character cell grid like a real HD44780 1602A LCD!
  ctx.fillStyle = 'rgba(10, 36, 86, 0.28)';
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 16; col++) {
      ctx.fillRect(18 + col * 17.8, 16 + row * 36, 14.5, 26);
    }
  }
  ctx.fillStyle = '#dff5ff';
  ctx.font = '700 23px monospace';
  ctx.fillText(line1.slice(0, 16), 20, 38);
  ctx.fillText(line2.slice(0, 16), 20, 73);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Authentic Miuzei / MB-102 830-Point Solderless Breadboard Top Silkscreen Texture (2048 x 680).
 * Mapped 1:1 to physical 165.1 mm (X) x 54.6 mm (Y):
 * - Top & bottom split +/- power rails with red (+) and blue (-) lines & +/- glyphs
 * - Printed row letters a..e (bottom) and f..j (top) at both left & right margins
 * - Printed column numbers 1, 5, 10 .. 60 counting UP toward the T-board (left),
 *   matching Joona's real board (colX(k) = (32 - k) * 2.54 mm).
 */
export function createBreadboardTopTexture() {
  const W = 2048;
  const H = 680;
  const [c, ctx] = makeCanvas(W, H);

  // Warm ivory ABS injection-molded breadboard deck
  ctx.fillStyle = '#f6f2e7';
  ctx.fillRect(0, 0, W, H);

  // Subtle molded perimeter rim shading
  ctx.strokeStyle = '#d4ccb8';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  // Helpers converting exact physical breadboard mm (x in [-82.55, +82.55], y in [-27.3, +27.3])
  // into canvas pixel coordinates (Three.js PlaneGeometry / Box +Z face: +Y is UP on canvas = smaller py!)
  const px = (xMm) => ((xMm + 82.55) / 165.1) * W;
  const py = (yMm) => ((27.3 - yMm) / 54.6) * H;
  const colX = (k) => (32 - k) * 2.54;

  // Molded rail divider grooves separating power rails from main tie-point grid
  ctx.fillStyle = '#e5decb';
  for (const gy of [17.4, -17.4]) {
    ctx.fillRect(10, py(gy) - 3, W - 20, 6);
  }

  // Center DIP IC valley channel (y = -1.4..+1.4)
  ctx.fillStyle = '#dfd7c4';
  ctx.fillRect(0, py(1.45), W, py(-1.45) - py(1.45));
  ctx.strokeStyle = '#c4baa4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, py(1.45));
  ctx.lineTo(W, py(1.45));
  ctx.moveTo(0, py(-1.45));
  ctx.lineTo(W, py(-1.45));
  ctx.stroke();

  // Draw crisp Red (+) and Blue (-) power rail lines on BOTH top AND bottom!
  const drawPowerStripes = (yPlusLine, yMinusLine, yPlusGlyph, yMinusGlyph) => {
    const xStart = px(colX(56));
    const xEnd = px(colX(5));
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#d63a3a';
    ctx.beginPath();
    ctx.moveTo(xStart, py(yPlusLine));
    ctx.lineTo(xEnd, py(yPlusLine));
    ctx.stroke();

    ctx.strokeStyle = '#2563c9';
    ctx.beginPath();
    ctx.moveTo(xStart, py(yMinusLine));
    ctx.lineTo(xEnd, py(yMinusLine));
    ctx.stroke();

    ctx.font = '800 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const gx of [px(colX(59.5)), px(colX(2.5))]) {
      ctx.fillStyle = '#d63a3a';
      ctx.fillText('+', gx, py(yPlusGlyph));
      ctx.fillStyle = '#2563c9';
      ctx.fillText('−', gx, py(yMinusGlyph));
    }
  };
  // Top rail: +T at y=22.86, -T at y=20.32
  drawPowerStripes(25.1, 18.4, 22.86, 20.32);
  // Bottom rail: +B at y=-20.32, -B at y=-22.86
  drawPowerStripes(-18.4, -25.1, -20.32, -22.86);

  // Subtle vertical molded rib guides every 5 columns for authentic MB-102 look
  ctx.strokeStyle = 'rgba(130, 118, 98, 0.16)';
  ctx.lineWidth = 1.5;
  for (let k = 5; k <= 60; k += 5) {
    const x = px(colX(k));
    ctx.beginPath();
    ctx.moveTo(x, py(15.6));
    ctx.lineTo(x, py(2.3));
    ctx.moveTo(x, py(-2.3));
    ctx.lineTo(x, py(-15.6));
    ctx.stroke();
  }

  // Printed column numbers: 1, 5, 10, 15, 20 ... 60 along BOTH outer edges of the grid
  ctx.fillStyle = '#4e4338';
  ctx.font = '700 18px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const nums = [1, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60];
  for (const k of nums) {
    const x = px(colX(k));
    ctx.fillText(String(k), x, py(16.05));
    ctx.fillText(String(k), x, py(-16.05));
  }

  // Printed row letters a..e and f..j at BOTH left (col 64.6) and right (col -0.6) margins
  const rowY = {
    a: -13.97, b: -11.43, c: -8.89, d: -6.35, e: -3.81,
    f: 3.81, g: 6.35, h: 8.89, i: 11.43, j: 13.97,
  };
  ctx.fillStyle = '#5a4e42';
  ctx.font = '700 17px monospace';
  for (const [letter, ym] of Object.entries(rowY)) {
    const y = py(ym);
    ctx.fillText(letter, px(colX(64.5)), y);
    ctx.fillText(letter, px(colX(-0.5)), y);
  }

  // Paint recessed chamfer rim + metallic phosphor-bronze contact gleam around every tie-point socket
  const drawSocket = (xMm, yMm) => {
    const sx = px(xMm);
    const sy = py(yMm);
    ctx.fillStyle = '#c8bfa9';
    ctx.fillRect(sx - 9, sy - 9, 18, 18);
    ctx.fillStyle = '#252124';
    ctx.fillRect(sx - 6.5, sy - 6.5, 13, 13);
    // Tiny twin metallic spring-clip jaws gleaming inside the hole
    ctx.fillStyle = '#8b929d';
    ctx.fillRect(sx - 4.5, sy - 4.5, 2.2, 9);
    ctx.fillRect(sx + 2.3, sy - 4.5, 2.2, 9);
  };

  for (let k = 1; k <= 63; k++) {
    for (const ym of Object.values(rowY)) {
      drawSocket(colX(k), ym);
    }
    // 5-hole grouped rail sockets (real MB-102 50-hole power bus: 10 groups of 5 holes!)
    if (k >= 6 && k <= 55) {
      drawSocket(colX(k), 22.86);
      drawSocket(colX(k), 20.32);
      drawSocket(colX(k), -20.32);
      drawSocket(colX(k), -22.86);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Crisp Miuzei 40-Pin GPIO T-Cobbler Plus Silkscreen Texture (1024 x 360) for the stem PCB.
 */
export function createTBoardTexture() {
  const [c, ctx] = makeCanvas(1024, 360);
  ctx.fillStyle = '#1e5b3a';
  ctx.fillRect(0, 0, 1024, 360);

  // Subtle diagonal copper fanout traces
  ctx.strokeStyle = 'rgba(130, 215, 165, 0.14)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 20; i++) {
    const x = 68 + i * 46.5;
    ctx.beginPath();
    ctx.moveTo(x, 42);
    ctx.lineTo(x, 318);
    ctx.stroke();
  }

  ctx.strokeStyle = '#f8f4e6';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 1008, 344);

  // Real Raspberry Pi 40-pin header labels (odd = bottom row, even = top row)
  const oddLabels = ['3V3', 'GP2', 'GP4', 'GND', 'GP17', 'GP27', 'GP22', '3V3', 'GP10', 'GP9', 'GP11', 'GND', 'ID0', 'GP5', 'GP6', 'GP13', 'GP19', 'GP26', 'GND', 'GP21'];
  const evenLabels = ['5V0', '5V0', 'GND', 'GP14', 'GP15', 'GP18', 'GND', 'GP23', 'GP24', 'GND', 'GP25', 'GP8', 'GP7', 'ID1', 'GND', 'GP12', 'GND', 'GP16', 'GP20', 'GND'];

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 20; i++) {
    const x = 68 + i * 46.5;
    // Gold through-hole solder pads along both edges
    for (const py of [38, 322]) {
      ctx.fillStyle = '#e5bf52';
      ctx.beginPath();
      ctx.arc(x, py, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#241a21';
      ctx.beginPath();
      ctx.arc(x, py, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.font = '700 18px monospace';
    ctx.fillStyle = evenLabels[i] === '5V0' ? '#ff9f9f' : evenLabels[i] === 'GND' ? '#9fd1ff' : '#fbf6e8';
    ctx.translate(x, 96);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(evenLabels[i], 0, 0);
    ctx.restore();

    ctx.save();
    ctx.font = '700 18px monospace';
    ctx.fillStyle = oddLabels[i] === '3V3' ? '#ffd884' : oddLabels[i] === 'GND' ? '#9fd1ff' : '#fbf6e8';
    ctx.translate(x, 264);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(oddLabels[i], 0, 0);
    ctx.restore();
  }

  // Center silkscreen badge
  ctx.fillStyle = 'rgba(251, 246, 232, 0.92)';
  ctx.font = '700 24px sans-serif';
  ctx.fillText('MIUZEI GPIO T-COBBLER · PI 5 (3.3 V)', 512, 180);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Authentic Raspberry Pi 5 (8 GB) top PCB silkscreen texture (1024 x 675).
 */
export function createPi5TopTexture() {
  const [c, ctx] = makeCanvas(1024, 675);
  ctx.fillStyle = '#1f643c';
  ctx.fillRect(0, 0, 1024, 675);

  // Realistic high-density PCB trace bundles
  ctx.strokeStyle = 'rgba(130, 212, 160, 0.14)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 22; i++) {
    const y = 90 + i * 24;
    ctx.beginPath();
    ctx.moveTo(48, y);
    ctx.lineTo(280 + (i % 5) * 45, y);
    ctx.lineTo(340 + (i % 5) * 45, y + (i % 2 ? 22 : -22));
    ctx.lineTo(960, y + (i % 2 ? 22 : -22));
    ctx.stroke();
  }

  // Four Pi 5 M2.5 gold mounting holes (58 x 49 mm pitch)
  for (const [mx, my] of [[48, 48], [748, 48], [48, 627], [748, 627]]) {
    ctx.fillStyle = '#e5c156';
    ctx.beginPath();
    ctx.arc(mx, my, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d2224';
    ctx.beginPath();
    ctx.arc(mx, my, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp white silkscreen outline & Raspberry Pi 5 markings
  ctx.strokeStyle = 'rgba(252, 248, 236, 0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, 996, 647);

  ctx.fillStyle = '#fcf8ec';
  ctx.font = '700 28px sans-serif';
  ctx.fillText('Raspberry Pi 5  8GB', 290, 215);
  ctx.font = '700 18px monospace';
  ctx.fillStyle = 'rgba(252, 248, 236, 0.85)';
  ctx.fillText('J8 · 40-PIN GPIO (3.3V MAX)', 170, 126);
  ctx.fillText('BCM2712', 392, 466);
  ctx.fillText('RP1', 646, 540);
  ctx.fillText('USB-C 5V/5A', 95, 625);
  ctx.fillText('HDMI0   HDMI1', 278, 625);
  ctx.fillText('PCIe', 48, 355);
  ctx.fillText('CAM/DISP', 585, 625);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Authentic HC-SR04 Ultrasonic Sensor PCB Silkscreen Texture (512 x 228).
 */
export function createHcSr04Texture() {
  const [c, ctx] = makeCanvas(512, 228);
  ctx.fillStyle = '#194f9c';
  ctx.fillRect(0, 0, 512, 228);
  ctx.strokeStyle = 'rgba(248, 246, 238, 0.85)';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 496, 212);

  // Transducer silkscreen circles + T / R labels
  for (const [cx, lbl] of [[116, 'T'], [396, 'R']]) {
    ctx.beginPath();
    ctx.arc(cx, 114, 86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f8f6ee';
    ctx.font = '800 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lbl, cx, 36);
  }
  ctx.fillStyle = '#f8f6ee';
  ctx.font = '700 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('HC-SR04', 256, 124);
  ctx.font = '700 16px monospace';
  ctx.fillText('4.000MHz', 256, 48);
  ctx.fillText('VCC Trig Echo Gnd', 256, 206);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Authentic PCA9685 16-Channel 12-Bit I2C PWM Servo Driver Silkscreen (512 x 210).
 */
export function createPca9685Texture() {
  const [c, ctx] = makeCanvas(512, 210);
  ctx.fillStyle = '#1b559c';
  ctx.fillRect(0, 0, 512, 210);
  ctx.strokeStyle = 'rgba(248, 246, 238, 0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 496, 194);
  ctx.fillStyle = '#fcf8ec';
  ctx.font = '700 20px monospace';
  ctx.fillText('PCA9685 16-Ch 12-bit PWM', 88, 38);
  ctx.font = '700 14px monospace';
  ctx.fillText('I2C 0x40 · V+ 5V 10A · 1000uF', 92, 62);
  ctx.fillText('PWM', 44, 134);
  ctx.fillText('V+', 44, 158);
  ctx.fillText('GND', 44, 182);
  for (let ch = 0; ch < 16; ch++) {
    ctx.fillText(String(ch), 92 + ch * 24.5, 196);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Authentic LOLIN / WEMOS ESP32-S2 Mini Purple PCB Silkscreen (512 x 380).
 */
export function createEsp32S2Texture() {
  const [c, ctx] = makeCanvas(512, 380);
  ctx.fillStyle = '#5a247a';
  ctx.fillRect(0, 0, 512, 380);
  ctx.strokeStyle = 'rgba(250, 246, 238, 0.85)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 492, 360);
  ctx.fillStyle = '#faf6ee';
  ctx.font = '800 32px sans-serif';
  ctx.fillText('S2 mini', 180, 130);
  ctx.font = '700 18px monospace';
  ctx.fillText('ESP32-S2FN4R2 · 240MHz', 135, 290);
  ctx.fillText('0 BOOT', 105, 86);
  ctx.fillText('RST', 105, 315);
  // Gold pin pads top & bottom
  for (let i = 0; i < 16; i++) {
    const x = 48 + i * 27.5;
    for (const py of [36, 344]) {
      ctx.fillStyle = '#e5c156';
      ctx.beginPath();
      ctx.arc(x, py, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#241a21';
      ctx.beginPath();
      ctx.arc(x, py, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
