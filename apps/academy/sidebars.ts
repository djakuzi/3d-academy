import snapshot from './src/curriculum/generated/courses/babylon.json';
import course from '../../courses/babylon/course.json';
import { readCourseSnapshot } from '../../packages/learning-core/snapshot.mjs';
import { createCourseSidebar } from './src/platform/createCourseSidebar';

// Current Babylon docs plugin adapter. No sidebar construction logic here.
export default createCourseSidebar(course.id, readCourseSnapshot(snapshot, course.id));
