// Build-time only: do not import the filesystem-backed course directory in
// the browser composition root or the pure renderer registry.
import {loadCourseDirectory} from '../../courses/load.mjs';
import {buildCourseDocsConfiguration} from './course-registration.mjs';

export function loadCourseDocsConfiguration(registrations,repositoryUrl,root){
 return buildCourseDocsConfiguration([...loadCourseDirectory(root).values()],registrations,repositoryUrl);
}
