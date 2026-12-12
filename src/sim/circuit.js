/**
 * Deterministic breadboard & nodal circuit solver for LoveSpark Robotics Atelier.
 *
 * Models an 830-point breadboard (columns 1..63, rows a-e / f-j, top/bottom +/- rails),
 * Raspberry Pi 5 40-pin T-board, HC-SR04 ultrasonic sensor, Miuzei MS18 servo, LEDs,
 * buttons, and resistors with real nodal voltage calculation (Gaussian elimination).
 *
 * Catches real hardware mistakes:
 * - Power-to-ground short circuits
 * - 5V logic into 3.3V Pi/ESP32 GPIO (e.g., HC-SR04 ECHO without voltage divider)
 * - Reversed LED polarity or missing current-limiting resistor (>25 mA)
 * - Missing common ground / unpowered peripherals
 * - Reserved GPIO pin collisions (e.g., Roommate LCD/PIR/DHT pins)
 */

export const ROOMMATE_RESERVED_PINS = new Set([
  'GPIO25', 'GPIO24', 'GPIO23', 'GPIO22', 'GPIO5', 'GPIO6', 'GPIO27', 'GPIO17', 'GPIO4',
]);

export const PI_3V3_GPIOS = new Set([
  'GPIO2', 'GPIO3', 'GPIO4', 'GPIO5', 'GPIO6', 'GPIO12', 'GPIO13', 'GPIO16',
  'GPIO17', 'GPIO18', 'GPIO19', 'GPIO20', 'GPIO21', 'GPIO22', 'GPIO23',
  'GPIO24', 'GPIO25', 'GPIO26', 'GPIO27',
]);

// The Miuzei kit's resistors are blue 5-band 1 % metal film (kit_inventory.md / INVENTORY.md):
// digit, digit, digit, multiplier, tolerance (brown = 1 %).
export const RESISTOR_BANDS = {
  220: ['red', 'red', 'black', 'black', 'brown'],
  330: ['orange', 'orange', 'black', 'black', 'brown'],
  1000: ['brown', 'black', 'black', 'brown', 'brown'],
  2000: ['red', 'black', 'black', 'brown', 'brown'],
  10000: ['brown', 'black', 'black', 'red', 'brown'],
};

/**
 * Canonicalize any terminal endpoint `[compId, pinName]` into a breadboard strip
 * or device pin node key.
 */
export function canonicalTerminal(compId, pinName) {
  if (compId === 'bb') {
    const p = String(pinName);
    if (p.startsWith('+T')) return 'bb:+T';
    if (p.startsWith('-T')) return 'bb:-T';
    if (p.startsWith('+B')) return 'bb:+B';
    if (p.startsWith('-B')) return 'bb:-B';
    const m = /^([a-j])(\d+)$/i.exec(p);
    if (m) {
      const row = m[1].toLowerCase();
      const col = Number(m[2]);
      // Each numbered line is two separate 5-hole strips: rows a-e and rows f-j.
      // (Rows f-j are the half next to the top + / - rails in this twin.)
      const half = row <= 'e' ? 'ae' : 'fj';
      return `bb:${half}:${col}`;
    }
  }
  return `${compId}:${pinName}`;
}

class UnionFind {
  constructor() {
    this.parent = new Map();
  }
  find(x) {
    if (!this.parent.has(x)) this.parent.set(x, x);
    let r = x;
    while (this.parent.get(r) !== r) r = this.parent.get(r);
    let cur = x;
    while (cur !== r) {
      const nxt = this.parent.get(cur);
      this.parent.set(cur, r);
      cur = nxt;
    }
    return r;
  }
  union(a, b) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(rb, ra);
  }
}

/**
 * Solve linear system Ax = b via partial-pivoting Gaussian elimination.
 * Returns array x or null if singular.
 */
function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    }
    if (Math.abs(M[pivot][col]) < 1e-12) return null;
    [M[col], M[pivot]] = [M[pivot], M[col]];
    const diag = M[col][col];
    for (let c = col; c <= n; c++) M[col][c] /= diag;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      if (Math.abs(factor) < 1e-15) continue;
      for (let c = col; c <= n; c++) M[r][c] -= factor * M[col][c];
    }
  }
  return M.map((row) => row[n]);
}

/**
 * Evaluate a breadboard circuit configuration.
 *
 * @param {object} config
 * @param {Array<{id:string, from:[string,string], to:[string,string], role?:string, label?:string}>} config.wires
 * @param {Array<{id:string, between:[[string,string],[string,string]], ohms:number, label?:string}>} [config.resistors]
 * @param {Array<{id:string, anode:[string,string], cathode:[string,string], vf?:number, color?:string, label?:string}>} [config.leds]
 * @param {boolean} [config.tboardPowerRails=false] Debug only. The real Miuzei T-board does NOT feed the
 *   breadboard rails by itself: the rails stay unpowered until the two jumper wires
 *   (T-board 5V0 -> top + rail, T-board GND -> top - rail) are placed.
 * @param {boolean} [config.checkRoommatePins=true] Flag conflicts with Roommate reserved GPIO pins
 * @param {string} [config.mode='ballbeam'] 'act0_led' | 'ballbeam' | 'sandbox'
 */
export function evaluateCircuit(config) {
  const wires = config.wires || [];
  const resistors = config.resistors || [];
  const leds = config.leds || [];
  const tboardPowerRails = config.tboardPowerRails ?? false;
  const checkRoommatePins = config.checkRoommatePins ?? false;
  const mode = config.mode || 'ballbeam';

  const uf = new UnionFind();
  const faults = [];
  const warnings = [];

  // Rails are only tied to the Pi when asked for explicitly (debug); normally the jumper wires do it.
  if (tboardPowerRails) {
    uf.union('tb:5V0', 'bb:+T');
    uf.union('tb:GND', 'bb:-T');
  }
  // Ensure primary Pi pins exist in UF
  for (const p of ['5V0', '3V3', 'GND', 'GPIO16', 'GPIO18', 'GPIO26', ...PI_3V3_GPIOS]) {
    uf.find(`tb:${p}`);
  }

  // Register wires
  const usedPins = new Set();
  const holeOccupancy = new Map();
  for (const w of wires) {
    if (!w.from || !w.to) continue;
    const keyFrom = `${w.from[0]}:${w.from[1]}`;
    const keyTo = `${w.to[0]}:${w.to[1]}`;
    for (const k of [keyFrom, keyTo]) {
      if (k.startsWith('bb:')) {
        if (holeOccupancy.has(k)) {
          warnings.push({
            code: 'shared_hole',
            severity: 'warn',
            message: `Breadboard hole ${k.slice(3)} has two leads stacked (${holeOccupancy.get(k)} and ${w.id}). Use another free hole in the same column.`,
          });
        }
        holeOccupancy.set(k, w.id);
      }
      if (k.startsWith('tb:GPIO')) usedPins.add(k.slice(3));
    }
    uf.union(canonicalTerminal(w.from[0], w.from[1]), canonicalTerminal(w.to[0], w.to[1]));
  }

  // Register resistor terminals so their nets exist
  for (const r of resistors) {
    uf.find(canonicalTerminal(r.between[0][0], r.between[0][1]));
    uf.find(canonicalTerminal(r.between[1][0], r.between[1][1]));
  }
  for (const l of leds) {
    uf.find(canonicalTerminal(l.anode[0], l.anode[1]));
    uf.find(canonicalTerminal(l.cathode[0], l.cathode[1]));
  }

  // Check Roommate GPIO pin conflicts
  if (checkRoommatePins) {
    for (const gpio of usedPins) {
      if (ROOMMATE_RESERVED_PINS.has(gpio)) {
        faults.push({
          code: 'roommate_pin_conflict',
          severity: 'fault',
          pin: gpio,
          message: `${gpio} is reserved for your Roommate circuit (LCD/PIR/DHT11). Pick GPIO16, GPIO18, or GPIO26 instead.`,
        });
      }
    }
  }

  // Collect unique nets
  const netSet = new Set();
  for (const k of uf.parent.keys()) netSet.add(uf.find(k));
  const netList = [...netSet];
  const netIdx = new Map(netList.map((n, i) => [n, i]));

  // Known voltage sources (driven outputs)
  const fixedVoltage = new Map();
  const addSource = (terminal, volts, sourceName) => {
    const net = uf.find(terminal);
    if (fixedVoltage.has(net) && Math.abs(fixedVoltage.get(net).v - volts) > 0.15) {
      faults.push({
        code: 'short_circuit',
        severity: 'fault',
        net,
        message: `Short circuit! ${sourceName} (${volts.toFixed(1)} V) is wired directly to ${fixedVoltage.get(net).name} (${fixedVoltage.get(net).v.toFixed(1)} V).`,
      });
      return;
    }
    fixedVoltage.set(net, { v: volts, name: sourceName });
  };

  addSource('tb:GND', 0.0, 'GND');
  addSource('tb:5V0', 5.0, 'Pi 5V0');
  addSource('tb:3V3', 3.3, 'Pi 3V3');

  // Peripheral power checks
  const sonarVccNet = uf.find('sonar:VCC');
  const sonarGndNet = uf.find('sonar:GND');
  const sonarPowered =
    fixedVoltage.has(sonarVccNet) &&
    fixedVoltage.get(sonarVccNet).v >= 4.5 &&
    fixedVoltage.has(sonarGndNet) &&
    Math.abs(fixedVoltage.get(sonarGndNet).v) < 0.1;

  // When HC-SR04 is powered, ECHO drives a 5.0 V pulse!
  if (sonarPowered) {
    addSource('sonar:ECHO', 5.0, 'HC-SR04 ECHO (5V pulse)');
  }

  // Solve nodal voltages for floating resistive nets
  const voltages = new Map();
  for (const [net, src] of fixedVoltage.entries()) voltages.set(net, src.v);

  const unknownNets = netList.filter((n) => !fixedVoltage.has(n));
  if (unknownNets.length > 0 && resistors.length > 0) {
    const uIdx = new Map(unknownNets.map((n, i) => [n, i]));
    const N = unknownNets.length;
    const G = Array.from({ length: N }, () => new Array(N).fill(0));
    const I = new Array(N).fill(0);

    for (const r of resistors) {
      if (!(r.ohms > 0)) continue;
      const g = 1 / r.ohms;
      const na = uf.find(canonicalTerminal(r.between[0][0], r.between[0][1]));
      const nb = uf.find(canonicalTerminal(r.between[1][0], r.between[1][1]));
      if (na === nb) continue;
      const ia = uIdx.get(na);
      const ib = uIdx.get(nb);
      const va = fixedVoltage.has(na) ? fixedVoltage.get(na).v : null;
      const vb = fixedVoltage.has(nb) ? fixedVoltage.get(nb).v : null;
      if (ia !== undefined) {
        G[ia][ia] += g;
        if (ib !== undefined) G[ia][ib] -= g;
        else if (vb !== null) I[ia] += g * vb;
      }
      if (ib !== undefined) {
        G[ib][ib] += g;
        if (ia !== undefined) G[ib][ia] -= g;
        else if (va !== null) I[ib] += g * va;
      }
    }

    // Solve connected components of unknownNets independently so isolated floating nodes don't make matrix singular
    const visited = new Set();
    for (let start = 0; start < N; start++) {
      if (visited.has(start)) continue;
      const comp = [];
      const stack = [start];
      visited.add(start);
      while (stack.length) {
        const cur = stack.pop();
        comp.push(cur);
        for (let nxt = 0; nxt < N; nxt++) {
          if (!visited.has(nxt) && Math.abs(G[cur][nxt]) > 1e-15) {
            visited.add(nxt);
            stack.push(nxt);
          }
        }
      }
      // Check if component connects to at least one fixed voltage source
      const hasBoundary = comp.some((idx) => {
        const rowSum = G[idx].reduce((a, b) => a + b, 0);
        return Math.abs(rowSum) > 1e-12 || Math.abs(I[idx]) > 1e-12;
      });
      if (!hasBoundary) continue;
      const subA = comp.map((r) => comp.map((c) => G[r][c]));
      const subB = comp.map((r) => I[r]);
      const sol = solveLinear(subA, subB);
      if (sol) {
        for (let k = 0; k < comp.length; k++) {
          voltages.set(unknownNets[comp[k]], sol[k]);
        }
      }
    }
  }

  // Helper to query voltage at any terminal
  const voltageOf = (compId, pinName) => {
    const net = uf.find(canonicalTerminal(compId, pinName));
    return voltages.has(net) ? voltages.get(net) : null;
  };
  const sameNet = (a, b) =>
    uf.find(canonicalTerminal(a[0], a[1])) === uf.find(canonicalTerminal(b[0], b[1]));

  // Check Pi 5 3.3V GPIO over-voltage protection!
  for (const gpio of PI_3V3_GPIOS) {
    const v = voltageOf('tb', gpio);
    if (v !== null && v > 3.55) {
      faults.push({
        code: 'gpio_overvoltage',
        severity: 'fault',
        pin: gpio,
        volts: Number(v.toFixed(2)),
        message: `${gpio} is receiving ${v.toFixed(2)} V (Raspberry Pi 5 max is 3.3 V!). Put a 1 kΩ / 2 kΩ resistor voltage divider between HC-SR04 ECHO and ${gpio} so 5 V × 2k/3k = 3.33 V.`,
      });
    }
  }

  // Evaluate LEDs (Act 0)
  const ledStates = [];
  for (const led of leds) {
    const va = voltageOf(led.anode[0], led.anode[1]);
    const vc = voltageOf(led.cathode[0], led.cathode[1]);
    const vf = led.vf ?? 2.0;
    const netA = uf.find(canonicalTerminal(led.anode[0], led.anode[1]));
    const netC = uf.find(canonicalTerminal(led.cathode[0], led.cathode[1]));

    // Simple path check for 1-resistor series LED (e.g., 3V3 -> R -> anode, cathode -> GND)
    let seriesOhms = 0;
    let effectiveVa = va;
    let effectiveVc = vc;
    let anodeHasSeriesR = false;
    let cathodeHasSeriesR = false;
    for (const r of resistors) {
      const ra = uf.find(canonicalTerminal(r.between[0][0], r.between[0][1]));
      const rb = uf.find(canonicalTerminal(r.between[1][0], r.between[1][1]));
      if (ra === netA && voltages.has(rb) && !fixedVoltage.has(netA)) {
        effectiveVa = voltages.get(rb);
        seriesOhms += r.ohms;
        anodeHasSeriesR = true;
      } else if (rb === netA && voltages.has(ra) && !fixedVoltage.has(netA)) {
        effectiveVa = voltages.get(ra);
        seriesOhms += r.ohms;
        anodeHasSeriesR = true;
      }
      if (ra === netC && voltages.has(rb) && !fixedVoltage.has(netC)) {
        effectiveVc = voltages.get(rb);
        seriesOhms += r.ohms;
        cathodeHasSeriesR = true;
      } else if (rb === netC && voltages.has(ra) && !fixedVoltage.has(netC)) {
        effectiveVc = voltages.get(ra);
        seriesOhms += r.ohms;
        cathodeHasSeriesR = true;
      }
    }

    let lit = false;
    let currentMa = 0;
    let status = 'open';
    if (effectiveVa !== null && effectiveVc !== null) {
      const dv = effectiveVa - effectiveVc;
      if (dv < -0.2) {
        status = 'reversed';
        faults.push({
          code: 'led_reversed',
          severity: 'fault',
          led: led.id,
          message: `LED ${led.label || led.id} is wired backwards (cathode is higher voltage than anode). Flip its long leg (+) toward the positive rail.`,
        });
      } else if (dv >= vf) {
        if (seriesOhms < 1) {
          status = 'overcurrent';
          currentMa = 250;
          faults.push({
            code: 'led_no_resistor',
            severity: 'fault',
            led: led.id,
            message: `LED ${led.label || led.id} has no current-limiting resistor across ${dv.toFixed(1)} V! Add a 220 Ω or 330 Ω resistor in series to stay under 20 mA.`,
          });
        } else {
          currentMa = ((dv - vf) / seriesOhms) * 1000;
          // Apply physical diode junction voltage drop (Vf) to the non-driven LED terminal so
          // both the Multimeter and Ohm's Law resistor power solver see true physical voltages!
          if (anodeHasSeriesR && !cathodeHasSeriesR) {
            voltages.set(netA, effectiveVc + vf);
          } else if (cathodeHasSeriesR && !anodeHasSeriesR) {
            voltages.set(netC, effectiveVa - vf);
          }
          if (currentMa > 25) {
            status = 'overcurrent';
            faults.push({
              code: 'led_overcurrent',
              severity: 'fault',
              led: led.id,
              message: `LED ${led.label || led.id} current is ${currentMa.toFixed(1)} mA (> 25 mA safe limit). Use a larger resistor (220 Ω–330 Ω).`,
            });
          } else {
            status = 'lit';
            lit = true;
          }
        }
      }
    }
    ledStates.push({ id: led.id, lit, currentMa: Number(currentMa.toFixed(2)), status });
  }

  // Ball & Beam functional completeness checks
  const trigOk = sameNet(['sonar', 'TRIG'], ['tb', 'GPIO16']);
  const echoVoltage = voltageOf('tb', 'GPIO26');
  const echoOk =
    sonarPowered &&
    echoVoltage !== null &&
    echoVoltage >= 2.5 &&
    echoVoltage <= 3.55;

  const servo5vOk =
    voltageOf('servo', '5V') !== null && voltageOf('servo', '5V') >= 4.5;
  const servoGndOk =
    voltageOf('servo', 'GND') !== null && Math.abs(voltageOf('servo', 'GND')) < 0.1;
  const servoSigOk = sameNet(['servo', 'SIG'], ['tb', 'GPIO18']);
  const servoOk = servo5vOk && servoGndOk && servoSigOk;

  const ballbeamReady =
    faults.length === 0 && sonarPowered && trigOk && echoOk && servoOk;

  const act0Ready =
    faults.length === 0 && ledStates.length > 0 && ledStates.every((s) => s.lit);

  // Compute real Ohm's Law branch currents (mA) and power dissipation (mW = V^2 / R) for every resistor!
  const resistorStates = new Map();
  for (const r of resistors) {
    const va = voltageOf(r.between[0][0], r.between[0][1]);
    const vb = voltageOf(r.between[1][0], r.between[1][1]);
    let deltaV = 0;
    let currentMa = 0;
    let powerMw = 0;
    if (va !== null && vb !== null && r.ohms > 0) {
      deltaV = va - vb;
      currentMa = (Math.abs(deltaV) / r.ohms) * 1000;
      powerMw = (deltaV * deltaV) / r.ohms * 1000;
    } else if (leds.length > 0 && r.ohms > 0) {
      // Series LED path current (when resistor feeds LED anode/cathode)
      const ra = uf.find(canonicalTerminal(r.between[0][0], r.between[0][1]));
      const rb = uf.find(canonicalTerminal(r.between[1][0], r.between[1][1]));
      for (let li = 0; li < leds.length; li++) {
        const l = leds[li];
        const lState = ledStates[li];
        const la = uf.find(canonicalTerminal(l.anode[0], l.anode[1]));
        const lc = uf.find(canonicalTerminal(l.cathode[0], l.cathode[1]));
        if (lState && lState.currentMa > 0 && (ra === la || rb === la || ra === lc || rb === lc)) {
          currentMa = lState.currentMa;
          deltaV = (currentMa / 1000) * r.ohms;
          powerMw = (currentMa / 1000) ** 2 * r.ohms * 1000;
        }
      }
    }
    resistorStates.set(r.id, {
      id: r.id,
      ohms: r.ohms,
      va,
      vb,
      deltaV: Number(deltaV.toFixed(3)),
      currentMa: Number(currentMa.toFixed(2)),
      powerMw: Number(powerMw.toFixed(2)),
      overloaded: powerMw > 250, // standard 1/4 W (250 mW) metal-film rating!
    });
  }

  // Group electrical terminals by solved net for rich MIT/Stanford live hover bus inspection
  const netMembers = new Map();
  const addMember = (compId, pinName, label) => {
    const net = uf.find(canonicalTerminal(compId, pinName));
    if (!netMembers.has(net)) netMembers.set(net, new Set());
    netMembers.get(net).add(label);
  };
  for (const w of wires) {
    if (!w.from || !w.to) continue;
    addMember(w.from[0], w.from[1], `${w.from[0].toUpperCase()}:${w.from[1]}`);
    addMember(w.to[0], w.to[1], `${w.to[0].toUpperCase()}:${w.to[1]}`);
  }
  for (const r of resistors) {
    addMember(r.between[0][0], r.between[0][1], `${r.label || `${r.ohms}Ω`}`);
    addMember(r.between[1][0], r.between[1][1], `${r.label || `${r.ohms}Ω`}`);
  }
  const inspectNet = (compId, pinName) => {
    const canon = canonicalTerminal(compId, pinName);
    const net = uf.find(canon);
    const v = voltages.has(net) ? voltages.get(net) : null;
    const src = fixedVoltage.get(net);
    return {
      canon,
      net,
      volts: v !== null ? Number(v.toFixed(2)) : null,
      sourceName: src ? src.name : null,
      members: [...(netMembers.get(net) || [])].slice(0, 6),
    };
  };

  // Multimeter probe helper
  const probe = (termA, termB) => {
    const va = voltageOf(termA[0], termA[1]);
    const vb = voltageOf(termB[0], termB[1]);
    const continuity = sameNet(termA, termB);
    return {
      va,
      vb,
      volts: va !== null && vb !== null ? Number((va - vb).toFixed(2)) : null,
      continuity,
    };
  };

  return {
    ok: faults.length === 0,
    faults,
    warnings,
    mode,
    ballbeam: {
      sonarPowered,
      trigOk,
      echoOk,
      echoVoltage: echoVoltage !== null ? Number(echoVoltage.toFixed(2)) : null,
      servo5vOk,
      servoGndOk,
      servoSigOk,
      servoOk,
      ready: ballbeamReady,
    },
    act0: {
      leds: ledStates,
      ready: act0Ready,
    },
    resistorStates,
    inspectNet,
    voltageOf,
    sameNet,
    probe,
  };
}

/**
 * Canonical wiring for Act 3 (Ball & Beam), plan of record: the narrated wiring video
 * (pi/ballbeam/video/narration.json), pi/ballbeam/wire_map.py and INVENTORY.md, mirrored in
 * prints/twin/ballbeam/wiring.json (copy: public/assets/twins/ballbeam.json `wiring`).
 *
 * Joona's breadboard line numbers count UP toward the T-board, so lines 50-60 sit under the
 * T-board and lines 10 and 15 are the free far end. The T-board does not feed the rails: the
 * first two steps are the 5V0 and GND jumpers. Hole letters are not given by the video
 * ("any free hole in the line works"); the ones below are one choice on the top half
 * (rows f-j, next to the top rails). Rail numbers only say where along the rail.
 * Step order follows the narration.
 */
export const BALLBEAM_WIRING_STEPS = [
  {
    id: 'step_p1',
    type: 'wire',
    label: 'T-board 5V0 → top + rail',
    detail: 'Male-male jumper. The T-board does not power the rails by itself.',
    color: '#d64545',
    wire: { id: 'p1', from: ['tb', '5V0'], to: ['bb', '+T40'], role: '5V', color: '#d64545', label: '1 T-board 5V0 → + rail' },
  },
  {
    id: 'step_p2',
    type: 'wire',
    label: 'T-board GND → top − rail',
    detail: 'Male-male jumper giving the − rail its ground.',
    color: '#2f6fd6',
    wire: { id: 'p2', from: ['tb', 'GND'], to: ['bb', '-T40'], role: 'GND', color: '#2f6fd6', label: '2 T-board GND → − rail' },
  },
  {
    id: 'step_r1',
    type: 'resistor',
    label: '1 kΩ: line 10 → line 15 (top half, j10 → j15)',
    detail: 'Blue 5-band, brown-black-black-brown. Top leg of the 5 V → 3.3 V divider.',
    color: '#d9b574',
    resistor: { id: 'r1', between: [['bb', 'j10'], ['bb', 'j15']], ohms: 1000, label: '1 kΩ' },
  },
  {
    id: 'step_r2',
    type: 'resistor',
    label: '2 kΩ: line 15 → top − rail (i15 → −)',
    detail: 'Blue 5-band, red-black-black-brown (the kit has ten). 5 V × 2k/3k = 3.33 V on line 15.',
    color: '#c89e5a',
    resistor: { id: 'r2', between: [['bb', 'i15'], ['bb', '-T15']], ohms: 2000, label: '2 kΩ' },
  },
  {
    id: 'step_w5',
    type: 'wire',
    label: 'Line 15 (f15, 3.33 V) → T-board GPIO26',
    detail: 'Male-male jumper: the divided, safe echo signal into the Pi.',
    color: '#9b59b6',
    wire: { id: 'w5', from: ['bb', 'f15'], to: ['tb', 'GPIO26'], role: 'sig3v3', color: '#9b59b6', label: '3 Line 15 (3.33 V) → GPIO26' },
  },
  {
    id: 'step_w1',
    type: 'wire',
    label: 'Sensor VCC → top + rail',
    detail: 'Female-male jumper powering the HC-SR04 with 5 V.',
    color: '#d64545',
    wire: { id: 'w1', from: ['sonar', 'VCC'], to: ['bb', '+T20'], role: '5V', color: '#d64545', label: '4 Sensor VCC → + rail' },
  },
  {
    id: 'step_w2',
    type: 'wire',
    label: 'Sensor GND → top − rail',
    detail: 'Female-male jumper completing the sensor ground.',
    color: '#2f6fd6',
    wire: { id: 'w2', from: ['sonar', 'GND'], to: ['bb', '-T20'], role: 'GND', color: '#2f6fd6', label: '5 Sensor GND → − rail' },
  },
  {
    id: 'step_w4',
    type: 'wire',
    label: 'Sensor TRIG → T-board GPIO16',
    detail: 'Female-male jumper. The Pi sends a 10 µs ping on GPIO16.',
    color: '#2c9c69',
    wire: { id: 'w4', from: ['sonar', 'TRIG'], to: ['tb', 'GPIO16'], role: 'sig', color: '#2c9c69', label: '6 TRIG → GPIO16' },
  },
  {
    id: 'step_w3',
    type: 'wire',
    label: 'Sensor ECHO (5 V) → line 10 (f10)',
    detail: 'Female-male jumper into the top of the 1 kΩ. Never straight to the Pi.',
    color: '#e59a28',
    wire: { id: 'w3', from: ['sonar', 'ECHO'], to: ['bb', 'f10'], role: 'sig5', color: '#e59a28', label: '7 ECHO (5 V) → line 10' },
  },
  {
    id: 'step_w6',
    type: 'wire',
    label: 'Servo brown (GND) → top − rail',
    detail: 'Male-male jumper into the servo plug.',
    color: '#5c4033',
    wire: { id: 'w6', from: ['servo', 'GND'], to: ['bb', '-T25'], role: 'GND', color: '#5c4033', label: '8 Servo brown → − rail' },
  },
  {
    id: 'step_w7',
    type: 'wire',
    label: 'Servo red (5 V) → top + rail',
    detail: 'Male-male jumper into the servo plug.',
    color: '#d64545',
    wire: { id: 'w7', from: ['servo', '5V'], to: ['bb', '+T25'], role: '5V', color: '#d64545', label: '9 Servo red → + rail' },
  },
  {
    id: 'step_w8',
    type: 'wire',
    label: 'Servo orange (PWM) → T-board GPIO18',
    detail: 'Hardware PWM, 50 Hz. Level beam ≈ 1.5 ms; ±0.30 rad ≈ ±0.19 ms.',
    color: '#f27829',
    wire: { id: 'w8', from: ['servo', 'SIG'], to: ['tb', 'GPIO18'], role: 'pwm', color: '#f27829', label: '10 Servo orange → GPIO18' },
  },
];

export const ACT0_LED_STEPS = [
  {
    id: 'act0_gnd',
    type: 'wire',
    label: 'T-board GND → top − rail',
    detail: 'The T-board does not ground the rails by itself; this jumper does.',
    color: '#2f6fd6',
    wire: { id: 'aw0', from: ['tb', 'GND'], to: ['bb', '-T40'], role: 'GND', color: '#2f6fd6', label: '0 T-board GND → − rail' },
  },
  {
    id: 'act0_r',
    type: 'resistor',
    label: '220 Ω Current-Limiting Resistor: e20 → e24',
    detail: 'Limits LED current from 3.3 V to (3.3 − 2.0) / 220 = 5.9 mA (safe & crisp!).',
    color: '#d9b574',
    resistor: { id: 'r_led', between: [['bb', 'e20'], ['bb', 'e24']], ohms: 220, label: '220 Ω' },
  },
  {
    id: 'act0_w1',
    type: 'wire',
    label: 'Pi 3V3 → a20 (resistor input)',
    detail: 'Supplies regulated 3.3 V to the resistor column.',
    color: '#e59a28',
    wire: { id: 'aw1', from: ['tb', '3V3'], to: ['bb', 'a20'], role: '3V3', color: '#e59a28', label: '1 Pi 3V3 → a20' },
  },
  {
    id: 'act0_w2',
    type: 'wire',
    label: 'LED Cathode (−) → top − rail (GND)',
    detail: 'Completes the closed circuit from column 26 back to ground.',
    color: '#2f6fd6',
    wire: { id: 'aw2', from: ['bb', 'a26'], to: ['bb', '-T26'], role: 'GND', color: '#2f6fd6', label: '2 LED Cathode → − rail' },
  },
];
