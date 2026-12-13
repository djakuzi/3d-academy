// Production composition root; an isolated build may supply its own file in
// its temporary workspace. Never select fixture registrations by environment.
import { courseRegistrations } from '../../course-registration.mjs';
import { babylonCourse } from '../integrations/babylonCourse';
import { createCourseContextRegistry } from '../curriculum/courseContextRegistry';

export const courseContexts=createCourseContextRegistry(
  [{courseId:'babylon',context:babylonCourse}],
  courseRegistrations.map(registration=>registration.courseId),
);
