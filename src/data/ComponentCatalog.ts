import { ComponentType } from '../types/circuit';

export const COMPONENT_CATALOG: {
  type: ComponentType;
  name: string;
  tag: string;
  accent: string;
}[] = [
  { type: 'led-red', name: 'Red LED', tag: '2V / PWM', accent: 'bg-red-500/20 border-red-500/40 text-red-300' },
  { type: 'led-green', name: 'Green LED', tag: '2V / PWM', accent: 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' },
  { type: 'led-blue', name: 'Blue LED', tag: '3V / PWM', accent: 'bg-blue-500/20 border-blue-500/40 text-blue-300' },
  { type: 'led-yellow', name: 'Yellow LED', tag: '2V / PWM', accent: 'bg-yellow-500/20 border-yellow-500/40 text-yellow-300' },
  { type: 'led-rgb', name: 'RGB LED', tag: '3-Ch PWM', accent: 'bg-fuchsia-500/20 border-fuchsia-500/40 text-fuchsia-300' },
  { type: 'resistor-220', name: '220Ω Resistor', tag: 'LED Safe', accent: 'bg-amber-500/20 border-amber-500/40 text-amber-200' },
  { type: 'resistor-1k', name: '1kΩ Resistor', tag: 'Pull/Limit', accent: 'bg-amber-600/20 border-amber-500/40 text-amber-200' },
  { type: 'resistor-10k', name: '10kΩ Resistor', tag: 'Pull-Down', accent: 'bg-orange-500/20 border-orange-500/40 text-orange-200' },
  { type: 'button', name: 'Push Button', tag: 'Tactile', accent: 'bg-rose-500/20 border-rose-500/40 text-rose-200' },
  { type: 'switch', name: 'Slide Switch', tag: 'SPST', accent: 'bg-cyan-500/20 border-cyan-500/40 text-cyan-200' },
  { type: 'potentiometer', name: 'Potentiometer', tag: '0–1023 A0', accent: 'bg-indigo-500/20 border-indigo-500/40 text-indigo-200' },
  { type: 'servo', name: 'SG90 Servo', tag: '0°–180°', accent: 'bg-sky-500/20 border-sky-500/40 text-sky-200' },
  { type: 'ultrasonic', name: 'HC-SR04 Sonar', tag: '2–400 cm', accent: 'bg-teal-500/20 border-teal-500/40 text-teal-200' },
  { type: 'buzzer', name: 'Piezo Buzzer', tag: 'tone() Hz', accent: 'bg-purple-500/20 border-purple-500/40 text-purple-200' },
  { type: 'lcd1602', name: 'LCD 16x2', tag: '2-Line Text', accent: 'bg-green-500/20 border-green-500/40 text-green-200' },
  { type: 'oled128x64', name: 'OLED 128x64', tag: 'I2C Graphics', accent: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200' },
  { type: 'dht11', name: 'DHT11 Sensor', tag: 'Temp & Hum', accent: 'bg-sky-500/20 border-sky-400/50 text-sky-200' },
  { type: 'ldr', name: 'LDR + Sun Orb', tag: 'Light 0–1023', accent: 'bg-amber-400/20 border-amber-400/50 text-amber-200' },
  { type: 'seven-seg', name: '7-Segment LED', tag: 'a–g + DP', accent: 'bg-rose-500/20 border-rose-400/50 text-rose-200' },
  { type: 'dc-motor', name: 'DC Gear Motor', tag: 'TT + Wheel', accent: 'bg-yellow-500/20 border-yellow-400/50 text-yellow-200' },
  { type: 'l298n', name: 'L298N Driver', tag: 'Dual H-Bridge', accent: 'bg-red-600/25 border-red-500/50 text-red-200' },
];
