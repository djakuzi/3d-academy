import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { validateAcademy, lessonSlug, lessonSource } from '../../../../packages/learning-core/core.mjs';
import { loadRegisteredCourse } from '../../../../courses/load.mjs';
import { assertImplementedCourseScope } from '../implemented-course-scope.mjs';
import { checkLearningVersions } from './learning-versions.mjs';
import { demonstrationFiles, illustrationFiles } from '../generators/generate-babylon-runtime.mjs';
import { engineDemonstrations } from '../generators/generate-engine-runtime.mjs';

// Single-registry compatibility helper for existing unit tests.
export function validateCurriculum(registry) {
  return validateAcademy({
    schemaVersion: 1,
    levels: [{id: registry?.level, title: 'Level', description: 'Level', status: 'available'}],
  }, [registry]);
}

// MDX references a course-specific build projection, never retired app adapters.
const projections = new Map([
 ['babylon', new Set([
  ...demonstrationFiles.map(name=>'demonstrations/'+name.slice(0,-4)),
  ...illustrationFiles.map(name=>'illustrations/'+name.replace(/\.tsx?$/,'')),
 ])],
 ['engine', new Set(engineDemonstrations.map(name=>'demonstrations/'+name))],
]);
export function validateLessonImports(source, courseId='babylon'){
 const errors=[];
 let fence=null;
 for(const line of source.split(/\r?\n/)){
  const mark=/^\s*(`{3,}|~{3,})/.exec(line)?.[1];
  if(mark){if(!fence)fence=mark;else if(mark[0]===fence[0]&&mark.length>=fence.length)fence=null;continue;}
  if(fence||!/^\s*import\b/.test(line))continue;
  const target=/\bfrom\s+['"]([^'"]+)['"]/.exec(line)?.[1];
  if(!target)continue;
  if(/^@site\/src\/(?:demonstrations\/|runtime\/|components\/laboratory\/|components\/education\/(?:OutpostPreview|WorldSpacePreview|IsometricPrimitives|isometricModel)(?:\.tsx?)?$)/.test(target))errors.push('Retired source import: '+target);
  const projection=/^@site\/src\/generated\/([^/]+)-runtime\/(.+)$/.exec(target);
  if(projection&&(projection[1]!==courseId||!projections.get(courseId)?.has(projection[2])))errors.push('Unknown course component: '+target);
 }
 return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const courseIds = assertImplementedCourseScope();
    const versions = checkLearningVersions();
    console.log('Learning target: Babylon.js '+versions.babylon+'; all locked projects agree.');
    const errors = [];
    let count = 0;
    for (const courseId of courseIds) {
      const { curriculumRoot, curriculum: { registries }, version } = loadRegisteredCourse(courseId);
      if (courseId === 'babylon' && version !== versions.babylon) throw Error('Registered course version does not match learning policy');
      for (const registry of registries) for (const module of registry.modules) for (const lesson of module.lessons) {
        count++;
        if (lesson.status === 'planned') continue;
        const path = new URL(lessonSource(lesson), curriculumRoot);
        if (!existsSync(path)) {
          errors.push('Available lesson has no MDX file: ' + lesson.id);
          continue;
        }
        const source = readFileSync(path, 'utf8');
        errors.push(...validateLessonImports(source, courseId).map(error=>lesson.id+': '+error));
        const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source);
        if (!frontmatter?.[1].split(/\r?\n/).includes('slug: ' + lessonSlug(lesson))) errors.push('Wrong lesson slug: ' + lesson.id);
      }
    }
    if (errors.length) throw Error(errors.join('\n'));
    console.log('Validated ' + count + ' curriculum topics.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
