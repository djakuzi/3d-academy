import { useCourseContext } from '../../curriculum/useCourseContext';
import { useCourseProgress } from './useCourseProgress';

export function useProgress(expectedCourseId?:string){
  const course=useCourseContext(expectedCourseId);
  return useCourseProgress(course);
}
