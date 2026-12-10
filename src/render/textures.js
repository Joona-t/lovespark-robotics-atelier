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
 * Glowing 16x2 LCD character texture for Roommate on the atelier shelf!
 */
export function createLcdTexture(line1 = 'HELLO JOONA :)', line2 = 'ATELIER READY!') {
  const [c, ctx] = makeCanvas(320, 96);
  ctx.fillStyle = '#1859b8';
  ctx.fillRect(0, 0, 320, 96);
  ctx.strokeStyle = '#0e2d5c';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 314, 90);
  ctx.fillStyle = '#d9f2ff';
  ctx.font = '700 24px monospace';
  ctx.fillText(line1.slice(0, 16), 20, 40);
  ctx.fillText(line2.slice(0, 16), 20, 74);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
