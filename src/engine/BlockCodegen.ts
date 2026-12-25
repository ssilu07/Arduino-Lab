/**
 * BlockCodegen.ts
 * Visual Block -> Arduino C++ generator and hardware-ready .ino export.
 */

import { CodeBlock } from '../types/circuit';

// ─── Visual Block-to-C++ Generator ──────────────────────────────────────────

function hasBlock(blocks: CodeBlock[] | undefined, predicate: (b: CodeBlock) => boolean): boolean {
  if (!blocks) return false;
  for (const b of blocks) {
    if (predicate(b)) return true;
    if (hasBlock(b.thenBlocks, predicate)) return true;
    if (hasBlock(b.elseBlocks, predicate)) return true;
    if (hasBlock(b.bodyBlocks, predicate)) return true;
  }
  return false;
}

function renderBlockLines(block: CodeBlock, indent: string, scopeVars: Set<string>): string[] {
  const p = block.params;
  switch (block.kind) {
    case 'pinMode':
      return [`${indent}pinMode(${p.pin ?? 13}, ${p.mode ?? 'OUTPUT'});`];
    case 'digitalWrite':
      return [`${indent}digitalWrite(${p.pin ?? 13}, ${p.value ?? 'HIGH'});`];
    case 'analogWrite':
      return [`${indent}analogWrite(${p.pin ?? 9}, ${p.value ?? 128});`];
    case 'delay':
      return [`${indent}delay(${p.ms ?? 500});`];
    case 'servoAttach':
      return [`${indent}servo.attach(${p.pin ?? 9});`];
    case 'servoWrite':
      return [`${indent}servo.write(${p.angle ?? 90});`];
    case 'tone':
      return [`${indent}tone(${p.pin ?? 8}, ${p.freq ?? 440});`];
    case 'noTone':
      return [`${indent}noTone(${p.pin ?? 8});`];
    case 'lcdClear':
      return [`${indent}lcd.clear();`];
    case 'lcdCursor':
      return [`${indent}lcd.setCursor(${p.col ?? 0}, ${p.row ?? 0});`];
    case 'lcdPrint': {
      const txt = String(p.text ?? 'Hello!');
      const isExpr = txt.startsWith('=') || /^[a-zA-Z_]\w*$/.test(txt);
      const arg = txt.startsWith('=') ? txt.slice(1).trim() : isExpr ? txt : `"${txt}"`;
      return [`${indent}lcd.print(${arg});`];
    }
    case 'serialBegin':
      return [`${indent}Serial.begin(${p.baud ?? 9600});`];
    case 'serialPrint': {
      const txt = String(p.text ?? 'Hello');
      const isExpr = txt.startsWith('=') || /^[a-zA-Z_]\w*$/.test(txt);
      const arg = txt.startsWith('=') ? txt.slice(1).trim() : isExpr ? txt : `"${txt}"`;
      return [`${indent}Serial.println(${arg});`];
    }
    case 'readUltrasonic': {
      const varName = String(p.varName ?? 'dist').trim() || 'dist';
      const decl = scopeVars.has(varName) ? '' : 'int ';
      scopeVars.add(varName);
      return [`${indent}${decl}${varName} = readUltrasonic(${p.trig ?? 7}, ${p.echo ?? 6});`];
    }
    case 'readAnalog': {
      const varName = String(p.varName ?? 'val').trim() || 'val';
      const decl = scopeVars.has(varName) ? '' : 'int ';
      scopeVars.add(varName);
      return [`${indent}${decl}${varName} = analogRead(${p.pin ?? 'A0'});`];
    }
    case 'readDigital': {
      const varName = String(p.varName ?? 'btn').trim() || 'btn';
      const decl = scopeVars.has(varName) ? '' : 'int ';
      scopeVars.add(varName);
      return [`${indent}${decl}${varName} = digitalRead(${p.pin ?? 2});`];
    }
    case 'mapVar': {
      const outVar = String(p.outVar ?? 'out').trim() || 'out';
      const inVar = String(p.inVar ?? 'val').trim() || 'val';
      const decl = scopeVars.has(outVar) ? '' : 'int ';
      scopeVars.add(outVar);
      return [
        `${indent}${decl}${outVar} = map(${inVar}, ${p.inMin ?? 0}, ${p.inMax ?? 1023}, ${p.outMin ?? 0}, ${p.outMax ?? 180});`,
      ];
    }
    case 'setVar': {
      const varName = String(p.varName ?? 'x').trim() || 'x';
      const val = p.value ?? 0;
      const decl = scopeVars.has(varName) ? '' : 'int ';
      scopeVars.add(varName);
      return [`${indent}${decl}${varName} = ${val};`];
    }
    case 'ifBlock': {
      const cond = String(p.condition ?? 'dist < 20');
      const lines = [`${indent}if (${cond}) {`];
      const thenVars = new Set(scopeVars);
      for (const tb of block.thenBlocks ?? []) {
        lines.push(...renderBlockLines(tb, indent + '  ', thenVars));
      }
      if (block.elseBlocks && block.elseBlocks.length > 0) {
        lines.push(`${indent}} else {`);
        const elseVars = new Set(scopeVars);
        for (const eb of block.elseBlocks) {
          lines.push(...renderBlockLines(eb, indent + '  ', elseVars));
        }
      }
      lines.push(`${indent}}`);
      return lines;
    }
    case 'forLoop': {
      const iterVar = String(p.varName ?? 'i').trim() || 'i';
      const count = p.count ?? 5;
      const lines = [`${indent}for (int ${iterVar} = 0; ${iterVar} < ${count}; ${iterVar}++) {`];
      const bodyVars = new Set(scopeVars);
      bodyVars.add(iterVar);
      for (const bb of block.bodyBlocks ?? []) {
        lines.push(...renderBlockLines(bb, indent + '  ', bodyVars));
      }
      lines.push(`${indent}}`);
      return lines;
    }
    case 'comment':
      return [`${indent}// ${p.text ?? 'Note'}`];
    default:
      return [];
  }
}

export function blocksToArduinoCode(blocks: CodeBlock[]): string {
  const usesServo = hasBlock(blocks, (b) => b.kind === 'servoAttach' || b.kind === 'servoWrite');
  const usesLcd = hasBlock(blocks, (b) => b.kind === 'lcdClear' || b.kind === 'lcdCursor' || b.kind === 'lcdPrint');

  const lines: string[] = [];
  if (usesServo) {
    lines.push('#include <Servo.h>');
    lines.push('Servo servo;');
  }
  if (usesLcd) {
    lines.push('#include <LiquidCrystal.h>');
    lines.push('LiquidCrystal lcd(12, 11, 5, 4, 3, 2);');
  }
  if (lines.length > 0) lines.push('');

  const setupBlocks = blocks.filter((b) => b.section === 'setup');
  const loopBlocks = blocks.filter((b) => b.section === 'loop');

  lines.push('void setup() {');
  if (setupBlocks.length === 0) {
    lines.push('  Serial.begin(9600);');
  } else {
    const setupVars = new Set<string>();
    for (const b of setupBlocks) {
      lines.push(...renderBlockLines(b, '  ', setupVars));
    }
  }
  lines.push('}');
  lines.push('');
  lines.push('void loop() {');
  if (loopBlocks.length === 0) {
    lines.push('  delay(100);');
  } else {
    const loopVars = new Set<string>();
    for (const b of loopBlocks) {
      lines.push(...renderBlockLines(b, '  ', loopVars));
    }
  }
  lines.push('}');

  return lines.join('\n');
}

const ULTRASONIC_INO_HELPER = `// HC-SR04 Ultrasonic Sensor Helper (auto-included for Arduino IDE)
int readUltrasonic(int trigPin, int echoPin) {
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);
  long duration = pulseIn(echoPin, HIGH, 30000);
  if (duration == 0) return 400;
  return int(duration * 0.034 / 2.0);
}`;

/**
 * Prepares a real-hardware-ready `.ino` sketch from the current editor code.
 * Automatically injects a standard `pulseIn` implementation of `readUltrasonic(trigPin, echoPin)`
 * when `readUltrasonic(...)` is called and not already defined in the sketch.
 */
export function exportArduinoIno(code: string): string {
  const usesUltrasonic = /\breadUltrasonic\s*\(/.test(code);
  const alreadyDefined = /\b(?:int|long|float|double)\s+readUltrasonic\s*\(/.test(code);
  if (!usesUltrasonic || alreadyDefined) {
    return code;
  }

  const setupMatch = code.match(/\bvoid\s+setup\s*\(/);
  if (setupMatch && setupMatch.index !== undefined) {
    const idx = setupMatch.index;
    return `${code.slice(0, idx)}${ULTRASONIC_INO_HELPER}\n\n${code.slice(idx)}`;
  }

  return `${code.trimEnd()}\n\n${ULTRASONIC_INO_HELPER}\n`;
}
