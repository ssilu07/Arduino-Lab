/** Interface language. English text is the key, so anything untranslated simply stays in English. */

import type { TutorialStepConfig } from '../components/TutorialOverlay';
import { RoboticsProject } from '../types/circuit';
import { KEYS, readText, writeText } from '../workspace/storage';
import { HINDI } from './hi';
import { HINDI_PROJECTS, HINDI_TOURS } from './hiProjects';

export type Language = 'en' | 'hi';

let current: Language = readText(KEYS.language) === 'hi' ? 'hi' : 'en';

export const getLanguage = (): Language => current;

/** The caller must re-render the app afterwards. */
export function setLanguage(language: Language): void {
  current = language;
  writeText(KEYS.language, language);
  if (typeof document !== 'undefined') document.documentElement.lang = language;
}

/** Translates `text`, then fills {0}, {1}, ... with `args`. */
export function t(text: string, ...args: (string | number)[]): string {
  const template = (current === 'hi' && HINDI[text]) || text;
  return args.length ? template.replace(/\{(\d+)\}/g, (all, i) => String(args[Number(i)] ?? all)) : template;
}

export function localizeProject(project: RoboticsProject): RoboticsProject {
  const text = current === 'hi' ? HINDI_PROJECTS[project.id] : undefined;
  if (!text) return project;
  return {
    ...project,
    title: text.title,
    description: text.description,
    challengeGoal: text.goal,
    learnGuide: project.learnGuide && { ...project.learnGuide, howItWorks: text.howItWorks },
  };
}

export function localizeTourStep(projectId: string, step: TutorialStepConfig): TutorialStepConfig {
  const text = current === 'hi' ? HINDI_TOURS[projectId]?.[step.id] : undefined;
  return text ? { ...step, title: text[0], instruction: text[1], hint: text[2] } : step;
}
