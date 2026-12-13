import styles from './CourseCardProgress.module.css';

type Status='loading'|'unavailable'|'error';

const messages:Record<Status,string>={
 loading:'Загрузка прогресса…',
 unavailable:'Прогресс курса пока недоступен.',
 error:'Не удалось загрузить прогресс. Откройте курс.',
};

export default function CourseProgressStatus({state}:{state:Status}){
 return <div className={`academy-course-progress ${styles.panel}`} data-loaded={false} data-state={state} aria-busy={state==='loading'}>
  <p className="academy-kicker">ВАШЕ ОБУЧЕНИЕ</p>
  <p className="academy-note" role="status">{messages[state]}</p>
 </div>;
}
