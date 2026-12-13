import Link from '@docusaurus/Link';
import type { ReactNode } from 'react';
import { useCourseContext } from '../../integrations/useCourseContext';
import { lessonContext, type LessonRoutes } from '../../../../../packages/learning-core/navigation.mjs';
import type { AcademyCatalog } from '../../../../../packages/learning-core/core.mjs';
import LearningVersion from './LearningVersion';

export function LessonPrerequisitesView({ id, catalog, routes, version }: { id: string; catalog: AcademyCatalog; routes: LessonRoutes; version: (levelId: string) => ReactNode }) {
  const context = lessonContext(catalog, id);
  if (!context) return null;
  const { lesson, level, module, moduleIndex, index, withinModule, prerequisites } = context;
  return (
    <section className="academy-prerequisites" aria-label="Результаты и зависимости">
      <div className="academy-lesson-context" data-lesson-id={id} data-module-index={moduleIndex} data-lesson-index={index} data-lesson-total={level.lessons.length}>
        <p className="academy-kicker">{level.title.toUpperCase()} / {String(moduleIndex).padStart(2,'0')} · {module.title}</p>
        <p className="academy-lesson-position">Урок {index} из {level.lessons.length} <span>· Тема {withinModule} из {module.lessons.length} в модуле</span></p>
      </div>
      {version(lesson.level)}
      <h2>Результат обучения</h2>
      <ul>{lesson.outcomes.map((outcome) => <li key={outcome}>{outcome}</li>)}</ul>
      {prerequisites.length > 0 && <>
        <h3>Перед этим уроком</h3>
        <ul>{prerequisites.map(({ id: dependency, lesson: previous }) => (
          <li key={dependency}>{previous && previous.status !== 'planned'
            ? <Link to={routes.lesson(previous)}>{previous.title}</Link>
            : previous?.title ?? dependency}</li>
        ))}</ul>
      </>}
    </section>
  );
}

export default function LessonPrerequisites({ id }: { id: string }) {
  const course=useCourseContext();
  return <LessonPrerequisitesView id={id} catalog={course.catalog} routes={course.routes} version={levelId => <LearningVersion levelId={levelId} />} />;
}
