/**
 * TutorialOverlay.tsx
 * Interactive per-project 3D Guided Tour & Hint Coach-Mark Overlay.
 * Provides tailored 4-step walkthroughs, explanations, 3D dotted Bezier wire demos,
 * 3D component spotlight rings, and pro hints for the ArduinoLab 3D projects.
 */

import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Hand, Lightbulb, Sparkles, X } from 'lucide-react';
import { PinRef } from '../types/circuit';
import { localizeTourStep, t } from '../i18n';

export interface TutorialStepConfig {
  id: string;
  title: string;
  instruction: string;
  hint?: string;
  /** CSS selector `[data-tour="..."]` for UI target; undefined = 3D scene target */
  targetSelector?: string;
  /** Hint badge for 3D scene steps */
  sceneCue?: string;
  /** Live 3D spotlight / dotted arc config for ThreeWorkbench */
  guide?: {
    mode: 'none' | 'focus-pin' | 'wire-demo' | 'drag-demo';
    pinA?: PinRef;
    pinB?: PinRef;
    componentId?: string;
  };
}

export const PROJECT_TUTORIALS: Record<string, TutorialStepConfig[]> = {
  'smart-traffic-light': [
    {
      id: 'run-sim',
      title: 'Step 1 · Power Up Traffic Light',
      instruction:
        'Tap the glowing RUN button to boot the Arduino Uno. Pins D9 (Green), D10 (Yellow), and D11 (Red) switch HIGH/LOW in a timed traffic loop.',
      hint: 'Each LED uses a 220Ω resistor in series to limit current (~13 mA) so it never burns out.',
      targetSelector: '[data-tour="run-btn"]',
    },
    {
      id: 'wire-3d',
      title: 'Step 2 · 3D Pin-to-Pin Wiring',
      instruction:
        'See the glowing dotted arc in 3D? Tap Pin A (e.g. D11) → pinch/pan if needed → tap Pin B to snap a jumper wire. Your first pin stays locked while you zoom!',
      hint: 'In Challenge Mode, use 1-Tap Auto-Wire or Ghosts to see missing connections in 3D.',
      sceneCue: '3D Dotted Arc Active — Tap Pin A → Pin B',
      guide: { mode: 'wire-demo', pinA: 'arduino:D11', pinB: 'comp:res_r:p1' },
    },
    {
      id: 'stage-view',
      title: 'Step 3 · Open Real 3D Intersection',
      instruction:
        'Tap "3D Scene" in the bottom dock to see a real 3D road intersection with a hooded Traffic Signal Pole driven live by your Arduino pins!',
      hint: 'You can switch back to Circuit View anytime to inspect voltages or edit code.',
      targetSelector: '[data-tour="stage-btn"]',
    },
    {
      id: 'learn-tab',
      title: 'Step 4 · Learn, Code & Parts Guide',
      instruction:
        'Open the Learn tab for circuit theory & pin-by-pin wiring tables, or switch to Code to edit delays with 1-tap Quick-Insert Chips!',
      hint: 'Try changing delay(2500) to delay(800) in C++ to speed up the traffic signal.',
      targetSelector: '[data-tour="learn-tab"]',
    },
  ],

  'ultrasonic-parking-radar': [
    {
      id: 'run-sim',
      title: 'Step 1 · Activate Sonar Radar',
      instruction:
        'Tap RUN to power the HC-SR04 Ultrasonic Sensor (Trig=D7, Echo=D6), 16×2 LCD, Warning LED (D11), and Piezo Buzzer (D8).',
      hint: 'HC-SR04 measures distance by timing a 40 kHz sound echo: distance = (duration × 0.034) / 2.',
      targetSelector: '[data-tour="run-btn"]',
    },
    {
      id: 'drag-3d',
      title: 'Step 2 · Move the 3D Obstacle',
      instruction:
        'Drag the Obstacle Cube in front of the HC-SR04 sensor (or tap the sensor to use the slider). Below 30 cm, the Red LED lights up and the buzzer beeps faster!',
      hint: 'Watch the 16×2 LCD screen update live with the exact distance in centimeters.',
      sceneCue: 'Drag the glowing Obstacle Cube closer/farther',
      guide: { mode: 'drag-demo', componentId: 'us1' },
    },
    {
      id: 'wire-3d',
      title: 'Step 3 · How Sonar Connects',
      instruction:
        'The dotted arc highlights Trig (D7 → HC-SR04). VCC connects to 5V, GND to GND, and Echo returns the pulse to D6.',
      hint: 'Use Scope (Multimeter) on D8 to see the buzzer frequency waveform live!',
      sceneCue: 'Arduino D7 (Trig) → HC-SR04 Ultrasonic',
      guide: { mode: 'wire-demo', pinA: 'arduino:D7', pinB: 'comp:us1:trig' },
    },
    {
      id: 'stage-view',
      title: 'Step 4 · Test in 3D Garage Bay',
      instruction:
        'Tap "3D Scene" in the bottom dock to back a real 3D car toward a garage wall with live floor radar arcs and warning beacon!',
      hint: 'Tap "Near (15cm)" in the Live 3D Scene card to trigger the critical parking alarm.',
      targetSelector: '[data-tour="stage-btn"]',
    },
  ],

  'automated-barrier-gate': [
    {
      id: 'run-sim',
      title: 'Step 1 · Boot Barrier Controller',
      instruction:
        'Tap RUN to start the Automated Gate Controller. It reads the HC-SR04 sensor (D7/D6) and commands the SG90 Servo Motor (D9).',
      hint: 'gateServo.write(90) lifts the barrier arm; gateServo.write(0) closes it.',
      targetSelector: '[data-tour="run-btn"]',
    },
    {
      id: 'wire-3d',
      title: 'Step 2 · Servo PWM Signal (D9)',
      instruction:
        'The dotted arc shows Arduino PWM pin D9~ connected to the SG90 Servo signal wire. Servo power goes to 5V and GND.',
      hint: 'PWM pins marked with (~) like D9 can generate 50 Hz servo control pulses.',
      sceneCue: 'Arduino D9~ → SG90 Servo Signal',
      guide: { mode: 'wire-demo', pinA: 'arduino:D9', pinB: 'comp:servo_gate:sig' },
    },
    {
      id: 'stage-view',
      title: 'Step 3 · Society Boom Barrier 3D',
      instruction:
        'Tap "3D Scene" to open the Society Entrance Gate! Use "Near (15cm)" or drag the car forward to watch the yellow boom barrier lift to 90° automatically.',
      hint: 'Notice the gate status lamp turns Green when the car is < 25 cm away.',
      targetSelector: '[data-tour="stage-btn"]',
    },
    {
      id: 'learn-tab',
      title: 'Step 4 · Inspect Code & Pinout',
      instruction:
        'Open Learn to see the full wiring table, or edit the 25 cm threshold in the Code tab to make the gate open earlier!',
      hint: 'Try changing "if (dist < 25)" to "if (dist < 40)" in the C++ editor.',
      targetSelector: '[data-tour="learn-tab"]',
    },
  ],

  'potentiometer-dimmer-fan': [
    {
      id: 'run-sim',
      title: 'Step 1 · Start Analog PWM Loop',
      instruction:
        'Tap RUN! The Arduino reads analog voltage (0–5V → 0–1023) from pin A0 and maps it to RGB LED brightness (0–255) and Servo angle (0°–180°).',
      hint: 'map(raw, 0, 1023, 0, 180) converts the 10-bit ADC value into servo degrees.',
      targetSelector: '[data-tour="run-btn"]',
    },
    {
      id: 'drag-3d',
      title: 'Step 2 · Rotate the 3D Knob',
      instruction:
        'Drag horizontally on the blue Potentiometer knob (or tap it for the slider) to sweep from 0 to 1023 and watch the RGB LED & Servo respond live!',
      hint: 'Tap Scope and probe A0 vs GND to watch the smooth analog voltage trace.',
      sceneCue: 'Drag the Potentiometer Knob left/right',
      guide: { mode: 'drag-demo', componentId: 'pot1' },
    },
    {
      id: 'wire-3d',
      title: 'Step 3 · Analog Input Wiring (A0)',
      instruction:
        'The potentiometer wiper pin connects to Analog Input A0, while its outer pins connect to 5V and GND as a voltage divider.',
      hint: 'Analog pins A0–A5 read continuous voltages, unlike digital HIGH/LOW pins.',
      sceneCue: 'Potentiometer Wiper → Arduino A0',
      guide: { mode: 'wire-demo', pinA: 'comp:pot1:wiper', pinB: 'arduino:A0' },
    },
    {
      id: 'stage-view',
      title: 'Step 4 · Open 3D Cockpit Gauge',
      instruction:
        'Tap "3D Scene" to see the Analog Dial Gauge, Glowing RGB Dome Lamp, and interactive 3D Rotary Knob in action!',
      hint: 'Spin the 3D knob left/right to sweep the glowing cyan needle.',
      targetSelector: '[data-tour="stage-btn"]',
    },
  ],

  'mini-arduino-piano': [
    {
      id: 'run-sim',
      title: 'Step 1 · Power the Arduino Synth',
      instruction:
        'Tap RUN to arm the 3 piano keys (D2, D3, D4 using INPUT_PULLUP) and Piezo Buzzer on D8.',
      hint: 'INPUT_PULLUP keeps unpressed pins HIGH (5V); pressing a button pulls it LOW (0V)!',
      targetSelector: '[data-tour="run-btn"]',
    },
    {
      id: 'drag-3d',
      title: 'Step 2 · Press 3D Push Buttons',
      instruction:
        'Tap the 3 Push Buttons on the breadboard to play C4 (262 Hz), E4 (330 Hz), and G4 (392 Hz) using real Web Audio square waves!',
      hint: 'Make sure Sound is unmuted in the top bar to hear the piezo tones.',
      sceneCue: 'Tap the 3D Push Buttons to play notes',
      guide: { mode: 'drag-demo', componentId: 'btn_c' },
    },
    {
      id: 'wire-3d',
      title: 'Step 3 · Piezo Buzzer Wiring (D8)',
      instruction:
        'Arduino D8 drives the Piezo Buzzer positive pin with tone(8, freq), and the negative pin returns to GND.',
      hint: 'You can change the frequencies in Code to compose your own melody!',
      sceneCue: 'Arduino D8 → Piezo Buzzer (+)',
      guide: { mode: 'wire-demo', pinA: 'arduino:D8', pinB: 'comp:buz_piano:pos' },
    },
    {
      id: 'stage-view',
      title: 'Step 4 · Play the 3D Piano Deck',
      instruction:
        'Tap "3D Scene" to open the full 3D Mini Piano Synth with large playable white keys and a pulsing speaker visualizer!',
      hint: 'Tap any of the 3 big white 3D keys directly on screen to play.',
      targetSelector: '[data-tour="stage-btn"]',
    },
  ],

  'autonomous-obstacle-rover': [
    {
      id: 'run-sim',
      title: 'Step 1 · Launch Autonomous Rover',
      instruction:
        'Tap RUN to boot the Arduino + L298N Dual H-Bridge Motor Driver and watch your 2-wheel rover scan the cyber arena!',
      hint: 'ENA (D5) and ENB (D6) control left/right wheel speed via PWM (0–255).',
      targetSelector: '[data-tour="run-btn"]',
    },
    {
      id: 'drag-3d',
      title: 'Step 2 · Drag Orange Arena Blocks',
      instruction:
        'Drag any of the 3 orange obstacle blocks into the rover’s path! When Sonar drops below 25 cm, the rover brakes, reverses, and turns smoothly.',
      hint: 'Watch the Sonar (cm), Left M1 %, and Right M2 % telemetry card update in real time.',
      sceneCue: 'Drag Orange Blocks in front of the Rover',
      guide: { mode: 'none' },
    },
    {
      id: 'learn-tab',
      title: 'Step 3 · H-Bridge & Differential Drive',
      instruction:
        'Open Learn to inspect how IN1–IN4 flip motor polarity to steer left/right, and check the full L298N + HC-SR04 wiring table.',
      hint: 'Spinning Left motor forward and Right motor backward turns the rover in place!',
      targetSelector: '[data-tour="learn-tab"]',
    },
    {
      id: 'rover-reset',
      title: 'Step 4 · Experiment & Reset',
      instruction:
        'Switch to Code to tune turn duration or speed, and tap "Reset Rover" anytime to return the car to the center.',
      hint: 'Tap "Rover" in the bottom dock anytime to switch back to Circuit Workbench.',
      targetSelector: '[data-tour="rover-btn"]',
    },
  ],

  'smart-weather-station': [
    {
      id: 'run-sim',
      title: 'Step 1 · Boot Weather Hub',
      instruction:
        'Tap RUN to read Temperature & Humidity from the DHT11 sensor (D4) and draw live graphics onto the I2C OLED 128×64 display (A4/A5).',
      hint: 'I2C uses only 2 data wires: SDA (A4) and SCL (A5) to send full pixel graphics!',
      targetSelector: '[data-tour="run-btn"]',
    },
    {
      id: 'drag-3d',
      title: 'Step 2 · Adjust Temp & Humidity',
      instruction:
        'Tap the blue DHT11 sensor on the workbench to adjust Temperature (0–50°C) and Humidity (20–90%) and watch the 3D OLED screen redraw!',
      hint: 'Check Serial Monitor in the bottom sheet to see logged weather readings.',
      sceneCue: 'Tap the DHT11 Sensor to change weather values',
      guide: { mode: 'drag-demo', componentId: 'dht_wx' },
    },
    {
      id: 'wire-3d',
      title: 'Step 3 · I2C Display Wiring (A4/A5)',
      instruction:
        'The dotted arc shows Arduino A4 (SDA) connected to the OLED display. A5 (SCL) provides the I2C clock signal.',
      hint: 'Every I2C device shares SDA & SCL, plus 5V and GND.',
      sceneCue: 'Arduino A4 (SDA) → OLED 128×64',
      guide: { mode: 'wire-demo', pinA: 'arduino:A4', pinB: 'comp:oled_wx:sda' },
    },
    {
      id: 'stage-view',
      title: 'Step 4 · Open 3D Weather Observatory',
      instruction:
        'Tap "3D Scene" to view the spinning Anemometer, live Thermometer bar, and giant 3D Weather Billboard!',
      hint: 'Higher humidity spins the anemometer faster and turns the sky orb blue.',
      targetSelector: '[data-tour="stage-btn"]',
    },
  ],

  'auto-street-light': [
    {
      id: 'run-sim',
      title: 'Step 1 · Start Dusk-to-Dawn Sensor',
      instruction:
        'Tap RUN! Arduino reads ambient light from the LDR Photoresistor on A1 and automatically switches the Street Light LED (D9) ON when dark.',
      hint: 'In darkness, LDR voltage drops below the threshold (e.g. < 400) and triggers digitalWrite(9, HIGH).',
      targetSelector: '[data-tour="run-btn"]',
    },
    {
      id: 'drag-3d',
      title: 'Step 2 · Drag the 3D Sun Orb',
      instruction:
        'Drag the glowing 3D Sun Orb up (bright day) or down (dark night) — or tap the LDR sensor for the Light slider!',
      hint: 'Watch the LED turn ON automatically as soon as light drops into night mode.',
      sceneCue: 'Drag the glowing 3D Sun Orb up/down',
      guide: { mode: 'drag-demo', componentId: 'ldr_st' },
    },
    {
      id: 'wire-3d',
      title: 'Step 3 · LDR Analog Signal (A1)',
      instruction:
        'The LDR signal pin connects to Analog Input A1 so the Arduino can measure smooth light levels from 0 to 1023.',
      hint: 'Try adjusting the darkness threshold in the Code tab!',
      sceneCue: 'Arduino A1 → LDR Signal Pin',
      guide: { mode: 'wire-demo', pinA: 'arduino:A1', pinB: 'comp:ldr_st:sig' },
    },
    {
      id: 'stage-view',
      title: 'Step 4 · Open 3D Night Street Lamp',
      instruction:
        'Tap "3D Scene" to see a real 3D Street Lamp Post! Tap "Night" (or drag the 3D Sun down) to illuminate the road.',
      hint: 'Tap "Day" to watch the street lamp switch back off automatically.',
      targetSelector: '[data-tour="stage-btn"]',
    },
  ],

  'digital-7seg-counter': [
    {
      id: 'run-sim',
      title: 'Step 1 · Boot Digital Counter',
      instruction:
        'Tap RUN to initialize the 7-Segment LED Display and Push Button (D2 with INPUT_PULLUP).',
      hint: 'Each segment (a–g) is an individual LED bar lit in patterns to form digits 0 through 9.',
      targetSelector: '[data-tour="run-btn"]',
    },
    {
      id: 'drag-3d',
      title: 'Step 2 · Tap the Push Button',
      instruction:
        'Tap the 3D Push Button on the breadboard to increment the counter from 0 → 1 → 2 ... → 9 and wrap back to 0!',
      hint: 'Software debounce prevents a single press from counting twice.',
      sceneCue: 'Tap the 3D Push Button to count up',
      guide: { mode: 'drag-demo', componentId: 'btn_cnt' },
    },
    {
      id: 'wire-3d',
      title: 'Step 3 · Button Input Pin (D2)',
      instruction:
        'Arduino D2 reads the button state using digitalRead(2) == LOW when pressed to ground.',
      hint: 'Check the Pins tab inside the bottom sheet to watch D2 flip HIGH/LOW live.',
      sceneCue: 'Arduino D2 → Push Button',
      guide: { mode: 'wire-demo', pinA: 'arduino:D2', pinB: 'comp:btn_cnt:p1' },
    },
    {
      id: 'stage-view',
      title: 'Step 4 · Open 3D Token Counter Kiosk',
      instruction:
        'Tap "3D Scene" to see the giant glowing 3D 7-Segment Kiosk and tap the big arcade button directly in 3D!',
      hint: 'Great for scoreboards, bank token counters, and digital clocks.',
      targetSelector: '[data-tour="stage-btn"]',
    },
  ],

  'water-tank-alarm': [
    {
      id: 'run-sim',
      title: 'Step 1 · Start the Tank Controller',
      instruction:
        'Tap RUN. The HC-SR04 (D7/D6) measures the gap to the water, the LCD shows the level, and the pump starts because the tank is below 30%.',
      hint: 'A SHORT distance means a FULL tank, because the sensor looks down from the lid.',
      targetSelector: '[data-tour="run-btn"]',
    },
    {
      id: 'drag-3d',
      title: 'Step 2 · Change the Water Level',
      instruction:
        'Drag the orange cube away from the sensor to empty the tank, then watch the pump fill it again. At 90% it stops by itself!',
      hint: 'Below 15% or above 95% the buzzer sounds an alarm.',
      sceneCue: 'Drag the orange cube to change the water level',
      guide: { mode: 'drag-demo', componentId: 'us_tank' },
    },
    {
      id: 'wire-3d',
      title: 'Step 3 · Pump Control Wire (D9)',
      instruction:
        'The dotted arc shows D9 connected to L298N IN1. HIGH starts the pump, LOW stops it. ENA (D5) sets the speed.',
      hint: 'Never connect a pump directly to an Arduino pin: it needs too much current.',
      sceneCue: 'Arduino D9 → L298N IN1',
      guide: { mode: 'wire-demo', pinA: 'arduino:D9', pinB: 'comp:l298n_tank:in1' },
    },
    {
      id: 'stage-view',
      title: 'Step 4 · Open the 3D Rooftop Tank',
      instruction:
        'Tap "3D Scene" to see the real tank fill up. Tap "Use Water" to drain it or drag the water up and down!',
      hint: 'The orange ring marks 30% and the green ring marks 90%.',
      targetSelector: '[data-tour="stage-btn"]',
    },
  ],

  'automatic-temperature-fan': [
    {
      id: 'run-sim',
      title: 'Step 1 · Start the Smart Fan',
      instruction:
        'Tap RUN. The DHT11 (D4) reads the room temperature, and the fan motor starts because the room is hotter than 28°C.',
      hint: 'The OLED shows the live temperature and the fan speed in percent.',
      targetSelector: '[data-tour="run-btn"]',
    },
    {
      id: 'drag-3d',
      title: 'Step 2 · Heat Up the Room',
      instruction:
        'Tap the blue DHT11 sensor and move the Temperature slider. The hotter the room, the faster the motor spins!',
      hint: 'Go below 28°C and the fan switches itself off.',
      sceneCue: 'Tap the DHT11 Sensor to change the temperature',
      guide: { mode: 'drag-demo', componentId: 'dht_fan' },
    },
    {
      id: 'wire-3d',
      title: 'Step 3 · Speed Control Wire (D5)',
      instruction:
        'The dotted arc shows D5~ connected to L298N ENA. Its PWM signal sets how fast the motor spins.',
      hint: 'Only pins marked with (~) can create PWM signals.',
      sceneCue: 'Arduino D5 (PWM) → L298N ENA',
      guide: { mode: 'wire-demo', pinA: 'arduino:D5', pinB: 'comp:l298n_fan:ena' },
    },
    {
      id: 'stage-view',
      title: 'Step 4 · Open the 3D Room',
      instruction:
        'Tap "3D Scene" to see the fan in a real room. Move the temperature slider and watch the ribbons fly!',
      hint: 'The sky in the window turns orange on a hot day.',
      targetSelector: '[data-tour="stage-btn"]',
    },
  ],

  'password-door-lock': [
    {
      id: 'run-sim',
      title: 'Step 1 · Arm the Door Lock',
      instruction:
        'Tap RUN. The LCD asks for the code and the servo (D9) keeps the door locked at 0°.',
      hint: 'Turn the sound on to hear a beep for every key.',
      targetSelector: '[data-tour="run-btn"]',
    },
    {
      id: 'drag-3d',
      title: 'Step 2 · Enter the Secret Code',
      instruction:
        'Tap the 3 buttons in this order: 1, 3, 2, 1. The LCD shows a star for each key and then the servo opens the door!',
      hint: 'Try a wrong code 3 times: the keypad locks for 5 seconds.',
      sceneCue: 'Tap the 3D buttons: 1 → 3 → 2 → 1',
      guide: { mode: 'drag-demo', componentId: 'btn_k1' },
    },
    {
      id: 'wire-3d',
      title: 'Step 3 · Button Wiring (D2)',
      instruction:
        'The dotted arc shows D2 connected to Key 1. The other side goes to GND, so a pressed key reads LOW.',
      hint: 'INPUT_PULLUP keeps the pin HIGH while nobody presses the key.',
      sceneCue: 'Arduino D2 → Key 1',
      guide: { mode: 'wire-demo', pinA: 'arduino:D2', pinB: 'comp:btn_k1:p1' },
    },
    {
      id: 'stage-view',
      title: 'Step 4 · Open the 3D Front Door',
      instruction:
        'Tap "3D Scene", press the big keys 1-3-2-1 and watch the front door swing open!',
      hint: 'Change the numbers in secret[] in the Code tab to set your own code.',
      targetSelector: '[data-tour="stage-btn"]',
    },
  ],
};

export const TUTORIAL_STEPS: TutorialStepConfig[] = PROJECT_TUTORIALS['smart-traffic-light'];

export function getProjectTutorialSteps(projectId: string): TutorialStepConfig[] {
  return PROJECT_TUTORIALS[projectId] ?? TUTORIAL_STEPS;
}

interface TutorialOverlayProps {
  active: boolean;
  projectId: string;
  projectTitle: string;
  stepIndex: number;
  drawerOpen: boolean;
  onPrev: () => void;
  onNext: () => void;
  onSkip: () => void;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  active,
  projectId,
  projectTitle,
  stepIndex,
  drawerOpen,
  onPrev,
  onNext,
  onSkip,
}) => {
  const [rect, setRect] = useState<DOMRect | null>(null);
  const steps = getProjectTutorialSteps(projectId);
  const step = steps[stepIndex] && localizeTourStep(projectId in PROJECT_TUTORIALS ? projectId : 'smart-traffic-light', steps[stepIndex]);
  const isFreeProject = projectId === 'smart-traffic-light';

  useEffect(() => {
    if (!active || !step?.targetSelector) {
      setRect(null);
      return;
    }

    const updateRect = () => {
      const el = document.querySelector(step.targetSelector!);
      if (el) {
        const r = el.getBoundingClientRect();
        const host = document.getElementById('mobile-frame-viewport');
        if (host) {
          const hr = host.getBoundingClientRect();
          setRect(new DOMRect(r.left - hr.left, r.top - hr.top, r.width, r.height));
        } else {
          setRect(r);
        }
      } else {
        setRect(null);
      }
    };

    updateRect();
    const interval = window.setInterval(updateRect, 250);
    window.addEventListener('resize', updateRect);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('resize', updateRect);
    };
  }, [active, step]);

  if (!active || !step) return null;

  const isLast = stepIndex >= steps.length - 1;

  return (
    <div className="fixed inset-0 z-50 pointer-events-none">
      {/* Animated Dotted Spotlight Ring around live UI Target */}
      {rect && (
        <div
          className="fixed pointer-events-none transition-all duration-300"
          style={{
            left: rect.left - 7,
            top: rect.top - 7,
            width: rect.width + 14,
            height: rect.height + 14,
          }}
        >
          <div className="w-full h-full rounded-2xl border-2 border-dashed border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.65)] animate-pulse" />
          {/* Bouncing Hand Pointer */}
          <div
            className={`absolute left-1/2 -translate-x-1/2 flex flex-col items-center animate-bounce ${
              rect.top > 320 ? '-top-9' : '-bottom-9'
            }`}
          >
            <div className="px-2 py-1 rounded-full bg-amber-400 text-slate-950 shadow-lg flex items-center gap-1 text-[10px] font-extrabold">
              <Hand className="w-3.5 h-3.5" />{t('TAP')}</div>
          </div>
        </div>
      )}

      {/* Non-blocking Floating Game-HUD Instruction Pill */}
      <div
        className={`fixed left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-sm pointer-events-auto transition-all duration-300 ${
          drawerOpen
            ? 'bottom-[calc(min(50dvh,100dvh-var(--safe-top,env(safe-area-inset-top,0px))-var(--ad-dock-bottom,0px)-84px)+56px+var(--ad-dock-bottom,0px)+var(--dock-safe-bottom,0px))]'
            : 'bottom-[calc(104px+var(--ad-dock-bottom,0px)+var(--dock-safe-bottom,0px))]'
        }`}
      >
        <div className="glass-panel rounded-2xl p-3.5 border-amber-400/60 shadow-2xl shadow-amber-950/50 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-display inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-amber-300 truncate">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 animate-spin" style={{ animationDuration: '4s' }} />
                <span className="truncate">{step.title}</span>
              </span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[9px] font-extrabold shrink-0 ${
                  isFreeProject
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                    : 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                }`}
              >
                {isFreeProject ? t('FREE') : t('GUIDE')}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[10px] font-mono-code text-slate-400">
                {stepIndex + 1}/{steps.length}
              </span>
              <button
                onClick={onSkip}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                title={t('Close Tutorial')}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="text-[10px] font-semibold text-teal-300/90 -mt-1 truncate">
            {projectTitle}
          </div>

          <p className="text-xs text-slate-100 leading-relaxed">{step.instruction}</p>

          {step.hint && (
            <div className="px-2.5 py-1.5 rounded-xl bg-cyan-950/55 border border-cyan-400/35 text-[11px] text-cyan-100 flex items-start gap-1.5">
              <Lightbulb className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
              <span className="leading-snug">{step.hint}</span>
            </div>
          )}

          {step.sceneCue && (
            <div className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-dashed border-amber-400/50 text-[11px] font-semibold text-amber-200 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping shrink-0" />
              <span>{step.sceneCue}</span>
            </div>
          )}

          <div className="flex items-center justify-between pt-0.5 gap-2">
            <div className="flex items-center gap-1.5">
              <button
                onClick={onSkip}
                className="text-[11px] text-slate-400 hover:text-slate-200 font-medium px-2 py-1"
              >{t('Skip')}</button>
              {stepIndex > 0 && (
                <button
                  onClick={onPrev}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold"
                >
                  <ArrowLeft className="w-3 h-3" />
                  <span>{t('Back')}</span>
                </button>
              )}
            </div>
            <button
              onClick={onNext}
              className="btn-3d btn-3d-amber inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl font-display font-bold text-xs"
            >
              <span>{isLast ? t('Finish!') : t('Next')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
