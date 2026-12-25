/** Links the pump motor to the water level, so the tank really fills in the simulation. */

import { CircuitComponent } from '../types/circuit';

export const TANK_FULL_CM = 5;
export const TANK_EMPTY_CM = 45;
/** Centimetres the water rises per second at full pump speed. */
const FILL_CM_PER_SECOND = 5;

export function tankLevelPercent(distanceCm: number): number {
  const level = ((TANK_EMPTY_CM - distanceCm) / (TANK_EMPTY_CM - TANK_FULL_CM)) * 100;
  return Math.round(Math.max(0, Math.min(100, level)));
}

export const tankDistanceCm = (percent: number): number =>
  Math.round(TANK_EMPTY_CM - (percent / 100) * (TANK_EMPTY_CM - TANK_FULL_CM));

/** Distance from the lid to the water after the pump has run for `seconds`. */
export function fillTank(distanceCm: number, pumpSpeed: number, seconds: number): number {
  if (pumpSpeed <= 0.05 || distanceCm <= TANK_FULL_CM) return distanceCm;
  return Math.max(TANK_FULL_CM, Math.min(TANK_EMPTY_CM, distanceCm) - pumpSpeed * FILL_CM_PER_SECOND * seconds);
}

/** Returns the same array when nothing changed. */
export function pumpWater(components: CircuitComponent[], pumpSpeed: number, seconds: number): CircuitComponent[] {
  const sensor = components.find((c) => c.id === 'us_tank');
  if (!sensor) return components;
  const before = sensor.state.distanceCm ?? 25;
  const distanceCm = fillTank(before, pumpSpeed, seconds);
  if (distanceCm === before) return components;
  return components.map((c) => (c === sensor ? { ...c, state: { ...c.state, distanceCm } } : c));
}
