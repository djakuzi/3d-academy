// The only production course composition adapter during Platform Foundation.
import course from '../../../../courses/babylon/course.json';
import snapshot from '../curriculum/generated/courses/babylon.json';
import presentation from '../../../../courses/babylon/presentation.json';
import versions from '../../../../courses/babylon/learning-versions.json';
import { createCourseContext } from './courseContextModel';
import { selectLearningVersionEvidence } from '../core/learningVersion';

const evidence=selectLearningVersionEvidence(versions.babylon,versions.history,entry=>entry.babylon);
export const babylonCourse=createCourseContext(course,snapshot,presentation,{
  version:versions.babylon,languageVersion:versions.typescript,
  verifiedLevels:evidence.verifiedLevels,hasEvidence:evidence.hasEvidence,
  legacyAttributes:{'data-babylon-version':versions.babylon},
});
