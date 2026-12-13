import Link from '@docusaurus/Link';
import CourseProgressSlot from '../../features/progress/CourseProgressSlot';
import styles from './CourseDirectoryCards.module.css';

export type CourseCard = {
 id:string; title:string; description:string; href:string;
 technology:{name:string;language:string;version:string};
 availableLessons:number; readyLessons:number; levelCount:number;
};

export default function CourseDirectoryCards({courses}:{courses:readonly CourseCard[]}){
 return <div className={`academy-course-directory ${styles.directory}`}>
  {courses.map(course=><article key={course.id} data-course-id={course.id} aria-labelledby={'course-card-'+course.id}>
   <div className={`academy-course-card-intro ${styles.intro}`}>
    <p className="academy-kicker">{course.technology.name} {course.technology.version} / {course.technology.language}</p>
    <h3 id={'course-card-'+course.id}>{course.title}</h3>
    <p>{course.description}</p>
    <p className={`academy-note academy-course-meta ${styles.meta}`}><span><strong>{course.levelCount}</strong> уровней программы</span><span><strong>{course.availableLessons}</strong> доступных уроков</span></p>
    <Link className={`button button--outline button--secondary academy-course-overview-link ${styles.overviewLink}`} to={course.href}>Открыть курс {course.title} →</Link>
   </div>
   <CourseProgressSlot courseId={course.id}/>
  </article>)}
 </div>;
}
