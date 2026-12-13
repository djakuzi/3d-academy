// Compatibility exports for the remaining Babylon-specific pages and storage.
// Generic lesson components resolve their explicit route course context instead.
import { babylonCourse } from '../integrations/babylonCourse';

export type { Lesson } from '../../../../packages/learning-core/core.mjs';
export const academy=babylonCourse.catalog;
const beginnerCatalog=academy.levels.get('beginner');
if(!beginnerCatalog)throw Error('Missing Beginner catalog');
export const {modules,lessons,availableLessons,readyLessons}=beginnerCatalog;
export const {byId,readyIds}=academy;
export const currentCourseId=babylonCourse.id;
export const learningRoutes=babylonCourse.routes;
export function lessonUrl(id:string){
 const lesson=byId.get(id);
 if(!lesson)throw Error('Unknown lesson ID: '+id);
 return learningRoutes.lesson(lesson);
}
export { normalizeSearch, matchesLesson } from '../../../../packages/learning-core/search.mjs';
