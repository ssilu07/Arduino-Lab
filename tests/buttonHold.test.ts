import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { holdShortPresses, MIN_PRESS_MS } from '../src/workspace/buttonHold';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it('keeps a quick tap pressed long enough, and releases a long press at once', () => {
  const log: [string, boolean][] = [];
  const press = holdShortPresses((id, down) => log.push([id, down]));
  press('a', true);
  vi.advanceTimersByTime(5);
  press('a', false);
  vi.advanceTimersByTime(MIN_PRESS_MS - 10);
  expect(log).toEqual([['a', true]]);
  vi.advanceTimersByTime(10);
  expect(log.at(-1)).toEqual(['a', false]);

  press('b', true);
  vi.advanceTimersByTime(500);
  press('b', false);
  expect(log.at(-1)).toEqual(['b', false]);
});

it('does not let an old release end a new press', () => {
  const log: boolean[] = [];
  const press = holdShortPresses((_, down) => log.push(down));
  press('a', true);
  press('a', false);
  press('a', true);
  vi.advanceTimersByTime(1000);
  expect(log).toEqual([true, true]);
});
