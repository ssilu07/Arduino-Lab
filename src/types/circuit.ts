export type PinMode = 'INPUT' | 'OUTPUT' | 'INPUT_PULLUP';

export type ArduinoPinId =
  | 'D0' | 'D1' | 'D2' | 'D3' | 'D4' | 'D5' | 'D6' | 'D7'
  | 'D8' | 'D9' | 'D10' | 'D11' | 'D12' | 'D13'
  | 'A0' | 'A1' | 'A2' | 'A3' | 'A4' | 'A5'
  | '5V' | '3.3V' | 'GND1' | 'GND2' | 'VIN';

export const PWM_PINS = new Set<string>(['D3', 'D5', 'D6', 'D9', 'D10', 'D11']);

export type ComponentType =
  | 'led-red'
  | 'led-green'
  | 'led-blue'
  | 'led-yellow'
  | 'led-rgb'
  | 'resistor-220'
  | 'resistor-1k'
  | 'resistor-10k'
  | 'button'
  | 'switch'
  | 'potentiometer'
  | 'servo'
  | 'ultrasonic'
  | 'buzzer'
  | 'lcd1602'
  | 'dc-motor'
  | 'l298n'
  | 'oled128x64'
  | 'dht11'
  | 'ldr'
  | 'seven-seg';

export type OledDrawCommand =
  | { op: 'text'; x: number; y: number; text: string }
  | { op: 'rect'; x: number; y: number; w: number; h: number }
  | { op: 'circle'; x: number; y: number; r: number }
  | { op: 'line'; x1: number; y1: number; x2: number; y2: number };

export interface SevenSegSegments {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
  g: number;
  dp: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface CircuitComponent {
  id: string;
  type: ComponentType;
  label: string;
  position: Vec3;
  rotationY?: number;
  /** Interactive runtime values */
  state: {
    /** 0..1 brightness for single LEDs */
    brightness?: number;
    /** 0..1 RGB channels for RGB LED */
    rgb?: { r: number; g: number; b: number };
    /** Live driving voltage in Volts (for LED telemetry badge) */
    voltage?: number;
    /** Estimated current in mA (for LED telemetry badge) */
    currentMa?: number;
    /** Burnt out due to overcurrent (no resistor) */
    burnt?: boolean;
    /** Button pressed or switch ON */
    pressed?: boolean;
    /** Potentiometer value 0..1023 */
    potValue?: number;
    /** Servo target angle 0..180 */
    servoAngle?: number;
    /** Ultrasonic obstacle distance in cm (2..400) */
    distanceCm?: number;
    /** Buzzer active frequency in Hz (0 = silent) */
    buzzerFreq?: number;
    /** 16x2 LCD lines */
    lcdLines?: [string, string];
    /** LCD backlight powered */
    lcdPowered?: boolean;
    /** DC Gear Motor normalized speed (-1..1: >0 CW, <0 CCW) */
    motorSpeed?: number;
    /** L298N Dual H-Bridge power & channel speeds */
    l298nPowered?: boolean;
    channelASpeed?: number;
    channelBSpeed?: number;
    /** OLED 128x64 powered */
    oledPowered?: boolean;
    /** OLED 128x64 committed draw commands */
    oledCommands?: OledDrawCommand[];
    /** OLED 128x64 buffer version for dirty-checking CanvasTexture */
    oledVersion?: number;
    /** DHT11 temperature in °C (0..50) */
    temperature?: number;
    /** DHT11 relative humidity in % (20..90) */
    humidity?: number;
    /** LDR photoresistor light intensity (0..1023) */
    lightLevel?: number;
    /** 7-Segment LED individual segment brightness (0..1) */
    segments?: SevenSegSegments;
  };
}

/**
 * Pin reference format:
 * - Arduino board pins: `arduino:D13`, `arduino:5V`, `arduino:GND1`, `arduino:A0`
 * - Breadboard holes: `bb:col-row` (e.g. `bb:12-e`), or power rails `bb:rail-top-pos-5`
 * - Component pins: `comp:<compId>:<pinName>` (e.g. `comp:led1:anode`, `comp:servo1:sig`)
 */
export type PinRef = string;

export interface JumperWire {
  id: string;
  from: PinRef;
  to: PinRef;
  color: string;
}

export interface PinElectricalState {
  pin: ArduinoPinId;
  mode: PinMode;
  digitalValue: 0 | 1;
  pwmValue: number | null; // 0..255 if PWM active
  analogValue: number; // 0..1023
  voltage: number; // 0..5V
  activeServoAngle?: number;
  activeToneFreq?: number;
}

export interface CircuitAlert {
  id: string;
  severity: 'info' | 'warning' | 'error' | 'success';
  title: string;
  message: string;
  timestamp: number;
}

export interface SerialEntry {
  id: string;
  timestamp: string;
  text: string;
  isInput?: boolean;
}

// ─── Visual Block Coding AST ────────────────────────────────────────────────

export type BlockKind =
  | 'pinMode'
  | 'digitalWrite'
  | 'analogWrite'
  | 'delay'
  | 'servoAttach'
  | 'servoWrite'
  | 'tone'
  | 'noTone'
  | 'lcdClear'
  | 'lcdCursor'
  | 'lcdPrint'
  | 'serialBegin'
  | 'serialPrint'
  | 'readUltrasonic'
  | 'readAnalog'
  | 'readDigital'
  | 'ifBlock'
  | 'forLoop'
  | 'mapVar'
  | 'setVar'
  | 'comment';

export interface CodeBlock {
  id: string;
  section: 'setup' | 'loop';
  kind: BlockKind;
  params: Record<string, string | number>;
  /** Nested blocks for `ifBlock` */
  thenBlocks?: CodeBlock[];
  elseBlocks?: CodeBlock[];
  /** Nested blocks for `forLoop` */
  bodyBlocks?: CodeBlock[];
}

export interface SyntaxErrorInfo {
  line: number;
  message: string;
}

export interface ProjectLearnGuide {
  howItWorks: string;
  keyConcepts: { term: string; explanation: string }[];
  wiringTable: { from: string; to: string; purpose: string }[];
}

export interface RoboticsProject {
  id: string;
  title: string;
  subtitle: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced' | 'Sandbox';
  isSandbox?: boolean;
  description: string;
  challengeGoal: string;
  challengeChecks: {
    requiredTypes: ComponentType[];
    minWires: number;
    codeMustContain?: string[];
  };
  learnGuide?: ProjectLearnGuide;
  components: CircuitComponent[];
  wires: JumperWire[];
  blocks: CodeBlock[];
  code: string;
  /** Auto-launch 3D Rover Arena mode when this project is loaded */
  launchRoverArena?: boolean;
}

export type DrawerTab = 'components' | 'code' | 'serial' | 'pinout' | 'learn';

export interface ProbeTarget {
  ref: PinRef;
  label: string;
}

export interface MultimeterReading {
  /** Differential DC voltage: V(red) - V(black) */
  voltageDiff: number;
  /** Voltage at Red (+) probe */
  redVoltage: number;
  /** Voltage at Black (-) probe */
  blackVoltage: number;
  /** True if both probes share the same conductive net (directDsu.same) */
  continuity: boolean;
  /** Exact resistance in Ohms if measuring across a resistor, else null */
  resistanceOhms: number | null;
  /** Primary waveform classification for the oscilloscope */
  signalKind: 'dc' | 'pwm' | 'tone' | 'analog' | 'servo' | 'continuity';
  /** PWM duty cycle 0..1 when signalKind is 'pwm' or 'servo' */
  pwmDuty: number | null;
  /** Raw Arduino analogWrite value 0..255 */
  pwmValue: number | null;
  /** Signal frequency in Hz (e.g. 490/980 for PWM, actual freq for tone()) */
  frequencyHz: number | null;
  /** Raw 0..1023 analog reading if probing an analog/potentiometer node */
  analogValue: number | null;
  /** Polarity of differential signal (+1 or -1) */
  polarity: 1 | -1;
}
