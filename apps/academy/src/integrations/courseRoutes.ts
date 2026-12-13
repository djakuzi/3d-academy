import { courseLessonRoute, courseRoute } from '../../../../courses/course-core.mjs';
import type { LessonRoutes } from '../../../../packages/learning-core/navigation.mjs';

export function createCourseRoutes(courseId: string): LessonRoutes {
  const root = courseRoute(courseId);
  return { lesson: lesson => courseLessonRoute(courseId, lesson), level: id => root + id + '/', roadmap: root + 'roadmap/' };
}
