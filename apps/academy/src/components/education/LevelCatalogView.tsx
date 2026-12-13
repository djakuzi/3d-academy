import { useEffect, useState, type ReactNode } from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import type { LessonRoutes } from '../../../../../packages/learning-core/navigation.mjs';
import type { CatalogPresentation } from '../../curriculum/catalogPresentation';
import { matchesLesson, readCourseSearchIndex } from '../../../../../packages/learning-core/search.mjs';
import type { AcademyCatalog, LevelCatalog as LevelData } from '../../../../../packages/learning-core/core.mjs';
import { labels, type Progress } from '../../curriculum/progress';
import { levelLearningResume } from '../../curriculum/learningResume';
import { summarizeProgress } from '../../curriculum/sidebarProgress';
import { matchesProgressFilter, moduleIsOpen } from '../../curriculum/catalogDisplay';

type CatalogViewProps = {
  courseId: string; catalog: AcademyCatalog; level: LevelData; routes: LessonRoutes;
  presentation: CatalogPresentation; version: ReactNode; searchPath: string;
  progress: Progress; loaded: boolean; storageAvailable: boolean;
};

export function LevelCatalogView(props: CatalogViewProps) {
  return <LevelCatalog key={props.courseId+':'+props.level.id+':'+props.searchPath} {...props} />;
}

function LevelCatalog({ courseId, catalog, level, routes, presentation, version, searchPath, progress, loaded, storageAvailable }: CatalogViewProps) {
  const { modules, lessons, availableLessons, readyLessons } = level;
  const order = Array.from(catalog.levels.keys()).indexOf(level.id) + 1;
  const [query, setQuery] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [unfinishedOnly, setUnfinishedOnly] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [filteredExpanded, setFilteredExpanded] = useState<Record<string, boolean>>({});
  const [fullText,setFullText]=useState(false);
  const [index,setIndex]=useState<Record<string,string>|null>(null);
  const [searchError,setSearchError]=useState(false);
  const indexUrl=useBaseUrl(searchPath);
  useEffect(()=>{
    if(!fullText||index)return;
    const controller=new AbortController();
    fetch(indexUrl,{signal:controller.signal}).then(response=>{
      if(!response.ok)throw Error('Search index unavailable');
      return response.json();
    }).then((data:unknown)=>{
      const lessons=readCourseSearchIndex(data,courseId);
      if(!controller.signal.aborted){setIndex(lessons);setSearchError(false);}
    }).catch(()=>{if(!controller.signal.aborted)setSearchError(true);});
    return ()=>controller.abort();
  },[fullText,index,indexUrl,courseId]);
  const { applied, next } = levelLearningResume(level, progress);
  const filtering = Boolean(query.trim()) || availableOnly || unfinishedOnly;
  const defaultModule = next?.module ?? modules[0]?.id;
  const overrides = filtering ? filteredExpanded : expanded;
  const setOverrides = filtering ? setFilteredExpanded : setExpanded;
  const filtered = modules.map((module) => ({
    ...module,
    lessons: module.lessons.filter((lesson) =>
      (!availableOnly || lesson.status !== 'planned') && matchesProgressFilter(lesson, progress, unfinishedOnly) && matchesLesson(lesson, query, module.title, fullText ? index?.[lesson.id] : undefined),
    ),
  })).filter((module) => module.lessons.length > 0);
  const allExpanded = filtered.length > 0 && filtered.every(module => moduleIsOpen(module.id, defaultModule, filtering, overrides));
  const setAll = (open: boolean) => setOverrides(previous => ({...previous, ...Object.fromEntries(filtered.map(module => [module.id,open]))}));
  return (
    <Layout title={presentation.title} description={presentation.description}>
      <main className="academy-shell academy-catalog">
        <p className="academy-kicker">LEVEL {String(order).padStart(2, "0")} / {presentation.kicker}</p>
        <h1>{level.title}</h1>
        {version}
        <p className="academy-intro">{presentation.intro}</p>
        {presentation.note && <p className="academy-note">{presentation.note}</p>}
        <div className="academy-stat-grid academy-catalog-stats">
          <div><strong>{modules.length}</strong><span>модулей</span></div>
          <div><strong>{availableLessons.length}</strong><span>доступных уроков</span></div>
          <div><strong>{loaded ? applied : '—'}/{readyLessons.length}</strong><span>самостоятельных задач отмечено</span></div>
        </div>
        {readyLessons.length<lessons.length&&<p className="academy-note">Проверено и доступно для учёта прогресса: {readyLessons.length}/{lessons.length}. Остальные материалы открыты для чтения в статусе «На проверке».</p>}
        <progress className="academy-progress" max={Math.max(1, readyLessons.length)} value={applied} aria-label={"Практический прогресс " + level.title} />
        <p className="academy-note" aria-live="polite">{!loaded ? 'Загрузка прогресса…' : next ? 'Продолжите с первого доступного урока без отметки о практике.' : readyLessons.length === 0 ? 'Материалы со статусом «На проверке» можно открыть; прогресс доступен после завершения проверки.' : readyLessons.length===lessons.length?'Все уроки отмечены как применённые.':'Все проверенные уроки отмечены как применённые; остальные ещё проходят приёмку.'}</p>
        {next && <div className="academy-catalog-resume"><div><p className="academy-kicker">СЛЕДУЮЩИЙ ШАГ</p><h2>{next.title}</h2><p>{next.outcomes.join('; ')}</p></div><Link className="button button--primary" to={routes.lesson(next)}>Продолжить обучение</Link></div>}
        {!storageAvailable && <p role="status">Локальное хранилище недоступно.</p>}
        <div className="academy-filter">
          <label htmlFor="lesson-search">Поиск по программе</label>
          <input id="lesson-search" type="search" value={query} onChange={(event) => {setQuery(event.target.value);setFilteredExpanded({});}} placeholder={presentation.searchPlaceholder} />
          <label className="academy-check"><input type="checkbox" checked={availableOnly} onChange={(event) => {setAvailableOnly(event.target.checked);setFilteredExpanded({});}} /> Только доступные уроки</label>
          <label className="academy-check"><input type="checkbox" checked={fullText} onChange={(event)=>{setSearchError(false);setFullText(event.target.checked);}} /> Искать в содержимом уроков и примерах кода</label>
          <label className="academy-check"><input type="checkbox" checked={unfinishedOnly} disabled={!loaded} onChange={(event)=>{setUnfinishedOnly(event.target.checked);setFilteredExpanded({});}} /> Только незавершённые самостоятельные задачи</label>
          {fullText&&!index&&<small role="status">{searchError?'Индекс не загрузился. Поиск по названиям остаётся доступным; выключите и включите расширенный поиск для повтора.':'Загрузка индекса…'}</small>}
          {fullText&&index&&<small>Поиск по тексту активен.</small>}
          <small role="status">Найдено тем: {filtered.reduce((sum, module) => sum + module.lessons.length, 0)}</small>
          <div className="academy-catalog-actions"><button type="button" className="button button--secondary button--outline button--sm academy-catalog-toggle-all" disabled={!filtered.length} aria-controls="academy-module-list" onClick={()=>setAll(!allExpanded)}>{allExpanded?'Свернуть все модули':'Раскрыть все модули'}</button>{filtering && <button type="button" className="button button--secondary button--outline button--sm" onClick={()=>{setQuery('');setAvailableOnly(false);setUnfinishedOnly(false);setFilteredExpanded({});}}>Сбросить фильтры</button>}</div>
        </div>
        {filtered.length === 0 && <p>Нет подходящих уроков. Измените запрос или фильтр.</p>}
        <div id="academy-module-list" className="academy-module-list">
          {filtered.map((module) => {
            const original = modules.find(item => item.id === module.id)!;
            const counts = summarizeProgress(original.lessons, progress);
            const open = moduleIsOpen(module.id, defaultModule, filtering, overrides);
            const panelId = 'module-lessons-' + module.id;
            return (
            <section key={module.id} className="academy-module" data-module-id={module.id} data-applied={loaded ? counts.applied : undefined} aria-labelledby={'module-' + module.id}>
              <h2 id={'module-' + module.id}>
                <button type="button" className="academy-module-toggle" aria-expanded={open} aria-controls={panelId} onClick={()=>setOverrides(previous=>({...previous,[module.id]:!open}))}>
                  <span className="academy-module-number">{String(modules.findIndex(item => item.id === module.id) + 1).padStart(2, '0')}</span>
                  <span className="academy-module-title">{module.title}<small>{original.lessons.length} уроков{filtering ? ' · найдено '+module.lessons.length : ''}</small></span>
                  <span className="academy-module-count">{loaded ? counts.applied : '—'}/{counts.ready}<small>задач</small></span>
                  <span className="academy-module-chevron" aria-hidden="true"/>
                  {counts.ready > 0 && <progress className="academy-module-progress" max={counts.ready} value={counts.applied} aria-hidden="true"/>}
                </button>
              </h2>
              <ol id={panelId} hidden={!open}>
                {module.lessons.map((lesson) => (
                  <li key={lesson.id}>
                    <div className="academy-lesson-heading">
                      {lesson.status !== 'planned' ? <Link to={routes.lesson(lesson)}>{lesson.title}</Link> : <strong>{lesson.title}</strong>}
                      <small className="academy-status">{lesson.status === 'review' ? 'На проверке' : lesson.status !== 'ready' ? 'План' : progress[lesson.id] ? labels[progress[lesson.id] ?? 'studied'] : 'Доступен'}</small>
                    </div>
                    <p>{lesson.outcomes.join('; ')}</p>
                    {lesson.prerequisites.length > 0 && <details><summary>Предварительные знания ({lesson.prerequisites.length})</summary><ul>
                      {lesson.prerequisites.map((id) => {
                        const dependency = catalog.byId.get(id);
                        return <li key={id}>{dependency && dependency.status !== 'planned' ? <Link to={routes.lesson(dependency)}>{dependency.title}</Link> : dependency?.title ?? id}</li>;
                      })}
                    </ul></details>}
                  </li>
                ))}
              </ol>
            </section>
            );
          })}
        </div>
      </main>
    </Layout>
  );
}
