import { describe, expect, it } from 'vitest';
import { COMPONENT_GUIDES } from '../src/data/ComponentGuideData';
import { ROBOTICS_PROJECTS, SANDBOX_PROJECT } from '../src/data/ProjectsData';
import { blocksToArduinoCode, exportArduinoIno, validateArduinoCode } from '../src/engine/ArduinoInterpreter';
import { run } from './harness';

const projects = [SANDBOX_PROJECT, ...ROBOTICS_PROJECTS];

describe.concurrent.each(projects)('$id', (p) => {
  it('C++ code compiles and runs', async ({ expect }) => {
    expect(validateArduinoCode(p.code)).toEqual([]);
    const r = await run(p.code, { ms: 400, returns: { readUltrasonic: 20, analogRead: 300 } });
    expect(r.errors).toEqual([]);
    expect(r.running).toBe(true);
    expect(r.serial.length).toBeGreaterThan(0);
  });
  it('blocks generate code that compiles and runs', async ({ expect }) => {
    const code = blocksToArduinoCode(p.blocks);
    expect(validateArduinoCode(code)).toEqual([]);
    const r = await run(code, { ms: 400, returns: { readUltrasonic: 20, analogRead: 300 } });
    expect(r.errors).toEqual([]);
  });
});

it('every component guide snippet compiles', () => {
  for (const [type, guide] of Object.entries(COMPONENT_GUIDES)) {
    const code = guide.snippet.includes('void setup') ? guide.snippet : `void setup() {\n${guide.snippet}\n}\nvoid loop() {}`;
    expect(validateArduinoCode(code), type).toEqual([]);
  }
});

it('exports a sonar helper only when it is needed', () => {
  expect(exportArduinoIno('void setup() {} void loop() { readUltrasonic(7, 6); }')).toContain('pulseIn');
  expect(exportArduinoIno('void setup() {}')).toBe('void setup() {}');
});
