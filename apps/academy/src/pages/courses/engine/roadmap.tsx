import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import { useCourseContext } from '../../../integrations/useCourseContext';

export default function EngineRoadmap() {
 const course = useCourseContext('engine');
 return <Layout title="Программа Game Engine Development"><main className="academy-shell">
   <h1>Программа Game Engine Development</h1>
   <ol>{Array.from(course.catalog.levels.values()).map(level => <li key={level.id}>
     <h2>{level.title}</h2><p>{level.description}</p>
     {level.status === 'available' && <Link to={course.routes.level(level.id)}>Открыть программу</Link>}
   </li>)}</ol>
 </main></Layout>;
}
