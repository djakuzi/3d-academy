import LabIdentity from '../../LabIdentity';
import {useEffect,useId,useRef,useState} from 'react';
import {decodeRubricDraft,evaluate,reportFor,rubric,rubricStorageKey,type Rating,type RubricDraft} from '../../../examples/lunar-outpost/src/outpostModel';
export default function ProjectRubric(){
 const [draft,setDraft]=useState<RubricDraft>({ratings:{},evidence:''});
 const [dirty,setDirty]=useState(false);
 const [loaded,setLoaded]=useState(false),[storageAvailable,setStorageAvailable]=useState(true),[copyStatus,setCopyStatus]=useState('');
 const {ratings,evidence}=draft,result=evaluate(ratings),report=reportFor(draft);
 const rubricId=useId();
 const criticalWeight=rubric.filter(c=>c.critical).reduce((sum,c)=>sum+c.points,0);
 const reportDetails=useRef<HTMLDetailsElement>(null);
 const reportText=useRef<HTMLPreElement>(null);
 const copyAttempt=useRef(0);
 useEffect(()=>{copyAttempt.current++;setCopyStatus('');},[report]);
 useEffect(()=>{try{setDraft(decodeRubricDraft(localStorage.getItem(rubricStorageKey)));}catch{setStorageAvailable(false);}setLoaded(true);},[]);
 // Loading a draft is read-only. Write only after an explicit learner edit.
 useEffect(()=>{if(!loaded||!dirty||!storageAvailable)return;try{localStorage.setItem(rubricStorageKey,JSON.stringify(draft));}catch{setStorageAvailable(false);}},[draft,loaded,dirty,storageAvailable]);
 async function copy(){
  const attempt=++copyAttempt.current;
  try{await navigator.clipboard.writeText(report);if(attempt===copyAttempt.current)setCopyStatus('Отчёт скопирован.');}
  catch{
   if(attempt!==copyAttempt.current)return;
   setCopyStatus('Копирование недоступно. Выделите текст отчёта вручную.');
   if(reportDetails.current)reportDetails.current.open=true;
   reportText.current?.focus();
  }
 }
 return <section className="academy-experiment" aria-label="Рубрика Lunar Outpost" data-lab-kind="assessment" data-assessment-layout="compact"><LabIdentity kind="assessment" /><p className="academy-kicker">ASSESS / CAPSTONE</p><h2>Самостоятельная приёмка</h2><p>Оценка 0 — нет результата; 1 — частично; 2 — полностью с доказательствами. Критические критерии должны быть выполнены полностью. Их общий вес — {criticalWeight} баллов. Это самооценка, не автоматическая проверка вашего проекта. Техническая приёмка и доказательства проверяются отдельно.</p>
 <div className="rubric-workbench">
 <div className="rubric-summary"><p role="status"><strong>{result.score}/100.</strong> {result.pass?'Порог самооценки достигнут.':'Требуется доработка.'} Критических критериев осталось: {result.missing.length}.</p></div>
 <div className="rubric-criteria">
 {rubric.map(c=><div key={c.id} className="lab-challenge"><label><span className="rubric-criterion-title">{c.label} <span className="rubric-criterion-weight" id={`${rubricId}-${c.id}-weight`}>— {c.points} баллов {c.critical?'(критический)':''}</span></span><select aria-label={c.label} aria-describedby={`${rubricId}-${c.id}-weight ${rubricId}-${c.id}-evidence`} disabled={!loaded} value={ratings[c.id]??0} onChange={e=>{const value=Number(e.target.value) as Rating;setDirty(true);setDraft(d=>({...d,ratings:{...d.ratings,[c.id]:value}}));}}><option value="0">0 — не выполнено</option><option value="1">1 — частично</option><option value="2">2 — полностью</option></select></label><p id={`${rubricId}-${c.id}-evidence`}>{c.evidence}</p></div>)}
 </div></div>
 <label>Ссылки на код, скриншоты, журнал проверки<textarea rows={4} disabled={!loaded} value={evidence} onChange={e=>{const value=e.target.value;setDirty(true);setDraft(d=>({...d,evidence:value}));}}/></label>
 {!evidence.trim()&&<p className="academy-note">Доказательства пока не записаны. Числовой результат отражает только выбранные оценки и не подтверждает завершение проекта.</p>}
 <details ref={reportDetails}><summary>Отчёт для сохранения</summary><pre ref={reportText} tabIndex={0} role="region" aria-label="Текст отчёта"><code>{report}</code></pre></details>
 <div className="lab-actions"><button className="button button--primary" disabled={!loaded} onClick={()=>void copy()}>Копировать отчёт</button></div>
 {copyStatus&&<p role="status">{copyStatus}</p>}
 <p>{storageAvailable?'Черновик сохраняется локально в этом браузере.':'Локальное хранилище недоступно: скопируйте отчёт до перезагрузки.'} Сохраните отчёт в README своего проекта. Форма не присваивает уровень освоения автоматически.</p></section>;
}
