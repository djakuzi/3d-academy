import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import { useCourseContext } from '../../../integrations/useCourseContext';
import { useProgress } from '../../../features/progress/useProgress';
import { courseLearningResume } from '../../../core/learningResume';
import profile from '../../../../../../courses/babylon/roadmap-profile.json';

export default function Roadmap() {
 const course=useCourseContext();
 const levels=Array.from(course.catalog.levels.values());
 const snapshot=useProgress(course.id);
 const {loaded,storageAvailable}=snapshot;
 const summary=courseLearningResume(course,snapshot);
 return (
  <Layout title="Дорожная карта Babylon.js" description="Программа Babylon.js: законченный базовый курс Beginner и направления развития от Junior до Boss">
   <main className="academy-shell academy-roadmap">
    <p className="academy-kicker">CURRICULUM / {String(levels.length).padStart(2,'0')} LEVELS</p>
    <h1>Дорожная карта Babylon.js</h1>
    <p className="academy-intro">От самостоятельной сцены Babylon.js до устройства графического движка. Уровни обозначают владение 3D-разработкой, а не должностной грейд.</p>
    <p className="academy-note">Beginner — самостоятельный базовый курс. Следующие уровни показывают направления дальнейшего развития; запланированные материалы не входят в опубликованный курс.</p>
    <ol className="academy-levels academy-roadmap-track">
     {levels.map((level,index)=>{
      const detail=profile[level.id as keyof typeof profile];
      if(!detail)throw Error('Missing roadmap profile: '+level.id);
      const resume=summary.levels.get(level.id);
      if(!resume)throw Error('Missing level resume: '+level.id);
      const open=level.status==='available';
      const previous=levels[index-1];
      return <li key={level.id} data-level-id={level.id} data-level-status={level.status}>
       <div className="academy-roadmap-node" aria-hidden="true">{String(index+1).padStart(2,'0')}</div>
       <div className="academy-roadmap-card">
        <div className="academy-roadmap-heading"><div><p className="academy-kicker">LEVEL {String(index+1).padStart(2,'0')}</p><h2>{level.title}</h2></div><span className="academy-roadmap-status">{open?'Доступен':'Запланирован'}</span></div>
        <p>{level.description}</p>
        <div className="academy-roadmap-details">
         <section><h3>Перед началом</h3><p>{detail.entry}</p><p className="academy-note">{previous?'Рекомендуемый предыдущий уровень: '+previous.title:'Первый уровень'}</p></section>
         <section><h3>Ключевые навыки</h3><div className="academy-roadmap-skills">{detail.skills.map(skill=><span key={skill}>{skill}</span>)}</div></section>
         <section className="academy-roadmap-project"><h3>{open?'Итоговый проект':'Планируемый проект'}</h3><strong>{detail.project}</strong><p>{detail.result}</p></section>
        </div>
        {open ? <div className="academy-roadmap-progress"><p className="academy-note">{level.modules.length} модулей · {level.availableLessons.length} доступных уроков</p><p data-loaded={loaded}>{loaded?resume.applied:'—'}/{resume.total} самостоятельных задач отмечено</p><progress className="academy-progress" max={Math.max(1,resume.total)} value={resume.applied} aria-label={'Практический прогресс '+level.title}/><Link className="button button--primary" to={course.routes.level(level.id)}>Открыть программу</Link></div> : null}
       </div>
      </li>;
     })}
    </ol>
    {!storageAvailable&&<p role="status">Локальное хранилище недоступно; прогресс может не сохраниться после перезагрузки.</p>}
    <p className="academy-note">Отметки прогресса — самооценка самостоятельной практики, не сертификация компетенций и не блокировка перехода.</p>
   </main>
  </Layout>
 );
}
