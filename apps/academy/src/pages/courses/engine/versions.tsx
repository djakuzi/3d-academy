import Layout from '@theme/Layout';
import versions from '../../../../../../courses/engine/learning-versions.json';
import LearningVersion from '../../../components/education/LearningVersion';

export default function EngineVersions() {
 return <Layout title="Версии обучения Engine"><main className="academy-shell academy-versions">
   <h1>Версии обучения</h1>
   <LearningVersion levelId="beginner" />
   <p className="academy-intro">Материалы курса закрепляют WebGL2 {versions.version} и TypeScript {versions.typescript}. TypeScript совпадает с версией в lock-файле Academy.</p>
   <p>Проверка соответствия учебного API и компилятора выполняется в release gate. Это подтверждает версии, но не означает, что самостоятельная приёмка уроков завершена.</p>
 </main></Layout>;
}
