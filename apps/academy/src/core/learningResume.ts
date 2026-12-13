import { isApplied, type Progress } from './progress.ts';
import type { AcademyCatalog, Lesson, LevelCatalog } from '../../../../packages/learning-core/core.mjs';
import type { LessonRoutes } from '../../../../packages/learning-core/navigation.mjs';

type ResumeCourse = { id: string; catalog: Pick<AcademyCatalog,'levels'>; routes: Pick<LessonRoutes,'lesson'> };

type ReadyLesson = { id: string };
export function learningResume<T extends ReadyLesson>(ready: readonly T[], progress: Progress) {
  const applied = ready.filter(lesson=>isApplied(progress[lesson.id])).length;
  return { applied, total:ready.length, next:ready.find(lesson=>!isApplied(progress[lesson.id])), started:ready.some(lesson=>Boolean(progress[lesson.id])) };
}

export function levelLearningResume(level: LevelCatalog, progress: Progress) {
  return learningResume(level.status==='available'?level.readyLessons:[],progress);
}

// A platform summary must carry the identity of the snapshot it consumes.
// Local lesson IDs have no meaning outside that course.
export type ScopedProgress = {courseId:string;progress:Progress};
export function courseLearningResume(course: ResumeCourse, snapshot: ScopedProgress) {
  if(snapshot.courseId!==course.id)throw Error('Mismatched resume course: '+snapshot.courseId);
  // Map iterators are not arrays; avoid the loose client spread transform.
  const levels=new Map(Array.from(course.catalog.levels.values()).map(level=>[level.id,levelLearningResume(level,snapshot.progress)]));
  let applied=0,total=0,started=false,next:Lesson|undefined;
  for(const resume of levels.values()){
    applied+=resume.applied;total+=resume.total;started||=resume.started;next??=resume.next;
  }
  return {courseId:course.id,levels,applied,total,started,next,nextHref:next?course.routes.lesson(next):null};
}
