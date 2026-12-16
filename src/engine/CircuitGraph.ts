/**
 * CircuitGraph.ts
 * Real-time electrical netlist solver for ArduinoLab 3D.
 * - Handles Breadboard internal continuity (5-hole horizontal strips a-e & f-j per col 1..30 + power rails)
 * - Resolves Jumper Wires into electrical nets via Disjoint Set Union (Union-Find)
 * - Detects direct 5V-to-GND short circuits
 * - Detects LED overcurrent (LED connected to 5V or HIGH GPIO without a series resistor -> BURN!)
 * - Computes live LED brightness (PWM), RGB LED color, Button/Switch digitalRead(),
 *   Potentiometer analogRead(), Servo angle, Ultrasonic distance, Piezo Buzzer tone, and LCD1602 state.
 */

import {
  ArduinoPinId,
  CircuitAlert,
  CircuitComponent,
  JumperWire,
  MultimeterReading,
  OledDrawCommand,
  PinElectricalState,
  PinRef,
  SevenSegSegments,
} from '../types/circuit';

class DisjointSet {
  private parent = new Map<string, string>();

  public find(x: string): string {
    if (!this.parent.has(x)) {
      this.parent.set(x, x);
      return x;
    }
    let root = x;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root)!;
    }
    let curr = x;
    while (curr !== root) {
      const next = this.parent.get(curr)!;
      this.parent.set(curr, root);
      curr = next;
    }
    return root;
  }

  public union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) {
      this.parent.set(ra, rb);
    }
  }

  public same(a: string, b: string): boolean {
    return this.find(a) === this.find(b);
  }
}

/**
 * Normalizes breadboard holes to their internal conductive strip ID so that
 * any two holes in the same 5-hole strip or power rail are automatically united.
 */
export function getBreadboardStripId(pinRef: PinRef): string | null {
  if (!pinRef.startsWith('bb:')) return null;
  const body = pinRef.slice(3);

  // Power rails: bb:rail-top-pos-12 -> bb-strip:rail-top-pos
  if (body.startsWith('rail-')) {
    const parts = body.split('-'); // ['rail', 'top'|'bot', 'pos'|'neg', index]
    if (parts.length >= 3) {
      return `bb-strip:${parts[0]}-${parts[1]}-${parts[2]}`;
    }
    return `bb-strip:${body}`;
  }

  // Terminal strips: bb:14-c -> col 14, row c (a-e = top half, f-j = bottom half)
  const dashIdx = body.indexOf('-');
  if (dashIdx > 0) {
    const col = body.slice(0, dashIdx);
    const row = body.slice(dashIdx + 1).toLowerCase();
    const half = ['a', 'b', 'c', 'd', 'e'].includes(row) ? 'top' : 'bot';
    return `bb-strip:col-${col}-${half}`;
  }

  return null;
}

/**
 * Returns a beginner-friendly 1-line educational hint describing the internal
 * breadboard conductive strip for a given breadboard hole.
 */
export function getBreadboardStripHint(pinRef: PinRef): string | null {
  if (!pinRef.startsWith('bb:')) return null;
  const body = pinRef.slice(3);

  if (body.startsWith('rail-')) {
    const parts = body.split('-');
    if (parts.length >= 3) {
      const side = parts[1] === 'top' ? 'Top' : 'Bottom';
      const pol = parts[2] === 'pos' ? '+5V Rail' : '-Rail';
      return `${side} ${pol} · All 15 holes connected`;
    }
  }

  const dashIdx = body.indexOf('-');
  if (dashIdx > 0) {
    const col = body.slice(0, dashIdx);
    const row = body.slice(dashIdx + 1).toLowerCase();
    const range = ['a', 'b', 'c', 'd', 'e'].includes(row) ? 'a–e' : 'f–j';
    return `Col ${col} (${range}) · 5 holes connected`;
  }

  return null;
}

export interface ConnectedNetInfo {
  stripIds: Set<string>;
  wireIds: Set<string>;
  pinRefs: Set<PinRef>;
}

/**
 * Traces the full electrical net (connected breadboard strips, jumper wires,
 * and pins) reachable from `pinRef`.
 */
export function getConnectedNet(pinRef: PinRef, wires: JumperWire[]): ConnectedNetInfo {
  const dsu = new DisjointSet();

  // Arduino GND1 & GND2 are internally bridged
  dsu.union('arduino:GND1', 'arduino:GND2');

  // Unite the queried pin with its breadboard strip if applicable
  const queryStrip = getBreadboardStripId(pinRef);
  if (queryStrip) {
    dsu.union(pinRef, queryStrip);
  }

  // Unite all wires and their breadboard strips
  for (const w of wires) {
    const stripA = getBreadboardStripId(w.from);
    const stripB = getBreadboardStripId(w.to);
    if (stripA) dsu.union(w.from, stripA);
    if (stripB) dsu.union(w.to, stripB);
    dsu.union(w.from, w.to);
  }

  const targetRoot = dsu.find(pinRef);
  const stripIds = new Set<string>();
  const wireIds = new Set<string>();
  const pinRefs = new Set<PinRef>();

  pinRefs.add(pinRef);
  if (queryStrip) stripIds.add(queryStrip);

  for (const w of wires) {
    if (dsu.find(w.from) === targetRoot || dsu.find(w.to) === targetRoot) {
      wireIds.add(w.id);
      pinRefs.add(w.from);
      pinRefs.add(w.to);
      const stripA = getBreadboardStripId(w.from);
      const stripB = getBreadboardStripId(w.to);
      if (stripA) stripIds.add(stripA);
      if (stripB) stripIds.add(stripB);
    }
  }

  if (dsu.find('arduino:GND1') === targetRoot) {
    pinRefs.add('arduino:GND1');
    pinRefs.add('arduino:GND2');
  }

  return { stripIds, wireIds, pinRefs };
}

export interface CircuitSolveResult {
  /** Updated component states keyed by component ID */
  componentStates: Record<string, CircuitComponent['state']>;
  /** Component IDs that JUST exploded this tick (trigger visual smoke + audio POP) */
  newlyBurntLedIds: string[];
  /** Wire IDs that are currently carrying active current (for glowing animated pulses) */
  activeWireIds: Set<string>;
  /** Alerts such as short circuit or LED burnout */
  alerts: CircuitAlert[];
  /** Computed digital/analog input values fed back into the Arduino pins */
  pinInputs: Record<string, { digital: 0 | 1; analog: number }>;
  /** Ultrasonic distance reading for a given (trigPin, echoPin) pair */
  getUltrasonicDistance: (trigPin: ArduinoPinId, echoPin: ArduinoPinId) => number;
  /** DHT11 temperature (°C) & humidity (%) reading for a given data pin */
  getDhtReading: (pin?: ArduinoPinId) => { temperature: number; humidity: number };
  /** Whether LCD1602 is wired & powered */
  lcdPowered: boolean;
  /** Real-time differential multimeter & oscilloscope probe measurement */
  measureProbes: (redPin: PinRef, blackPin: PinRef) => MultimeterReading;
  /** Live normalized wheel speeds (-1..1) for 3D Rover Arena */
  roverWheelSpeeds: { left: number; right: number };
}

export interface ArduinoPinSnapshot {
  pins: Record<ArduinoPinId, PinElectricalState>;
  lcdLines: [string, string];
  oledCommands?: OledDrawCommand[];
  oledVersion?: number;
  sevenSegOverride?: { digit: number | null; dp: boolean };
  isRunning: boolean;
}

const SEVEN_SEG_DIGITS: Record<number, [number, number, number, number, number, number, number]> = {
  // [a, b, c, d, e, f, g]
  0: [1, 1, 1, 1, 1, 1, 0],
  1: [0, 1, 1, 0, 0, 0, 0],
  2: [1, 1, 0, 1, 1, 0, 1],
  3: [1, 1, 1, 1, 0, 0, 1],
  4: [0, 1, 1, 0, 0, 1, 1],
  5: [1, 0, 1, 1, 0, 1, 1],
  6: [1, 0, 1, 1, 1, 1, 1],
  7: [1, 1, 1, 0, 0, 0, 0],
  8: [1, 1, 1, 1, 1, 1, 1],
  9: [1, 1, 1, 1, 0, 1, 1],
};

export function createInitialPinStates(): Record<ArduinoPinId, PinElectricalState> {
  const allPins: ArduinoPinId[] = [
    'D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7',
    'D8', 'D9', 'D10', 'D11', 'D12', 'D13',
    'A0', 'A1', 'A2', 'A3', 'A4', 'A5',
    '5V', '3.3V', 'GND1', 'GND2', 'VIN',
  ];
  const map = {} as Record<ArduinoPinId, PinElectricalState>;
  for (const pin of allPins) {
    let voltage = 0;
    if (pin === '5V') voltage = 5;
    else if (pin === '3.3V') voltage = 3.3;
    else if (pin === 'VIN') voltage = 9;
    map[pin] = {
      pin,
      mode: 'INPUT',
      digitalValue: pin === '5V' ? 1 : 0,
      pwmValue: null,
      analogValue: 0,
      voltage,
    };
  }
  return map;
}

/**
 * Solves the entire circuit graph for a single simulation frame.
 */
export function solveCircuit(
  components: CircuitComponent[],
  wires: JumperWire[],
  arduino: ArduinoPinSnapshot
): CircuitSolveResult {
  // Two graphs:
  // 1. `directDsu`: conductive nets WITHOUT traversing resistors (used to detect direct 5V/GPIO -> LED overcurrent!)
  // 2. `fullDsu`: conductive nets INCLUDING resistors and closed buttons/switches (used to determine power/signal flow)
  const directDsu = new DisjointSet();
  const fullDsu = new DisjointSet();

  const unite = (a: string, b: string, throughResistor = false) => {
    fullDsu.union(a, b);
    if (!throughResistor) {
      directDsu.union(a, b);
    }
  };

  // Unite Arduino GND1 and GND2 internally
  unite('arduino:GND1', 'arduino:GND2', false);

  // Connect all jumper wires + their breadboard strips
  for (const w of wires) {
    const stripA = getBreadboardStripId(w.from);
    const stripB = getBreadboardStripId(w.to);
    if (stripA) unite(w.from, stripA, false);
    if (stripB) unite(w.to, stripB, false);
    unite(w.from, w.to, false);
  }

  // Connect resistors (only in fullDsu, NOT directDsu!) and pressed buttons / ON switches
  const resistorList: { comp: CircuitComponent; pin1: PinRef; pin2: PinRef; ohms: number }[] = [];
  for (const c of components) {
    if (c.type === 'resistor-220' || c.type === 'resistor-1k' || c.type === 'resistor-10k') {
      const p1 = `comp:${c.id}:p1`;
      const p2 = `comp:${c.id}:p2`;
      const ohms = c.type === 'resistor-220' ? 220 : c.type === 'resistor-1k' ? 1000 : 10000;
      resistorList.push({ comp: c, pin1: p1, pin2: p2, ohms });
      unite(p1, p2, true);
    } else if (c.type === 'button' || c.type === 'switch') {
      if (c.state.pressed) {
        unite(`comp:${c.id}:p1`, `comp:${c.id}:p2`, false);
      }
    }
  }

  // Helper: inspect which Arduino pins share a net with `pinRef`
  const arduinoPinList: ArduinoPinId[] = [
    'D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7',
    'D8', 'D9', 'D10', 'D11', 'D12', 'D13',
    'A0', 'A1', 'A2', 'A3', 'A4', 'A5',
    '5V', '3.3V', 'GND1', 'GND2', 'VIN',
  ];

  // Build map from net root -> list of Arduino pins on that net
  const fullNetToArduino = new Map<string, ArduinoPinId[]>();
  const directNetToArduino = new Map<string, ArduinoPinId[]>();

  for (const pin of arduinoPinList) {
    const ref = `arduino:${pin}`;
    const fRoot = fullDsu.find(ref);
    if (!fullNetToArduino.has(fRoot)) fullNetToArduino.set(fRoot, []);
    fullNetToArduino.get(fRoot)!.push(pin);

    const dRoot = directDsu.find(ref);
    if (!directNetToArduino.has(dRoot)) directNetToArduino.set(dRoot, []);
    directNetToArduino.get(dRoot)!.push(pin);
  }

  const getConnectedArduinoPins = (pinRef: PinRef, includeResistors = true): ArduinoPinId[] => {
    const dsu = includeResistors ? fullDsu : directDsu;
    const map = includeResistors ? fullNetToArduino : directNetToArduino;
    return map.get(dsu.find(pinRef)) ?? [];
  };

  const isGround = (pinRef: PinRef, includeResistors = true): boolean => {
    const pins = getConnectedArduinoPins(pinRef, includeResistors);
    if (pins.includes('GND1') || pins.includes('GND2')) return true;
    // An OUTPUT pin driven LOW also sinks current to GND
    return pins.some((p) => {
      const st = arduino.pins[p];
      return st && st.mode === 'OUTPUT' && st.digitalValue === 0 && (st.pwmValue === null || st.pwmValue === 0);
    });
  };

  /** Returns effective driving voltage (0..5V) and whether it's a direct 5V rail */
  const getDriveInfo = (
    pinRef: PinRef,
    includeResistors = true
  ): { voltage: number; isHard5V: boolean; sourcePin: ArduinoPinId | null; toneFreq: number; servoAngle?: number } => {
    const pins = getConnectedArduinoPins(pinRef, includeResistors);
    let maxV = 0;
    let isHard5V = false;
    let sourcePin: ArduinoPinId | null = null;
    let toneFreq = 0;
    let servoAngle: number | undefined;

    for (const p of pins) {
      if (p === '5V' || p === 'VIN') {
        if (5 > maxV) {
          maxV = 5;
          sourcePin = p;
        }
        isHard5V = true;
      } else if (p === '3.3V') {
        if (3.3 > maxV) {
          maxV = 3.3;
          sourcePin = p;
        }
      } else {
        const st = arduino.pins[p];
        if (!st) continue;
        if (st.activeToneFreq && st.activeToneFreq > 0) {
          toneFreq = st.activeToneFreq;
        }
        if (st.activeServoAngle !== undefined) {
          servoAngle = st.activeServoAngle;
        }
        if (st.mode === 'OUTPUT' || st.pwmValue !== null || (st.activeToneFreq && st.activeToneFreq > 0)) {
          const v = st.pwmValue !== null ? (st.pwmValue / 255) * 5 : st.digitalValue ? 5 : 0;
          if (v > maxV) {
            maxV = v;
            sourcePin = p;
          }
        }
      }
    }

    return { voltage: maxV, isHard5V, sourcePin, toneFreq, servoAngle };
  };

  const alerts: CircuitAlert[] = [];
  const newlyBurntLedIds: string[] = [];
  const componentStates: Record<string, CircuitComponent['state']> = {};

  // Check direct 5V-to-GND short circuit
  if (directDsu.same('arduino:5V', 'arduino:GND1')) {
    alerts.push({
      id: 'short-5v-gnd',
      severity: 'error',
      title: 'SHORT CIRCUIT DETECTED!',
      message: '5V is directly connected to GND without a load. Remove the shorting wire!',
      timestamp: Date.now(),
    });
  }

  // Compute pin inputs (buttons, switches, potentiometers)
  const pinInputs: Record<string, { digital: 0 | 1; analog: number }> = {};

  for (const pin of arduinoPinList) {
    const st = arduino.pins[pin];
    if (!st) continue;
    const ref = `arduino:${pin}`;
    let digital: 0 | 1 = st.mode === 'INPUT_PULLUP' ? 1 : 0;
    let analog = 0;

    // Check if connected to GND (pulls INPUT_PULLUP LOW)
    if (isGround(ref, true)) {
      digital = 0;
    } else if (getConnectedArduinoPins(ref, true).some((p) => p === '5V' || p === '3.3V')) {
      digital = 1;
      analog = 1023;
    }

    pinInputs[pin] = { digital, analog };
  }

  // Evaluate potentiometers feeding analog pins
  const potNetDirect = new Map<string, { voltage: number; rawValue: number }>();
  const potNetFull = new Map<string, { voltage: number; rawValue: number }>();
  for (const c of components) {
    if (c.type === 'potentiometer') {
      const potVal = c.state.potValue ?? 512;
      const wiperRef = `comp:${c.id}:wiper`;
      const vccRef = `comp:${c.id}:vcc`;
      const gndRef = `comp:${c.id}:gnd`;
      const vccVoltage = getDriveInfo(vccRef, true).voltage;
      const hasVcc = vccVoltage >= 3;
      const hasGnd = isGround(gndRef, true);
      const effectiveVal = hasVcc && hasGnd ? potVal : hasVcc ? 1023 : 0;
      const wiperVoltage = hasVcc ? (effectiveVal / 1023) * Math.min(5, vccVoltage) : 0;

      potNetDirect.set(directDsu.find(wiperRef), { voltage: wiperVoltage, rawValue: Math.round(effectiveVal) });
      potNetFull.set(fullDsu.find(wiperRef), { voltage: wiperVoltage, rawValue: Math.round(effectiveVal) });

      const connectedPins = getConnectedArduinoPins(wiperRef, true);
      for (const ap of connectedPins) {
        if (pinInputs[ap]) {
          pinInputs[ap].analog = Math.round(effectiveVal);
          pinInputs[ap].digital = effectiveVal > 512 ? 1 : 0;
        }
      }
      componentStates[c.id] = { ...c.state, potValue: potVal };
    } else if (c.type === 'ldr') {
      const lightLevel = Math.max(0, Math.min(1023, c.state.lightLevel ?? 512));
      const sigRef = `comp:${c.id}:sig`;
      const vccRef = `comp:${c.id}:vcc`;
      const gndRef = `comp:${c.id}:gnd`;
      const vccVoltage = getDriveInfo(vccRef, true).voltage;
      const hasVcc = vccVoltage >= 3;
      const hasGnd = isGround(gndRef, true);
      const effectiveVal = hasVcc && hasGnd ? lightLevel : hasVcc ? 1023 : 0;
      const sigVoltage = hasVcc ? (effectiveVal / 1023) * Math.min(5, vccVoltage) : 0;

      potNetDirect.set(directDsu.find(sigRef), { voltage: sigVoltage, rawValue: Math.round(effectiveVal) });
      potNetFull.set(fullDsu.find(sigRef), { voltage: sigVoltage, rawValue: Math.round(effectiveVal) });

      const connectedPins = getConnectedArduinoPins(sigRef, true);
      for (const ap of connectedPins) {
        if (pinInputs[ap]) {
          pinInputs[ap].analog = Math.round(effectiveVal);
          pinInputs[ap].digital = effectiveVal > 512 ? 1 : 0;
        }
      }
      componentStates[c.id] = { ...c.state, lightLevel };
    }
  }

  // Evaluate all other components
  let lcdPowered = false;
  const poweredNets = new Set<string>();
  poweredNets.add(fullDsu.find('arduino:5V'));
  poweredNets.add(fullDsu.find('arduino:3.3V'));
  for (const pin of arduinoPinList) {
    const st = arduino.pins[pin];
    if (st && (st.voltage > 0.2 || (st.activeToneFreq ?? 0) > 0 || st.activeServoAngle !== undefined)) {
      poweredNets.add(fullDsu.find(`arduino:${pin}`));
    }
  }

  // Evaluate L298N Dual H-Bridge drivers first so their OUT1..OUT4 nets can drive DC motors
  const l298nNetVoltages = new Map<string, number>();
  const l298nOutNets = new Set<string>();
  let fallbackChA = 0;
  let fallbackChB = 0;

  for (const c of components) {
    if (c.type !== 'l298n') continue;
    const vccOk = getDriveInfo(`comp:${c.id}:vcc`, true).voltage >= 3;
    const gndOk = isGround(`comp:${c.id}:gnd`, true);
    const powered = vccOk && gndOk;

    const enaV = getDriveInfo(`comp:${c.id}:ena`, true).voltage;
    const in1V = getDriveInfo(`comp:${c.id}:in1`, true).voltage;
    const in2V = getDriveInfo(`comp:${c.id}:in2`, true).voltage;

    const enbV = getDriveInfo(`comp:${c.id}:enb`, true).voltage;
    const in3V = getDriveInfo(`comp:${c.id}:in3`, true).voltage;
    const in4V = getDriveInfo(`comp:${c.id}:in4`, true).voltage;

    let out1V = 0;
    let out2V = 0;
    let chASpeed = 0;
    if (powered) {
      if (in1V > 2.2 && in2V <= 2.2) {
        out1V = enaV;
        chASpeed = enaV / 5;
      } else if (in2V > 2.2 && in1V <= 2.2) {
        out2V = enaV;
        chASpeed = -enaV / 5;
      }
    }

    let out3V = 0;
    let out4V = 0;
    let chBSpeed = 0;
    if (powered) {
      if (in3V > 2.2 && in4V <= 2.2) {
        out3V = enbV;
        chBSpeed = enbV / 5;
      } else if (in4V > 2.2 && in3V <= 2.2) {
        out4V = enbV;
        chBSpeed = -enbV / 5;
      }
    }

    const outPairs: [string, number][] = [
      [`comp:${c.id}:out1`, out1V],
      [`comp:${c.id}:out2`, out2V],
      [`comp:${c.id}:out3`, out3V],
      [`comp:${c.id}:out4`, out4V],
    ];
    for (const [ref, v] of outPairs) {
      const root = fullDsu.find(ref);
      l298nOutNets.add(root);
      l298nNetVoltages.set(root, Math.max(l298nNetVoltages.get(root) ?? 0, v));
      if (v > 0.2) poweredNets.add(root);
    }

    fallbackChA = chASpeed;
    fallbackChB = chBSpeed;

    componentStates[c.id] = {
      ...c.state,
      l298nPowered: powered,
      channelASpeed: chASpeed,
      channelBSpeed: chBSpeed,
    };
  }

  const dcMotorSpeeds: { id: string; speed: number }[] = [];

  for (const c of components) {
    if (c.type === 'potentiometer' || c.type === 'l298n' || c.type === 'ldr') continue;

    // 1. Single-color LEDs
    if (
      c.type === 'led-red' ||
      c.type === 'led-green' ||
      c.type === 'led-blue' ||
      c.type === 'led-yellow'
    ) {
      const anode = `comp:${c.id}:anode`;
      const cathode = `comp:${c.id}:cathode`;

      if (c.state.burnt) {
        componentStates[c.id] = { ...c.state, brightness: 0, voltage: 0, currentMa: 0, burnt: true };
        continue;
      }

      const fullDrive = getDriveInfo(anode, true);
      const fullGnd = isGround(cathode, true);

      // Direct (no-resistor) check for overcurrent burnout!
      const directDrive = getDriveInfo(anode, false);
      const directGnd = isGround(cathode, false);

      // If connected directly to 5V rail without ANY resistor on anode or cathode path -> POP!
      if (directDrive.isHard5V && directGnd) {
        newlyBurntLedIds.push(c.id);
        componentStates[c.id] = { ...c.state, brightness: 0, voltage: 0, currentMa: 0, burnt: true };
        alerts.push({
          id: `burn-${c.id}`,
          severity: 'error',
          title: `POP! ${c.label} Burned Out!`,
          message: 'Direct 5V with no current-limiting resistor blew the LED! Add a 220Ω resistor in series.',
          timestamp: Date.now(),
        });
        continue;
      }

      const brightness = fullGnd && fullDrive.voltage > 1.2 ? Math.min(1, fullDrive.voltage / 5) : 0;
      let voltage = 0;
      let currentMa = 0;
      if (brightness > 0) {
        voltage = fullDrive.voltage;
        const vf = c.type === 'led-blue' ? 3.0 : c.type === 'led-green' ? 2.2 : 2.0;
        // Estimate series resistance from any resistor directly touching anode or cathode net
        let seriesOhms = 0;
        for (const r of resistorList) {
          if (
            directDsu.same(anode, r.pin1) ||
            directDsu.same(anode, r.pin2) ||
            directDsu.same(cathode, r.pin1) ||
            directDsu.same(cathode, r.pin2)
          ) {
            seriesOhms += r.ohms;
          }
        }
        const effectiveOhms = seriesOhms > 0 ? seriesOhms : 220;
        const fullCurrentMa = ((5.0 - vf) / effectiveOhms) * 1000;
        currentMa = Math.max(1, Math.round(brightness * fullCurrentMa));
      }
      componentStates[c.id] = { ...c.state, brightness, voltage, currentMa, burnt: false };
      continue;
    }

    // 2. RGB LED (Common Cathode: r, g, b, gnd)
    if (c.type === 'led-rgb') {
      if (c.state.burnt) {
        componentStates[c.id] = { ...c.state, rgb: { r: 0, g: 0, b: 0 }, voltage: 0, currentMa: 0, burnt: true };
        continue;
      }
      const gndOk = isGround(`comp:${c.id}:gnd`, true);
      const directGnd = isGround(`comp:${c.id}:gnd`, false);
      const rDirect = getDriveInfo(`comp:${c.id}:r`, false);
      const gDirect = getDriveInfo(`comp:${c.id}:g`, false);
      const bDirect = getDriveInfo(`comp:${c.id}:b`, false);

      if (directGnd && (rDirect.isHard5V || gDirect.isHard5V || bDirect.isHard5V)) {
        newlyBurntLedIds.push(c.id);
        componentStates[c.id] = { ...c.state, rgb: { r: 0, g: 0, b: 0 }, voltage: 0, currentMa: 0, burnt: true };
        alerts.push({
          id: `burn-${c.id}`,
          severity: 'error',
          title: `POP! ${c.label} Burned Out!`,
          message: 'Direct 5V on an RGB LED channel without a resistor destroyed the diode!',
          timestamp: Date.now(),
        });
        continue;
      }

      const rV = gndOk ? getDriveInfo(`comp:${c.id}:r`, true).voltage : 0;
      const gV = gndOk ? getDriveInfo(`comp:${c.id}:g`, true).voltage : 0;
      const bV = gndOk ? getDriveInfo(`comp:${c.id}:b`, true).voltage : 0;
      const rNorm = Math.min(1, rV / 5);
      const gNorm = Math.min(1, gV / 5);
      const bNorm = Math.min(1, bV / 5);
      const maxV = Math.max(rV, gV, bV);
      const estMa =
        maxV > 0.1
          ? Math.max(
              1,
              Math.round(
                rNorm * ((5.0 - 2.0) / 220) * 1000 +
                  gNorm * ((5.0 - 2.2) / 220) * 1000 +
                  bNorm * ((5.0 - 3.0) / 220) * 1000
              )
            )
          : 0;
      componentStates[c.id] = {
        ...c.state,
        rgb: {
          r: rNorm,
          g: gNorm,
          b: bNorm,
        },
        voltage: maxV,
        currentMa: estMa,
        burnt: false,
      };
      continue;
    }

    // 3. Servo Motor (SG90)
    if (c.type === 'servo') {
      const vccOk = getDriveInfo(`comp:${c.id}:vcc`, true).voltage >= 3;
      const gndOk = isGround(`comp:${c.id}:gnd`, true);
      const sigDrive = getDriveInfo(`comp:${c.id}:sig`, true);
      const angle =
        vccOk && gndOk && sigDrive.servoAngle !== undefined
          ? Math.max(0, Math.min(180, sigDrive.servoAngle))
          : c.state.servoAngle ?? 0;
      componentStates[c.id] = { ...c.state, servoAngle: angle };
      continue;
    }

    // 4. Piezo Buzzer
    if (c.type === 'buzzer') {
      const posDrive = getDriveInfo(`comp:${c.id}:pos`, true);
      const negGnd = isGround(`comp:${c.id}:neg`, true);
      const freq = negGnd && posDrive.toneFreq > 0 ? posDrive.toneFreq : 0;
      componentStates[c.id] = { ...c.state, buzzerFreq: freq };
      continue;
    }

    // 5. Ultrasonic HC-SR04
    if (c.type === 'ultrasonic') {
      componentStates[c.id] = { ...c.state, distanceCm: c.state.distanceCm ?? 42 };
      continue;
    }

    // 6. 16x2 Character LCD (LCD1602)
    if (c.type === 'lcd1602') {
      const vccOk = getDriveInfo(`comp:${c.id}:vcc`, true).voltage >= 3;
      const gndOk = isGround(`comp:${c.id}:gnd`, true);
      const powered = vccOk && gndOk;
      if (powered) lcdPowered = true;
      componentStates[c.id] = {
        ...c.state,
        lcdPowered: powered,
        lcdLines: powered ? arduino.lcdLines : ['                ', '                '],
      };
      continue;
    }

    // 7. DC Gear Motor (pins: in1, in2)
    if (c.type === 'dc-motor') {
      const in1Ref = `comp:${c.id}:in1`;
      const in2Ref = `comp:${c.id}:in2`;
      const root1 = fullDsu.find(in1Ref);
      const root2 = fullDsu.find(in2Ref);

      const v1 = Math.max(getDriveInfo(in1Ref, true).voltage, l298nNetVoltages.get(root1) ?? 0);
      const v2 = Math.max(getDriveInfo(in2Ref, true).voltage, l298nNetVoltages.get(root2) ?? 0);

      const in1Closed = v1 > 0.15 || isGround(in1Ref, true) || l298nOutNets.has(root1);
      const in2Closed = v2 > 0.15 || isGround(in2Ref, true) || l298nOutNets.has(root2);

      const motorSpeed =
        in1Closed && in2Closed ? Math.max(-1, Math.min(1, (v1 - v2) / 5)) : 0;

      dcMotorSpeeds.push({ id: c.id, speed: motorSpeed });
      componentStates[c.id] = { ...c.state, motorSpeed };
      continue;
    }

    // 8. OLED 128x64 I2C Display (vcc, gnd, sda, scl)
    if (c.type === 'oled128x64') {
      const vccOk = getDriveInfo(`comp:${c.id}:vcc`, true).voltage >= 3;
      const gndOk = isGround(`comp:${c.id}:gnd`, true);
      const powered = vccOk && gndOk;
      componentStates[c.id] = {
        ...c.state,
        oledPowered: powered,
        oledCommands: powered ? arduino.oledCommands ?? [] : [],
        oledVersion: powered ? arduino.oledVersion ?? 0 : -1,
      };
      continue;
    }

    // 9. DHT11 Temperature & Humidity Sensor (vcc, data, gnd)
    if (c.type === 'dht11') {
      componentStates[c.id] = {
        ...c.state,
        temperature: c.state.temperature ?? 24,
        humidity: c.state.humidity ?? 55,
      };
      continue;
    }

    // 10. 7-Segment LED Display (a..g, dp, gnd)
    if (c.type === 'seven-seg') {
      const gndOk = isGround(`comp:${c.id}:gnd`, true);
      const readSeg = (segName: string): number => {
        if (!gndOk) return 0;
        const v = getDriveInfo(`comp:${c.id}:${segName}`, true).voltage;
        return v > 1.2 ? Math.min(1, v / 5) : 0;
      };

      const segments: SevenSegSegments = {
        a: readSeg('a'),
        b: readSeg('b'),
        c: readSeg('c'),
        d: readSeg('d'),
        e: readSeg('e'),
        f: readSeg('f'),
        g: readSeg('g'),
        dp: readSeg('dp'),
      };

      // Also apply displayDigit(num) helper override when GND is connected
      const ov = arduino.sevenSegOverride;
      if (gndOk && ov && ov.digit !== null) {
        const pat = SEVEN_SEG_DIGITS[Math.trunc(ov.digit)];
        if (pat) {
          segments.a = Math.max(segments.a, pat[0]);
          segments.b = Math.max(segments.b, pat[1]);
          segments.c = Math.max(segments.c, pat[2]);
          segments.d = Math.max(segments.d, pat[3]);
          segments.e = Math.max(segments.e, pat[4]);
          segments.f = Math.max(segments.f, pat[5]);
          segments.g = Math.max(segments.g, pat[6]);
        }
        if (ov.dp) {
          segments.dp = Math.max(segments.dp, 1);
        }
      }

      componentStates[c.id] = { ...c.state, segments };
      continue;
    }

    // Resistors, buttons, switches keep their state
    componentStates[c.id] = { ...c.state };
  }

  // Derive rover left/right wheel speeds from DC motors (preferring motor_left/motor_right IDs) or L298N channels
  const leftMotor = dcMotorSpeeds.find((m) => m.id.toLowerCase().includes('left')) ?? dcMotorSpeeds[0];
  const rightMotor = dcMotorSpeeds.find((m) => m.id.toLowerCase().includes('right')) ?? dcMotorSpeeds[1];
  const roverWheelSpeeds = {
    left: leftMotor ? leftMotor.speed : fallbackChA,
    right: rightMotor ? rightMotor.speed : fallbackChB,
  };

  // Determine active wires for animated current pulses
  const activeWireIds = new Set<string>();
  if (arduino.isRunning) {
    for (const w of wires) {
      const rootA = fullDsu.find(w.from);
      if (poweredNets.has(rootA)) {
        activeWireIds.add(w.id);
      }
    }
  }

  // Ultrasonic distance query helper for interpreter
  const getUltrasonicDistance = (trigPin: ArduinoPinId, echoPin: ArduinoPinId): number => {
    for (const c of components) {
      if (c.type !== 'ultrasonic') continue;
      const trigPins = getConnectedArduinoPins(`comp:${c.id}:trig`, true);
      const echoPins = getConnectedArduinoPins(`comp:${c.id}:echo`, true);
      const vccOk = getDriveInfo(`comp:${c.id}:vcc`, true).voltage >= 3;
      const gndOk = isGround(`comp:${c.id}:gnd`, true);
      if (vccOk && gndOk && trigPins.includes(trigPin) && echoPins.includes(echoPin)) {
        return Math.round(c.state.distanceCm ?? 42);
      }
    }
    // Fallback: if any ultrasonic sensor exists & is powered, return its distance
    const anyUs = components.find((c) => c.type === 'ultrasonic');
    if (anyUs) return Math.round(anyUs.state.distanceCm ?? 42);
    return 400;
  };

  // DHT11 temperature & humidity query helper for interpreter
  const getDhtReading = (pin?: ArduinoPinId): { temperature: number; humidity: number } => {
    if (pin) {
      for (const c of components) {
        if (c.type !== 'dht11') continue;
        const dataPins = getConnectedArduinoPins(`comp:${c.id}:data`, true);
        const vccOk = getDriveInfo(`comp:${c.id}:vcc`, true).voltage >= 3;
        const gndOk = isGround(`comp:${c.id}:gnd`, true);
        if (vccOk && gndOk && dataPins.includes(pin)) {
          return {
            temperature: Math.round((c.state.temperature ?? 24) * 10) / 10,
            humidity: Math.round((c.state.humidity ?? 55) * 10) / 10,
          };
        }
      }
    }
    // Fallback: if any powered DHT11 exists, return its reading
    for (const c of components) {
      if (c.type !== 'dht11') continue;
      const vccOk = getDriveInfo(`comp:${c.id}:vcc`, true).voltage >= 3;
      const gndOk = isGround(`comp:${c.id}:gnd`, true);
      if (vccOk && gndOk) {
        return {
          temperature: Math.round((c.state.temperature ?? 24) * 10) / 10,
          humidity: Math.round((c.state.humidity ?? 55) * 10) / 10,
        };
      }
    }
    return { temperature: 0, humidity: 0 };
  };

  // Real-time Virtual Multimeter & Oscilloscope probe measurement
  const normRef = (ref: PinRef): string => getBreadboardStripId(ref) ?? ref;

  interface NodeProbeInfo {
    voltage: number;
    signalKind: 'dc' | 'pwm' | 'tone' | 'analog' | 'servo';
    pwmDuty: number | null;
    pwmValue: number | null;
    frequencyHz: number | null;
    analogValue: number | null;
    hasSource: boolean;
  }

  const inspectNode = (pinRef: PinRef): NodeProbeInfo => {
    const nRef = normRef(pinRef);

    const evaluateFromPins = (pins: ArduinoPinId[]): NodeProbeInfo | null => {
      let best: NodeProbeInfo | null = null;
      const updateBest = (cand: NodeProbeInfo) => {
        if (!best) {
          best = cand;
          return;
        }
        // Prefer active dynamic signals (tone/pwm/servo/analog) over static 0V, or higher voltage
        const rank = (k: NodeProbeInfo['signalKind']) =>
          k === 'tone' ? 4 : k === 'pwm' ? 3 : k === 'servo' ? 2 : k === 'analog' ? 1 : 0;
        if (rank(cand.signalKind) > rank(best.signalKind) || (rank(cand.signalKind) === rank(best.signalKind) && cand.voltage > best.voltage)) {
          best = cand;
        }
      };

      for (const p of pins) {
        if (p === 'VIN') {
          updateBest({ voltage: 9, signalKind: 'dc', pwmDuty: null, pwmValue: null, frequencyHz: null, analogValue: null, hasSource: true });
          continue;
        }
        if (p === '5V') {
          updateBest({ voltage: 5, signalKind: 'dc', pwmDuty: null, pwmValue: null, frequencyHz: null, analogValue: null, hasSource: true });
          continue;
        }
        if (p === '3.3V') {
          updateBest({ voltage: 3.3, signalKind: 'dc', pwmDuty: null, pwmValue: null, frequencyHz: null, analogValue: null, hasSource: true });
          continue;
        }
        if (p === 'GND1' || p === 'GND2') {
          updateBest({ voltage: 0, signalKind: 'dc', pwmDuty: null, pwmValue: null, frequencyHz: null, analogValue: null, hasSource: true });
          continue;
        }

        const st = arduino.pins[p];
        if (!st) continue;

        if (st.activeToneFreq && st.activeToneFreq > 0) {
          updateBest({
            voltage: 2.5,
            signalKind: 'tone',
            pwmDuty: 0.5,
            pwmValue: 128,
            frequencyHz: st.activeToneFreq,
            analogValue: null,
            hasSource: true,
          });
          continue;
        }

        if (st.pwmValue !== null) {
          const duty = Math.max(0, Math.min(1, st.pwmValue / 255));
          const freq = p === 'D5' || p === 'D6' ? 980 : 490;
          updateBest({
            voltage: duty * 5,
            signalKind: 'pwm',
            pwmDuty: duty,
            pwmValue: st.pwmValue,
            frequencyHz: freq,
            analogValue: null,
            hasSource: true,
          });
          continue;
        }

        if (st.activeServoAngle !== undefined) {
          const pulseMs = 1 + Math.max(0, Math.min(180, st.activeServoAngle)) / 180;
          const duty = pulseMs / 20;
          updateBest({
            voltage: duty * 5,
            signalKind: 'servo',
            pwmDuty: duty,
            pwmValue: Math.round(duty * 255),
            frequencyHz: 50,
            analogValue: null,
            hasSource: true,
          });
          continue;
        }

        if (st.mode === 'OUTPUT') {
          updateBest({
            voltage: st.digitalValue ? 5 : 0,
            signalKind: 'dc',
            pwmDuty: null,
            pwmValue: null,
            frequencyHz: null,
            analogValue: null,
            hasSource: true,
          });
          continue;
        }

        if (st.mode === 'INPUT_PULLUP') {
          const pulledLow = isGround(`arduino:${p}`, true);
          updateBest({
            voltage: pulledLow ? 0 : 5,
            signalKind: 'dc',
            pwmDuty: null,
            pwmValue: null,
            frequencyHz: null,
            analogValue: null,
            hasSource: true,
          });
          continue;
        }

        if (p.startsWith('A')) {
          const raw = pinInputs[p]?.analog ?? st.analogValue ?? 0;
          updateBest({
            voltage: (raw / 1023) * 5,
            signalKind: 'analog',
            pwmDuty: null,
            pwmValue: null,
            frequencyHz: null,
            analogValue: raw,
            hasSource: true,
          });
        }
      }

      return best;
    };

    // 1. Check potentiometer wiper directly connected to this node
    const directPot = potNetDirect.get(directDsu.find(nRef));
    if (directPot) {
      return {
        voltage: directPot.voltage,
        signalKind: 'analog',
        pwmDuty: null,
        pwmValue: null,
        frequencyHz: null,
        analogValue: directPot.rawValue,
        hasSource: true,
      };
    }

    // 2. Check directly connected Arduino pins (no resistor in between)
    const directPins = directNetToArduino.get(directDsu.find(nRef)) ?? [];
    const directEval = evaluateFromPins(directPins);
    if (directEval) return directEval;

    // 3. Fallback: potentiometer or Arduino pins through a series resistor
    const fullPot = potNetFull.get(fullDsu.find(nRef));
    if (fullPot) {
      return {
        voltage: fullPot.voltage,
        signalKind: 'analog',
        pwmDuty: null,
        pwmValue: null,
        frequencyHz: null,
        analogValue: fullPot.rawValue,
        hasSource: true,
      };
    }

    const fullPins = fullNetToArduino.get(fullDsu.find(nRef)) ?? [];
    const fullEval = evaluateFromPins(fullPins);
    if (fullEval) return fullEval;

    return {
      voltage: 0,
      signalKind: 'dc',
      pwmDuty: null,
      pwmValue: null,
      frequencyHz: null,
      analogValue: null,
      hasSource: false,
    };
  };

  const measureProbes = (redPin: PinRef, blackPin: PinRef): MultimeterReading => {
    const nRed = normRef(redPin);
    const nBlack = normRef(blackPin);
    const continuity = directDsu.same(nRed, nBlack);

    const redInfo = inspectNode(redPin);
    const blackInfo = inspectNode(blackPin);

    if (continuity) {
      return {
        voltageDiff: 0,
        redVoltage: redInfo.voltage,
        blackVoltage: blackInfo.voltage,
        continuity: true,
        resistanceOhms: 0,
        signalKind: 'continuity',
        pwmDuty: null,
        pwmValue: null,
        frequencyHz: null,
        analogValue: null,
        polarity: 1,
      };
    }

    // Check if probes bridge one or more resistors directly
    let invResistanceSum = 0;
    for (const r of resistorList) {
      const rp1 = normRef(r.pin1);
      const rp2 = normRef(r.pin2);
      const spansResistor =
        (directDsu.same(nRed, rp1) && directDsu.same(nBlack, rp2)) ||
        (directDsu.same(nRed, rp2) && directDsu.same(nBlack, rp1));
      if (spansResistor) {
        invResistanceSum += 1 / r.ohms;
      }
    }
    const resistanceOhms = invResistanceSum > 0 ? Math.round(1 / invResistanceSum) : null;

    const voltageDiff = redInfo.voltage - blackInfo.voltage;

    // Determine primary waveform & polarity
    const isDynamic = (k: NodeProbeInfo['signalKind']) => k !== 'dc';
    let primary = redInfo;
    let polarity: 1 | -1 = voltageDiff >= 0 ? 1 : -1;

    if (isDynamic(redInfo.signalKind)) {
      primary = redInfo;
      polarity = 1;
    } else if (isDynamic(blackInfo.signalKind)) {
      primary = blackInfo;
      polarity = -1;
    }

    return {
      voltageDiff,
      redVoltage: redInfo.voltage,
      blackVoltage: blackInfo.voltage,
      continuity: false,
      resistanceOhms,
      signalKind: primary.signalKind,
      pwmDuty: primary.pwmDuty,
      pwmValue: primary.pwmValue,
      frequencyHz: primary.frequencyHz,
      analogValue: primary.analogValue,
      polarity,
    };
  };

  return {
    componentStates,
    newlyBurntLedIds,
    activeWireIds,
    alerts,
    pinInputs,
    getUltrasonicDistance,
    getDhtReading,
    lcdPowered,
    measureProbes,
    roverWheelSpeeds,
  };
}

/** Auto-color picker for jumper wires based on pin type */
export function getAutoWireColor(from: PinRef, to: PinRef, index: number): string {
  const combined = `${from} ${to}`.toUpperCase();
  if (combined.includes('5V') || combined.includes('VIN') || combined.includes('VCC') || combined.includes('POS')) {
    return '#ef4444'; // Red for 5V / VCC
  }
  if (combined.includes('3.3V')) {
    return '#f97316'; // Orange for 3.3V
  }
  if (combined.includes('GND') || combined.includes('NEG') || combined.includes('CATHODE')) {
    return '#1e293b'; // Charcoal Black for GND
  }
  const palette = ['#06b6d4', '#facc15', '#22c55e', '#a855f7', '#f97316', '#38bdf8', '#ec4899'];
  return palette[index % palette.length];
}
