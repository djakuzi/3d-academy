import {useEffect,useMemo,useRef,useState} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import {highlightParts,parseProjectIndex,queryTerms,searchProject,type ProjectSearchIndex} from '../components/documentation/projectSearch';
import styles from './search.module.css';

function Highlight({value,terms}:{value:string;terms:string[]}){
 return <>{highlightParts(value,terms).map((part,i)=>part.match?<mark key={i}>{part.text}</mark>:<span key={i}>{part.text}</span>)}</>;
}
export default function ProjectSearchPage(){
 const indexUrl=useBaseUrl('/project-search.json');
 const [index,setIndex]=useState<ProjectSearchIndex|null>(null);
 const [query,setQuery]=useState('');
 const [error,setError]=useState(false);
 const [attempt,setAttempt]=useState(0);
 const searchInput=useRef<HTMLInputElement>(null);
 const retryButton=useRef<HTMLButtonElement>(null);
 const restoreSearchFocus=useRef(false);
 useEffect(()=>{
  const controller=new AbortController();
  fetch(indexUrl,{signal:controller.signal}).then(response=>{
   if(!response.ok)throw Error('Search index unavailable');return response.json();
  }).then(value=>{
   if(controller.signal.aborted)return;
   const parsed=parseProjectIndex(value);
   restoreSearchFocus.current=retryButton.current!==null&&document.activeElement===retryButton.current;
   setIndex(parsed);
  })
    .catch(()=>{if(!controller.signal.aborted)setError(true);});
  return ()=>controller.abort();
 },[indexUrl,attempt]);
 useEffect(()=>{
  if(!index||!restoreSearchFocus.current)return;
  restoreSearchFocus.current=false;
  // Only restore focus if the retry control was still focused when loading
  // finished. Do not steal focus from a user who moved to another control.
  if(document.activeElement===document.body)searchInput.current?.focus();
 },[index]);
 const terms=useMemo(()=>queryTerms(query),[query]);
 const hits=useMemo(()=>index?searchProject(index.entries,query):[],[index,query]);
 return <Layout title="Поиск по проектной документации" description="Поиск по технической документации 3D Academy: архитектура Academy и Documentation, правила разработки, лаборатории, сборка и выпуск.">
  <main className={styles.main}>
   <p><Link to="/">← Документация проекта</Link></p>
   <h1>Поиск по проектной документации</h1>
   <p>Архитектура, правила, процессы, технические описания и история. Учебные уроки не входят в этот индекс.</p>
   <label htmlFor="project-query">Поиск по проектной документации</label>
   <input ref={searchInput} id="project-query" type="search" disabled={!index} value={query} maxLength={160} onChange={event=>setQuery(event.target.value)} placeholder="Например: LocalStorage, правила кода" className={styles.input}/>
   {index?.mode==='dev'&&<p className={styles.note}>Режим разработки: переходы к документам. Ссылки на разделы формируются при production build.</p>}
   {!index&&<div>
    {!error&&<p role="status">Загрузка индекса…</p>}
    {error&&<p role="alert">Не удалось загрузить индекс.</p>}
    {(error||attempt>0)&&<button ref={retryButton} className="button button--secondary button--sm" type="button" aria-disabled={!error} onClick={()=>{if(!error)return;setError(false);setAttempt(n=>n+1);}}>Повторить</button>}
   </div>}
   {index&&<section aria-label="Результаты поиска">
    <p role="status">{!terms.length?'Введите запрос.':!hits.length?'Ничего не найдено.':hits.length===50?'Показаны первые 50 совпадений.':'Найдено: '+hits.length}</p>
    <ul className={styles.results}>
     {hits.map(hit=><li key={hit.url+'#'+hit.anchor}>
      <Link to={'/'+hit.url.slice(5)+(hit.anchor?'#'+encodeURIComponent(hit.anchor):'')}><strong><Highlight value={hit.title} terms={terms}/></strong>{hit.heading&&<span className={styles.heading}> — <Highlight value={hit.heading} terms={terms}/></span>}</Link>
      <p className={styles.path}>{hit.url}</p>
      <p><Highlight value={hit.excerpt} terms={terms}/></p>
     </li>)}
    </ul>
   </section>}
  </main>
 </Layout>;
}
