// Pure route-scoped composition contract. No React, generated data or engine imports.
import { courseRoute } from '../../../../courses/course-core.mjs';
import { routeCourseId } from '../core/courseRouteScope.ts';
import type { CourseContext } from './courseContextModel.ts';

type ContextRegistration = Readonly<{courseId:string;context:CourseContext}>;

export function createCourseContextRegistry(registrations: readonly ContextRegistration[], implementedCourseIds: readonly string[]) {
  const ids=new Set(implementedCourseIds);
  if(ids.size!==implementedCourseIds.length)throw Error('Duplicate implemented context course ID');
  for(const id of ids)courseRoute(id);
  const contexts=new Map<string,CourseContext>();
  for(const {courseId,context} of registrations){
    if(!ids.has(courseId))throw Error('Context outside implemented course scope: '+courseId);
    if(context.id!==courseId)throw Error('Context registration identity mismatch: '+courseId);
    if(contexts.has(courseId))throw Error('Duplicate course context: '+courseId);
    contexts.set(courseId,context);
  }
  for(const id of ids)if(!contexts.has(id))throw Error('Missing course context registration: '+id);
  const get=(courseId:string):CourseContext|null=>contexts.get(courseId)??null;
  const resolve=(pathname:string,baseUrl:string)=>{
    const id=routeCourseId(pathname,baseUrl);
    return {pathname,baseUrl,id,context:id?get(id):null};
  };
  const requireContext=(pathname:string,baseUrl:string,expectedCourseId?:string):CourseContext=>{
    const {id,context}=resolve(pathname,baseUrl);
    if(!context||(expectedCourseId!==undefined&&context.id!==expectedCourseId))
      throw Error('Missing or mismatched course context: expected='+ (expectedCourseId??'route')+'; resolved='+ (id??'none')+'; pathname='+pathname+'; baseUrl='+baseUrl);
    return context;
  };
  return Object.freeze({get,resolve,require:requireContext});
}
