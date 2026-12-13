import Link from '@docusaurus/Link';
import { useCourseContext } from '../../integrations/useCourseContext';
import { lessonNavigation, type LessonRoutes } from '../../../../../packages/learning-core/navigation.mjs';
import type { AcademyCatalog } from '../../../../../packages/learning-core/core.mjs';
import styles from './LessonNavigation.module.css';

export function LessonNavigationView({ id, catalog, routes }: { id: string; catalog: AcademyCatalog; routes: LessonRoutes }) {
  const navigation = lessonNavigation(catalog, id, routes);
  if (!navigation) return null;
  const { level, index, previous, next } = navigation;
  return <nav className={`academy-lesson-nav ${styles.navigation}`} aria-label="Последовательность курса">
    <p className="academy-kicker">{level.title.toUpperCase()} / {index} ИЗ {level.lessons.length}</p>
    <div className={`academy-lesson-nav-grid ${styles.grid}`}>
      {previous.lesson ? <Link to={previous.href}><small>← Предыдущий урок</small><strong>{previous.lesson.title}</strong></Link> : <Link to={previous.href}><small>Учебная программа</small><strong>Все модули</strong></Link>}
      {next.lesson ? <Link to={next.href}><small>Следующий урок →</small><strong>{next.lesson.title}</strong></Link> : <Link to={next.href}><small>После {level.title} →</small><strong>Дорожная карта</strong></Link>}
    </div>
  </nav>;
}

export default function LessonNavigation({ id }: { id: string }) {
  const course=useCourseContext();
  return <LessonNavigationView id={id} catalog={course.catalog} routes={course.routes} />;
}
