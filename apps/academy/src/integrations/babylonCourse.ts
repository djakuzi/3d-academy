// The only production course composition adapter during Platform Foundation.
import course from '../../../../courses/babylon/course.json';
import snapshot from '../curriculum/generated/courses/babylon.json';
import presentation from '../../../../courses/babylon/presentation.json';
import versions from '../../../../courses/babylon/learning-versions.json';
import { createCourseContext } from '../curriculum/courseContextModel';

const evidence=versions.history.filter(entry=>entry.babylon===versions.babylon);
export const babylonCourse=createCourseContext(course,snapshot,presentation,{
  version:versions.babylon,languageVersion:versions.typescript,
  verifiedLevels:evidence.flatMap(entry=>entry.levels),hasEvidence:evidence.length>0,
  legacyAttributes:{'data-babylon-version':versions.babylon},
});
