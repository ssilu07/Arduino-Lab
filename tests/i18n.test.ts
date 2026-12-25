import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { PROJECT_TUTORIALS } from '../src/components/TutorialOverlay';
import { ROBOTICS_PROJECTS, SANDBOX_PROJECT } from '../src/data/ProjectsData';
import { HINDI } from '../src/i18n/hi';
import { HINDI_PROJECTS, HINDI_TOURS } from '../src/i18n/hiProjects';

const files = (readdirSync('src', { recursive: true }) as string[])
  .filter((f) => /\.tsx?$/.test(f) && !f.includes('i18n'))
  .map((f) => readFileSync(join('src', f), 'utf8'));
const source = files.join('\n');
const slots = (s: string) => (s.match(/\{\d\}/g) ?? []).sort();

it('every translation keeps its placeholders and is still used', () => {
  for (const [en, hi] of Object.entries(HINDI)) {
    expect(slots(hi), en).toEqual(slots(en));
    const variants = [en, en.replace(/'/g, "\\'")];
    expect(variants.some((v) => source.includes(v)), `unused: ${en}`).toBe(true);
  }
});

it('every translated call has Hindi text', () => {
  const missing = new Set<string>();
  for (const [, key] of source.matchAll(/(?<![\w.])t\('((?:[^'\\]|\\.)*)'/g)) {
    const text = key.replace(/\\(.)/g, '$1');
    if (!HINDI[text]) missing.add(text);
  }
  expect([...missing]).toEqual([]);
});

it('every project and tour step has Hindi text', () => {
  expect(Object.keys(HINDI_PROJECTS).sort()).toEqual([SANDBOX_PROJECT, ...ROBOTICS_PROJECTS].map((p) => p.id).sort());
  for (const [id, steps] of Object.entries(PROJECT_TUTORIALS)) {
    expect(Object.keys(HINDI_TOURS[id] ?? {}).sort(), id).toEqual(steps.map((s) => s.id).sort());
  }
});
