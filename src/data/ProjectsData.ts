/**
 * ProjectsData.ts
 * 5 Complete Pre-Built & Guided Robotics Projects for ArduinoLab 3D.
 * Each project includes 100% functional 3D layout, jumper wiring, Visual Blocks,
 * Arduino C++ code, and Challenge Mode verification criteria.
 */

import { RoboticsProject } from '../types/circuit';

export const SANDBOX_PROJECT: RoboticsProject = {
  id: 'free-sandbox',
  title: 'Blank Sandbox',
  subtitle: 'Empty Breadboard · Free Build',
  difficulty: 'Sandbox',
  isSandbox: true,
  description:
    'Start with a clean Arduino Uno & Breadboard — spawn any 3D part, wire circuits from scratch, and experiment freely.',
  challengeGoal: '',
  challengeChecks: {
    requiredTypes: [],
    minWires: 0,
  },
  learnGuide: {
    howItWorks:
      'Blank Sandbox gives you an empty Arduino Uno R3 and breadboard so you can prototype any circuit from scratch. Spawn components from the 3D Parts tray, drag them anywhere on the board, and wire pins together by tapping Pin A → Pin B.',
    keyConcepts: [
      {
        term: 'Breadboard Power Rails (+ / -)',
        explanation:
          'Connect Arduino 5V to the red (+) rail and GND to the blue (-) rail to easily share power and ground across multiple components.',
      },
      {
        term: 'Tap Pin A → Pin B to Wire',
        explanation:
          'Tap any Arduino pin, breadboard hole, or component pin to start a jumper wire, then tap a second pin to snap it into place. Tap any wire to cut it.',
      },
      {
        term: 'Safe LED + 220Ω Resistor',
        explanation:
          'Always place a 220Ω resistor in series between a digital pin (5V) and an LED anode (+), then connect the cathode (-) to GND so the LED never burns out.',
      },
    ],
    wiringTable: [
      { from: '5V', to: 'Breadboard Red (+) Rail', purpose: 'Distributes 5V power across the breadboard' },
      { from: 'GND', to: 'Breadboard Blue (-) Rail', purpose: 'Shared ground return for all components' },
      { from: 'D13', to: 'Built-in LED (or 220Ω → LED)', purpose: 'Blinks automatically with the starter sketch' },
      { from: 'A0–A5', to: 'Potentiometer / LDR / OLED', purpose: 'Analog sensor inputs & I2C (A4 SDA, A5 SCL)' },
    ],
  },
  components: [],
  wires: [],
  blocks: [
    { id: 'sb_b1', section: 'setup', kind: 'serialBegin', params: { baud: 9600 } },
    { id: 'sb_b2', section: 'setup', kind: 'pinMode', params: { pin: 13, mode: 'OUTPUT' } },
    { id: 'sb_b3', section: 'loop', kind: 'digitalWrite', params: { pin: 13, value: 'HIGH' } },
    { id: 'sb_b4', section: 'loop', kind: 'delay', params: { ms: 500 } },
    { id: 'sb_b5', section: 'loop', kind: 'digitalWrite', params: { pin: 13, value: 'LOW' } },
    { id: 'sb_b6', section: 'loop', kind: 'delay', params: { ms: 500 } },
  ],
  code: `// Blank Sandbox — Free Build Mode
// 1. Open the "Parts" tray below to spawn 3D LEDs, sensors, servos & displays.
// 2. Tap Pin A -> Pin B in 3D to snap jumper wires (use 220Ω resistors with LEDs!).
// 3. Edit this sketch or switch to Visual Blocks, then press RUN!

void setup() {
  Serial.begin(9600);
  pinMode(13, OUTPUT); // Built-in Arduino Uno LED (D13)
  Serial.println("Blank Sandbox Ready! Blinking D13...");
}

void loop() {
  digitalWrite(13, HIGH);
  delay(500);
  digitalWrite(13, LOW);
  delay(500);
}`,
};

export const ROBOTICS_PROJECTS: RoboticsProject[] = [
  // ─── PROJECT 1: SMART TRAFFIC LIGHT ───────────────────────────────────────
  {
    id: 'smart-traffic-light',
    title: 'Smart Traffic Light',
    subtitle: '3 LEDs + 220Ω Resistors',
    difficulty: 'Beginner',
    description:
      'Classic embedded state machine: Red, Yellow, and Green LEDs protected by 220Ω current-limiting resistors cycling with realistic intersection timing.',
    challengeGoal:
      'Place Red, Yellow & Green LEDs with 220Ω resistors, wire them to D11, D10, D9 and GND, and cycle them in C++ or Blocks.',
    challengeChecks: {
      requiredTypes: ['led-red', 'led-yellow', 'led-green', 'resistor-220'],
      minWires: 6,
      codeMustContain: ['digitalWrite', 'delay'],
    },
    learnGuide: {
      howItWorks:
        'Each LED is wired in series with a 220Ω resistor between an Arduino Digital Output pin (D9, D10, D11) and Ground (GND). The resistor limits current to ~15mA so the LEDs glow brightly without burning out.',
      keyConcepts: [
        { term: 'pinMode(pin, OUTPUT)', explanation: 'Configures the Arduino pin to supply 5V (HIGH) or 0V (LOW).' },
        { term: 'digitalWrite(pin, HIGH/LOW)', explanation: 'Turns the connected LED ON (5V) or OFF (0V).' },
        { term: 'delay(ms)', explanation: 'Pauses execution for a set number of milliseconds (1000 ms = 1 second).' },
      ],
      wiringTable: [
        { from: 'D11', to: '220Ω → Red LED (+)', purpose: 'Controls Red STOP light' },
        { from: 'D10', to: '220Ω → Yellow LED (+)', purpose: 'Controls Yellow CAUTION light' },
        { from: 'D9', to: '220Ω → Green LED (+)', purpose: 'Controls Green GO light' },
        { from: 'GND', to: 'All LED Cathodes (-)', purpose: 'Completes the circuit return path' },
      ],
    },
    components: [
      {
        id: 'led_red',
        type: 'led-red',
        label: 'Red LED',
        position: { x: -2.2, y: 0, z: -2.6 },
        state: { brightness: 0, burnt: false },
      },
      {
        id: 'led_yel',
        type: 'led-yellow',
        label: 'Yellow LED',
        position: { x: 0.0, y: 0, z: -2.6 },
        state: { brightness: 0, burnt: false },
      },
      {
        id: 'led_grn',
        type: 'led-green',
        label: 'Green LED',
        position: { x: 2.2, y: 0, z: -2.6 },
        state: { brightness: 0, burnt: false },
      },
      {
        id: 'res_r',
        type: 'resistor-220',
        label: 'R1 220Ω',
        position: { x: -2.2, y: 0, z: -1.4 },
        state: {},
      },
      {
        id: 'res_y',
        type: 'resistor-220',
        label: 'R2 220Ω',
        position: { x: 0.0, y: 0, z: -1.4 },
        state: {},
      },
      {
        id: 'res_g',
        type: 'resistor-220',
        label: 'R3 220Ω',
        position: { x: 2.2, y: 0, z: -1.4 },
        state: {},
      },
    ],
    wires: [
      { id: 'w1', from: 'arduino:D11', to: 'comp:res_r:p1', color: '#ef4444' },
      { id: 'w2', from: 'comp:res_r:p2', to: 'comp:led_red:anode', color: '#ef4444' },
      { id: 'w3', from: 'comp:led_red:cathode', to: 'bb:rail-top-neg-3', color: '#1e293b' },

      { id: 'w4', from: 'arduino:D10', to: 'comp:res_y:p1', color: '#facc15' },
      { id: 'w5', from: 'comp:res_y:p2', to: 'comp:led_yel:anode', color: '#facc15' },
      { id: 'w6', from: 'comp:led_yel:cathode', to: 'bb:rail-top-neg-6', color: '#1e293b' },

      { id: 'w7', from: 'arduino:D9', to: 'comp:res_g:p1', color: '#22c55e' },
      { id: 'w8', from: 'comp:res_g:p2', to: 'comp:led_grn:anode', color: '#22c55e' },
      { id: 'w9', from: 'comp:led_grn:cathode', to: 'bb:rail-top-neg-9', color: '#1e293b' },

      { id: 'w10', from: 'arduino:GND1', to: 'bb:rail-top-neg-1', color: '#1e293b' },
    ],
    blocks: [
      { id: 'b1', section: 'setup', kind: 'serialBegin', params: { baud: 9600 } },
      { id: 'b2', section: 'setup', kind: 'pinMode', params: { pin: 11, mode: 'OUTPUT' } },
      { id: 'b3', section: 'setup', kind: 'pinMode', params: { pin: 10, mode: 'OUTPUT' } },
      { id: 'b4', section: 'setup', kind: 'pinMode', params: { pin: 9, mode: 'OUTPUT' } },
      { id: 'b5', section: 'loop', kind: 'serialPrint', params: { text: 'GREEN - GO' } },
      { id: 'b6', section: 'loop', kind: 'digitalWrite', params: { pin: 9, value: 'HIGH' } },
      { id: 'b7', section: 'loop', kind: 'digitalWrite', params: { pin: 10, value: 'LOW' } },
      { id: 'b8', section: 'loop', kind: 'digitalWrite', params: { pin: 11, value: 'LOW' } },
      { id: 'b9', section: 'loop', kind: 'delay', params: { ms: 2500 } },
      { id: 'b10', section: 'loop', kind: 'serialPrint', params: { text: 'YELLOW - CAUTION' } },
      { id: 'b11', section: 'loop', kind: 'digitalWrite', params: { pin: 9, value: 'LOW' } },
      { id: 'b12', section: 'loop', kind: 'digitalWrite', params: { pin: 10, value: 'HIGH' } },
      { id: 'b13', section: 'loop', kind: 'delay', params: { ms: 1000 } },
      { id: 'b14', section: 'loop', kind: 'serialPrint', params: { text: 'RED - STOP' } },
      { id: 'b15', section: 'loop', kind: 'digitalWrite', params: { pin: 10, value: 'LOW' } },
      { id: 'b16', section: 'loop', kind: 'digitalWrite', params: { pin: 11, value: 'HIGH' } },
      { id: 'b17', section: 'loop', kind: 'delay', params: { ms: 2500 } },
    ],
    code: `// Project 1: Smart Traffic Light
// Red = D11, Yellow = D10, Green = D9 (each with 220Ω resistor)

void setup() {
  Serial.begin(9600);
  pinMode(11, OUTPUT);
  pinMode(10, OUTPUT);
  pinMode(9, OUTPUT);
  Serial.println("Smart Traffic Light Ready!");
}

void loop() {
  // GREEN - GO
  Serial.println("SIGNAL: GREEN (GO)");
  digitalWrite(9, HIGH);
  digitalWrite(10, LOW);
  digitalWrite(11, LOW);
  delay(2500);

  // YELLOW - CAUTION
  Serial.println("SIGNAL: YELLOW (CAUTION)");
  digitalWrite(9, LOW);
  digitalWrite(10, HIGH);
  delay(1000);

  // RED - STOP
  Serial.println("SIGNAL: RED (STOP)");
  digitalWrite(10, LOW);
  digitalWrite(11, HIGH);
  delay(2500);
}`,
  },

  // ─── PROJECT 2: ULTRASONIC PARKING RADAR ──────────────────────────────────
  {
    id: 'ultrasonic-parking-radar',
    title: 'Ultrasonic Parking Radar',
    subtitle: 'HC-SR04 + Buzzer + Red LED + 16x2 LCD',
    difficulty: 'Intermediate',
    description:
      'Drag the orange 3D obstacle cube closer to the HC-SR04 ultrasonic sensor! The 16x2 LCD shows live distance in cm while the piezo buzzer beeps faster as you approach.',
    challengeGoal:
      'Wire an HC-SR04 sensor, Piezo Buzzer, Red LED, and 16x2 LCD so approaching within 30 cm triggers faster warning beeps and live LCD telemetry.',
    challengeChecks: {
      requiredTypes: ['ultrasonic', 'buzzer', 'led-red', 'lcd1602'],
      minWires: 8,
      codeMustContain: ['readUltrasonic', 'tone', 'lcd.print'],
    },
    learnGuide: {
      howItWorks:
        'The HC-SR04 sends out ultrasonic sound pulses and measures how long the echo takes to bounce back from the 3D obstacle cube. The Arduino converts that distance into cm, updates the 16x2 LCD, and uses map() to speed up buzzer beeps as you get closer!',
      keyConcepts: [
        { term: 'readUltrasonic(trig, echo)', explanation: 'Returns live distance in centimeters (2–400 cm) from the 3D obstacle.' },
        { term: 'map(val, inMin, inMax, outMin, outMax)', explanation: 'Scales distance into a higher buzzer frequency & shorter delay.' },
        { term: 'lcd.setCursor(col, row)', explanation: 'Positions the cursor on the 16×2 LCD before printing text.' },
      ],
      wiringTable: [
        { from: '5V / GND', to: 'HC-SR04, LCD VCC/GND', purpose: 'Powers the sensor and LCD backlight' },
        { from: 'D7 / D6', to: 'HC-SR04 TRIG / ECHO', purpose: 'Triggers sonar & reads echo time' },
        { from: 'D8', to: 'Piezo Buzzer (+)', purpose: 'Generates warning beep tones' },
        { from: 'D11', to: '220Ω → Warning LED (+)', purpose: 'Flashes red alert LED' },
      ],
    },
    components: [
      {
        id: 'us1',
        type: 'ultrasonic',
        label: 'HC-SR04',
        position: { x: -3.2, y: 0, z: -2.6 },
        state: { distanceCm: 28 },
      },
      {
        id: 'lcd1',
        type: 'lcd1602',
        label: 'LCD 16x2',
        position: { x: 1.5, y: 0, z: -2.8 },
        state: { lcdPowered: false, lcdLines: ['                ', '                '] },
      },
      {
        id: 'buz1',
        type: 'buzzer',
        label: 'Piezo Buzzer',
        position: { x: 5.2, y: 0, z: -2.4 },
        state: { buzzerFreq: 0 },
      },
      {
        id: 'led_warn',
        type: 'led-red',
        label: 'Warning LED',
        position: { x: -0.6, y: 0, z: -1.6 },
        state: { brightness: 0, burnt: false },
      },
      {
        id: 'res_warn',
        type: 'resistor-220',
        label: 'R1 220Ω',
        position: { x: -0.6, y: 0, z: -0.6 },
        state: {},
      },
    ],
    wires: [
      // Power rails on breadboard
      { id: 'p_5v', from: 'arduino:5V', to: 'bb:rail-top-pos-1', color: '#ef4444' },
      { id: 'p_gnd', from: 'arduino:GND1', to: 'bb:rail-top-neg-1', color: '#1e293b' },
      // HC-SR04
      { id: 'us_vcc', from: 'comp:us1:vcc', to: 'bb:rail-top-pos-3', color: '#ef4444' },
      { id: 'us_gnd', from: 'comp:us1:gnd', to: 'bb:rail-top-neg-3', color: '#1e293b' },
      { id: 'us_trig', from: 'arduino:D7', to: 'comp:us1:trig', color: '#06b6d4' },
      { id: 'us_echo', from: 'arduino:D6', to: 'comp:us1:echo', color: '#facc15' },
      // LCD1602
      { id: 'lcd_vcc', from: 'comp:lcd1:vcc', to: 'bb:rail-top-pos-7', color: '#ef4444' },
      { id: 'lcd_gnd', from: 'comp:lcd1:gnd', to: 'bb:rail-top-neg-7', color: '#1e293b' },
      // Buzzer
      { id: 'buz_pos', from: 'arduino:D8', to: 'comp:buz1:pos', color: '#a855f7' },
      { id: 'buz_neg', from: 'comp:buz1:neg', to: 'bb:rail-top-neg-11', color: '#1e293b' },
      // Warning LED + Resistor
      { id: 'led_sig', from: 'arduino:D11', to: 'comp:res_warn:p1', color: '#ef4444' },
      { id: 'led_an', from: 'comp:res_warn:p2', to: 'comp:led_warn:anode', color: '#ef4444' },
      { id: 'led_ca', from: 'comp:led_warn:cathode', to: 'bb:rail-top-neg-5', color: '#1e293b' },
    ],
    blocks: [
      { id: 'b1', section: 'setup', kind: 'serialBegin', params: { baud: 9600 } },
      { id: 'b2', section: 'setup', kind: 'pinMode', params: { pin: 11, mode: 'OUTPUT' } },
      { id: 'b3', section: 'loop', kind: 'readUltrasonic', params: { varName: 'dist', trig: 7, echo: 6 } },
      { id: 'b4', section: 'loop', kind: 'lcdClear', params: {} },
      { id: 'b5', section: 'loop', kind: 'lcdCursor', params: { col: 0, row: 0 } },
      { id: 'b6', section: 'loop', kind: 'lcdPrint', params: { text: 'PARKING RADAR' } },
      { id: 'b7', section: 'loop', kind: 'lcdCursor', params: { col: 0, row: 1 } },
      { id: 'b8', section: 'loop', kind: 'lcdPrint', params: { text: '="Dist: " + dist + " cm"' } },
      {
        id: 'b9',
        section: 'loop',
        kind: 'ifBlock',
        params: { condition: 'dist < 30' },
        thenBlocks: [
          { id: 'b9a', section: 'loop', kind: 'digitalWrite', params: { pin: 11, value: 'HIGH' } },
          { id: 'b9b', section: 'loop', kind: 'tone', params: { pin: 8, freq: 1400 } },
          { id: 'b9c', section: 'loop', kind: 'delay', params: { ms: 90 } },
          { id: 'b9d', section: 'loop', kind: 'noTone', params: { pin: 8 } },
        ],
        elseBlocks: [
          { id: 'b9e', section: 'loop', kind: 'digitalWrite', params: { pin: 11, value: 'LOW' } },
          { id: 'b9f', section: 'loop', kind: 'noTone', params: { pin: 8 } },
        ],
      },
      { id: 'b10', section: 'loop', kind: 'delay', params: { ms: 160 } },
    ],
    code: `// Project 2: Ultrasonic Parking Radar
// Drag the orange 3D Obstacle Cube closer/farther to test!
#include <LiquidCrystal.h>
LiquidCrystal lcd(12, 11, 5, 4, 3, 2);

void setup() {
  Serial.begin(9600);
  pinMode(11, OUTPUT);
  lcd.begin(16, 2);
  lcd.print("PARKING RADAR");
  Serial.println("Parking Radar Active!");
}

void loop() {
  int dist = readUltrasonic(7, 6);

  lcd.clear();
  lcd.setCursor(0, 0);
  if (dist < 15) {
    lcd.print("!! STOP NOW !!");
  } else if (dist < 40) {
    lcd.print("CAUTION: CLOSE");
  } else {
    lcd.print("PARKING RADAR");
  }
  lcd.setCursor(0, 1);
  lcd.print("Dist: " + String(dist) + " cm");
  Serial.println("Dist: " + String(dist) + " cm");

  if (dist < 45) {
    digitalWrite(11, HIGH);
    int freq = map(dist, 2, 45, 2200, 700);
    tone(8, freq);
    delay(70);
    noTone(8);
    digitalWrite(11, LOW);
    int pauseMs = map(dist, 2, 45, 40, 380);
    delay(pauseMs);
  } else {
    noTone(8);
    digitalWrite(11, LOW);
    delay(180);
  }
}`,
  },

  // ─── PROJECT 3: AUTOMATED BARRIER GATE (SERVO BOT) ────────────────────────
  {
    id: 'automated-barrier-gate',
    title: 'Automated Barrier Gate',
    subtitle: 'HC-SR04 + SG90 Servo Motor',
    difficulty: 'Intermediate',
    description:
      'Smart parking gate bot: drag the 3D obstacle cube within 20 cm of the HC-SR04 sensor to automatically lift the SG90 Servo barrier arm to 90° and hold open for 3 seconds.',
    challengeGoal:
      'Connect an Ultrasonic sensor and SG90 Servo motor so approaching within 20 cm lifts the gate arm to 90° and closes it back to 0°.',
    challengeChecks: {
      requiredTypes: ['ultrasonic', 'servo'],
      minWires: 7,
      codeMustContain: ['readUltrasonic', 'servo.write'],
    },
    learnGuide: {
      howItWorks:
        'When a vehicle (the 3D obstacle cube) comes closer than 20 cm, the Arduino commands the SG90 Servo motor to rotate its arm to 90° and lights the green LED. After 3 seconds, it lowers the gate back to 0°.',
      keyConcepts: [
        { term: 'servo.attach(9)', explanation: 'Links the Servo object to PWM control pin D9.' },
        { term: 'servo.write(angle)', explanation: 'Rotates the servo horn smoothly to any angle from 0° to 180°.' },
        { term: 'if (dist < 20)', explanation: 'Decision logic that triggers the gate only when an object is close.' },
      ],
      wiringTable: [
        { from: 'D7 / D6', to: 'HC-SR04 TRIG / ECHO', purpose: 'Measures approaching vehicle distance' },
        { from: 'D9', to: 'Servo SIG', purpose: 'Sends PWM angle pulses to SG90' },
        { from: 'D12', to: '220Ω → Green LED (+)', purpose: 'Indicates Gate Open status' },
      ],
    },
    components: [
      {
        id: 'us_gate',
        type: 'ultrasonic',
        label: 'Gate Sensor',
        position: { x: -2.4, y: 0, z: -2.6 },
        state: { distanceCm: 45 },
      },
      {
        id: 'servo_gate',
        type: 'servo',
        label: 'Gate Servo',
        position: { x: 2.2, y: 0, z: -2.4 },
        state: { servoAngle: 0 },
      },
      {
        id: 'led_open',
        type: 'led-green',
        label: 'Open LED',
        position: { x: 4.8, y: 0, z: -2.2 },
        state: { brightness: 0, burnt: false },
      },
      {
        id: 'res_open',
        type: 'resistor-220',
        label: 'R1 220Ω',
        position: { x: 4.8, y: 0, z: -1.1 },
        state: {},
      },
    ],
    wires: [
      { id: 'g_5v', from: 'arduino:5V', to: 'bb:rail-top-pos-1', color: '#ef4444' },
      { id: 'g_gnd', from: 'arduino:GND1', to: 'bb:rail-top-neg-1', color: '#1e293b' },
      // Ultrasonic
      { id: 'gu_vcc', from: 'comp:us_gate:vcc', to: 'bb:rail-top-pos-3', color: '#ef4444' },
      { id: 'gu_gnd', from: 'comp:us_gate:gnd', to: 'bb:rail-top-neg-3', color: '#1e293b' },
      { id: 'gu_trig', from: 'arduino:D7', to: 'comp:us_gate:trig', color: '#06b6d4' },
      { id: 'gu_echo', from: 'arduino:D6', to: 'comp:us_gate:echo', color: '#facc15' },
      // Servo
      { id: 'gs_vcc', from: 'comp:servo_gate:vcc', to: 'bb:rail-top-pos-7', color: '#ef4444' },
      { id: 'gs_gnd', from: 'comp:servo_gate:gnd', to: 'bb:rail-top-neg-7', color: '#1e293b' },
      { id: 'gs_sig', from: 'arduino:D9', to: 'comp:servo_gate:sig', color: '#f97316' },
      // Green LED
      { id: 'gl_sig', from: 'arduino:D12', to: 'comp:res_open:p1', color: '#22c55e' },
      { id: 'gl_an', from: 'comp:res_open:p2', to: 'comp:led_open:anode', color: '#22c55e' },
      { id: 'gl_ca', from: 'comp:led_open:cathode', to: 'bb:rail-top-neg-11', color: '#1e293b' },
    ],
    blocks: [
      { id: 'b1', section: 'setup', kind: 'serialBegin', params: { baud: 9600 } },
      { id: 'b2', section: 'setup', kind: 'servoAttach', params: { pin: 9 } },
      { id: 'b3', section: 'setup', kind: 'pinMode', params: { pin: 12, mode: 'OUTPUT' } },
      { id: 'b4', section: 'setup', kind: 'servoWrite', params: { angle: 0 } },
      { id: 'b5', section: 'loop', kind: 'readUltrasonic', params: { varName: 'dist', trig: 7, echo: 6 } },
      {
        id: 'b6',
        section: 'loop',
        kind: 'ifBlock',
        params: { condition: 'dist < 20' },
        thenBlocks: [
          { id: 'b6a', section: 'loop', kind: 'serialPrint', params: { text: 'Vehicle Detected - Lifting Gate!' } },
          { id: 'b6b', section: 'loop', kind: 'digitalWrite', params: { pin: 12, value: 'HIGH' } },
          { id: 'b6c', section: 'loop', kind: 'servoWrite', params: { angle: 90 } },
          { id: 'b6d', section: 'loop', kind: 'delay', params: { ms: 3000 } },
        ],
        elseBlocks: [
          { id: 'b6e', section: 'loop', kind: 'digitalWrite', params: { pin: 12, value: 'LOW' } },
          { id: 'b6f', section: 'loop', kind: 'servoWrite', params: { angle: 0 } },
        ],
      },
      { id: 'b7', section: 'loop', kind: 'delay', params: { ms: 120 } },
    ],
    code: `// Project 3: Automated Barrier Gate (Servo Bot)
// Drag the orange 3D Obstacle Cube within 20 cm to lift the gate!
#include <Servo.h>
Servo servo;

void setup() {
  Serial.begin(9600);
  servo.attach(9);
  pinMode(12, OUTPUT);
  servo.write(0);
  Serial.println("Automated Barrier Gate Armed!");
}

void loop() {
  int dist = readUltrasonic(7, 6);

  if (dist < 20) {
    Serial.println("Vehicle at " + String(dist) + " cm -> GATE OPEN (90 deg)");
    digitalWrite(12, HIGH);
    servo.write(90);
    delay(3000);
  } else {
    digitalWrite(12, LOW);
    servo.write(0);
  }
  delay(120);
}`,
  },

  // ─── PROJECT 4: POTENTIOMETER DIMMER & FAN CONTROL ────────────────────────
  {
    id: 'potentiometer-dimmer-fan',
    title: 'Potentiometer Dimmer & Gauge',
    subtitle: 'Rotary Knob (A0) + PWM RGB LED + Servo',
    difficulty: 'Intermediate',
    description:
      'Drag the 3D Potentiometer knob left/right to smoothly dim & color-shift the RGB LED via PWM (D9, D10, D11) and sweep the SG90 Servo gauge needle from 0° to 180°!',
    challengeGoal:
      'Wire a Potentiometer to A0, an RGB LED to PWM pins, and a Servo to D5, mapping analogRead(A0) to PWM brightness and servo angle.',
    challengeChecks: {
      requiredTypes: ['potentiometer', 'led-rgb', 'servo'],
      minWires: 8,
      codeMustContain: ['analogRead', 'analogWrite', 'servo.write'],
    },
    learnGuide: {
      howItWorks:
        'The rotary Potentiometer acts as a voltage divider feeding 0V–5V into Analog Pin A0. The Arduino reads this as a number from 0 to 1023, then maps it to mix RGB colors via PWM and sweep the Servo needle from 0° to 180°.',
      keyConcepts: [
        { term: 'analogRead(A0)', explanation: 'Reads analog voltage on A0 as a 10-bit integer (0–1023).' },
        { term: 'analogWrite(pin, 0..255)', explanation: 'Outputs a fast PWM square wave to smoothly dim LED channels.' },
        { term: 'constrain(x, min, max)', explanation: 'Keeps PWM values safely clamped between 0 and 255.' },
      ],
      wiringTable: [
        { from: '5V / GND', to: 'Potentiometer VCC / GND', purpose: 'Sets 0–5V range across the dial' },
        { from: 'A0', to: 'Potentiometer SIG', purpose: 'Reads knob position' },
        { from: 'D11, D10, D9', to: 'RGB LED R, G, B', purpose: 'Mixes RGB colors with PWM' },
        { from: 'D5', to: 'Servo SIG', purpose: 'Drives the 0°–180° gauge needle' },
      ],
    },
    components: [
      {
        id: 'pot1',
        type: 'potentiometer',
        label: 'Dial Knob',
        position: { x: -3.2, y: 0, z: -2.2 },
        state: { potValue: 512 },
      },
      {
        id: 'rgb1',
        type: 'led-rgb',
        label: 'RGB LED',
        position: { x: 0.2, y: 0, z: -2.2 },
        state: { rgb: { r: 0, g: 0, b: 0 }, burnt: false },
      },
      {
        id: 'servo_gauge',
        type: 'servo',
        label: 'Speed Gauge',
        position: { x: 3.6, y: 0, z: -2.2 },
        state: { servoAngle: 90 },
      },
    ],
    wires: [
      { id: 'd_5v', from: 'arduino:5V', to: 'bb:rail-top-pos-1', color: '#ef4444' },
      { id: 'd_gnd', from: 'arduino:GND1', to: 'bb:rail-top-neg-1', color: '#1e293b' },
      // Potentiometer
      { id: 'dp_vcc', from: 'comp:pot1:vcc', to: 'bb:rail-top-pos-3', color: '#ef4444' },
      { id: 'dp_gnd', from: 'comp:pot1:gnd', to: 'bb:rail-top-neg-3', color: '#1e293b' },
      { id: 'dp_sig', from: 'comp:pot1:wiper', to: 'arduino:A0', color: '#22c55e' },
      // RGB LED
      { id: 'dr_r', from: 'arduino:D11', to: 'comp:rgb1:r', color: '#ef4444' },
      { id: 'dr_g', from: 'arduino:D10', to: 'comp:rgb1:g', color: '#22c55e' },
      { id: 'dr_b', from: 'arduino:D9', to: 'comp:rgb1:b', color: '#3b82f6' },
      { id: 'dr_gnd', from: 'comp:rgb1:gnd', to: 'bb:rail-top-neg-6', color: '#1e293b' },
      // Servo Gauge
      { id: 'ds_vcc', from: 'comp:servo_gauge:vcc', to: 'bb:rail-top-pos-10', color: '#ef4444' },
      { id: 'ds_gnd', from: 'comp:servo_gauge:gnd', to: 'bb:rail-top-neg-10', color: '#1e293b' },
      { id: 'ds_sig', from: 'arduino:D5', to: 'comp:servo_gauge:sig', color: '#f97316' },
    ],
    blocks: [
      { id: 'b1', section: 'setup', kind: 'serialBegin', params: { baud: 9600 } },
      { id: 'b2', section: 'setup', kind: 'servoAttach', params: { pin: 5 } },
      { id: 'b3', section: 'loop', kind: 'readAnalog', params: { varName: 'pot', pin: 'A0' } },
      { id: 'b4', section: 'loop', kind: 'analogWrite', params: { pin: 9, value: 'map(pot, 0, 1023, 255, 0)' } },
      { id: 'b5', section: 'loop', kind: 'analogWrite', params: { pin: 11, value: 'map(pot, 0, 1023, 0, 255)' } },
      { id: 'b6', section: 'loop', kind: 'servoWrite', params: { angle: 'map(pot, 0, 1023, 0, 180)' } },
      { id: 'b7', section: 'loop', kind: 'delay', params: { ms: 60 } },
    ],
    code: `// Project 4: Potentiometer Dimmer & Fan/Gauge Control
// Drag the 3D Rotary Knob left/right to sweep PWM & Servo!
#include <Servo.h>
Servo gaugeServo;

void setup() {
  Serial.begin(9600);
  gaugeServo.attach(5);
  pinMode(9, OUTPUT);
  pinMode(10, OUTPUT);
  pinMode(11, OUTPUT);
  Serial.println("Dimmer & Gauge Controller Ready!");
}

void loop() {
  int pot = analogRead(A0);
  int angle = map(pot, 0, 1023, 0, 180);
  int redPwm = map(pot, 0, 1023, 0, 255);
  int bluePwm = 255 - redPwm;
  int greenPwm = 255 - abs(redPwm - 128) * 2;

  analogWrite(11, redPwm);
  analogWrite(10, constrain(greenPwm, 0, 255));
  analogWrite(9, bluePwm);
  gaugeServo.write(angle);

  Serial.println("A0=" + String(pot) + " | Angle=" + String(angle) + " deg");
  delay(80);
}`,
  },

  // ─── PROJECT 5: MINI ARDUINO PIANO ────────────────────────────────────────
  {
    id: 'mini-arduino-piano',
    title: 'Mini Arduino Piano',
    subtitle: '3 Push Buttons + Piezo Buzzer (C4, E4, G4)',
    difficulty: 'Beginner',
    description:
      'Tap and hold any of the 3 red 3D Push Buttons on the workbench to play real Web Audio musical notes C4 (262 Hz), E4 (330 Hz), and G4 (392 Hz) with matching LEDs!',
    challengeGoal:
      'Wire 3 Push Buttons (INPUT_PULLUP) to D2, D3, D4 and a Piezo Buzzer to D8, playing C4, E4, and G4 tones when pressed.',
    challengeChecks: {
      requiredTypes: ['button', 'buzzer'],
      minWires: 6,
      codeMustContain: ['digitalRead', 'tone', 'noTone'],
    },
    learnGuide: {
      howItWorks:
        'Each push button uses INPUT_PULLUP, which holds the pin at HIGH (5V) internally until pressed. Pressing a 3D button connects the pin to GND (LOW), triggering a musical square-wave frequency on the Piezo Buzzer.',
      keyConcepts: [
        { term: 'INPUT_PULLUP', explanation: 'Enables an internal resistor so unpressed buttons read HIGH and pressed buttons read LOW.' },
        { term: 'tone(8, freq)', explanation: 'Plays a continuous square wave at C4 (262Hz), E4 (330Hz), or G4 (392Hz).' },
        { term: 'noTone(8)', explanation: 'Silences the piezo buzzer when no keys are held.' },
      ],
      wiringTable: [
        { from: 'D2, D3, D4', to: 'Buttons C4, E4, G4 (Pin 1)', purpose: 'Reads key presses' },
        { from: 'GND', to: 'All Button Pin 2s', purpose: 'Pulls pin LOW when pressed' },
        { from: 'D8', to: 'Piezo Buzzer (+)', purpose: 'Outputs musical frequencies' },
      ],
    },
    components: [
      {
        id: 'btn_c',
        type: 'button',
        label: 'Key C4',
        position: { x: -3.2, y: 0, z: -2.2 },
        state: { pressed: false },
      },
      {
        id: 'btn_e',
        type: 'button',
        label: 'Key E4',
        position: { x: -1.2, y: 0, z: -2.2 },
        state: { pressed: false },
      },
      {
        id: 'btn_g',
        type: 'button',
        label: 'Key G4',
        position: { x: 0.8, y: 0, z: -2.2 },
        state: { pressed: false },
      },
      {
        id: 'buz_piano',
        type: 'buzzer',
        label: 'Piano Buzzer',
        position: { x: 3.4, y: 0, z: -2.2 },
        state: { buzzerFreq: 0 },
      },
      {
        id: 'led_note',
        type: 'led-blue',
        label: 'Note LED',
        position: { x: 5.4, y: 0, z: -2.2 },
        state: { brightness: 0, burnt: false },
      },
      {
        id: 'res_note',
        type: 'resistor-220',
        label: 'R1 220Ω',
        position: { x: 5.4, y: 0, z: -1.1 },
        state: {},
      },
    ],
    wires: [
      { id: 'pi_gnd', from: 'arduino:GND1', to: 'bb:rail-top-neg-1', color: '#1e293b' },
      // Button C4 -> D2
      { id: 'bc1', from: 'arduino:D2', to: 'comp:btn_c:p1', color: '#06b6d4' },
      { id: 'bc2', from: 'comp:btn_c:p2', to: 'bb:rail-top-neg-3', color: '#1e293b' },
      // Button E4 -> D3
      { id: 'be1', from: 'arduino:D3', to: 'comp:btn_e:p1', color: '#22c55e' },
      { id: 'be2', from: 'comp:btn_e:p2', to: 'bb:rail-top-neg-5', color: '#1e293b' },
      // Button G4 -> D4
      { id: 'bg1', from: 'arduino:D4', to: 'comp:btn_g:p1', color: '#facc15' },
      { id: 'bg2', from: 'comp:btn_g:p2', to: 'bb:rail-top-neg-7', color: '#1e293b' },
      // Buzzer -> D8
      { id: 'bp1', from: 'arduino:D8', to: 'comp:buz_piano:pos', color: '#a855f7' },
      { id: 'bp2', from: 'comp:buz_piano:neg', to: 'bb:rail-top-neg-10', color: '#1e293b' },
      // Note LED -> D11
      { id: 'bl1', from: 'arduino:D11', to: 'comp:res_note:p1', color: '#3b82f6' },
      { id: 'bl2', from: 'comp:res_note:p2', to: 'comp:led_note:anode', color: '#3b82f6' },
      { id: 'bl3', from: 'comp:led_note:cathode', to: 'bb:rail-top-neg-12', color: '#1e293b' },
    ],
    blocks: [
      { id: 'b1', section: 'setup', kind: 'serialBegin', params: { baud: 9600 } },
      { id: 'b2', section: 'setup', kind: 'pinMode', params: { pin: 2, mode: 'INPUT_PULLUP' } },
      { id: 'b3', section: 'setup', kind: 'pinMode', params: { pin: 3, mode: 'INPUT_PULLUP' } },
      { id: 'b4', section: 'setup', kind: 'pinMode', params: { pin: 4, mode: 'INPUT_PULLUP' } },
      { id: 'b5', section: 'setup', kind: 'pinMode', params: { pin: 11, mode: 'OUTPUT' } },
      { id: 'b6', section: 'loop', kind: 'readDigital', params: { varName: 'kC', pin: 2 } },
      { id: 'b7', section: 'loop', kind: 'readDigital', params: { varName: 'kE', pin: 3 } },
      { id: 'b8', section: 'loop', kind: 'readDigital', params: { varName: 'kG', pin: 4 } },
      {
        id: 'b9',
        section: 'loop',
        kind: 'ifBlock',
        params: { condition: 'kC == LOW' },
        thenBlocks: [
          { id: 'b9a', section: 'loop', kind: 'tone', params: { pin: 8, freq: 262 } },
          { id: 'b9b', section: 'loop', kind: 'digitalWrite', params: { pin: 11, value: 'HIGH' } },
        ],
        elseBlocks: [
          { id: 'b9c', section: 'loop', kind: 'noTone', params: { pin: 8 } },
          { id: 'b9d', section: 'loop', kind: 'digitalWrite', params: { pin: 11, value: 'LOW' } },
        ],
      },
      { id: 'b10', section: 'loop', kind: 'delay', params: { ms: 30 } },
    ],
    code: `// Project 5: Mini Arduino Piano
// Tap & hold the 3 red 3D Push Buttons to play C4, E4, G4!

void setup() {
  Serial.begin(9600);
  pinMode(2, INPUT_PULLUP); // C4
  pinMode(3, INPUT_PULLUP); // E4
  pinMode(4, INPUT_PULLUP); // G4
  pinMode(11, OUTPUT);      // Note LED
  Serial.println("Mini Piano Ready! Press 3D buttons to play.");
}

void loop() {
  if (digitalRead(2) == LOW) {
    tone(8, 262); // C4
    digitalWrite(11, HIGH);
    Serial.println("Note: C4 (262 Hz)");
  } else if (digitalRead(3) == LOW) {
    tone(8, 330); // E4
    digitalWrite(11, HIGH);
    Serial.println("Note: E4 (330 Hz)");
  } else if (digitalRead(4) == LOW) {
    tone(8, 392); // G4
    digitalWrite(11, HIGH);
    Serial.println("Note: G4 (392 Hz)");
  } else {
    noTone(8);
    digitalWrite(11, LOW);
  }
  delay(30);
}`,
  },

  // ─── PROJECT 6: AUTONOMOUS OBSTACLE-AVOIDANCE ROVER ───────────────────────
  {
    id: 'autonomous-obstacle-rover',
    title: 'Autonomous Obstacle-Avoidance Rover',
    subtitle: 'L298N H-Bridge + 2 DC Motors + HC-SR04 Arena',
    difficulty: 'Advanced',
    description:
      'Press RUN to watch your 2-wheel 3D Rover navigate the cyber-grid arena autonomously! Drag the 3 orange obstacle blocks on the floor to test real-time ultrasonic avoidance.',
    challengeGoal:
      'Wire an L298N Dual H-Bridge driver, two DC Gear Motors, and an HC-SR04 sensor so the rover drives forward, stops when an obstacle is < 25 cm, turns smoothly, and keeps exploring.',
    launchRoverArena: true,
    challengeChecks: {
      requiredTypes: ['l298n', 'dc-motor', 'ultrasonic'],
      minWires: 10,
      codeMustContain: ['readUltrasonic', 'analogWrite', 'digitalWrite'],
    },
    learnGuide: {
      howItWorks:
        'The L298N Dual H-Bridge lets the Arduino control two high-current DC motors in both directions. ENA/ENB control speed via PWM, while IN1–IN4 flip motor polarity. When the front HC-SR04 sees an obstacle < 25 cm, the rover reverses and turns right!',
      keyConcepts: [
        { term: 'H-Bridge (IN1/IN2)', explanation: 'HIGH+LOW spins forward; LOW+HIGH spins reverse; LOW+LOW stops.' },
        { term: 'ENA / ENB (PWM)', explanation: 'Controls motor speed from 0 (stopped) to 255 (full speed).' },
        { term: 'Differential Steering', explanation: 'Spinning left motor forward and right motor backward turns the rover in place.' },
      ],
      wiringTable: [
        { from: 'D5 / D6', to: 'L298N ENA / ENB', purpose: 'Left & Right motor PWM speed' },
        { from: 'D8, D9 / D10, D11', to: 'L298N IN1–IN4', purpose: 'Left & Right motor direction' },
        { from: 'D7 / D4', to: 'HC-SR04 TRIG / ECHO', purpose: 'Scans arena obstacles ahead' },
      ],
    },
    components: [
      {
        id: 'l298n_1',
        type: 'l298n',
        label: 'L298N Driver',
        position: { x: 0.0, y: 0, z: -2.4 },
        state: { l298nPowered: false, channelASpeed: 0, channelBSpeed: 0 },
      },
      {
        id: 'motor_left',
        type: 'dc-motor',
        label: 'Left Motor',
        position: { x: -3.6, y: 0, z: -2.4 },
        state: { motorSpeed: 0 },
      },
      {
        id: 'motor_right',
        type: 'dc-motor',
        label: 'Right Motor',
        position: { x: 3.6, y: 0, z: -2.4 },
        state: { motorSpeed: 0 },
      },
      {
        id: 'us_rover',
        type: 'ultrasonic',
        label: 'Rover Sonar',
        position: { x: 0.0, y: 0, z: -4.8 },
        state: { distanceCm: 50 },
      },
    ],
    wires: [
      // Power rails on breadboard
      { id: 'r_5v', from: 'arduino:5V', to: 'bb:rail-top-pos-1', color: '#ef4444' },
      { id: 'r_gnd', from: 'arduino:GND1', to: 'bb:rail-top-neg-1', color: '#1e293b' },
      // L298N Power
      { id: 'r_l298_vcc', from: 'comp:l298n_1:vcc', to: 'bb:rail-top-pos-3', color: '#ef4444' },
      { id: 'r_l298_gnd', from: 'comp:l298n_1:gnd', to: 'bb:rail-top-neg-3', color: '#1e293b' },
      // L298N Control Signals (PWM + Direction)
      { id: 'r_ena', from: 'arduino:D5', to: 'comp:l298n_1:ena', color: '#06b6d4' },
      { id: 'r_in1', from: 'arduino:D8', to: 'comp:l298n_1:in1', color: '#f97316' },
      { id: 'r_in2', from: 'arduino:D9', to: 'comp:l298n_1:in2', color: '#facc15' },
      { id: 'r_in3', from: 'arduino:D10', to: 'comp:l298n_1:in3', color: '#22c55e' },
      { id: 'r_in4', from: 'arduino:D11', to: 'comp:l298n_1:in4', color: '#3b82f6' },
      { id: 'r_enb', from: 'arduino:D6', to: 'comp:l298n_1:enb', color: '#a855f7' },
      // L298N Outputs -> Left & Right DC Motors
      { id: 'r_m1a', from: 'comp:l298n_1:out1', to: 'comp:motor_left:in1', color: '#f59e0b' },
      { id: 'r_m1b', from: 'comp:l298n_1:out2', to: 'comp:motor_left:in2', color: '#facc15' },
      { id: 'r_m2a', from: 'comp:l298n_1:out3', to: 'comp:motor_right:in1', color: '#22c55e' },
      { id: 'r_m2b', from: 'comp:l298n_1:out4', to: 'comp:motor_right:in2', color: '#38bdf8' },
      // HC-SR04 Ultrasonic Sensor
      { id: 'r_us_vcc', from: 'comp:us_rover:vcc', to: 'bb:rail-top-pos-7', color: '#ef4444' },
      { id: 'r_us_gnd', from: 'comp:us_rover:gnd', to: 'bb:rail-top-neg-7', color: '#1e293b' },
      { id: 'r_us_trig', from: 'arduino:D7', to: 'comp:us_rover:trig', color: '#06b6d4' },
      { id: 'r_us_echo', from: 'arduino:D4', to: 'comp:us_rover:echo', color: '#facc15' },
    ],
    blocks: [
      { id: 'r_b1', section: 'setup', kind: 'serialBegin', params: { baud: 9600 } },
      { id: 'r_b2', section: 'setup', kind: 'pinMode', params: { pin: 5, mode: 'OUTPUT' } },
      { id: 'r_b3', section: 'setup', kind: 'pinMode', params: { pin: 6, mode: 'OUTPUT' } },
      { id: 'r_b4', section: 'setup', kind: 'pinMode', params: { pin: 8, mode: 'OUTPUT' } },
      { id: 'r_b5', section: 'setup', kind: 'pinMode', params: { pin: 9, mode: 'OUTPUT' } },
      { id: 'r_b6', section: 'setup', kind: 'pinMode', params: { pin: 10, mode: 'OUTPUT' } },
      { id: 'r_b7', section: 'setup', kind: 'pinMode', params: { pin: 11, mode: 'OUTPUT' } },
      { id: 'r_b8', section: 'loop', kind: 'readUltrasonic', params: { varName: 'dist', trig: 7, echo: 4 } },
      {
        id: 'r_b9',
        section: 'loop',
        kind: 'ifBlock',
        params: { condition: 'dist < 25' },
        thenBlocks: [
          { id: 'r_b9a', section: 'loop', kind: 'serialPrint', params: { text: 'Obstacle! Turning...' } },
          { id: 'r_b9b', section: 'loop', kind: 'analogWrite', params: { pin: 5, value: 190 } },
          { id: 'r_b9c', section: 'loop', kind: 'analogWrite', params: { pin: 6, value: 190 } },
          { id: 'r_b9d', section: 'loop', kind: 'digitalWrite', params: { pin: 8, value: 'HIGH' } },
          { id: 'r_b9e', section: 'loop', kind: 'digitalWrite', params: { pin: 9, value: 'LOW' } },
          { id: 'r_b9f', section: 'loop', kind: 'digitalWrite', params: { pin: 10, value: 'LOW' } },
          { id: 'r_b9g', section: 'loop', kind: 'digitalWrite', params: { pin: 11, value: 'HIGH' } },
          { id: 'r_b9h', section: 'loop', kind: 'delay', params: { ms: 520 } },
        ],
        elseBlocks: [
          { id: 'r_b9i', section: 'loop', kind: 'analogWrite', params: { pin: 5, value: 200 } },
          { id: 'r_b9j', section: 'loop', kind: 'analogWrite', params: { pin: 6, value: 200 } },
          { id: 'r_b9k', section: 'loop', kind: 'digitalWrite', params: { pin: 8, value: 'HIGH' } },
          { id: 'r_b9l', section: 'loop', kind: 'digitalWrite', params: { pin: 9, value: 'LOW' } },
          { id: 'r_b9m', section: 'loop', kind: 'digitalWrite', params: { pin: 10, value: 'HIGH' } },
          { id: 'r_b9n', section: 'loop', kind: 'digitalWrite', params: { pin: 11, value: 'LOW' } },
        ],
      },
      { id: 'r_b10', section: 'loop', kind: 'delay', params: { ms: 60 } },
    ],
    code: `// Project 6: Autonomous Obstacle-Avoidance Rover
// L298N: ENA=D5, IN1=D8, IN2=D9 | ENB=D6, IN3=D10, IN4=D11
// HC-SR04 Ultrasonic: TRIG=D7, ECHO=D4

#define ENA 5
#define IN1 8
#define IN2 9
#define IN3 10
#define IN4 11
#define ENB 6
#define TRIG 7
#define ECHO 4

void driveForward(int spd) {
  analogWrite(ENA, spd);
  analogWrite(ENB, spd);
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);
  digitalWrite(IN3, HIGH);
  digitalWrite(IN4, LOW);
}

void driveReverse(int spd) {
  analogWrite(ENA, spd);
  analogWrite(ENB, spd);
  digitalWrite(IN1, LOW);
  digitalWrite(IN2, HIGH);
  digitalWrite(IN3, LOW);
  digitalWrite(IN4, HIGH);
}

void turnRight(int spd) {
  analogWrite(ENA, spd);
  analogWrite(ENB, spd);
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);
  digitalWrite(IN3, LOW);
  digitalWrite(IN4, HIGH);
}

void stopMotors() {
  analogWrite(ENA, 0);
  analogWrite(ENB, 0);
  digitalWrite(IN1, LOW);
  digitalWrite(IN2, LOW);
  digitalWrite(IN3, LOW);
  digitalWrite(IN4, LOW);
}

void setup() {
  Serial.begin(9600);
  pinMode(ENA, OUTPUT);
  pinMode(ENB, OUTPUT);
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(IN3, OUTPUT);
  pinMode(IN4, OUTPUT);
  Serial.println("Autonomous Rover Online! Scanning arena...");
}

void loop() {
  int dist = readUltrasonic(TRIG, ECHO);

  if (dist < 25) {
    Serial.println("Obstacle at " + String(dist) + " cm! Stopping & turning...");
    stopMotors();
    delay(220);
    driveReverse(160);
    delay(320);
    turnRight(195);
    delay(540);
    stopMotors();
    delay(120);
  } else {
    driveForward(200);
    delay(60);
  }
}`,
  },

  // ─── PROJECT 7: SMART WEATHER STATION (DHT11 + OLED 128x64) ───────────────
  {
    id: 'smart-weather-station',
    title: 'Smart Weather Station',
    subtitle: 'DHT11 Sensor + OLED 128x64 I2C Display',
    difficulty: 'Intermediate',
    description:
      'Tap the blue DHT11 sensor in 3D to adjust Temperature (0–50°C) and Humidity (20–90%) sliders — watch live telemetry and a graphical bar chart render on the 128x64 OLED!',
    challengeGoal:
      'Wire a DHT11 sensor to D4 and an OLED 128x64 to A4/A5, then display live temperature & humidity with a progress bar on the OLED.',
    challengeChecks: {
      requiredTypes: ['dht11', 'oled128x64'],
      minWires: 6,
      codeMustContain: ['readTemperature', 'oled.print', 'oled.display'],
    },
    learnGuide: {
      howItWorks:
        'The DHT11 sends digital temperature and humidity readings over a single DATA pin (D4). The Arduino formats the values and draws text + a dynamic progress bar on the 128×64 I2C OLED screen.',
      keyConcepts: [
        { term: 'dht.readTemperature(4)', explanation: 'Reads ambient temperature in °C from DHT11 on pin D4.' },
        { term: 'dht.readHumidity(4)', explanation: 'Reads relative humidity % from DHT11 on pin D4.' },
        { term: 'oled.drawRect() & oled.display()', explanation: 'Draws pixel graphics into the buffer and pushes it to the OLED.' },
      ],
      wiringTable: [
        { from: '5V / GND', to: 'DHT11 & OLED VCC/GND', purpose: 'Powers both modules' },
        { from: 'D4', to: 'DHT11 DATA', purpose: 'Reads temperature & humidity' },
        { from: 'A4 / A5', to: 'OLED SDA / SCL', purpose: 'I2C data & clock bus' },
      ],
    },
    components: [
      {
        id: 'dht_wx',
        type: 'dht11',
        label: 'DHT11 Sensor',
        position: { x: -2.4, y: 0, z: -2.2 },
        state: { temperature: 27, humidity: 58 },
      },
      {
        id: 'oled_wx',
        type: 'oled128x64',
        label: 'OLED 128x64',
        position: { x: 2.0, y: 0, z: -2.3 },
        state: { oledPowered: false },
      },
    ],
    wires: [
      { id: 'wx_5v', from: 'arduino:5V', to: 'bb:rail-top-pos-1', color: '#ef4444' },
      { id: 'wx_gnd', from: 'arduino:GND1', to: 'bb:rail-top-neg-1', color: '#1e293b' },
      { id: 'wx_dv', from: 'comp:dht_wx:vcc', to: 'bb:rail-top-pos-3', color: '#ef4444' },
      { id: 'wx_dg', from: 'comp:dht_wx:gnd', to: 'bb:rail-top-neg-3', color: '#1e293b' },
      { id: 'wx_dd', from: 'arduino:D4', to: 'comp:dht_wx:data', color: '#06b6d4' },
      { id: 'wx_ov', from: 'comp:oled_wx:vcc', to: 'bb:rail-top-pos-7', color: '#ef4444' },
      { id: 'wx_og', from: 'comp:oled_wx:gnd', to: 'bb:rail-top-neg-7', color: '#1e293b' },
      { id: 'wx_sda', from: 'arduino:A4', to: 'comp:oled_wx:sda', color: '#22c55e' },
      { id: 'wx_scl', from: 'arduino:A5', to: 'comp:oled_wx:scl', color: '#facc15' },
    ],
    blocks: [
      { id: 'wx_b1', section: 'setup', kind: 'serialBegin', params: { baud: 9600 } },
      { id: 'wx_b2', section: 'loop', kind: 'serialPrint', params: { text: 'Reading DHT11...' } },
      { id: 'wx_b3', section: 'loop', kind: 'delay', params: { ms: 500 } },
    ],
    code: `// Project 7: Smart Weather Station (DHT11 + OLED 128x64)
// Tap the blue DHT11 sensor in 3D to change Temp & Humidity!

void setup() {
  Serial.begin(9600);
  Serial.println("Weather Station Online!");
}

void loop() {
  int temp = dht.readTemperature(4);
  int hum = dht.readHumidity(4);
  int barW = map(temp, 0, 50, 4, 116);

  oled.clear();
  oled.setCursor(0, 12);
  oled.print("WEATHER STATION");
  oled.setCursor(0, 28);
  oled.print("Temp: " + String(temp) + " C");
  oled.setCursor(0, 42);
  oled.print("Hum : " + String(hum) + " %");
  oled.drawRect(4, 50, barW, 10);
  oled.display();

  Serial.println("Temp=" + String(temp) + "C | Hum=" + String(hum) + "%");
  delay(400);
}`,
  },

  // ─── PROJECT 8: AUTO NIGHT STREET LIGHT (LDR + SUN ORB) ──────────────────
  {
    id: 'auto-street-light',
    title: 'Auto Night Street Light',
    subtitle: 'LDR Photoresistor + 3D Sun Orb + LED',
    difficulty: 'Beginner',
    description:
      'Drag the glowing yellow 3D Sun Orb up and down above the LDR sensor! When darkness falls (light < 420), the street light LED turns ON automatically.',
    challengeGoal:
      'Wire an LDR Photoresistor to A1 and a Yellow LED with 220Ω resistor to D9 so darkness automatically turns ON the LED.',
    challengeChecks: {
      requiredTypes: ['ldr', 'led-yellow', 'resistor-220'],
      minWires: 6,
      codeMustContain: ['analogRead', 'digitalWrite'],
    },
    learnGuide: {
      howItWorks:
        'An LDR (Light Dependent Resistor) changes its electrical resistance based on brightness. By reading its analog voltage on A1 (0 = pitch dark, 1023 = bright sun), the Arduino switches the street light LED ON at night and OFF during the day.',
      keyConcepts: [
        { term: 'analogRead(A1)', explanation: 'Measures ambient light level from 0 (dark) to 1023 (bright).' },
        { term: 'Threshold (light < 420)', explanation: 'Triggers the street light only when brightness drops below 420.' },
      ],
      wiringTable: [
        { from: '5V / GND', to: 'LDR VCC / GND', purpose: 'Powers the photoresistor divider' },
        { from: 'A1', to: 'LDR SIG', purpose: 'Reads analog light intensity' },
        { from: 'D9', to: '220Ω → Yellow LED (+)', purpose: 'Switches street light ON/OFF' },
      ],
    },
    components: [
      {
        id: 'ldr_st',
        type: 'ldr',
        label: 'LDR Sensor',
        position: { x: -1.8, y: 0, z: -2.2 },
        state: { lightLevel: 720 },
      },
      {
        id: 'res_st',
        type: 'resistor-220',
        label: 'R1 220Ω',
        position: { x: 1.6, y: 0, z: -1.2 },
        state: {},
      },
      {
        id: 'led_st',
        type: 'led-yellow',
        label: 'Street Lamp',
        position: { x: 1.6, y: 0, z: -2.5 },
        state: { brightness: 0, burnt: false },
      },
    ],
    wires: [
      { id: 'st_5v', from: 'arduino:5V', to: 'bb:rail-top-pos-1', color: '#ef4444' },
      { id: 'st_gnd', from: 'arduino:GND1', to: 'bb:rail-top-neg-1', color: '#1e293b' },
      { id: 'st_lv', from: 'comp:ldr_st:vcc', to: 'bb:rail-top-pos-3', color: '#ef4444' },
      { id: 'st_lg', from: 'comp:ldr_st:gnd', to: 'bb:rail-top-neg-3', color: '#1e293b' },
      { id: 'st_ls', from: 'arduino:A1', to: 'comp:ldr_st:sig', color: '#22c55e' },
      { id: 'st_r1', from: 'arduino:D9', to: 'comp:res_st:p1', color: '#facc15' },
      { id: 'st_r2', from: 'comp:res_st:p2', to: 'comp:led_st:anode', color: '#facc15' },
      { id: 'st_lc', from: 'comp:led_st:cathode', to: 'bb:rail-top-neg-7', color: '#1e293b' },
    ],
    blocks: [
      { id: 'st_b1', section: 'setup', kind: 'serialBegin', params: { baud: 9600 } },
      { id: 'st_b2', section: 'setup', kind: 'pinMode', params: { pin: 9, mode: 'OUTPUT' } },
      { id: 'st_b3', section: 'loop', kind: 'readAnalog', params: { varName: 'light', pin: 'A1' } },
      {
        id: 'st_b4',
        section: 'loop',
        kind: 'ifBlock',
        params: { condition: 'light < 420' },
        thenBlocks: [
          { id: 'st_b4a', section: 'loop', kind: 'digitalWrite', params: { pin: 9, value: 'HIGH' } },
        ],
        elseBlocks: [
          { id: 'st_b4b', section: 'loop', kind: 'digitalWrite', params: { pin: 9, value: 'LOW' } },
        ],
      },
      { id: 'st_b5', section: 'loop', kind: 'delay', params: { ms: 150 } },
    ],
    code: `// Project 8: Auto Night Street Light
// Drag the glowing 3D Sun Orb up/down to change daylight!

void setup() {
  Serial.begin(9600);
  pinMode(9, OUTPUT);
  Serial.println("Auto Street Light Ready!");
}

void loop() {
  int light = analogRead(A1);
  Serial.println("Light=" + String(light));

  if (light < 420) {
    digitalWrite(9, HIGH); // Night -> Lamp ON
  } else {
    digitalWrite(9, LOW);  // Day -> Lamp OFF
  }
  delay(150);
}`,
  },

  // ─── PROJECT 9: DIGITAL 7-SEGMENT COUNTER ─────────────────────────────────
  {
    id: 'digital-7seg-counter',
    title: 'Digital 7-Segment Counter',
    subtitle: 'Push Button + 7-Segment LED (0–9)',
    difficulty: 'Beginner',
    description:
      'Tap the red 3D Push Button to count from 0 to 9 on the glowing 7-Segment LED display!',
    challengeGoal:
      'Wire a Push Button to D2 (INPUT_PULLUP) and a 7-Segment LED to GND, incrementing displayDigit(count) on each press.',
    challengeChecks: {
      requiredTypes: ['button', 'seven-seg'],
      minWires: 3,
      codeMustContain: ['digitalRead', 'displayDigit'],
    },
    learnGuide: {
      howItWorks:
        'A 7-Segment display arranges 7 red LEDs (a–g) in a figure-8 pattern. Each time you tap the 3D Push Button on D2, the Arduino increments a counter variable (wrapping 9 back to 0) and illuminates the matching segments.',
      keyConcepts: [
        { term: 'displayDigit(n)', explanation: 'Lights up segments a–g to show any digit from 0 to 9.' },
        { term: 'count = (count + 1) % 10', explanation: 'Modulo (%) wraps 10 cleanly back to 0.' },
        { term: 'Debounce delay(220)', explanation: 'Prevents one button tap from counting multiple times.' },
      ],
      wiringTable: [
        { from: 'D2', to: 'Push Button Pin 1', purpose: 'Detects button press (INPUT_PULLUP)' },
        { from: 'GND', to: 'Push Button Pin 2 & 7-Seg GND', purpose: 'Common ground reference' },
      ],
    },
    components: [
      {
        id: 'btn_cnt',
        type: 'button',
        label: 'Count +1',
        position: { x: -2.2, y: 0, z: -2.1 },
        state: { pressed: false },
      },
      {
        id: 'seg_cnt',
        type: 'seven-seg',
        label: '7-Seg Display',
        position: { x: 1.6, y: 0, z: -2.2 },
        state: {},
      },
    ],
    wires: [
      { id: 'c_gnd', from: 'arduino:GND1', to: 'bb:rail-top-neg-1', color: '#1e293b' },
      { id: 'c_b1', from: 'arduino:D2', to: 'comp:btn_cnt:p1', color: '#06b6d4' },
      { id: 'c_b2', from: 'comp:btn_cnt:p2', to: 'bb:rail-top-neg-3', color: '#1e293b' },
      { id: 'c_sg', from: 'comp:seg_cnt:gnd', to: 'bb:rail-top-neg-7', color: '#1e293b' },
    ],
    blocks: [
      { id: 'c_b1_s', section: 'setup', kind: 'serialBegin', params: { baud: 9600 } },
      { id: 'c_b2_s', section: 'setup', kind: 'pinMode', params: { pin: 2, mode: 'INPUT_PULLUP' } },
      { id: 'c_b3_l', section: 'loop', kind: 'readDigital', params: { varName: 'btn', pin: 2 } },
      { id: 'c_b4_l', section: 'loop', kind: 'delay', params: { ms: 100 } },
    ],
    code: `// Project 9: Digital 7-Segment Counter
// Tap the red 3D Push Button to count 0 -> 9!

int count = 0;

void setup() {
  Serial.begin(9600);
  pinMode(2, INPUT_PULLUP);
  displayDigit(count);
  Serial.println("7-Segment Counter Ready! Tap button.");
}

void loop() {
  if (digitalRead(2) == LOW) {
    count = (count + 1) % 10;
    displayDigit(count);
    Serial.println("Count = " + String(count));
    delay(240);
  }
  delay(30);
}`,
  },
];
