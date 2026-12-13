import { useCourseContext } from '../../integrations/useCourseContext';
import { useProgress } from '../progress/useProgress';
import LearningVersion from '../../components/education/LearningVersion';
import { LevelCatalogView } from './LevelCatalogView';

export default function LevelCatalogPage({ courseId, levelId }: { courseId: string; levelId: string }) {
  const course=useCourseContext(courseId);
  const level=course.catalog.levels.get(levelId);
  const {progress,loaded,storageAvailable}=useProgress(course.id);
  if(!level||level.status!=='available')throw Error('Unavailable level: '+levelId);
  return <LevelCatalogView courseId={course.id} catalog={course.catalog} level={level} routes={course.routes}
    presentation={course.presentation(level)} version={<LearningVersion levelId={level.id} />}
    searchPath={course.searchPath} progress={progress} loaded={loaded} storageAvailable={storageAvailable} />;
}
