import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import versions from '../../../../../../courses/babylon/learning-versions.json';
import LearningVersion from '../../../components/education/LearningVersion';
import { selectLearningVersionEvidence } from '../../../core/learningVersion';

export default function Versions() {
  const {entries:verified} = selectLearningVersionEvidence(versions.babylon,versions.history,entry=>entry.babylon);
  return (
    <Layout title="Версии Babylon.js и инструментов" description="Точная версия Babylon.js для курса, TypeScript, Vite, Inspector и совместимость с официальной документацией">
      <main className="academy-shell academy-versions">
        <p className="academy-kicker">LEARNING STACK / COMPATIBILITY</p>
        <h1>Версии обучения</h1>
        <LearningVersion levelId="beginner" />
        <p className="academy-intro">Курс использует конкретную проверенную версию Babylon.js. Эта версия определяет API лабораторий и самостоятельных проектов, а не дату обновления внешней документации.</p>
        <dl className="academy-version-grid">
          <div><dt>Babylon.js / Core и Inspector</dt><dd>{versions.babylon}</dd></div>
          <div><dt>TypeScript</dt><dd>{versions.typescript}</dd></div>
          <div><dt>Vite / самостоятельные проекты</dt><dd>{versions.vite}</dd></div>
        </dl>
        <section>
          <h2>Совместимость</h2>
          <p>Лаборатории и самостоятельные проекты используют одинаковую точную версию движка. CI проверяет манифесты, lock-файлы и примеры. Другие версии, включая более новые патчи, не считаются автоматически проверенными.</p>
          <p>Учебная база: {verified.length ? verified.map(entry=>entry.scope+' ('+entry.release+')').join(', ') : 'приёмка целевой версии ещё не завершена'}. Это не обещание, что каждый фрагмент кода из теоретических уроков отдельно компилировался.</p>
          <p><a href={versions.documentation.url}>Официальная документация Babylon.js</a> обновляется независимо от курса. Она может описывать API более новой версии. Для воспроизводимости используйте указанные зависимости и <a href={'https://github.com/BabylonJS/Babylon.js/tree/'+versions.babylon}>исходники движка соответствующего тега</a>.</p>
        </section>
        <section>
          <h2>История проверенных версий</h2>
          <ol className="academy-version-history">
            {versions.history.map(entry=><li key={entry.release}>
              <strong>Babylon.js {entry.babylon} · {entry.scope}</strong>
              <p>{entry.date} · <a href={'https://github.com/djakuzi/3d-academy/releases/tag/'+entry.release}>{entry.release}</a> · <a href={entry.evidence}>Релизные проверки</a></p>
              <small>SHA проверенной базы: <code>{entry.sha}</code></small>
            </li>)}
          </ol>
          <p>История фиксирует проверенные базовые версии. SHA базы относится к указанному CI; точный SHA опубликованного релиза указан в GitHub Release. Новая версия попадает в историю только после отдельной приёмки.</p>
        </section>
        <Link className="button button--primary" to="/courses/babylon/beginner/">К программе Beginner</Link>
      </main>
    </Layout>
  );
}
