import snapshot from '../src/curriculum/generated/courses/engine.json';
import { readCourseSnapshot } from '../../../packages/learning-core/snapshot.mjs';
import { createCourseSidebar } from '../src/platform/createCourseSidebar';
export default createCourseSidebar('engine', readCourseSnapshot(snapshot, 'engine'));
