import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import { useCourseContext } from '../../integrations/useCourseContext';
import { useProgress } from '../../features/progress/useProgress';
import { courseLearningResume } from '../../core/learningResume';
import OutpostPreview from '../../generated/babylon-runtime/illustrations/OutpostPreview';
import WorldSpacePreview from '../../generated/babylon-runtime/illustrations/WorldSpacePreview';
import LearningVersion from '../education/LearningVersion';
import InstallApplication from '../education/InstallApplication';

export default function BabylonCourseHome() {
  const course=useCourseContext('babylon');
  const snapshot=useProgress(course.id);
  const {loaded,storageAvailable}=snapshot;
  const beginner=course.catalog.levels.get('beginner');
  const resume=courseLearningResume(course,snapshot).levels.get('beginner');
  if(!beginner||!resume)throw Error('Missing Beginner context');
  const {modules,availableLessons,readyLessons}=beginner;
  const lessonUrl=(id:string)=>{
    const lesson=course.catalog.byId.get(id);
    if(!lesson)throw Error('Unknown lesson ID: '+id);
    return course.routes.lesson(lesson);
  };
  return (
    <Layout title="Интерактивный курс Babylon.js" description="Изучайте Babylon.js на TypeScript: 3D-сцены, геометрия, камеры, освещение, материалы, интерактивные лаборатории и самостоятельный проект Beginner.">
      <main className="academy-shell academy-home" data-course-id={course.id}>
        <p><Link to="/courses/">← Все курсы</Link></p>
        <section className="academy-hero">
          <div>
            <p className="academy-kicker">BABYLON.JS / BEGINNER</p>
            <h1>Изучайте Babylon.js.<br />Понимайте, как работает 3D.</h1>
            <p className="academy-intro">Практический курс для веб-разработчиков: создавайте 3D-сцены на TypeScript, исследуйте принципы графики и разработайте собственное приложение Babylon.js.</p>
            <LearningVersion levelId="beginner" />
            <div className="academy-actions">
              <Link className="button button--primary button--lg" to="/courses/babylon/beginner/">Программа Beginner</Link>
              <Link className="button button--outline button--secondary button--lg" to="/courses/babylon/roadmap/">Все уровни</Link>
            </div>
            <p><Link to="/courses/babylon/learn/">Все уроки</Link> · <Link to="/courses/babylon/versions/">Версии обучения</Link></p>
            <p className="academy-note">Перед началом: знание JavaScript и TypeScript. Опыт работы с 3D и Babylon.js не требуется.</p>
          </div>
          <WorldSpacePreview />
        </section>
        <section className="academy-home-overview" aria-label="Учебная программа">
          <div className="academy-home-facts">
            <div><strong>{modules.length}</strong><span>модулей Beginner</span></div>
            <div><strong>{availableLessons.length}</strong><span>доступных уроков</span></div>
            <div><strong>{readyLessons.length}</strong><span>уроков с учётом прогресса</span></div>
          </div>
          <div className="academy-home-resume" data-loaded={loaded}>
            <p className="academy-kicker">ВАШЕ ОБУЧЕНИЕ</p>
            <h2>{!loaded?'Начните с основ':resume.next?resume.started?'Продолжите обучение':'Начните с первого урока':resume.total?'Самостоятельные задачи отмечены':'Материалы на проверке'}</h2>
            <p>{!loaded?'Локальный прогресс загружается в браузере.':resume.next?resume.next.title:resume.total?'Повторите темы или проверьте итоговый проект по рубрике.':'Проверенные задания появятся после приёмки.'}</p>
            <p className="academy-note" aria-live="polite">{loaded?resume.applied:'—'}/{resume.total} самостоятельных задач отмечено</p>
            <progress className="academy-progress" max={Math.max(1,resume.total)} value={resume.applied} aria-label="Практический прогресс Beginner"/>
            <Link className="button button--primary" to={loaded&&resume.next?lessonUrl(resume.next.id):'/courses/babylon/beginner/'}>{loaded&&resume.next?(resume.started?'Продолжить обучение':'Начать обучение'):'Открыть программу'}</Link>
            {!storageAvailable&&<p role="status">Локальное хранилище недоступно; прогресс может не сохраниться после перезагрузки.</p>}
          </div>
        </section>
        <InstallApplication />
        <section className="academy-home-labs" aria-labelledby="home-labs">
          <p className="academy-kicker">LEARN BY EXPERIMENT</p>
          <h2 id="home-labs">Исследуйте принципы Babylon.js на практике</h2>
          <div className="academy-home-lab-grid">
            {[
              ['01','Учебная 2D-модель','Растеризация','Сравните непрерывную форму с дискретной сеткой пикселей.','beginner-introduction-graphics'],
              ['02','3D / WebGL','Scene Builder','Добавляйте Mesh и Light, исследуйте первую сцену Babylon.js.','beginner-getting-started-first-scene'],
              ['03','3D / WebGL','Transform Studio','Изменяйте позицию, поворот и масштаб объекта.',''],
            ].map(([n,kind,title,description,id])=><article key={n}><p className="academy-kicker">{n} / {kind}</p><h3>{title}</h3><p>{description}</p><Link to={id?lessonUrl(id):'/courses/babylon/labs/transform/'}>{title==='Transform Studio'?'Попробовать Transform Studio →':'Открыть эксперимент →'}</Link></article>)}
          </div>
          <p className="academy-note">Обзор курса не запускает WebGL. 3D-сцены включаются по вашему запросу в соответствующей лаборатории.</p>
        </section>
        <section className="academy-home-method">
          <p className="academy-kicker">LEARNING METHOD</p>
          <h2>От понимания к самостоятельной реализации</h2>
          <div className="academy-method-grid">
            {[
              ['01', 'Понять', 'Разобрать принцип работы и увидеть его на схеме.'],
              ['02', 'Исследовать', 'Изменить параметры и предсказать результат.'],
              ['03', 'Реализовать', 'Написать собственный TypeScript-код.'],
              ['04', 'Диагностировать', 'Найти причину ошибки и объяснить решение.'],
            ].map(([number,title,description]) => <article key={number}><span className="academy-kicker">{number}</span><h3>{title}</h3><p>{description}</p></article>)}
          </div>
          <section className="academy-capstone academy-home-capstone"><div><p className="academy-kicker">CAPSTONE / LUNAR OUTPOST</p><h2>Постройте собственную лунную станцию</h2><p>Итог Beginner — самостоятельное приложение Babylon.js на TypeScript: геометрия, камера, освещение, материалы и жизненный цикл сцены.</p><ul><li>Интерактивный просмотр, день и ночь, шлюз и wireframe.</li><li>Исходный код, production-сборка и доказательства результата.</li><li>Самооценка по критериям проекта, не автоматический сертификат.</li></ul><div className="academy-actions"><Link className="button button--primary" to={lessonUrl('beginner-final-project-brief')}>Посмотреть итоговый проект</Link><Link className="button button--secondary button--outline" to={lessonUrl('beginner-final-project-review')}>Критерии приёмки</Link></div></div><OutpostPreview/></section>
        </section>
      </main>
    </Layout>
  );
}
