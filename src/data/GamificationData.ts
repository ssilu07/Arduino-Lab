/**
 * GamificationData.ts
 * Complete offline gamification & comprehension data for ArduinoLab 3D:
 * - 6-tier Engineer Ranks progression ladder & progress calculator
 * - 8 hands-on Achievement Badges unlocked by real 3D lab actions
 * - 2-question interactive Micro-Quizzes for all 9 Robotics Projects
 */

export type BadgeIconName =
  | 'power'
  | 'flame'
  | 'cable'
  | 'activity'
  | 'sparkles'
  | 'globe'
  | 'brain'
  | 'trophy';

export interface EngineerRank {
  level: number;
  title: string;
  minXp: number;
  accent: string;
  badgeClasses: string;
  barGradient: string;
  glowColor: string;
}

export interface RankProgress {
  current: EngineerRank;
  next: EngineerRank | null;
  level: number;
  progressPct: number;
  xpToNext: number;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  iconName: BadgeIconName;
  accent: string;
  cardClasses: string;
  iconBgClasses: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export interface QuizScoreRecord {
  bestScore: number;
  total: number;
  xpAwarded?: boolean;
}

export const ENGINEER_RANKS: EngineerRank[] = [
  {
    level: 1,
    title: 'Circuit Apprentice',
    minXp: 0,
    accent: 'cyan',
    badgeClasses: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/50',
    barGradient: 'from-cyan-400 to-sky-400',
    glowColor: 'rgba(6, 182, 212, 0.45)',
  },
  {
    level: 2,
    title: 'Breadboard Builder',
    minXp: 150,
    accent: 'teal',
    badgeClasses: 'bg-teal-500/20 text-teal-300 border-teal-400/50',
    barGradient: 'from-teal-400 to-cyan-400',
    glowColor: 'rgba(20, 184, 166, 0.45)',
  },
  {
    level: 3,
    title: 'Sensor Hacker',
    minXp: 350,
    accent: 'emerald',
    badgeClasses: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50',
    barGradient: 'from-emerald-400 to-teal-300',
    glowColor: 'rgba(16, 185, 129, 0.45)',
  },
  {
    level: 4,
    title: 'Robotics Maker',
    minXp: 600,
    accent: 'amber',
    badgeClasses: 'bg-amber-500/20 text-amber-300 border-amber-400/50',
    barGradient: 'from-amber-400 to-yellow-300',
    glowColor: 'rgba(245, 158, 11, 0.45)',
  },
  {
    level: 5,
    title: 'Embedded Pro',
    minXp: 950,
    accent: 'orange',
    badgeClasses: 'bg-orange-500/20 text-orange-300 border-orange-400/50',
    barGradient: 'from-orange-400 to-amber-300',
    glowColor: 'rgba(249, 115, 22, 0.45)',
  },
  {
    level: 6,
    title: 'Arduino Master',
    minXp: 1400,
    accent: 'fuchsia',
    badgeClasses: 'bg-gradient-to-r from-fuchsia-500/25 to-amber-500/25 text-amber-200 border-fuchsia-400/60',
    barGradient: 'from-fuchsia-400 via-amber-300 to-cyan-300',
    glowColor: 'rgba(217, 70, 239, 0.5)',
  },
];

export function getRankProgress(xp: number): RankProgress {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
  let currentIndex = 0;

  for (let i = 0; i < ENGINEER_RANKS.length; i++) {
    if (safeXp >= ENGINEER_RANKS[i].minXp) {
      currentIndex = i;
    } else {
      break;
    }
  }

  const current = ENGINEER_RANKS[currentIndex];
  const next = ENGINEER_RANKS[currentIndex + 1] ?? null;

  if (!next) {
    return {
      current,
      next: null,
      level: current.level,
      progressPct: 100,
      xpToNext: 0,
    };
  }

  const span = Math.max(1, next.minXp - current.minXp);
  const gained = Math.max(0, safeXp - current.minXp);
  const progressPct = Math.min(100, Math.max(0, Math.round((gained / span) * 100)));
  const xpToNext = Math.max(0, next.minXp - safeXp);

  return {
    current,
    next,
    level: current.level,
    progressPct,
    xpToNext,
  };
}

export const ACHIEVEMENT_BADGES: AchievementBadge[] = [
  {
    id: 'first-run',
    title: 'Power On!',
    description: 'Boot and run your first Arduino simulation',
    xpReward: 25,
    iconName: 'power',
    accent: 'cyan',
    cardClasses: 'border-cyan-400/55 bg-gradient-to-br from-cyan-950/75 to-slate-900/90 shadow-cyan-500/20',
    iconBgClasses: 'bg-cyan-500/25 text-cyan-300 border-cyan-400/50',
  },
  {
    id: 'first-smoke',
    title: 'Magic Smoke Survivor',
    description: 'Blow up an LED safely without a 220Ω resistor — real circuit safety learned!',
    xpReward: 30,
    iconName: 'flame',
    accent: 'rose',
    cardClasses: 'border-rose-400/55 bg-gradient-to-br from-rose-950/70 to-slate-900/90 shadow-rose-500/20',
    iconBgClasses: 'bg-rose-500/25 text-rose-300 border-rose-400/50',
  },
  {
    id: 'wire-smith',
    title: 'Jumper Artist',
    description: 'Connect 5+ custom jumper wires in 3D',
    xpReward: 25,
    iconName: 'cable',
    accent: 'teal',
    cardClasses: 'border-teal-400/55 bg-gradient-to-br from-teal-950/75 to-slate-900/90 shadow-teal-500/20',
    iconBgClasses: 'bg-teal-500/25 text-teal-300 border-teal-400/50',
  },
  {
    id: 'scope-scientist',
    title: 'Scope Scientist',
    description: 'Use the Virtual Multimeter & Oscilloscope to probe two pins',
    xpReward: 35,
    iconName: 'activity',
    accent: 'sky',
    cardClasses: 'border-sky-400/55 bg-gradient-to-br from-sky-950/75 to-slate-900/90 shadow-sky-500/20',
    iconBgClasses: 'bg-sky-500/25 text-sky-300 border-sky-400/50',
  },
  {
    id: 'zero-hint-hero',
    title: 'Zero-Hint Master',
    description: 'Complete any Challenge Mode project with 3 Stars and 0 hints',
    xpReward: 50,
    iconName: 'sparkles',
    accent: 'amber',
    cardClasses: 'border-amber-400/60 bg-gradient-to-br from-amber-950/70 to-slate-900/90 shadow-amber-500/20',
    iconBgClasses: 'bg-amber-500/25 text-amber-300 border-amber-400/50',
  },
  {
    id: 'stage-explorer',
    title: '3D World Builder',
    description: 'Test a circuit inside Live 3D Scene or 3D Rover Arena',
    xpReward: 30,
    iconName: 'globe',
    accent: 'emerald',
    cardClasses: 'border-emerald-400/55 bg-gradient-to-br from-emerald-950/70 to-slate-900/90 shadow-emerald-500/20',
    iconBgClasses: 'bg-emerald-500/25 text-emerald-300 border-emerald-400/50',
  },
  {
    id: 'quiz-whiz',
    title: 'Concept Ace',
    description: "Score 2/2 on any project's Micro-Quiz",
    xpReward: 35,
    iconName: 'brain',
    accent: 'violet',
    cardClasses: 'border-violet-400/55 bg-gradient-to-br from-violet-950/70 to-slate-900/90 shadow-violet-500/20',
    iconBgClasses: 'bg-violet-500/25 text-violet-300 border-violet-400/50',
  },
  {
    id: 'master-maker',
    title: 'Lab Graduate',
    description: 'Complete 5+ project challenges',
    xpReward: 100,
    iconName: 'trophy',
    accent: 'fuchsia',
    cardClasses: 'border-fuchsia-400/60 bg-gradient-to-br from-fuchsia-950/70 via-slate-900/90 to-amber-950/60 shadow-fuchsia-500/25',
    iconBgClasses: 'bg-fuchsia-500/25 text-amber-300 border-fuchsia-400/50',
  },
];

export const PROJECT_QUIZZES: Record<string, QuizQuestion[]> = {
  'smart-traffic-light': [
    {
      id: 'stl-q1',
      question: 'Why must you place a 220Ω resistor in series with each LED on a 5V Arduino pin?',
      options: [
        'To limit current so the LED does not burn out',
        'To boost the Arduino pin voltage to 9V',
        'To change the LED color from red to green',
        'To store electrical energy like a battery',
      ],
      correctIndex: 0,
      explanation: 'A 220Ω resistor limits current to ~13–15 mA, preventing excessive current from destroying the LED.',
    },
    {
      id: 'stl-q2',
      question: 'What does delay(1000) do inside your Arduino loop() function?',
      options: [
        'Blinks the LED 1,000 times per second',
        'Pauses program execution for 1 second (1000 ms)',
        'Sets the pin voltage to 1.000V',
        'Resets the Arduino microcontroller',
      ],
      correctIndex: 1,
      explanation: 'delay() takes milliseconds, so delay(1000) pauses the sketch for exactly 1 second before running the next line.',
    },
  ],

  'ultrasonic-parking-radar': [
    {
      id: 'upr-q1',
      question: 'How does the HC-SR04 ultrasonic sensor measure distance to an obstacle?',
      options: [
        'By measuring the heat radiated by the car',
        'Trig sends a sound pulse and Echo times how long the reflection takes to return',
        'By detecting the metal bumper with a magnet',
        'By counting how many times a wheel rotates',
      ],
      correctIndex: 1,
      explanation: 'Trig emits a 40 kHz ultrasonic ping and Echo measures the round-trip echo time to compute distance in cm.',
    },
    {
      id: 'upr-q2',
      question: 'What is the purpose of the Arduino map(value, fromLow, fromHigh, toLow, toHigh) function?',
      options: [
        'It draws a GPS map on the LCD screen',
        'It linearly rescales a number from one range to another',
        'It assigns pin numbers to breadboard holes',
        'It converts C++ code into binary machine code',
      ],
      correctIndex: 1,
      explanation: 'map() converts a sensor range (like distance or analog 0–1023) into a target output range (like beep delay or PWM).',
    },
  ],

  'automated-barrier-gate': [
    {
      id: 'abg-q1',
      question: 'What kind of signal does PWM pin ~D9 send to control the SG90 micro servo?',
      options: [
        'A steady 12V DC power supply',
        'A timed pulse-width signal that encodes the target angle',
        'An analog audio wave from 0V to 5V',
        'A high-speed Wi-Fi packet',
      ],
      correctIndex: 1,
      explanation: 'Servos read PWM pulse width (typically 1–2 ms pulses every 20 ms) to position their arm accurately from 0° to 180°.',
    },
    {
      id: 'abg-q2',
      question: 'In the barrier gate sketch, what is the difference between gateServo.write(90) and gateServo.write(0)?',
      options: [
        'write(90) spins the motor at 90 RPM; write(0) reverses it',
        'write(90) raises the gate arm to 90° (open); write(0) lowers it back to 0° (closed)',
        'write(90) waits 90 seconds; write(0) turns off the Arduino',
        'write(90) sets LED brightness; write(0) clears the sensor',
      ],
      correctIndex: 1,
      explanation: 'Servo.write(angle) commands the servo shaft to move directly to that angle in degrees—90° opens the gate, 0° closes it.',
    },
  ],

  'potentiometer-dimmer-fan': [
    {
      id: 'pdf-q1',
      question: 'What numeric range does analogRead(A0) return on an Arduino Uno?',
      options: [
        '0 to 1 (LOW or HIGH)',
        '0 to 255 (8-bit)',
        '0 to 1023 (10-bit ADC)',
        '0 to 5000 (millivolts)',
      ],
      correctIndex: 2,
      explanation: 'The Arduino Uno has a 10-bit Analog-to-Digital Converter (2¹⁰ = 1024 steps), mapping 0V–5V to integers 0–1023.',
    },
    {
      id: 'pdf-q2',
      question: 'Why must analogRead(A0) be mapped down to 0–255 before passing it to analogWrite()?',
      options: [
        'Because Arduino Uno PWM outputs use 8-bit resolution (0–255)',
        'Because numbers above 255 crash the Serial Monitor',
        'Because potentiometers only work up to 255 ohms',
        'Because LEDs can only blink 255 times',
      ],
      correctIndex: 0,
      explanation: 'analogWrite() uses an 8-bit timer (2⁸ = 256 levels), where 0 is 0% duty cycle (OFF) and 255 is 100% duty cycle (full ON).',
    },
  ],

  'mini-arduino-piano': [
    {
      id: 'map-q1',
      question: 'When a push button is configured with pinMode(pin, INPUT_PULLUP), what does digitalRead(pin) return when pressed?',
      options: [
        'HIGH (5V)',
        'LOW (0V), because the button connects the pin to GND',
        '512, because it is halfway between 0 and 1023',
        'A random floating value',
      ],
      correctIndex: 1,
      explanation: 'INPUT_PULLUP pulls an unpressed pin HIGH internally; pressing the button shorts it cleanly to GND, reading LOW.',
    },
    {
      id: 'map-q2',
      question: 'In tone(8, 523), what does the second argument (523) control?',
      options: [
        'The volume of the buzzer in decibels',
        'The pitch frequency in Hertz (Hz) — 523 Hz is musical note C5',
        'The pin number on the breadboard',
        'The duration of the beep in seconds',
      ],
      correctIndex: 1,
      explanation: 'tone(pin, frequency) generates a square wave at the given Hertz (cycles per second), directly setting the musical pitch.',
    },
  ],

  'autonomous-obstacle-rover': [
    {
      id: 'aor-q1',
      question: 'Why do we use an L298N H-Bridge driver instead of wiring DC motors directly to Arduino digital pins?',
      options: [
        'Arduino pins cannot supply enough current and cannot reverse motor polarity safely',
        'DC motors only understand I2C commands',
        'The L298N converts ultrasonic waves into Wi-Fi',
        'Arduino Uno has no GND pins for motors',
      ],
      correctIndex: 0,
      explanation: 'An H-Bridge safely handles high motor currents and switches polarity (IN1–IN4) so motors can spin forward or reverse.',
    },
    {
      id: 'aor-q2',
      question: 'How does differential steering make a 2-wheel rover turn sharply in place to avoid an obstacle?',
      options: [
        'By stopping both wheels and tilting the ultrasonic sensor',
        'By spinning the left and right wheels at different speeds or opposite directions',
        'By increasing the voltage on pin A0',
        'By turning off the L298N enable pins ENA and ENB',
      ],
      correctIndex: 1,
      explanation: 'Spinning one wheel forward while reversing or slowing the opposite wheel pivots the rover smoothly without a steering rack.',
    },
  ],

  'smart-weather-station': [
    {
      id: 'sws-q1',
      question: 'Which Arduino Uno pins carry the I2C bus (SDA data & SCL clock) for the 128×64 OLED display?',
      options: [
        'D0 and D1',
        'D9 and D10',
        'A4 (SDA) and A5 (SCL)',
        '5V and VIN',
      ],
      correctIndex: 2,
      explanation: 'On the Arduino Uno, hardware I2C uses A4 for SDA (Serial Data) and A5 for SCL (Serial Clock), saving digital pins.',
    },
    {
      id: 'sws-q2',
      question: 'What two environmental readings does the DHT11 sensor send over its single DATA pin?',
      options: [
        'Wind speed and barometric pressure',
        'Temperature (°C) and Relative Humidity (%)',
        'Light intensity and sound volume',
        'Distance in cm and battery voltage',
      ],
      correctIndex: 1,
      explanation: 'The DHT11 combines a thermistor and capacitive humidity sensor to report both ambient temperature and humidity digitally.',
    },
  ],

  'auto-street-light': [
    {
      id: 'asl-q1',
      question: 'How does an LDR (Light Dependent Resistor) respond when night falls and light drops?',
      options: [
        'Its resistance changes with light level, shifting the analog voltage read by Arduino',
        'It generates 5V of solar power in complete darkness',
        'It emits an ultrasonic beam to check for clouds',
        'It disconnects the Arduino GND rail',
      ],
      correctIndex: 0,
      explanation: 'An LDR changes resistance based on brightness; in a voltage divider, darkness shifts the output voltage read on the analog pin.',
    },
    {
      id: 'asl-q2',
      question: 'In the code "if (light < 400) { digitalWrite(9, HIGH); }", what does 400 represent?',
      options: [
        'The brightness of the LED in watts',
        'A threshold value below which the street light turns ON automatically',
        'The number of milliseconds to keep the light off',
        'The resistor value in kilo-ohms',
      ],
      correctIndex: 1,
      explanation: '400 is a calibration threshold on the 0–1023 analog scale—when ambient light drops below 400, the Arduino triggers the street lamp.',
    },
  ],

  'digital-7seg-counter': [
    {
      id: 'd7s-q1',
      question: 'How does a 7-segment display form digits from 0 to 9?',
      options: [
        'By lighting specific combinations of its 7 individual LED bars (segments a through g)',
        'By rotating a tiny mechanical number wheel inside the casing',
        'By projecting a laser from pin D13',
        'By changing a single RGB LED color for each digit',
      ],
      correctIndex: 0,
      explanation: 'Each digit is a bit pattern across segments a–g (for example, lighting all 7 segments displays "8", while b + c displays "1").',
    },
    {
      id: 'd7s-q2',
      question: 'Why is button debouncing (e.g., a short delay after detecting a press) important in a digital counter?',
      options: [
        'To make the LED segments glow brighter',
        'To prevent mechanical switch bounce from counting one press as multiple increments',
        'To save memory in the Arduino EEPROM',
        'To convert analog input into I2C signals',
      ],
      correctIndex: 1,
      explanation: 'Physical metal contacts bounce open and closed for a few milliseconds when pressed; debouncing ensures each tap counts exactly once.',
    },
  ],

  'solar-tracker-bot': [
    {
      id: 'stb-q1',
      question: 'Why does a solar tracker use TWO LDR sensors instead of just one?',
      options: [
        'To compare left vs right light intensity and know which direction to turn',
        'To double the Arduino battery voltage from 5V to 10V',
        'Because a single LDR cannot work in bright sunlight',
        'To measure wind speed and humidity alongside light',
      ],
      correctIndex: 0,
      explanation: 'By reading both East (A0) and West (A1) LDRs and computing left - right, the Arduino knows both the direction and magnitude of the sun offset.',
    },
    {
      id: 'stb-q2',
      question: 'What is the purpose of the deadband check (diff > 35 / diff < -35) in the tracking loop?',
      options: [
        'To slow down the Arduino clock speed by 35%',
        'To prevent the servo from jittering back and forth when light is nearly equal',
        'To turn off the solar panel completely at noon',
        'To protect the LDRs from overheating',
      ],
      correctIndex: 1,
      explanation: 'A deadband ignores tiny sensor fluctuations near balance so the servo stays still and stable once the panel points directly at the sun.',
    },
  ],

  'ultrasonic-radar-scanner': [
    {
      id: 'urs-q1',
      question: 'Why is the HC-SR04 mounted on a servo motor in a radar scanner?',
      options: [
        'A single HC-SR04 only measures straight-ahead distance; sweeping it across angles creates a 2D polar map',
        'The servo doubles the maximum range of the sound waves from 4m to 8m',
        'An HC-SR04 cannot power on unless it is constantly rotating',
        'To convert digital echo pulses into analog audio signals',
      ],
      correctIndex: 0,
      explanation: 'Rotating the ultrasonic sensor lets it sample distances across a 150° arc, turning a 1D rangefinder into a 2D polar radar scanner.',
    },
    {
      id: 'urs-q2',
      question: 'What two values define each target blip on the radar screen?',
      options: [
        'Voltage (V) from pin 5V and resistance (Ω) from the resistor',
        'Angle θ from the servo and distance r in cm from the ultrasonic sensor',
        'Temperature (°C) and relative humidity (%)',
        'Baud rate and PWM frequency',
      ],
      correctIndex: 1,
      explanation: 'Each radar blip uses polar coordinates (r, θ): the servo provides the angle θ (15°–165°) and the HC-SR04 measures the distance r in cm.',
    },
  ],

  'reaction-time-game': [
    {
      id: 'rtg-q1',
      question: 'Why is millis() preferred over delay() when measuring human reaction time?',
      options: [
        'delay() pauses the Arduino so it cannot detect button presses while waiting; millis() tracks elapsed time non-blockingly',
        'millis() makes the green LED shine brighter than delay()',
        'delay() can only count seconds, not milliseconds',
        'millis() automatically connects the LCD1602 over Wi-Fi',
      ],
      correctIndex: 0,
      explanation: 'delay() freezes the CPU while waiting, whereas millis() returns elapsed milliseconds continuously so the sketch can check the button right away.',
    },
    {
      id: 'rtg-q2',
      question: 'What does INPUT_PULLUP make digitalRead(2) return when the button is pressed to GND?',
      options: [
        'HIGH — because the resistor adds voltage when closed',
        'LOW — because closing the button connects pin D2 directly to ground',
        '512 — the midpoint analog reading',
        'A random number between 0 and 100',
      ],
      correctIndex: 1,
      explanation: 'With INPUT_PULLUP enabled, pin D2 floats HIGH when unpressed and drops to LOW as soon as the button shorts it to GND.',
    },
  ],

  'water-tank-alarm': [
    {
      id: 'wta-q1',
      question: 'The ultrasonic sensor is on the tank lid, looking down. What does a SHORT distance mean?',
      options: [
        'The tank is nearly empty',
        'The tank is nearly full',
        'The pump is broken',
        'The water is hot',
      ],
      correctIndex: 1,
      explanation: 'The sensor measures the gap between the lid and the water. As the water rises, that gap gets smaller.',
    },
    {
      id: 'wta-q2',
      question: 'Why does the pump start below 30% but stop only above 90%?',
      options: [
        'The LCD can only show these two numbers',
        'The sensor cannot measure between 30% and 90%',
        'Two separate limits stop the pump from switching on and off again and again',
        'It makes the buzzer louder',
      ],
      correctIndex: 2,
      explanation: 'This is called hysteresis. With one limit, small ripples in the water would make the pump switch rapidly and wear it out.',
    },
  ],

  'automatic-temperature-fan': [
    {
      id: 'atf-q1',
      question: 'How does the Arduino make the fan spin faster when the room gets hotter?',
      options: [
        'It sends a higher PWM value to the L298N ENA pin',
        'It raises the 5V pin to 12V',
        'It swaps the IN1 and IN2 wires',
        'It prints a bigger number on the OLED',
      ],
      correctIndex: 0,
      explanation: 'A higher PWM value keeps the motor power ON for more of each cycle, so the fan turns faster.',
    },
    {
      id: 'atf-q2',
      question: 'Why is the fan motor connected through the L298N and not directly to an Arduino pin?',
      options: [
        'The L298N measures the temperature',
        'A motor needs much more current than an Arduino pin can safely give',
        'Arduino pins only work with displays',
        'It makes the wires shorter',
      ],
      correctIndex: 1,
      explanation: 'An Arduino Uno pin should supply only about 20 mA. A motor needs far more, so the driver handles the power.',
    },
  ],

  'password-door-lock': [
    {
      id: 'pdl-q1',
      question: 'With int secret[4] = {1, 3, 2, 1}; what is the value of secret[1]?',
      options: ['1', '2', '3', '4'],
      correctIndex: 2,
      explanation: 'Array positions start at 0. So secret[0] is 1 and secret[1] is the second number, 3.',
    },
    {
      id: 'pdl-q2',
      question: 'Why does the sketch wait until the button is released before it reads the next key?',
      options: [
        'So one long press is not counted as many presses',
        'So the servo can cool down',
        'So the LCD can turn off',
        'Because buttons only work once',
      ],
      correctIndex: 0,
      explanation: 'loop() runs many times each second. Without waiting for the release, holding one key would fill the whole code.',
    },
  ],
};

export const QUIZ_XP_REWARD = 25;

export interface EngineerRankInfo {
  title: string;
  tier: number;
  currentXp: number;
  minXp: number;
  nextXp: number | null;
  nextTitle: string | null;
  progressPct: number;
}

export function getEngineerRank(xp: number): EngineerRankInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  const progress = getRankProgress(safeXp);
  return {
    title: progress.current.title,
    tier: progress.level,
    currentXp: safeXp,
    minXp: progress.current.minXp,
    nextXp: progress.next?.minXp ?? null,
    nextTitle: progress.next?.title ?? null,
    progressPct: progress.progressPct,
  };
}
