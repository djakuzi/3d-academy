import { isApplied, type Progress, type Milestone } from './progress.ts';

type Topic = { id: string; status: string };
export function summarizeProgress(lessons: readonly Topic[], progress: Progress) {
  const ready = lessons.filter(lesson => lesson.status === 'ready');
  return {
    ready: ready.length,
    applied: ready.filter(lesson => isApplied(progress[lesson.id])).length,
  };
}

const shortLabels: Record<Milestone, string> = {
  studied: 'Теория',
  practiced: 'Эксперименты',
  applied: 'Задача решена',
  mastered: 'По рубрике',
};

export function lessonSidebarStatus(lesson: Topic, progress: Progress) {
  if (lesson.status !== 'ready') return { state: 'review', label: 'На проверке' };
  const milestone = progress[lesson.id];
  return milestone ? { state: milestone, label: shortLabels[milestone] } : { state: 'unstarted', label: '' };
}
