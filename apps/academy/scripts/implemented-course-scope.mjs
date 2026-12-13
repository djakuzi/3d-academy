// The implemented route/render scope is independent of the registered course directory.
// Do not use this guard to load individual course data.
import {loadCourseDirectory,repositoryRoot} from '../../../courses/load.mjs';

import {courseRegistrations,createCourseRendererRegistry} from '../course-registration.mjs';

export const implementedCourseIds=Object.freeze(courseRegistrations.map(registration=>registration.courseId));
export function assertImplementedCourseScope(root=repositoryRoot,registrations=courseRegistrations){
 const available=[...loadCourseDirectory(root).values()].filter(course=>course.status==='available').map(course=>course.id);
 // Use the same exact renderer contract as docs and overview registration.
 // Keep the existing route-scope diagnostic, with the underlying cause.
 try{
  createCourseRendererRegistry(registrations,available);
 }catch(error){
  throw Error('Invalid implemented Academy route scope: '+available.join(', ')+'; '+error.message,{cause:error});
 }
 return available;
}
