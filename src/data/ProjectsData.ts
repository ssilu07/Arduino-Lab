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
      codeMustContain: ['analogRead', 'analogWrite', 'write'],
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

  // ─── PROJECT 10: DUAL-LDR SOLAR TRACKER ───────────────────────────────────
  {
    id: 'solar-tracker-bot',
    title: 'Dual-LDR Solar Tracker',
    subtitle: '2× LDR Sensors + Servo Panel + 3D Sun Arc',
    difficulty: 'Intermediate',
    description:
      'Drag the glowing 3D Sun Orb across the sky arc (East ↔ Zenith ↔ West). Two LDR photoresistors compare light intensity so the Arduino smoothly rotates the servo-mounted solar panel directly toward the sun for maximum power!',
    challengeGoal:
      'Wire Left LDR to A0, Right LDR to A1, and Servo signal to D9 so the solar panel automatically tracks the moving sun.',
    challengeChecks: {
      requiredTypes: ['ldr', 'servo'],
      minWires: 8,
      codeMustContain: ['analogRead', 'write'],
    },
    learnGuide: {
      howItWorks:
        'Two LDR photoresistors mounted on opposite sides of the solar panel continuously measure ambient sunlight on A0 (East/Left) and A1 (West/Right). The Arduino subtracts the two readings to find the light error (`diff = left - right`) and nudges the servo motor on D9 toward the brighter side until both sensors see balanced illumination.',
      keyConcepts: [
        {
          term: 'Dual-LDR Differential',
          explanation:
            'Comparing two sensors (`left - right`) tells the controller both WHICH direction the sun moved and HOW strong the imbalance is, ignoring overall cloud brightness changes.',
        },
        {
          term: 'Deadband / Tolerance',
          explanation:
            'Ignoring small differences (`-35 <= diff <= 35`) prevents the servo motor from jittering back and forth when the panel is already aligned with the sun.',
        },
        {
          term: 'Servo Feedback Loop',
          explanation:
            'As the panel rotates toward the brighter sensor, the light difference shrinks to zero — a classic closed-loop proportional tracking controller.',
        },
      ],
      wiringTable: [
        { from: '5V / GND', to: 'Both LDRs + Servo VCC / GND', purpose: 'Distributes 5V power and shared ground via breadboard rails' },
        { from: 'A0', to: 'Left LDR SIG (East)', purpose: 'Reads East/Left sunlight intensity (0–1023)' },
        { from: 'A1', to: 'Right LDR SIG (West)', purpose: 'Reads West/Right sunlight intensity (0–1023)' },
        { from: 'D9', to: 'Servo SIG (PWM)', purpose: 'Rotates the solar panel smoothly between 15° and 165°' },
      ],
    },
    components: [
      {
        id: 'ldr_left',
        type: 'ldr',
        label: 'LDR Left (East)',
        position: { x: -2.2, y: 0, z: -2.1 },
        state: { lightLevel: 650 },
      },
      {
        id: 'ldr_right',
        type: 'ldr',
        label: 'LDR Right (West)',
        position: { x: -0.6, y: 0, z: -2.1 },
        state: { lightLevel: 420 },
      },
      {
        id: 'servo_solar',
        type: 'servo',
        label: 'Tracker Servo',
        position: { x: 1.8, y: 0, z: -2.0 },
        state: { servoAngle: 90 },
      },
    ],
    wires: [
      { id: 'sol_5v', from: 'arduino:5V', to: 'bb:rail-top-pos-1', color: '#ef4444' },
      { id: 'sol_gnd', from: 'arduino:GND1', to: 'bb:rail-top-neg-1', color: '#1e293b' },
      { id: 'sol_ll_v', from: 'comp:ldr_left:vcc', to: 'bb:rail-top-pos-3', color: '#ef4444' },
      { id: 'sol_ll_g', from: 'comp:ldr_left:gnd', to: 'bb:rail-top-neg-3', color: '#1e293b' },
      { id: 'sol_ll_s', from: 'arduino:A0', to: 'comp:ldr_left:sig', color: '#22c55e' },
      { id: 'sol_lr_v', from: 'comp:ldr_right:vcc', to: 'bb:rail-top-pos-5', color: '#ef4444' },
      { id: 'sol_lr_g', from: 'comp:ldr_right:gnd', to: 'bb:rail-top-neg-5', color: '#1e293b' },
      { id: 'sol_lr_s', from: 'arduino:A1', to: 'comp:ldr_right:sig', color: '#06b6d4' },
      { id: 'sol_sv_v', from: 'comp:servo_solar:vcc', to: 'bb:rail-top-pos-8', color: '#ef4444' },
      { id: 'sol_sv_g', from: 'comp:servo_solar:gnd', to: 'bb:rail-top-neg-8', color: '#1e293b' },
      { id: 'sol_sv_s', from: 'arduino:D9', to: 'comp:servo_solar:sig', color: '#f97316' },
    ],
    blocks: [
      { id: 'sol_b1', section: 'setup', kind: 'serialBegin', params: { baud: 9600 } },
      { id: 'sol_b2', section: 'setup', kind: 'servoAttach', params: { pin: 9 } },
      { id: 'sol_b3', section: 'setup', kind: 'servoWrite', params: { angle: 90 } },
      { id: 'sol_b4', section: 'loop', kind: 'readAnalog', params: { varName: 'left', pin: 'A0' } },
      { id: 'sol_b5', section: 'loop', kind: 'readAnalog', params: { varName: 'right', pin: 'A1' } },
      { id: 'sol_b6', section: 'loop', kind: 'setVar', params: { varName: 'diff', value: 'left - right' } },
      {
        id: 'sol_b7',
        section: 'loop',
        kind: 'ifBlock',
        params: { condition: 'left > right + 40' },
        thenBlocks: [
          { id: 'sol_b7a', section: 'loop', kind: 'serialPrint', params: { text: 'Tracking EAST (Left)' } },
          { id: 'sol_b7b', section: 'loop', kind: 'servoWrite', params: { angle: 135 } },
        ],
        elseBlocks: [
          {
            id: 'sol_b7c',
            section: 'loop',
            kind: 'ifBlock',
            params: { condition: 'right > left + 40' },
            thenBlocks: [
              { id: 'sol_b7d', section: 'loop', kind: 'serialPrint', params: { text: 'Tracking WEST (Right)' } },
              { id: 'sol_b7e', section: 'loop', kind: 'servoWrite', params: { angle: 45 } },
            ],
            elseBlocks: [
              { id: 'sol_b7f', section: 'loop', kind: 'serialPrint', params: { text: 'Aligned with Sun!' } },
              { id: 'sol_b7g', section: 'loop', kind: 'servoWrite', params: { angle: 90 } },
            ],
          },
        ],
      },
      { id: 'sol_b8', section: 'loop', kind: 'delay', params: { ms: 80 } },
    ],
    code: `#include <Servo.h>

// Project 10: Dual-LDR Solar Tracker
// Drag the glowing 3D Sun Orb left & right across the sky!

Servo tracker;
int angle = 90;

void setup() {
  Serial.begin(9600);
  tracker.attach(9);
  tracker.write(angle);
  Serial.println("Solar Tracker Ready!");
}

void loop() {
  int left = analogRead(A0);
  int right = analogRead(A1);
  int diff = left - right;

  if (diff > 35 && angle < 165) {
    angle = angle + 4;
    tracker.write(angle);
  } else if (diff < -35 && angle > 15) {
    angle = angle - 4;
    tracker.write(angle);
  }

  Serial.println("L=" + String(left) + " R=" + String(right) + " Ang=" + String(angle));
  delay(80);
}`,
  },

  // ─── PROJECT 11: ULTRASONIC RADAR SCANNER ──────────────────────────────────
  {
    id: 'ultrasonic-radar-scanner',
    title: 'Ultrasonic Radar Scanner',
    subtitle: 'Servo + HC-SR04 + Live 3D Sonar Sweep',
    difficulty: 'Intermediate',
    description:
      'Watch a Servo-mounted HC-SR04 sensor sweep from 15° to 165° like a sci-fi sonar radar! Drag the 3D target blocks inside the semicircular scan zone and see live green/red radar blips plotted in real time.',
    challengeGoal:
      'Wire an HC-SR04 sensor (D7/D6), Servo motor (D9), and Buzzer (D8) so the scanner sweeps 15°–165° and detects nearby targets.',
    challengeChecks: {
      requiredTypes: ['ultrasonic', 'servo', 'buzzer'],
      minWires: 8,
      codeMustContain: ['readUltrasonic', 'write', 'tone'],
    },
    learnGuide: {
      howItWorks:
        'Mounting an HC-SR04 ultrasonic sensor on top of a servo motor turns a 1D distance finder into a 2D polar radar scanner. As the servo rotates through angles from 15° to 165°, the Arduino pings the HC-SR04 at every step and pairs each measured distance (r) with the servo angle (θ) — the exact principle behind real-world sonar, LiDAR, and autonomous robotics mapping.',
      keyConcepts: [
        {
          term: 'Polar Coordinates (r, θ)',
          explanation:
            'Servo sets angle θ (15°–165°), HC-SR04 measures radius r (cm). Combining both pinpoints any target in 2D space.',
        },
        {
          term: 'Sweep Loop',
          explanation:
            'Smoothly increments and reverses angle with step to scan back and forth across the full 150° radar arc.',
        },
        {
          term: 'Target Threshold',
          explanation:
            'Triggers piezo alert tone on D8, lights the scan LED on D11, and flashes a red radar blip when distance < 25 cm.',
        },
      ],
      wiringTable: [
        { from: '5V / GND', to: 'HC-SR04, Servo, Buzzer GND', purpose: 'Distributes 5V power and shared ground via breadboard rails' },
        { from: 'D7 / D6', to: 'HC-SR04 TRIG / ECHO', purpose: 'Triggers ultrasonic pulse and measures echo return time' },
        { from: 'D9', to: 'Servo SIG (PWM)', purpose: 'Sweeps the turret smoothly between 15° and 165°' },
        { from: 'D8', to: 'Piezo Buzzer (+)', purpose: 'Sounds proximity alert tone when target < 25 cm' },
        { from: 'D11', to: '220Ω → Scan LED (+)', purpose: 'Lights green indicator LED on target lock' },
      ],
    },
    components: [
      {
        id: 'us_radar',
        type: 'ultrasonic',
        label: 'HC-SR04 Scanner',
        position: { x: -2.4, y: 0, z: -2.4 },
        state: { distanceCm: 45 },
      },
      {
        id: 'servo_radar',
        type: 'servo',
        label: 'Sweep Servo',
        position: { x: 0.8, y: 0, z: -2.2 },
        state: { servoAngle: 90 },
      },
      {
        id: 'buz_radar',
        type: 'buzzer',
        label: 'Radar Alert',
        position: { x: 3.4, y: 0, z: -2.2 },
        state: { buzzerFreq: 0 },
      },
      {
        id: 'led_radar',
        type: 'led-green',
        label: 'Scan LED',
        position: { x: 3.4, y: 0, z: -0.9 },
        state: { brightness: 0, burnt: false },
      },
      {
        id: 'res_radar',
        type: 'resistor-220',
        label: 'R1 220Ω',
        position: { x: 2.0, y: 0, z: -0.9 },
        state: {},
      },
    ],
    wires: [
      { id: 'rad_5v', from: 'arduino:5V', to: 'bb:rail-top-pos-1', color: '#ef4444' },
      { id: 'rad_gnd', from: 'arduino:GND1', to: 'bb:rail-top-neg-1', color: '#1e293b' },
      { id: 'rad_us_v', from: 'comp:us_radar:vcc', to: 'bb:rail-top-pos-3', color: '#ef4444' },
      { id: 'rad_us_g', from: 'comp:us_radar:gnd', to: 'bb:rail-top-neg-3', color: '#1e293b' },
      { id: 'rad_us_t', from: 'arduino:D7', to: 'comp:us_radar:trig', color: '#06b6d4' },
      { id: 'rad_us_e', from: 'arduino:D6', to: 'comp:us_radar:echo', color: '#eab308' },
      { id: 'rad_sv_v', from: 'comp:servo_radar:vcc', to: 'bb:rail-top-pos-6', color: '#ef4444' },
      { id: 'rad_sv_g', from: 'comp:servo_radar:gnd', to: 'bb:rail-top-neg-6', color: '#1e293b' },
      { id: 'rad_sv_s', from: 'arduino:D9', to: 'comp:servo_radar:sig', color: '#f97316' },
      { id: 'rad_bz_p', from: 'arduino:D8', to: 'comp:buz_radar:pos', color: '#a855f7' },
      { id: 'rad_bz_n', from: 'comp:buz_radar:neg', to: 'bb:rail-top-neg-9', color: '#1e293b' },
      { id: 'rad_r1_1', from: 'arduino:D11', to: 'comp:res_radar:p1', color: '#22c55e' },
      { id: 'rad_r1_2', from: 'comp:res_radar:p2', to: 'comp:led_radar:anode', color: '#22c55e' },
      { id: 'rad_ld_c', from: 'comp:led_radar:cathode', to: 'bb:rail-top-neg-11', color: '#1e293b' },
    ],
    blocks: [
      { id: 'rad_b1', section: 'setup', kind: 'serialBegin', params: { baud: 9600 } },
      { id: 'rad_b2', section: 'setup', kind: 'pinMode', params: { pin: 11, mode: 'OUTPUT' } },
      { id: 'rad_b3', section: 'setup', kind: 'servoAttach', params: { pin: 9 } },
      { id: 'rad_b4', section: 'loop', kind: 'readUltrasonic', params: { varName: 'dist', trig: 7, echo: 6 } },
      { id: 'rad_b5', section: 'loop', kind: 'servoWrite', params: { angle: 90 } },
      {
        id: 'rad_b6',
        section: 'loop',
        kind: 'ifBlock',
        params: { condition: 'dist < 25' },
        thenBlocks: [
          { id: 'rad_b6a', section: 'loop', kind: 'tone', params: { pin: 8, freq: 1200 } },
          { id: 'rad_b6b', section: 'loop', kind: 'digitalWrite', params: { pin: 11, value: 'HIGH' } },
        ],
        elseBlocks: [
          { id: 'rad_b6c', section: 'loop', kind: 'noTone', params: { pin: 8 } },
          { id: 'rad_b6d', section: 'loop', kind: 'digitalWrite', params: { pin: 11, value: 'LOW' } },
        ],
      },
      { id: 'rad_b7', section: 'loop', kind: 'serialPrint', params: { text: 'dist' } },
      { id: 'rad_b8', section: 'loop', kind: 'delay', params: { ms: 80 } },
    ],
    code: `#include <Servo.h>

// Project: Ultrasonic Radar Scanner
// Sweeps HC-SR04 from 15° to 165° and reports live distance!

Servo radarServo;
int angle = 15;
int step = 3;

void setup() {
  Serial.begin(9600);
  radarServo.attach(9);
  pinMode(11, OUTPUT);
  radarServo.write(angle);
  Serial.println("Radar Scanner Online!");
}

void loop() {
  radarServo.write(angle);
  int dist = readUltrasonic(7, 6);

  if (dist < 25) {
    tone(8, 1400);
    digitalWrite(11, HIGH);
  } else {
    noTone(8);
    digitalWrite(11, LOW);
  }

  Serial.println("ANG=" + String(angle) + " DIST=" + String(dist) + "cm");

  angle = angle + step;
  if (angle >= 165 || angle <= 15) {
    step = 0 - step;
  }
  delay(65);
}`,
  },

  // ─── PROJECT 12: REACTION TIME REFLEX GAME ────────────────────────────────
  {
    id: 'reaction-time-game',
    title: 'Reaction Time Game',
    subtitle: 'Green LED + Arcade Button + LCD1602 + Buzzer',
    difficulty: 'Beginner',
    description:
      'Test your human reflexes down to the millisecond! Press Start, wait for the glowing Green LED & beep, then smash the 3D Arcade Button as fast as you can. Beat your personal best and share your score!',
    challengeGoal:
      'Wire a Push Button (D2), Green LED (D9 + 220Ω), Buzzer (D8), and LCD1602 to build a working millisecond reflex tester.',
    challengeChecks: {
      requiredTypes: ['button', 'led-green', 'resistor-220', 'buzzer', 'lcd1602'],
      minWires: 8,
      codeMustContain: ['digitalRead', 'digitalWrite', 'lcd.print'],
    },
    learnGuide: {
      howItWorks:
        'The Arduino waits a random suspense window while holding the Red WAIT LED high, then triggers a visual (Green GO! LED) + audio (piezo beep) stimulus. It uses millis() to measure the exact elapsed time until the arcade button pulls D2 LOW (INPUT_PULLUP), and prints your reaction speed in milliseconds on the LCD1602 and Serial Monitor.',
      keyConcepts: [
        {
          term: 'INPUT_PULLUP',
          explanation:
            'Button reads HIGH when released and LOW when pressed—no external pull-up resistor needed.',
        },
        {
          term: 'False-Start Detection',
          explanation:
            'Pressing before the green LED lights up triggers a foul buzzer tone.',
        },
        {
          term: 'Reaction Window (ms)',
          explanation:
            'Typical human visual reflex is 180–280 ms; under 180 ms is pro-gamer speed!',
        },
      ],
      wiringTable: [
        { from: '5V / GND', to: 'LCD1602, Button Pin 2, LED Cathodes, Buzzer (-)', purpose: 'Shared 5V power and ground rail distribution' },
        { from: 'D2', to: 'Push Button Pin 1 (INPUT_PULLUP)', purpose: 'Detects smash press when pulled LOW to GND' },
        { from: 'D9', to: '220Ω Resistor → Green LED (+)', purpose: 'Visual GO! stimulus beacon' },
        { from: 'D11', to: '220Ω Resistor → Red LED (+)', purpose: 'WAIT / Foul indicator beacon' },
        { from: 'D8', to: 'Piezo Buzzer (+)', purpose: 'Plays GO! beep and foul tone' },
      ],
    },
    components: [
      {
        id: 'btn_react',
        type: 'button',
        label: 'Smash Button',
        position: { x: -2.6, y: 0, z: -1.8 },
        state: { pressed: false },
      },
      {
        id: 'led_go',
        type: 'led-green',
        label: 'GO! LED',
        position: { x: -0.6, y: 0, z: -2.2 },
        state: { brightness: 0, burnt: false },
      },
      {
        id: 'res_go',
        type: 'resistor-220',
        label: 'R1 220Ω',
        position: { x: -0.6, y: 0, z: -1.0 },
        state: {},
      },
      {
        id: 'led_wait',
        type: 'led-red',
        label: 'WAIT LED',
        position: { x: 0.6, y: 0, z: -2.2 },
        state: { brightness: 0, burnt: false },
      },
      {
        id: 'res_wait',
        type: 'resistor-220',
        label: 'R2 220Ω',
        position: { x: 0.6, y: 0, z: -1.0 },
        state: {},
      },
      {
        id: 'buz_react',
        type: 'buzzer',
        label: 'Start Beep',
        position: { x: 2.8, y: 0, z: -1.0 },
        state: { buzzerFreq: 0 },
      },
      {
        id: 'lcd_react',
        type: 'lcd1602',
        label: 'Score LCD',
        position: { x: 2.8, y: 0, z: -2.6 },
        state: { lcdPowered: false, lcdLines: ['                ', '                '] },
      },
    ],
    wires: [
      { id: 'rct_5v', from: 'arduino:5V', to: 'bb:rail-top-pos-1', color: '#ef4444' },
      { id: 'rct_gnd', from: 'arduino:GND1', to: 'bb:rail-top-neg-1', color: '#1e293b' },
      { id: 'rct_btn_1', from: 'arduino:D2', to: 'comp:btn_react:p1', color: '#06b6d4' },
      { id: 'rct_btn_2', from: 'comp:btn_react:p2', to: 'bb:rail-top-neg-2', color: '#1e293b' },
      { id: 'rct_go_r1', from: 'arduino:D9', to: 'comp:res_go:p1', color: '#22c55e' },
      { id: 'rct_go_r2', from: 'comp:res_go:p2', to: 'comp:led_go:anode', color: '#22c55e' },
      { id: 'rct_go_c', from: 'comp:led_go:cathode', to: 'bb:rail-top-neg-5', color: '#1e293b' },
      { id: 'rct_wt_r1', from: 'arduino:D11', to: 'comp:res_wait:p1', color: '#ef4444' },
      { id: 'rct_wt_r2', from: 'comp:res_wait:p2', to: 'comp:led_wait:anode', color: '#ef4444' },
      { id: 'rct_wt_c', from: 'comp:led_wait:cathode', to: 'bb:rail-top-neg-6', color: '#1e293b' },
      { id: 'rct_bz_p', from: 'arduino:D8', to: 'comp:buz_react:pos', color: '#a855f7' },
      { id: 'rct_bz_n', from: 'comp:buz_react:neg', to: 'bb:rail-top-neg-9', color: '#1e293b' },
      { id: 'rct_lcd_v', from: 'comp:lcd_react:vcc', to: 'bb:rail-top-pos-7', color: '#ef4444' },
      { id: 'rct_lcd_g', from: 'comp:lcd_react:gnd', to: 'bb:rail-top-neg-7', color: '#1e293b' },
    ],
    blocks: [
      { id: 'rct_b1', section: 'setup', kind: 'serialBegin', params: { baud: 9600 } },
      { id: 'rct_b2', section: 'setup', kind: 'pinMode', params: { pin: 2, mode: 'INPUT_PULLUP' } },
      { id: 'rct_b3', section: 'setup', kind: 'pinMode', params: { pin: 9, mode: 'OUTPUT' } },
      { id: 'rct_b4', section: 'setup', kind: 'pinMode', params: { pin: 11, mode: 'OUTPUT' } },
      { id: 'rct_b5', section: 'setup', kind: 'lcdClear', params: {} },
      { id: 'rct_b6', section: 'setup', kind: 'lcdPrint', params: { text: 'PRESS TO START' } },
      { id: 'rct_b7', section: 'loop', kind: 'readDigital', params: { varName: 'btn', pin: 2 } },
      { id: 'rct_b8', section: 'loop', kind: 'digitalWrite', params: { pin: 11, value: 'HIGH' } },
      { id: 'rct_b9', section: 'loop', kind: 'delay', params: { ms: 800 } },
      { id: 'rct_b10', section: 'loop', kind: 'digitalWrite', params: { pin: 9, value: 'HIGH' } },
      { id: 'rct_b11', section: 'loop', kind: 'tone', params: { pin: 8, freq: 1000 } },
      { id: 'rct_b12', section: 'loop', kind: 'delay', params: { ms: 150 } },
      { id: 'rct_b13', section: 'loop', kind: 'noTone', params: { pin: 8 } },
    ],
    code: `// Project: Reaction Time Reflex Game
// Wait for GREEN LED + Beep, then smash the 3D Button!

int bestMs = 9999;

void setup() {
  Serial.begin(9600);
  pinMode(2, INPUT_PULLUP);
  pinMode(9, OUTPUT);
  pinMode(11, OUTPUT);
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("REFLEX TESTER");
  lcd.setCursor(0, 1);
  lcd.print("WAIT FOR GREEN!");
  Serial.println("Reaction Game Ready!");
}

void loop() {
  digitalWrite(9, LOW);
  digitalWrite(11, HIGH);
  delay(1200 + random(400, 1800));

  digitalWrite(11, LOW);
  digitalWrite(9, HIGH);
  tone(8, 1100);
  delay(90);
  noTone(8);

  int startMs = millis();
  while (digitalRead(2) == HIGH) {
    delay(10);
  }
  int reaction = millis() - startMs;
  digitalWrite(9, LOW);

  if (reaction < bestMs) {
    bestMs = reaction;
  }

  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("TIME: " + String(reaction) + " ms");
  lcd.setCursor(0, 1);
  lcd.print("BEST: " + String(bestMs) + " ms");
  Serial.println("REACTION=" + String(reaction) + "ms BEST=" + String(bestMs) + "ms");
  delay(1800);
}`,
  },

  // ─── PROJECT 13: WATER TANK ALARM ─────────────────────────────────────────
  {
    id: 'water-tank-alarm',
    title: 'Water Tank Alarm',
    subtitle: 'HC-SR04 + Pump Motor + L298N + LCD + Buzzer',
    difficulty: 'Intermediate',
    description:
      'Never let the rooftop tank overflow or run dry! An ultrasonic sensor on the lid measures the water level, the pump switches itself on and off, and the buzzer warns you when the tank is nearly empty or too full.',
    challengeGoal:
      'Wire an HC-SR04, LCD, Buzzer, and a pump motor through the L298N so the pump starts below 30% water and stops above 90%.',
    challengeChecks: {
      requiredTypes: ['ultrasonic', 'l298n', 'dc-motor', 'lcd1602', 'buzzer'],
      minWires: 14,
      codeMustContain: ['readUltrasonic', 'map', 'digitalWrite', 'lcd.print'],
    },
    learnGuide: {
      howItWorks:
        'The HC-SR04 sits on the tank lid and looks down, so a SHORT distance means a FULL tank. The Arduino uses map() to turn 45 cm (empty) to 5 cm (full) into 0–100%. Below 30% it starts the pump through the L298N driver, and it keeps pumping until 90%.',
      keyConcepts: [
        { term: 'Inverted map()', explanation: 'map(dist, 45, 5, 0, 100) flips the scale: less distance to the water gives a higher percentage.' },
        { term: 'Hysteresis', explanation: 'Using two limits (ON at 30%, OFF at 90%) stops the pump from switching on and off rapidly around a single level.' },
        { term: 'Motor Driver', explanation: 'An Arduino pin cannot supply enough current for a pump, so the L298N switches the motor power for it.' },
      ],
      wiringTable: [
        { from: '5V / GND', to: 'HC-SR04, L298N, LCD VCC/GND', purpose: 'Powers the sensor, driver and display' },
        { from: 'D7 / D6', to: 'HC-SR04 TRIG / ECHO', purpose: 'Measures the distance down to the water' },
        { from: 'D5', to: 'L298N ENA', purpose: 'Pump speed (PWM)' },
        { from: 'D9 / D10', to: 'L298N IN1 / IN2', purpose: 'Pump on/off and direction' },
        { from: 'L298N OUT1 / OUT2', to: 'Pump motor', purpose: 'Carries the motor current' },
        { from: 'D8', to: 'Piezo Buzzer (+)', purpose: 'Low-water and overflow alarm' },
        { from: 'A4 / A5', to: 'LCD SDA / SCL', purpose: 'I2C data & clock for the display' },
      ],
    },
    components: [
      { id: 'us_tank', type: 'ultrasonic', label: 'Tank Sensor', position: { x: -4.6, y: 0, z: -2.6 }, state: { distanceCm: 36 } },
      { id: 'l298n_tank', type: 'l298n', label: 'Pump Driver', position: { x: -1.2, y: 0, z: -2.6 }, state: { l298nPowered: false, channelASpeed: 0, channelBSpeed: 0 } },
      { id: 'motor_pump', type: 'dc-motor', label: 'Water Pump', position: { x: 1.8, y: 0, z: -2.6 }, state: { motorSpeed: 0 } },
      { id: 'lcd_tank', type: 'lcd1602', label: 'Level LCD', position: { x: 5.2, y: 0, z: -2.8 }, state: { lcdPowered: false, lcdLines: ['                ', '                '] } },
      { id: 'buz_tank', type: 'buzzer', label: 'Tank Alarm', position: { x: 8.2, y: 0, z: -2.4 }, state: { buzzerFreq: 0 } },
    ],
    wires: [
      { id: 'wt_5v', from: 'arduino:5V', to: 'bb:rail-top-pos-1', color: '#ef4444' },
      { id: 'wt_gnd', from: 'arduino:GND1', to: 'bb:rail-top-neg-1', color: '#1e293b' },
      { id: 'wt_us_v', from: 'comp:us_tank:vcc', to: 'bb:rail-top-pos-2', color: '#ef4444' },
      { id: 'wt_us_g', from: 'comp:us_tank:gnd', to: 'bb:rail-top-neg-2', color: '#1e293b' },
      { id: 'wt_us_t', from: 'arduino:D7', to: 'comp:us_tank:trig', color: '#06b6d4' },
      { id: 'wt_us_e', from: 'arduino:D6', to: 'comp:us_tank:echo', color: '#facc15' },
      { id: 'wt_dr_v', from: 'comp:l298n_tank:vcc', to: 'bb:rail-top-pos-4', color: '#ef4444' },
      { id: 'wt_dr_g', from: 'comp:l298n_tank:gnd', to: 'bb:rail-top-neg-4', color: '#1e293b' },
      { id: 'wt_ena', from: 'arduino:D5', to: 'comp:l298n_tank:ena', color: '#06b6d4' },
      { id: 'wt_in1', from: 'arduino:D9', to: 'comp:l298n_tank:in1', color: '#f97316' },
      { id: 'wt_in2', from: 'arduino:D10', to: 'comp:l298n_tank:in2', color: '#facc15' },
      { id: 'wt_m1', from: 'comp:l298n_tank:out1', to: 'comp:motor_pump:in1', color: '#3b82f6' },
      { id: 'wt_m2', from: 'comp:l298n_tank:out2', to: 'comp:motor_pump:in2', color: '#38bdf8' },
      { id: 'wt_lcd_v', from: 'comp:lcd_tank:vcc', to: 'bb:rail-top-pos-8', color: '#ef4444' },
      { id: 'wt_lcd_g', from: 'comp:lcd_tank:gnd', to: 'bb:rail-top-neg-8', color: '#1e293b' },
      { id: 'wt_sda', from: 'arduino:A4', to: 'comp:lcd_tank:sda', color: '#22c55e' },
      { id: 'wt_scl', from: 'arduino:A5', to: 'comp:lcd_tank:scl', color: '#facc15' },
      { id: 'wt_bz_p', from: 'arduino:D8', to: 'comp:buz_tank:pos', color: '#a855f7' },
      { id: 'wt_bz_n', from: 'comp:buz_tank:neg', to: 'bb:rail-top-neg-11', color: '#1e293b' },
    ],
    blocks: [
      { id: 'wt_b1', section: 'setup', kind: 'serialBegin', params: { baud: 9600 } },
      { id: 'wt_b2', section: 'setup', kind: 'pinMode', params: { pin: 9, mode: 'OUTPUT' } },
      { id: 'wt_b3', section: 'setup', kind: 'pinMode', params: { pin: 10, mode: 'OUTPUT' } },
      { id: 'wt_b4', section: 'setup', kind: 'analogWrite', params: { pin: 5, value: 255 } },
      { id: 'wt_b5', section: 'loop', kind: 'readUltrasonic', params: { varName: 'dist', trig: 7, echo: 6 } },
      { id: 'wt_b6', section: 'loop', kind: 'mapVar', params: { outVar: 'level', inVar: 'dist', inMin: 45, inMax: 5, outMin: 0, outMax: 100 } },
      { id: 'wt_b7', section: 'loop', kind: 'lcdClear', params: {} },
      { id: 'wt_b8', section: 'loop', kind: 'lcdPrint', params: { text: '="Water: " + String(level) + "%"' } },
      {
        id: 'wt_b9',
        section: 'loop',
        kind: 'ifBlock',
        params: { condition: 'level < 30' },
        thenBlocks: [
          { id: 'wt_b9a', section: 'loop', kind: 'digitalWrite', params: { pin: 9, value: 'HIGH' } },
          { id: 'wt_b9b', section: 'loop', kind: 'serialPrint', params: { text: 'Low water: pump ON' } },
        ],
        elseBlocks: [],
      },
      {
        id: 'wt_b10',
        section: 'loop',
        kind: 'ifBlock',
        params: { condition: 'level >= 90' },
        thenBlocks: [
          { id: 'wt_b10a', section: 'loop', kind: 'digitalWrite', params: { pin: 9, value: 'LOW' } },
          { id: 'wt_b10b', section: 'loop', kind: 'serialPrint', params: { text: 'Tank full: pump OFF' } },
        ],
        elseBlocks: [],
      },
      {
        id: 'wt_b11',
        section: 'loop',
        kind: 'ifBlock',
        params: { condition: 'level <= 15 || level >= 95' },
        thenBlocks: [{ id: 'wt_b11a', section: 'loop', kind: 'tone', params: { pin: 8, freq: 1200 } }],
        elseBlocks: [{ id: 'wt_b11b', section: 'loop', kind: 'noTone', params: { pin: 8 } }],
      },
      { id: 'wt_b12', section: 'loop', kind: 'delay', params: { ms: 300 } },
    ],
    code: `// Project 13: Water Tank Alarm
// Drag the obstacle cube: closer to the sensor = more water in the tank!
#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);

const int EMPTY_CM = 45;  // distance to the bottom of the tank
const int FULL_CM = 5;    // distance when the tank is full
const int PUMP_SPEED = 5; // L298N ENA
const int PUMP_IN1 = 9;
const int PUMP_IN2 = 10;
const int BUZZER = 8;

bool pumpOn = false;

void setPump(bool on) {
  pumpOn = on;
  digitalWrite(PUMP_IN1, on ? HIGH : LOW);
  digitalWrite(PUMP_IN2, LOW);
  analogWrite(PUMP_SPEED, on ? 255 : 0);
}

void setup() {
  Serial.begin(9600);
  pinMode(PUMP_SPEED, OUTPUT);
  pinMode(PUMP_IN1, OUTPUT);
  pinMode(PUMP_IN2, OUTPUT);
  lcd.init();
  lcd.backlight();
  setPump(false);
  Serial.println("Water Tank Alarm Ready!");
}

void loop() {
  int dist = readUltrasonic(7, 6);
  int level = constrain(map(dist, EMPTY_CM, FULL_CM, 0, 100), 0, 100);

  // Two limits (hysteresis) stop the pump from flickering on and off
  if (level < 30) setPump(true);
  if (level >= 90) setPump(false);

  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("Water: " + String(level) + "%");
  lcd.setCursor(0, 1);
  if (level >= 95) lcd.print("OVERFLOW ALERT!");
  else if (pumpOn) lcd.print("Pump: FILLING");
  else lcd.print("Pump: OFF");
  Serial.println("Level=" + String(level) + "% Pump=" + String(pumpOn));

  if (level <= 15 || level >= 95) {
    tone(BUZZER, level >= 95 ? 2000 : 900);
    delay(120);
    noTone(BUZZER);
  }
  delay(200);
}`,
  },

  // ─── PROJECT 14: AUTOMATIC TEMPERATURE FAN ────────────────────────────────
  {
    id: 'automatic-temperature-fan',
    title: 'Automatic Temperature Fan',
    subtitle: 'DHT11 + L298N + DC Motor + OLED',
    difficulty: 'Intermediate',
    description:
      'A fan that feels the heat! The DHT11 reads the room temperature, and the fan starts by itself at 28°C and spins faster as the room gets hotter. The OLED shows the temperature and the fan speed.',
    challengeGoal:
      'Wire a DHT11, an OLED, and a DC motor through the L298N so the fan starts at 28°C and speeds up with the temperature using PWM.',
    challengeChecks: {
      requiredTypes: ['dht11', 'l298n', 'dc-motor', 'oled128x64'],
      minWires: 14,
      codeMustContain: ['readTemperature', 'map', 'analogWrite', 'oled.print'],
    },
    learnGuide: {
      howItWorks:
        'The DHT11 sends the room temperature to pin D4. Below 28°C the fan stays off. Above that, map() turns 28–45°C into a PWM value from 110 to 255 on the L298N ENA pin, so a hotter room gives a faster fan.',
      keyConcepts: [
        { term: 'PWM Speed Control', explanation: 'analogWrite(5, 110–255) switches the motor power on and off very quickly; a longer ON time makes the fan faster.' },
        { term: 'Minimum Motor PWM', explanation: 'A real motor only hums at a very low PWM value, so the speed range starts at 110 instead of 0.' },
        { term: 'constrain()', explanation: 'Keeps the PWM value between 110 and 255 even when the temperature goes above 45°C.' },
      ],
      wiringTable: [
        { from: '5V / GND', to: 'DHT11, L298N, OLED VCC/GND', purpose: 'Powers all modules' },
        { from: 'D4', to: 'DHT11 DATA', purpose: 'Reads the room temperature' },
        { from: 'D5', to: 'L298N ENA', purpose: 'Fan speed (PWM)' },
        { from: 'D8 / D9', to: 'L298N IN1 / IN2', purpose: 'Fan direction' },
        { from: 'L298N OUT1 / OUT2', to: 'Fan motor', purpose: 'Carries the motor current' },
        { from: 'A4 / A5', to: 'OLED SDA / SCL', purpose: 'I2C data & clock bus' },
      ],
    },
    components: [
      { id: 'dht_fan', type: 'dht11', label: 'Room Sensor', position: { x: -4.4, y: 0, z: -2.2 }, state: { temperature: 32, humidity: 55 } },
      { id: 'l298n_fan', type: 'l298n', label: 'Fan Driver', position: { x: -1.2, y: 0, z: -2.6 }, state: { l298nPowered: false, channelASpeed: 0, channelBSpeed: 0 } },
      { id: 'motor_fan', type: 'dc-motor', label: 'Fan Motor', position: { x: 1.8, y: 0, z: -2.6 }, state: { motorSpeed: 0 } },
      { id: 'oled_fan', type: 'oled128x64', label: 'Fan Display', position: { x: 5.2, y: 0, z: -2.4 }, state: { oledPowered: false } },
    ],
    wires: [
      { id: 'tf_5v', from: 'arduino:5V', to: 'bb:rail-top-pos-1', color: '#ef4444' },
      { id: 'tf_gnd', from: 'arduino:GND1', to: 'bb:rail-top-neg-1', color: '#1e293b' },
      { id: 'tf_dht_v', from: 'comp:dht_fan:vcc', to: 'bb:rail-top-pos-2', color: '#ef4444' },
      { id: 'tf_dht_g', from: 'comp:dht_fan:gnd', to: 'bb:rail-top-neg-2', color: '#1e293b' },
      { id: 'tf_dht_d', from: 'arduino:D4', to: 'comp:dht_fan:data', color: '#06b6d4' },
      { id: 'tf_dr_v', from: 'comp:l298n_fan:vcc', to: 'bb:rail-top-pos-4', color: '#ef4444' },
      { id: 'tf_dr_g', from: 'comp:l298n_fan:gnd', to: 'bb:rail-top-neg-4', color: '#1e293b' },
      { id: 'tf_ena', from: 'arduino:D5', to: 'comp:l298n_fan:ena', color: '#a855f7' },
      { id: 'tf_in1', from: 'arduino:D8', to: 'comp:l298n_fan:in1', color: '#f97316' },
      { id: 'tf_in2', from: 'arduino:D9', to: 'comp:l298n_fan:in2', color: '#facc15' },
      { id: 'tf_m1', from: 'comp:l298n_fan:out1', to: 'comp:motor_fan:in1', color: '#3b82f6' },
      { id: 'tf_m2', from: 'comp:l298n_fan:out2', to: 'comp:motor_fan:in2', color: '#38bdf8' },
      { id: 'tf_ol_v', from: 'comp:oled_fan:vcc', to: 'bb:rail-top-pos-8', color: '#ef4444' },
      { id: 'tf_ol_g', from: 'comp:oled_fan:gnd', to: 'bb:rail-top-neg-8', color: '#1e293b' },
      { id: 'tf_sda', from: 'arduino:A4', to: 'comp:oled_fan:sda', color: '#22c55e' },
      { id: 'tf_scl', from: 'arduino:A5', to: 'comp:oled_fan:scl', color: '#facc15' },
    ],
    blocks: [
      { id: 'tf_b1', section: 'setup', kind: 'serialBegin', params: { baud: 9600 } },
      { id: 'tf_b2', section: 'setup', kind: 'pinMode', params: { pin: 5, mode: 'OUTPUT' } },
      { id: 'tf_b3', section: 'setup', kind: 'pinMode', params: { pin: 8, mode: 'OUTPUT' } },
      { id: 'tf_b4', section: 'setup', kind: 'pinMode', params: { pin: 9, mode: 'OUTPUT' } },
      { id: 'tf_b5', section: 'setup', kind: 'digitalWrite', params: { pin: 8, value: 'HIGH' } },
      { id: 'tf_b6', section: 'loop', kind: 'setVar', params: { varName: 'temp', value: 'dht.readTemperature(4)' } },
      {
        id: 'tf_b7',
        section: 'loop',
        kind: 'ifBlock',
        params: { condition: 'temp >= 28' },
        thenBlocks: [
          { id: 'tf_b7a', section: 'loop', kind: 'mapVar', params: { outVar: 'speed', inVar: 'temp', inMin: 28, inMax: 50, outMin: 110, outMax: 255 } },
          { id: 'tf_b7b', section: 'loop', kind: 'analogWrite', params: { pin: 5, value: 'speed' } },
        ],
        elseBlocks: [{ id: 'tf_b7c', section: 'loop', kind: 'analogWrite', params: { pin: 5, value: 0 } }],
      },
      { id: 'tf_b8', section: 'loop', kind: 'serialPrint', params: { text: '="Temp: " + String(temp) + " C"' } },
      { id: 'tf_b9', section: 'loop', kind: 'delay', params: { ms: 300 } },
    ],
    code: `// Project 14: Automatic Temperature Fan
// Tap the blue DHT11 sensor and raise the temperature to speed up the fan!

const int FAN_SPEED = 5; // L298N ENA (PWM)
const int FAN_IN1 = 8;
const int FAN_IN2 = 9;
const int START_TEMP = 28;
const int MAX_TEMP = 45;

void setup() {
  Serial.begin(9600);
  pinMode(FAN_SPEED, OUTPUT);
  pinMode(FAN_IN1, OUTPUT);
  pinMode(FAN_IN2, OUTPUT);
  digitalWrite(FAN_IN1, HIGH);
  digitalWrite(FAN_IN2, LOW);
  Serial.println("Automatic Fan Ready!");
}

void loop() {
  int temp = dht.readTemperature(4);

  int speed = 0;
  if (temp >= START_TEMP) {
    speed = constrain(map(temp, START_TEMP, MAX_TEMP, 110, 255), 110, 255);
  }
  analogWrite(FAN_SPEED, speed);

  int percent = map(speed, 0, 255, 0, 100);
  oled.clear();
  oled.setCursor(0, 12);
  oled.print("AUTO FAN");
  oled.setCursor(0, 28);
  oled.print("Temp: " + String(temp) + " C");
  oled.setCursor(0, 42);
  oled.print(speed > 0 ? "Fan : " + String(percent) + " %" : "Fan : OFF");
  oled.drawRect(4, 50, map(percent, 0, 100, 4, 116), 10);
  oled.display();

  Serial.println("Temp=" + String(temp) + "C Fan=" + String(percent) + "%");
  delay(300);
}`,
  },

  // ─── PROJECT 15: PASSWORD DOOR LOCK ───────────────────────────────────────
  {
    id: 'password-door-lock',
    title: 'Password Door Lock',
    subtitle: '3 Buttons + SG90 Servo + LCD + Buzzer',
    difficulty: 'Advanced',
    description:
      'Build a digital lock with a secret code! Press the three buttons in the right order (1-3-2-1) and the servo opens the door for 4 seconds. Three wrong tries lock the keypad.',
    challengeGoal:
      'Wire 3 buttons to D2, D3, D4, a servo to D9, a buzzer to D8, and an LCD so that only the correct 4-press code opens the door.',
    challengeChecks: {
      requiredTypes: ['button', 'servo', 'lcd1602', 'buzzer'],
      minWires: 14,
      codeMustContain: ['digitalRead', 'write', 'lcd.print', 'tone'],
    },
    learnGuide: {
      howItWorks:
        'The secret code is stored in an array. Each button press is saved in a second array, and after 4 presses a for loop compares the two, one number at a time. If every number matches, the servo turns to 90° and opens the door. After 3 wrong codes the keypad stops working for 5 seconds.',
      keyConcepts: [
        { term: 'Arrays', explanation: 'int secret[4] = {1, 3, 2, 1}; keeps four numbers under one name. secret[0] is the first one.' },
        { term: 'Waiting for Release', explanation: 'while (digitalRead(pin) == LOW) waits until you let go, so one long press is not counted many times.' },
        { term: 'Lockout', explanation: 'Blocking the keypad after 3 wrong tries makes guessing the code very slow — phones and ATMs do the same.' },
      ],
      wiringTable: [
        { from: 'D2 / D3 / D4', to: 'Button 1 / 2 / 3', purpose: 'Keypad inputs (INPUT_PULLUP)' },
        { from: 'GND', to: 'Other side of every button', purpose: 'A pressed button reads LOW' },
        { from: 'D9', to: 'Servo SIG', purpose: 'Moves the door: 0° locked, 90° open' },
        { from: 'D8', to: 'Piezo Buzzer (+)', purpose: 'Key beep, success and error sounds' },
        { from: 'A4 / A5', to: 'LCD SDA / SCL', purpose: 'I2C data & clock for the display' },
        { from: '5V / GND', to: 'Servo & LCD VCC/GND', purpose: 'Powers the servo and display' },
      ],
    },
    components: [
      { id: 'btn_k1', type: 'button', label: 'Key 1', position: { x: -4.8, y: 0, z: -2.0 }, state: { pressed: false } },
      { id: 'btn_k2', type: 'button', label: 'Key 2', position: { x: -3.2, y: 0, z: -2.0 }, state: { pressed: false } },
      { id: 'btn_k3', type: 'button', label: 'Key 3', position: { x: -1.6, y: 0, z: -2.0 }, state: { pressed: false } },
      { id: 'servo_door', type: 'servo', label: 'Door Servo', position: { x: 0.8, y: 0, z: -2.4 }, state: { servoAngle: 0 } },
      { id: 'lcd_door', type: 'lcd1602', label: 'Lock LCD', position: { x: 4.4, y: 0, z: -2.8 }, state: { lcdPowered: false, lcdLines: ['                ', '                '] } },
      { id: 'buz_door', type: 'buzzer', label: 'Lock Beeper', position: { x: 7.6, y: 0, z: -2.4 }, state: { buzzerFreq: 0 } },
    ],
    wires: [
      { id: 'dl_5v', from: 'arduino:5V', to: 'bb:rail-top-pos-1', color: '#ef4444' },
      { id: 'dl_gnd', from: 'arduino:GND1', to: 'bb:rail-top-neg-1', color: '#1e293b' },
      { id: 'dl_k1', from: 'arduino:D2', to: 'comp:btn_k1:p1', color: '#06b6d4' },
      { id: 'dl_k1g', from: 'comp:btn_k1:p2', to: 'bb:rail-top-neg-2', color: '#1e293b' },
      { id: 'dl_k2', from: 'arduino:D3', to: 'comp:btn_k2:p1', color: '#22c55e' },
      { id: 'dl_k2g', from: 'comp:btn_k2:p2', to: 'bb:rail-top-neg-3', color: '#1e293b' },
      { id: 'dl_k3', from: 'arduino:D4', to: 'comp:btn_k3:p1', color: '#facc15' },
      { id: 'dl_k3g', from: 'comp:btn_k3:p2', to: 'bb:rail-top-neg-4', color: '#1e293b' },
      { id: 'dl_sv_v', from: 'comp:servo_door:vcc', to: 'bb:rail-top-pos-6', color: '#ef4444' },
      { id: 'dl_sv_g', from: 'comp:servo_door:gnd', to: 'bb:rail-top-neg-6', color: '#1e293b' },
      { id: 'dl_sv_s', from: 'arduino:D9', to: 'comp:servo_door:sig', color: '#f97316' },
      { id: 'dl_lcd_v', from: 'comp:lcd_door:vcc', to: 'bb:rail-top-pos-9', color: '#ef4444' },
      { id: 'dl_lcd_g', from: 'comp:lcd_door:gnd', to: 'bb:rail-top-neg-9', color: '#1e293b' },
      { id: 'dl_sda', from: 'arduino:A4', to: 'comp:lcd_door:sda', color: '#22c55e' },
      { id: 'dl_scl', from: 'arduino:A5', to: 'comp:lcd_door:scl', color: '#facc15' },
      { id: 'dl_bz_p', from: 'arduino:D8', to: 'comp:buz_door:pos', color: '#a855f7' },
      { id: 'dl_bz_n', from: 'comp:buz_door:neg', to: 'bb:rail-top-neg-11', color: '#1e293b' },
    ],
    blocks: [
      { id: 'dl_b0', section: 'setup', kind: 'comment', params: { text: 'Simple 2-step lock: press key 1, then hold key 3' } },
      { id: 'dl_b1', section: 'setup', kind: 'serialBegin', params: { baud: 9600 } },
      { id: 'dl_b2', section: 'setup', kind: 'pinMode', params: { pin: 2, mode: 'INPUT_PULLUP' } },
      { id: 'dl_b3', section: 'setup', kind: 'pinMode', params: { pin: 4, mode: 'INPUT_PULLUP' } },
      { id: 'dl_b4', section: 'setup', kind: 'servoAttach', params: { pin: 9 } },
      { id: 'dl_b5', section: 'setup', kind: 'servoWrite', params: { angle: 0 } },
      { id: 'dl_b6', section: 'loop', kind: 'readDigital', params: { varName: 'key1', pin: 2 } },
      {
        id: 'dl_b7',
        section: 'loop',
        kind: 'ifBlock',
        params: { condition: 'key1 == LOW' },
        thenBlocks: [
          { id: 'dl_b7a', section: 'loop', kind: 'lcdClear', params: {} },
          { id: 'dl_b7b', section: 'loop', kind: 'lcdPrint', params: { text: 'Now hold key 3' } },
          { id: 'dl_b7c', section: 'loop', kind: 'delay', params: { ms: 1500 } },
          { id: 'dl_b7d', section: 'loop', kind: 'readDigital', params: { varName: 'key3', pin: 4 } },
          { id: 'dl_b7e', section: 'loop', kind: 'lcdClear', params: {} },
          {
            id: 'dl_b7f',
            section: 'loop',
            kind: 'ifBlock',
            params: { condition: 'key3 == LOW' },
            thenBlocks: [
              { id: 'dl_b7g', section: 'loop', kind: 'lcdPrint', params: { text: 'DOOR OPEN' } },
              { id: 'dl_b7h', section: 'loop', kind: 'servoWrite', params: { angle: 90 } },
              { id: 'dl_b7i', section: 'loop', kind: 'delay', params: { ms: 4000 } },
              { id: 'dl_b7j', section: 'loop', kind: 'servoWrite', params: { angle: 0 } },
              { id: 'dl_b7k', section: 'loop', kind: 'lcdClear', params: {} },
            ],
            elseBlocks: [
              { id: 'dl_b7l', section: 'loop', kind: 'lcdPrint', params: { text: 'WRONG CODE' } },
              { id: 'dl_b7m', section: 'loop', kind: 'tone', params: { pin: 8, freq: 200 } },
              { id: 'dl_b7n', section: 'loop', kind: 'delay', params: { ms: 400 } },
              { id: 'dl_b7o', section: 'loop', kind: 'noTone', params: { pin: 8 } },
            ],
          },
        ],
        elseBlocks: [],
      },
      { id: 'dl_b8', section: 'loop', kind: 'delay', params: { ms: 50 } },
    ],
    code: `// Project 15: Password Door Lock
// Secret code: 1-3-2-1. Change it in the secret[] array!
#include <Servo.h>
#include <LiquidCrystal_I2C.h>

Servo door;
LiquidCrystal_I2C lcd(0x27, 16, 2);

const int CODE_LENGTH = 4;
int secret[CODE_LENGTH] = {1, 3, 2, 1};
int entered[CODE_LENGTH];
int keyPins[3] = {2, 3, 4};

int count = 0;      // how many keys were pressed so far
int wrongTries = 0;

void showPrompt() {
  lcd.clear();
  lcd.setCursor(0, 0);
  lcd.print("ENTER CODE:");
  lcd.setCursor(0, 1);
  for (int i = 0; i < count; i++) lcd.print("*");
}

void beep(int freq, int ms) {
  tone(8, freq);
  delay(ms);
  noTone(8);
}

bool codeIsCorrect() {
  for (int i = 0; i < CODE_LENGTH; i++) {
    if (entered[i] != secret[i]) return false;
  }
  return true;
}

void openDoor() {
  wrongTries = 0;
  Serial.println("Correct code: door open");
  lcd.clear();
  lcd.print("WELCOME HOME!");
  door.write(90);
  beep(1500, 200);
  delay(4000);
  door.write(0);
  Serial.println("Door locked");
}

void rejectCode() {
  wrongTries++;
  Serial.println("Wrong code, try " + String(wrongTries));
  lcd.clear();
  lcd.print("WRONG CODE!");
  beep(200, 500);
  if (wrongTries >= 3) {
    lcd.setCursor(0, 1);
    lcd.print("LOCKED: WAIT 5s");
    Serial.println("Keypad locked for 5 seconds");
    delay(5000);
    wrongTries = 0;
  }
}

void setup() {
  Serial.begin(9600);
  for (int i = 0; i < 3; i++) pinMode(keyPins[i], INPUT_PULLUP);
  door.attach(9);
  door.write(0);
  lcd.init();
  lcd.backlight();
  showPrompt();
  Serial.println("Door lock ready. Enter the code!");
}

void loop() {
  for (int i = 0; i < 3; i++) {
    if (digitalRead(keyPins[i]) == LOW) {
      entered[count] = i + 1;
      count++;
      showPrompt();
      beep(1000, 60);
      while (digitalRead(keyPins[i]) == LOW) delay(10); // wait for release
    }
    if (count == CODE_LENGTH) {
      if (codeIsCorrect()) openDoor();
      else rejectCode();
      count = 0;
      showPrompt();
    }
  }
  delay(20);
}`,
  },
];
