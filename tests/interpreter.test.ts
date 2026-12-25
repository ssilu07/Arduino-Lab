import { describe, expect, it } from 'vitest';
import { validateArduinoCode } from '../src/engine/ArduinoInterpreter';
import { out, run, values } from './harness';

const sketch = (body: string, globals = '') => `${globals}\nvoid setup() {\n${body}\n}\nvoid loop() {}`;
const problems = (body: string, globals = '') => validateArduinoCode(sketch(body, globals)).map((e) => e.message);

describe('syntax', () => {
  it('supports arrays, including nested, inferred and char arrays', async () => {
    expect(await out(
      `int sum = 0;
       for (int i = 0; i < 3; i++) sum += leds[i];
       Serial.println(sum);
       grid[1][2] = 7;
       Serial.println(grid[1][2] + grid[0][0]);
       Serial.println(sizeof(leds) / sizeof(leds[0]));
       Serial.println(msg);
       Serial.println(names[1]);
       leds[0]++;
       leds[1] += 5;
       Serial.println(leds[0] + leds[1]);`,
      'const int N = 3; int leds[] = {9, 10, 11}; int grid[2][N] = {{1, 2, 3}}; char msg[] = "hi"; const char* names[] = {"a", "bee"};'
    )).toEqual(['30', '8', '3', 'hi', 'bee', '25']);
  });

  it('supports switch with fallthrough and default', async () => {
    expect(await out(
      `for (int i = 0; i < 4; i++) {
        switch (i) {
          case 0: Serial.println("zero"); break;
          case 1:
          case 2: Serial.println("few"); break;
          default: Serial.println("many");
        }
      }`
    )).toEqual(['zero', 'few', 'few', 'many']);
  });

  it('supports do-while, ternary, comma, break and continue', async () => {
    expect(await out(
      `int n = 0;
       do { n++; } while (n < 3);
       Serial.println(n > 2 ? "big" : "small");
       for (int i = 0, j = 10; i < j; i++, j--) { if (i == 1) continue; if (i == 3) break; Serial.println(i * 100 + j); }`
    )).toEqual(['big', '10', '208']);
  });

  it('supports bit operators, number formats and compound assignment', async () => {
    expect(await values(['0xFF', '0b101', '1 << 4', '6 & 3', '6 | 3', '6 ^ 3', '~0', '1000UL', '010', '1e3', '.5']))
      .toEqual(['255', '5', '16', '2', '7', '5', '-1', '1000', '8', '1000.00', '0.50']);
    expect(await out('int a = 13; a %= 5; a <<= 2; a |= 1; a ^= 2; a >>= 1; a &= 6; Serial.println(a);')).toEqual(['6']);
  });

  it('supports structs, enums and typedefs', async () => {
    expect(await out(
      `Point q = p; q.x = 50;
       Serial.println(p.x + q.x);
       pts[1].y = 4; Serial.println(pts[0].x + pts[1].y);
       state = GO; Serial.println(state);
       Serial.println(state == GO && mode == Mode::B);`,
      `struct Point { int x; int y; }; Point p = {1, 2}; Point pts[2] = {{5, 6}};
       enum State { WAIT, GO = 5, END }; State state = WAIT;
       enum class Mode { A, B }; Mode mode = Mode::B; typedef struct { byte r; } Color; Color c;`
    )).toEqual(['51', '9', '5', '1']);
  });

  it('keeps static locals, block scope, references, defaults and recursion', async () => {
    expect(await out(
      `tick(); tick(); Serial.println(tick());
       int x = 1; { int x = 2; x++; } bump(x); bump(x, 5); Serial.println(x);
       Serial.println(fact(5));
       int d[2] = {1, 2}; fill(d, 2); Serial.println(d[1]);`,
      `int tick(); void bump(int &v, int by = 1) { v += by; } long fact(int n) { return n < 2 ? 1 : n * fact(n - 1); }
       void fill(int arr[], int n) { for (int i = 0; i < n; i++) arr[i] = 9; }
       int tick() { static int n = 0; n++; return n; }`
    )).toEqual(['3', '7', '120', '9']);
  });

  it('expands #define with comments, chains and never inside strings', async () => {
    expect(await out('Serial.println(LED + 1); Serial.println("LED");', '#define BASE 12\n#define LED (BASE + 1) // the led\n#define DEBUG'))
      .toEqual(['14', 'LED']);
  });
});

describe('Arduino number rules', () => {
  it('divides integers as integers', async () => {
    expect(await values(['7 / 2', '-7 / 2', '7 / 2.0', '7 % 3', '-7 % 3', '(float)7 / 2', '1 / 2 * 100'])).toEqual(
      ['3', '-3', '3.50', '1', '-1', '3.50', '0']);
  });
  it('converts on assignment, cast and return', async () => {
    expect(await out('int a = 3.99; Serial.println(a); a = -2.7; Serial.println(a); Serial.println((int)9.9); Serial.println(half(5));',
      'int half(int x) { return x / 2.0; }')).toEqual(['3', '-2', '9', '2']);
  });
  it('wraps at the real type sizes', async () => {
    expect(await out(
      `byte b = 255; b++; Serial.println(b);
       int i = 32767; i++; Serial.println(i);
       unsigned int u = 0; u--; Serial.println(u);
       unsigned long l = 0; l--; Serial.println(l);
       Serial.println(1000 * 60);
       Serial.println(1000L * 60);
       Serial.println(200 + b - 1);`
    )).toEqual(['0', '-32768', '65535', '4294967295', '-5536', '60000', '199']);
  });
  it('treats characters as numbers', async () => {
    expect(await out(`char c = 'A'; c++; Serial.println(c); Serial.println('A' + 1); Serial.println(c == 66); Serial.println('7' - '0');`))
      .toEqual(['B', '66', '1', '7']);
  });
  it('prints like the real Serial', async () => {
    expect(await values(['3.14159', '3.14159, 4', '255, HEX', '5, BIN', 'true', '1 > 2', 'String(2.5)', 'String(7) + "x"', '"a" + String(1.5, 1)']))
      .toEqual(['3.14', '3.1416', 'FF', '101', '1', '0', '2.50', '7x', 'a1.5']);
  });
  it('map() truncates and keeps range', async () => {
    expect(await values(['map(512, 0, 1023, 0, 255)', 'map(1023, 0, 1023, 0, 180)', 'constrain(300, 0, 255)', 'abs(-4)', 'max(2, 9)', 'round(2.5)', 'sqrt(16)']))
      .toEqual(['127', '180', '255', '4', '9', '3', '4.00']);
  });
  it('handles millis() overflow-safe timing in int', async () => {
    const r = await run(`unsigned long last = 0; int n = 0;
      void setup() {} void loop() { if (millis() - last >= 40) { last = millis(); n++; Serial.println(n); if (n == 3) Serial.println("DONE"); } }`);
    expect(r.serial).toEqual(['1', '2', '3']);
  });
});

describe('text and serial input', () => {
  it('String methods change the variable like the real library', async () => {
    expect(await out(
      `String s = "  Led On "; s.trim(); s.toUpperCase(); Serial.println(s);
       Serial.println(s.substring(4)); Serial.println(s.indexOf('O')); s.replace("LED", "FAN"); s += '!'; Serial.println(s);
       Serial.println(s.length()); Serial.println(s == "FAN ON!"); Serial.println(s[0]); s[0] = 'V'; Serial.println(s.charAt(0));
       char buf[16]; sprintf(buf, "%02d:%s", 5, "ok"); Serial.println(buf);`
    )).toEqual(['LED ON', 'ON', '4', 'FAN ON!', '7', '1', 'F', 'V', '05:ok']);
  });
  it('compares characters read from serial', async () => {
    const r = await run(`void setup() {} void loop() { if (Serial.available() > 0) { char c = Serial.read();
      if (c == 'A') Serial.println("yes"); else if (c == '\\n') {} else Serial.println(c); if (c == 'Z') Serial.println("DONE"); } }`, { input: ['AZ'] });
    expect(r.serial).toEqual(['yes', 'Z']);
  });
  it('reads numbers and lines', async () => {
    const r = await run(`void setup() { int a = Serial.parseInt(); int b = Serial.parseInt(); Serial.println(a + b);
      Serial.println(Serial.readStringUntil('\\n')); Serial.println("DONE"); } void loop() {}`, { input: ['10,20', 'hello'] });
    expect(r.serial).toEqual(['30', 'hello']);
  });
});

describe('hardware', () => {
  it('return in setup() and loop() does not stop the simulation', async () => {
    const r = await run('int n = 0; void setup() { return; } void loop() { n++; if (n < 3) return; Serial.println(n); Serial.println("DONE"); }');
    expect(r.errors).toEqual([]);
    expect(r.running).toBe(true);
    expect(r.serial).toEqual(['3']);
  });
  it('runs the standard HC-SR04 pulseIn() sketch', async () => {
    const r = await run(sketch(`pinMode(7, OUTPUT); digitalWrite(7, LOW); delayMicroseconds(2); digitalWrite(7, HIGH); delayMicroseconds(10);
      digitalWrite(7, LOW); long d = pulseIn(6, HIGH); Serial.println((int)(d * 0.034 / 2 + 0.5)); Serial.println("DONE");`),
      { returns: { readUltrasonic: 50 } });
    expect(r.serial).toEqual(['50']);
    expect(r.calls).toContainEqual(['readUltrasonic', 'D7', 'D6']);
  });
  it('drives servo, I2C LCD, OLED and DHT libraries', async () => {
    const r = await run(sketch(
      `s.attach(9); s.write(200); Serial.println(s.read()); lcd1.init(); lcd1.backlight(); lcd1.print(2.5, 1);
       display.begin(SSD1306_SWITCHCAPVCC, 0x3C); display.println(7); display.display();
       d.begin(); Serial.println(d.readTemperature()); Serial.println(d.readTemperature(true)); Serial.println("DONE");`,
      `#include <Servo.h>\n#define DHTTYPE DHT11\nServo s; LiquidCrystal_I2C lcd1(0x27, 16, 2); DHT d(4, DHTTYPE); Adafruit_SSD1306 display(128, 64, &Wire, -1);`),
      { returns: { dhtReadTemperature: 25 } });
    expect(r.errors).toEqual([]);
    expect(r.serial).toEqual(['180', '25.00', '77.00']);
    expect(r.calls).toEqual(expect.arrayContaining([['servoWrite', 's', 180], ['lcdPrint', '2.5'], ['oledPrint', '7\n'], ['oledDisplay']]));
  });
  it('uses real pin behaviour', async () => {
    const r = await run(sketch('pinMode(2, INPUT_PULLUP); analogWrite(9, 128); analogWrite(4, 200); analogRead(0); digitalWrite(A1, HIGH); Serial.println("DONE");'));
    expect(r.calls).toEqual([
      ['pinMode', 'D2', 'INPUT_PULLUP'], ['analogWrite', 'D9', 128], ['digitalWrite', 'D4', 1], ['analogRead', 'A0'], ['digitalWrite', 'A1', 1]]);
  });
});

describe('error messages', () => {
  it('catches typos before running', () => {
    expect(problems('digitalWrit(13, HIGH);')[0]).toContain("Did you mean 'digitalWrite'?");
    expect(problems('int speed = 1; sped = 2;')[0]).toContain("Did you mean 'speed'?");
    expect(problems('Serial.beginn(9600);')[0]).toContain("Did you mean 'begin'?");
  });
  it('explains common mistakes', () => {
    expect(problems('digitalWrite(13);')[0]).toBe('digitalWrite() needs 2 values, but got 1');
    expect(problems('PIN = 4;', 'const int PIN = 3;')[0]).toContain('constant');
    expect(problems('int a = 1; int a = 2;')[0]).toContain('already declared');
    expect(problems('break;')[0]).toContain('inside a loop');
    expect(problems("String s = 'hello';")[0]).toContain('double quotes');
  });
  it('reports a missing semicolon on the line that needs it', () => {
    expect(validateArduinoCode('void setup() {\n  int a = 1\n  a = 2;\n}\nvoid loop() {}')[0].line).toBe(2);
  });
  it('requires setup and loop', () => {
    expect(validateArduinoCode('int a = 1;')).toHaveLength(2);
  });
  it('reports runtime errors with their line', async () => {
    const r = await run('int a[2];\nvoid setup() {\n  int i = 5;\n  a[i] = 1;\n}\nvoid loop() {}');
    expect(r.errors).toEqual([{ line: 4, message: expect.stringContaining('out of range') }]);
    expect(r.running).toBe(false);
  });
  it.each([
    ['int z = 0; int a = 5 / z;', 'Division by zero'],
    ['digitalWrite(40, HIGH);', 'Pin 40 does not exist'],
    ['int a = String("x");', 'cannot be used as a number'],
    ['f();', 'never stops'],
  ])('stops on %s', async (body, message) => {
    const r = await run(sketch(body, 'void f() { f(); }'));
    expect(r.errors[0].message).toContain(message);
  });
});

describe('debugger', () => {
  it('shows typed variables', async () => {
    const r = await run('int a[2] = {1, 2}; float f = 0.1; void setup() { bool on = true; delay(100); on = false; Serial.println("DONE"); } void loop() { delay(1000); }');
    expect(r.debug?.variables).toMatchObject({ a: '[1, 2]', f: 0.1, on: true });
  });
});
