import { isApplied, type Progress } from './progress.ts';

type Topic = { id: string; status: string };
export function matchesProgressFilter(lesson: Topic, progress: Progress, unfinishedOnly: boolean) {
  return !unfinishedOnly || (lesson.status === 'ready' && !isApplied(progress[lesson.id]));
}

export function moduleIsOpen(id: string, defaultId: string | undefined, filtering: boolean, overrides: Record<string, boolean>) {
  return overrides[id] ?? (filtering || id === defaultId);
}
