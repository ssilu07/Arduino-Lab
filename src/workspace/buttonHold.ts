/** A quick tap must outlast a screen redraw and the 50 ms circuit solver, or the sketch never sees it. */
export const MIN_PRESS_MS = 200;

/** Wraps a button handler so that each press lasts at least MIN_PRESS_MS. */
export function holdShortPresses(apply: (id: string, pressed: boolean) => void) {
  const pressedAt = new Map<string, number>();
  const releases = new Map<string, ReturnType<typeof setTimeout>>();
  return (id: string, pressed: boolean): void => {
    clearTimeout(releases.get(id));
    releases.delete(id);
    if (pressed) {
      pressedAt.set(id, Date.now());
      apply(id, true);
      return;
    }
    const left = MIN_PRESS_MS - (Date.now() - (pressedAt.get(id) ?? 0));
    if (left <= 0) apply(id, false);
    else releases.set(id, setTimeout(() => apply(id, false), left));
  };
}
