import descriptor from '../../../../courses/engine/course.json';
import versions from '../../../../courses/engine/learning-versions.json';
import snapshot from '../curriculum/generated/courses/engine.json';
import { createCourseContext } from './courseContextModel';

export const engineCourse = createCourseContext(descriptor, snapshot,
  { searchPlaceholder: 'Поиск по Engine Beginner', levels: {} },
  { version: versions.version, languageVersion: versions.typescript, verifiedLevels: [], hasEvidence: false },
);
