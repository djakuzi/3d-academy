import { useLocation } from '@docusaurus/router';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import { courseContexts } from '../app/courseComposition';
import type { CourseContext } from '../integrations/courseContextModel';

// The global PWA Root does not install a selected course.
export function getCourseContext(courseId:string):CourseContext|null {
  return courseContexts.get(courseId);
}
function useRouteCourseResolution(){
  const {pathname}=useLocation();
  const {siteConfig:{baseUrl}}=useDocusaurusContext();
  return courseContexts.resolve(pathname,baseUrl);
}

export function useOptionalCourseContext(): CourseContext | null {
  return useRouteCourseResolution().context;
}

export function useCourseContext(expectedCourseId?: string): CourseContext {
  const {pathname}=useLocation();
  const {siteConfig:{baseUrl}}=useDocusaurusContext();
  return courseContexts.require(pathname,baseUrl,expectedCourseId);
}
