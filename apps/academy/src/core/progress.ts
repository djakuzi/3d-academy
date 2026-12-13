export const LEGACY_STORAGE_KEY = 'babylon-academy:progress:v1';
export const milestones = ['studied', 'practiced', 'applied', 'mastered'] as const;
export type Milestone = (typeof milestones)[number];
export type Progress = Record<string, Milestone>;
export const labels: Record<Milestone, string> = {
  studied: 'Изучена теория',
  practiced: 'Выполнены эксперименты',
  applied: 'Решена самостоятельная задача',
  mastered: 'Проверено по рубрике',
};

export function decodeProgress(raw: string | null, validIds: ReadonlySet<string>): Progress {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(
      (entry): entry is [string, Milestone] => validIds.has(entry[0]) &&
        milestones.some((milestone) => milestone === entry[1]),
    ));
  } catch {
    return {};
  }
}

export function changeProgress(
  previous: Progress, id: string, milestone: Milestone | null, validIds: ReadonlySet<string>,
): Progress {
  if (!validIds.has(id) || (milestone !== null && !milestones.includes(milestone))) return previous;
  const next = { ...previous };
  if (milestone === null) delete next[id];
  else next[id] = milestone;
  return next;
}

export function isApplied(value: Milestone | undefined) {
  return value === 'applied' || value === 'mastered';
}

export function progressStorageKey(courseId: string): string {
  if(typeof courseId!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(courseId)||/[\r\n]/.test(courseId))throw Error('Invalid progress course ID');
  return '3d-academy:progress:v2:'+courseId;
}

export function encodeCourseProgress(courseId: string, progress: Progress): string {
  progressStorageKey(courseId);
  return JSON.stringify({schemaVersion:2,courseId,lessons:progress});
}

// A malformed or newer envelope must not be silently overwritten. Invalid
// individual milestones still follow the existing ready-ID filtering policy.
export function decodeCourseProgress(raw: string, courseId: string, validIds: ReadonlySet<string>): Progress {
  progressStorageKey(courseId);
  const data=JSON.parse(raw);
  if(!data||typeof data!=='object'||data.schemaVersion!==2||data.courseId!==courseId||
     !data.lessons||typeof data.lessons!=='object'||Array.isArray(data.lessons))throw Error('Invalid progress envelope');
  return decodeProgress(JSON.stringify(data.lessons),validIds);
}
