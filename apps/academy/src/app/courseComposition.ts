// Production composition root; an isolated build may supply its own file in
// its temporary workspace. Never select fixture registrations by environment.
import { courseRegistrations } from '../../course-registration.mjs';
import { babylonCourse } from '../integrations/babylonCourse';
import { engineCourse } from '../integrations/engineCourse';
import { createCourseContextRegistry } from '../integrations/courseContextRegistry';

export const courseContexts=createCourseContextRegistry(
  [{courseId:'babylon',context:babylonCourse}, {courseId:'engine',context:engineCourse}],
  courseRegistrations.map(registration=>registration.courseId),
);
