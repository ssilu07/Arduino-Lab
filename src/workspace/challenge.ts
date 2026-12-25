/** Compares a challenge build with the project's reference circuit. */

import { CircuitComponent, JumperWire, PinRef, RoboticsProject } from '../types/circuit';

/** Reference wires the user has not connected yet, rewritten to use the ids of the user's own parts. */
export function findMissingWires(project: RoboticsProject, components: CircuitComponent[], wires: JumperWire[]): JumperWire[] {
  // Map template component IDs (e.g. 'res_r') to user-spawned component IDs of the same type
  const templateToUserId = new Map<string, string>();
  const usedUserIds = new Set<string>();

  for (const tc of project.components) {
    if (components.some((uc) => uc.id === tc.id)) {
      templateToUserId.set(tc.id, tc.id);
      usedUserIds.add(tc.id);
    }
  }
  for (const tc of project.components) {
    if (templateToUserId.has(tc.id)) continue;
    const match = components.find((uc) => uc.type === tc.type && !usedUserIds.has(uc.id));
    if (match) {
      templateToUserId.set(tc.id, match.id);
      usedUserIds.add(match.id);
    }
  }

  const remapPin = (pin: PinRef): PinRef | null => {
    if (!pin.startsWith('comp:')) return pin;
    const parts = pin.split(':');
    if (parts.length < 3) return null;
    const userId = templateToUserId.get(parts[1]);
    if (!userId) return null;
    return `comp:${userId}:${parts.slice(2).join(':')}`;
  };

  const result: JumperWire[] = [];
  for (const tw of project.wires) {
    const from = remapPin(tw.from);
    const to = remapPin(tw.to);
    if (!from || !to) continue;

    const alreadyConnected = wires.some(
      (w) => (w.from === from && w.to === to) || (w.from === to && w.to === from)
    );
    if (!alreadyConnected) {
      result.push({ id: `ghost_${tw.id}`, from, to, color: tw.color });
    }
  }
  return result;
}
