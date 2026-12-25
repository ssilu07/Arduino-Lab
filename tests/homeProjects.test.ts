import { describe, expect, it } from 'vitest';
import { PROJECT_QUIZZES } from '../src/data/GamificationData';
import { ROBOTICS_PROJECTS } from '../src/data/ProjectsData';
import { createInitialPinStates, solveCircuit } from '../src/engine/CircuitGraph';
import { fillTank, pumpWater, tankDistanceCm, tankLevelPercent } from '../src/engine/waterTank';
import { ArduinoPinId } from '../src/types/circuit';
import { run, RunResult } from './harness';

const project = (id: string) => ROBOTICS_PROJECTS.find((p) => p.id === id)!;
const last = (r: RunResult, name: string, pin: string) =>
  r.calls.filter((c) => c[0] === name && c[1] === pin).at(-1)?.[2];

/** Feeds the pin values into the project's own wiring and returns the part states. */
function solve(id: string, outputs: Record<string, number>, pwm: Record<string, number> = {}) {
  const pins = createInitialPinStates();
  for (const [pin, value] of Object.entries(outputs)) {
    Object.assign(pins[pin as ArduinoPinId], { mode: 'OUTPUT', digitalValue: value, voltage: value * 5 });
  }
  for (const [pin, value] of Object.entries(pwm)) {
    Object.assign(pins[pin as ArduinoPinId], { mode: 'OUTPUT', pwmValue: value, voltage: (value / 255) * 5 });
  }
  const p = project(id);
  const result = solveCircuit(p.components, p.wires, { pins, lcdLines: ['', ''], isRunning: true });
  expect(result.alerts).toEqual([]);
  return result;
}

describe('water tank', () => {
  it('turns the distance into a level and back', () => {
    expect([45, 25, 5, 100, 2].map(tankLevelPercent)).toEqual([0, 50, 100, 0, 100]);
    expect([0, 30, 100].map((p) => tankLevelPercent(tankDistanceCm(p)))).toEqual([0, 30, 100]);
  });
  it('fills only while the pump runs and never overflows', () => {
    expect(fillTank(30, 0, 1)).toBe(30);
    expect(fillTank(30, 1, 1)).toBe(25);
    expect(fillTank(120, 1, 1)).toBe(40);
    expect(fillTank(6, 1, 10)).toBe(5);
    const parts = project('water-tank-alarm').components;
    expect(pumpWater(parts, 0, 1)).toBe(parts);
    expect(pumpWater(parts, 1, 1)[0].state.distanceCm).toBeLessThan(parts[0].state.distanceCm!);
  });
  it.concurrent('pumps from 30% until 90%', async () => {
    let distance = 40;
    const states: number[][] = [];
    const r = await run(project('water-tank-alarm').code, {
      ms: 3500,
      returns: { readUltrasonic: () => (distance = Math.max(5, distance - 5)), digitalWrite: (pin: string, v: number) => { if (pin === 'D9') states.push([distance, v]); } },
    });
    expect(r.errors).toEqual([]);
    expect(states).toContainEqual([35, 1]);
    // Between the two limits the pump keeps its state, so nothing is written
    expect(states.filter(([d]) => d > 9 && d < 33)).toEqual([]);
    expect(states.at(-1)![1]).toBe(0);
    expect(r.serial.some((s) => s.includes('Level=50% Pump=1'))).toBe(true);
  });
  it('drives the pump motor through the wiring', () => {
    expect(solve('water-tank-alarm', { D9: 1, D10: 0 }, { D5: 255 }).componentStates.motor_pump.motorSpeed).toBe(1);
    expect(solve('water-tank-alarm', { D9: 0, D10: 0 }, { D5: 0 }).componentStates.motor_pump.motorSpeed).toBe(0);
  });
});

describe('automatic fan', () => {
  it.concurrent.each([[20, 0], [28, 110], [50, 255]])('at %i C uses PWM %i', async (temperature, pwm) => {
    const r = await run(project('automatic-temperature-fan').code, { ms: 300, returns: { dhtReadTemperature: temperature } });
    expect(last(r, 'analogWrite', 'D5')).toBe(pwm);
  });
  it('drives the fan motor through the wiring', () => {
    const speed = solve('automatic-temperature-fan', { D8: 1, D9: 0 }, { D5: 110 }).componentStates.motor_fan.motorSpeed!;
    expect(speed).toBeGreaterThan(0.4);
    expect(speed).toBeLessThan(0.5);
  });
});

describe('door lock', () => {
  /** Presses each key for two reads, one after the other. */
  const press = (keys: number[], ms = 2500) => {
    let index = 0;
    let held = 0;
    return run(project('password-door-lock').code, {
      ms,
      returns: {
        digitalRead: (pin: string) => {
          if (pin !== `D${keys[index] + 1}`) return 1;
          if (++held <= 2) return 0;
          index++;
          held = 0;
          return 1;
        },
      },
    });
  };
  const angles = (r: RunResult) => r.calls.filter((c) => c[0] === 'servoWrite').map((c) => c[2]);

  it.concurrent('opens for the right code', async () => {
    const r = await press([1, 3, 2, 1]);
    expect(angles(r)).toEqual([0, 90, 0]); // opens, then locks again
    expect(r.serial).toContain('Correct code: door open');
  });
  it.concurrent('stays shut for wrong codes and then locks the keypad', async () => {
    const r = await press([1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3], 3500);
    expect(angles(r)).toEqual([0]);
    expect(r.serial).toContain('Wrong code, try 3');
    expect(r.serial).toContain('Keypad locked for 5 seconds');
  });
});

it.each(['water-tank-alarm', 'automatic-temperature-fan', 'password-door-lock'])('%s is complete', (id) => {
  const p = project(id);
  const ids = new Set(p.components.map((c) => c.id));
  for (const w of p.wires) {
    for (const end of [w.from, w.to]) if (end.startsWith('comp:')) expect(ids).toContain(end.split(':')[1]);
  }
  const { requiredTypes = [], minWires = 0, codeMustContain = [] } = p.challengeChecks;
  expect(p.components.map((c) => c.type)).toEqual(expect.arrayContaining(requiredTypes));
  expect(p.wires.length).toBeGreaterThanOrEqual(minWires);
  for (const text of codeMustContain) expect(p.code).toContain(text);
  expect(PROJECT_QUIZZES[id]).toHaveLength(2);
});

it('no project is wired with a short circuit', () => {
  for (const p of ROBOTICS_PROJECTS) {
    const pins = createInitialPinStates();
    const { alerts } = solveCircuit(p.components, p.wires, { pins, lcdLines: ['', ''], isRunning: true });
    expect(alerts, p.id).toEqual([]);
  }
});
