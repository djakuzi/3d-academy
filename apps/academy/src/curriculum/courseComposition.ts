// Production composition root; an isolated build may supply its own file in
// its temporary workspace. Never select fixture registrations by environment.
import { courseRegistrations } from '../../course-registration.mjs';
import { babylonCourse } from './babylonCourse';
import { createCourseContextRegistry } from './courseContextRegistry';

export const courseContexts=createCourseContextRegistry(
  [{courseId:'babylon',context:babylonCourse}],
  courseRegistrations.map(registration=>registration.courseId),
);
