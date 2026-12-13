import { useCourseContext } from '../../curriculum/useCourseContext';
import { LearningVersionView } from '../../shared/LearningVersionView';

export default function LearningVersion({ levelId }: { levelId?: string }) {
  const course=useCourseContext();
  return <LearningVersionView {...course.version(levelId)} />;
}
