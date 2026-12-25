/** Small, failure-tolerant wrappers around localStorage. */

export const KEYS = {
  workspace: 'arduinolab3d_saved_v1',
  library: 'arduinolab3d_library_v1',
  challenges: 'arduinolab3d_challenges_v1',
  stars: 'arduinolab3d_stars_v1',
  xp: 'arduinolab3d_xp_v1',
  badges: 'arduinolab3d_badges_v1',
  quizzes: 'arduinolab3d_quizzes_v1',
  customWires: 'arduinolab3d_custom_wires_v1',
  perfMode: 'arduinolab3d_perf_mode_v1',
  xrayMode: 'arduinolab3d_xray_v1',
  tourDone: 'arduinolab3d_tour_done_v1',
  reactionBest: 'arduinolab3d_reaction_best_ms',
  language: 'arduinolab3d_language_v1',
} as const;

export function readText(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Returns false when the browser refuses the write (private mode or quota). */
export function writeText(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function readJson(key: string): unknown {
  const raw = readText(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

export const writeJson = (key: string, value: unknown): boolean => writeText(key, JSON.stringify(value));
