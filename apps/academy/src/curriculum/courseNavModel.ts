import { routeCourseId } from '../core/courseRouteScope.ts';

export type CourseNavLink={label:string;to:string};
export type CourseNavEntry={
 id:string;title:string;href:string;
 program:CourseNavLink|null;learn:CourseNavLink;roadmap:CourseNavLink;version:CourseNavLink;
};
export type CourseNavSection='program'|'learn'|'roadmap'|'version';

export function courseNavigation(courses:readonly CourseNavEntry[],pathname:string,baseUrl:string){
 const id=routeCourseId(pathname,baseUrl);
 const active=courses.find(course=>course.id===id)??null;
 return {
  active,
  switcherLabel:active?.title??'Курсы',
  switcherItems:[{label:'Все курсы',to:'/courses/'},...courses.map(course=>({label:course.title,to:course.href}))],
 };
}
