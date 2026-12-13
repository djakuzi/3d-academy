import { useCourseContext } from '../../integrations/useCourseContext';
import { useCourseProgress } from './useCourseProgress';

export function useProgress(expectedCourseId?:string){
  const course=useCourseContext(expectedCourseId);
  return useCourseProgress(course);
}
