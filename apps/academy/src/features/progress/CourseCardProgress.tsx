import Link from '@docusaurus/Link';
import { getCourseContext } from '../../integrations/useCourseContext';
import { useCourseProgress } from './useCourseProgress';
import { courseLearningResume } from '../../core/learningResume';
import type { CourseContext } from '../../integrations/courseContextModel';
import CourseProgressStatus from './CourseProgressStatus';
import styles from './CourseCardProgress.module.css';

export type CourseCardProgressProps={courseId:string};

function CourseProgress({course}:{course:CourseContext}){
 const snapshot=useCourseProgress(course);
 const resume=courseLearningResume(course,snapshot);
 if(!snapshot.loaded)return <CourseProgressStatus state="loading"/>;
 const state=resume.total===0?'empty':resume.next?(resume.started?'started':'new'):'complete';
 return <div className={`academy-course-progress ${styles.panel}`} data-loaded={true} data-state={state} data-storage-available={snapshot.storageAvailable}>
  <p className="academy-kicker">ВАШЕ ОБУЧЕНИЕ</p>
   <p className={`academy-course-count ${styles.count}`} aria-live="polite" aria-atomic="true"><strong>{resume.applied} из {resume.total}</strong><span> самостоятельных задач отмечено</span></p>
   {resume.total>0&&<progress className={`academy-progress ${styles.meter}`} max={resume.total} value={resume.applied} aria-label={'Практический прогресс '+course.title}/>}
   {resume.next&&resume.nextHref?<p className={`academy-course-next ${styles.next}`}><span className={`academy-note ${styles.note}`}>Следующий урок</span>{resume.next.title}</p>:
    <p>{resume.total>0?'Все самостоятельные задачи отмечены. Можно повторить программу.':'Проверенные задания появятся после приёмки.'}</p>}
   {!snapshot.storageAvailable&&<p className="academy-note" role="status">Локальное хранилище недоступно; прогресс может не сохраниться после перезагрузки.</p>}
   {resume.next&&resume.nextHref&&<Link className={`button button--primary ${styles.action}`} to={resume.nextHref}>{resume.started?'Продолжить обучение':'Начать обучение'}</Link>}
 </div>;
}

export default function CourseCardProgress({courseId}:CourseCardProgressProps){
 const course=getCourseContext(courseId);
 if(!course)return <CourseProgressStatus state="unavailable"/>;
 return <CourseProgress key={course.id} course={course}/>;
}
