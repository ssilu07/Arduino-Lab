/**
 * ComponentGuideData.ts
 * Educational datasheets, pinout tables, safety tips, and copyable C++ snippets
 * for all 21 interactive 3D hardware components in ArduinoLab 3D.
 */

import { ComponentType } from '../types/circuit';

export interface ComponentGuideInfo {
  type: ComponentType;
  title: string;
  summary: string;
  pins: { name: string; role: string }[];
  tip: string;
  snippet: string;
}

export const COMPONENT_GUIDES: Record<ComponentType, ComponentGuideInfo> = {
  'led-red': {
    type: 'led-red',
    title: 'Red LED (Light Emitting Diode)',
    summary: 'Emits red light when current flows from Anode (+) to Cathode (-). Supports smooth dimming via PWM (~ pins).',
    pins: [
      { name: 'Anode (+)', role: 'Connect via 220Ω resistor to a Digital/PWM pin (e.g. D9, D11)' },
      { name: 'Cathode (-)', role: 'Connect to GND (0V)' },
    ],
    tip: 'Never wire an LED directly to 5V without a 220Ω resistor — overcurrent will POP and burn it out!',
    snippet: `pinMode(9, OUTPUT);\ndigitalWrite(9, HIGH);   // Full ON\nanalogWrite(9, 128);   // 50% PWM brightness`,
  },
  'led-green': {
    type: 'led-green',
    title: 'Green LED',
    summary: 'Emits green light when forward-biased. Ideal for status indicators and traffic light systems.',
    pins: [
      { name: 'Anode (+)', role: 'Connect via 220Ω resistor to a Digital/PWM pin' },
      { name: 'Cathode (-)', role: 'Connect to GND' },
    ],
    tip: 'Always place a 220Ω resistor in series to limit current to ~15mA.',
    snippet: `pinMode(9, OUTPUT);\ndigitalWrite(9, HIGH);`,
  },
  'led-blue': {
    type: 'led-blue',
    title: 'Blue LED',
    summary: 'High-efficiency blue LED. Works with both digital ON/OFF and analogWrite() PWM fading.',
    pins: [
      { name: 'Anode (+)', role: 'Connect via 220Ω resistor to a Digital/PWM pin' },
      { name: 'Cathode (-)', role: 'Connect to GND' },
    ],
    tip: 'Use PWM pins (D3, D5, D6, D9, D10, D11) for smooth breathing effects.',
    snippet: `for (int b = 0; b <= 255; b += 15) {\n  analogWrite(11, b);\n  delay(30);\n}`,
  },
  'led-yellow': {
    type: 'led-yellow',
    title: 'Yellow LED',
    summary: 'Amber-yellow indicator LED commonly used for caution signals and street lights.',
    pins: [
      { name: 'Anode (+)', role: 'Connect via 220Ω resistor to a Digital/PWM pin' },
      { name: 'Cathode (-)', role: 'Connect to GND' },
    ],
    tip: 'Always pair with a 220Ω resistor before connecting to 5V.',
    snippet: `pinMode(10, OUTPUT);\ndigitalWrite(10, HIGH);`,
  },
  'led-rgb': {
    type: 'led-rgb',
    title: 'RGB LED (Common Cathode)',
    summary: 'Combines Red, Green, and Blue diodes in one lens to mix millions of colors using PWM.',
    pins: [
      { name: 'R / G / B', role: 'Connect each channel to a PWM pin (e.g. D11, D10, D9)' },
      { name: 'GND', role: 'Common Cathode — connect to GND' },
    ],
    tip: 'Mix colors by varying analogWrite(pin, 0..255) on R, G, and B channels.',
    snippet: `analogWrite(11, 255); // Red\nanalogWrite(10, 80);  // Green\nanalogWrite(9, 200);  // Blue`,
  },
  'resistor-220': {
    type: 'resistor-220',
    title: '220Ω Resistor (Red-Red-Brown-Gold)',
    summary: 'Limits electrical current to safe levels (~13–15mA at 5V) so LEDs do not burn out.',
    pins: [
      { name: 'Pin 1 / Pin 2', role: 'Non-polarized — either side can face power or the LED' },
    ],
    tip: 'Place between the Arduino output pin and the LED Anode (+).',
    snippet: `// Hardware protection component — no code needed!`,
  },
  'resistor-1k': {
    type: 'resistor-1k',
    title: '1kΩ Resistor (Brown-Black-Red-Gold)',
    summary: 'Medium resistance (1,000 Ohms) used for signal limiting, transistors, and dim LEDs.',
    pins: [
      { name: 'Pin 1 / Pin 2', role: 'Non-polarized — bidirectional' },
    ],
    tip: 'Use the Multimeter Probe mode across Pin 1 and Pin 2 to measure 1000Ω.',
    snippet: `// Hardware component — measures 1000 Ohms on Multimeter`,
  },
  'resistor-10k': {
    type: 'resistor-10k',
    title: '10kΩ Resistor (Brown-Black-Orange-Gold)',
    summary: 'High resistance (10,000 Ohms) used as a pull-up or pull-down resistor for buttons and sensors.',
    pins: [
      { name: 'Pin 1 / Pin 2', role: 'Non-polarized — bidirectional' },
    ],
    tip: 'Prevents floating input pins from reading random noise.',
    snippet: `// Or use internal pull-up in code:\npinMode(2, INPUT_PULLUP);`,
  },
  button: {
    type: 'button',
    title: 'Tactile Push Button',
    summary: 'Momentary switch that connects Pin 1 and Pin 2 only while pressed/held in 3D.',
    pins: [
      { name: 'Pin 1', role: 'Connect to Digital Input pin (e.g. D2 with INPUT_PULLUP)' },
      { name: 'Pin 2', role: 'Connect to GND' },
    ],
    tip: 'With INPUT_PULLUP, digitalRead() returns LOW (0) when pressed and HIGH (1) when released!',
    snippet: `pinMode(2, INPUT_PULLUP);\nif (digitalRead(2) == LOW) {\n  Serial.println("Button Pressed!");\n}`,
  },
  switch: {
    type: 'switch',
    title: 'Slide Switch (SPST)',
    summary: 'Latching toggle switch — tap it in 3D to flip between ON (closed) and OFF (open).',
    pins: [
      { name: 'Pin 1', role: 'Connect to Digital Input pin or power rail' },
      { name: 'Pin 2', role: 'Connect to GND or load' },
    ],
    tip: 'Great for mode selection (e.g. Manual vs Auto mode).',
    snippet: `pinMode(3, INPUT_PULLUP);\nbool isOn = (digitalRead(3) == LOW);`,
  },
  potentiometer: {
    type: 'potentiometer',
    title: 'Rotary Potentiometer (10kΩ)',
    summary: 'Variable voltage divider knob. Drag it in 3D to output 0V–5V (0–1023) to an Analog pin.',
    pins: [
      { name: 'VCC', role: 'Connect to 5V' },
      { name: 'SIG (Wiper)', role: 'Connect to Analog Input (A0–A5)' },
      { name: 'GND', role: 'Connect to GND' },
    ],
    tip: 'Use map(val, 0, 1023, 0, 180) to convert knob position into a Servo angle or PWM value.',
    snippet: `int val = analogRead(A0); // 0..1023\nint pwm = map(val, 0, 1023, 0, 255);\nanalogWrite(9, pwm);`,
  },
  servo: {
    type: 'servo',
    title: 'SG90 Micro Servo Motor',
    summary: 'Precision geared motor that rotates its white horn to an exact angle between 0° and 180°.',
    pins: [
      { name: 'VCC', role: 'Connect to 5V' },
      { name: 'SIG', role: 'Connect to a Digital/PWM pin (e.g. D9)' },
      { name: 'GND', role: 'Connect to GND' },
    ],
    tip: 'Always call servo.attach(pin) in setup() before calling servo.write(angle).',
    snippet: `#include <Servo.h>\nServo myServo;\nvoid setup() { myServo.attach(9); }\nvoid loop() { myServo.write(90); }`,
  },
  ultrasonic: {
    type: 'ultrasonic',
    title: 'HC-SR04 Ultrasonic Distance Sensor',
    summary: 'Measures distance (2–400 cm) using sonar pulses. Drag the orange 3D obstacle cube to test!',
    pins: [
      { name: 'VCC', role: 'Connect to 5V' },
      { name: 'TRIG', role: 'Trigger pin (e.g. D7)' },
      { name: 'ECHO', role: 'Echo pin (e.g. D6)' },
      { name: 'GND', role: 'Connect to GND' },
    ],
    tip: 'Use readUltrasonic(trigPin, echoPin) in the simulator to get instant distance in cm.',
    snippet: `int dist = readUltrasonic(7, 6);\nSerial.println("Dist: " + String(dist) + " cm");`,
  },
  buzzer: {
    type: 'buzzer',
    title: 'Piezo Buzzer',
    summary: 'Generates real musical notes & alarm beeps using Web Audio square-wave synthesis.',
    pins: [
      { name: 'POS (+)', role: 'Connect to Digital pin (e.g. D8)' },
      { name: 'NEG (-)', role: 'Connect to GND' },
    ],
    tip: 'Use tone(pin, freqHz) to start a note and noTone(pin) to silence it.',
    snippet: `tone(8, 440);  // Play A4 (440 Hz)\ndelay(300);\nnoTone(8);     // Stop sound`,
  },
  lcd1602: {
    type: 'lcd1602',
    title: '16×2 Character LCD Display',
    summary: 'Backlit green/cyan screen displaying 2 rows of 16 monospace characters.',
    pins: [
      { name: 'VCC', role: 'Connect to 5V' },
      { name: 'GND', role: 'Connect to GND' },
      { name: 'SDA / SCL', role: 'I2C Data & Clock lines' },
    ],
    tip: 'Call lcd.clear() before updating text so old characters do not remain on screen.',
    snippet: `lcd.clear();\nlcd.setCursor(0, 0);\nlcd.print("Hello Arduino!");`,
  },
  oled128x64: {
    type: 'oled128x64',
    title: 'OLED 128×64 I2C Display',
    summary: 'High-contrast pixel graphics display supporting text, rectangles, circles, and lines.',
    pins: [
      { name: 'VCC', role: 'Connect to 5V' },
      { name: 'GND', role: 'Connect to GND' },
      { name: 'SDA / SCL', role: 'Connect to A4 (SDA) & A5 (SCL)' },
    ],
    tip: 'Always call oled.display() after drawing shapes/text to push the frame to the screen!',
    snippet: `oled.clear();\noled.setCursor(0, 12);\noled.print("Temp: 26 C");\noled.drawRect(0, 28, 100, 14);\noled.display();`,
  },
  dht11: {
    type: 'dht11',
    title: 'DHT11 Temperature & Humidity Sensor',
    summary: 'Measures ambient temperature (0–50°C) and relative humidity (20–90%). Tap in 3D to adjust sliders.',
    pins: [
      { name: 'VCC', role: 'Connect to 5V' },
      { name: 'DATA', role: 'Connect to Digital pin (e.g. D4)' },
      { name: 'GND', role: 'Connect to GND' },
    ],
    tip: 'Tap the DHT11 sensor in 3D to simulate hot/cold or humid weather live!',
    snippet: `int t = dht.readTemperature(4);\nint h = dht.readHumidity(4);\nSerial.println(String(t) + "C " + String(h) + "%");`,
  },
  ldr: {
    type: 'ldr',
    title: 'LDR Photoresistor + 3D Sun Orb',
    summary: 'Light-dependent resistor whose analog output (0–1023) changes as you drag the glowing 3D Sun Orb.',
    pins: [
      { name: 'VCC', role: 'Connect to 5V' },
      { name: 'SIG', role: 'Connect to Analog Input (e.g. A1)' },
      { name: 'GND', role: 'Connect to GND' },
    ],
    tip: 'High values (~800–1023) mean bright light; low values (< 350) mean darkness!',
    snippet: `int light = analogRead(A1);\nif (light < 400) digitalWrite(9, HIGH); // Night ON`,
  },
  'seven-seg': {
    type: 'seven-seg',
    title: '7-Segment LED Display',
    summary: 'Classic numeric display with 7 glowing red segments (a–g) + decimal point (dp).',
    pins: [
      { name: 'a..g, dp', role: 'Connect to Digital pins or control via displayDigit(0..9)' },
      { name: 'GND', role: 'Common Cathode — connect to GND' },
    ],
    tip: 'Use the built-in displayDigit(n) helper for instant 0–9 counting, or drive segments a–g individually!',
    snippet: `for (int i = 0; i <= 9; i++) {\n  displayDigit(i);\n  delay(500);\n}`,
  },
  'dc-motor': {
    type: 'dc-motor',
    title: 'TT DC Gear Motor + Wheel',
    summary: 'Spins clockwise or counter-clockwise depending on polarity across IN1 and IN2.',
    pins: [
      { name: 'IN1 (+)', role: 'Connect to L298N OUT1 or Digital/PWM pin' },
      { name: 'IN2 (-)', role: 'Connect to L298N OUT2 or GND' },
    ],
    tip: 'Pair with the L298N Dual H-Bridge driver to reverse direction safely using Arduino logic pins.',
    snippet: `// Driven via L298N or PWM:\nanalogWrite(5, 200);`,
  },
  l298n: {
    type: 'l298n',
    title: 'L298N Dual H-Bridge Motor Driver',
    summary: 'Controls speed (ENA/ENB PWM) and direction (IN1–IN4) of two DC motors simultaneously.',
    pins: [
      { name: 'VCC / GND', role: 'Power supply (5V/VIN) & Ground' },
      { name: 'ENA, IN1, IN2', role: 'Motor A speed (PWM) & direction' },
      { name: 'ENB, IN3, IN4', role: 'Motor B speed (PWM) & direction' },
      { name: 'OUT1..OUT4', role: 'Connect to DC Motors' },
    ],
    tip: 'Set IN1=HIGH, IN2=LOW for Forward; IN1=LOW, IN2=HIGH for Reverse.',
    snippet: `analogWrite(5, 180);   // ENA speed\ndigitalWrite(2, HIGH); // IN1\ndigitalWrite(3, LOW);  // IN2`,
  },
};
