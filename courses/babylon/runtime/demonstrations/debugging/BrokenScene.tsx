import LabIdentity from '../../LabIdentity';
import {useMemo,useState} from 'react';
import SceneCanvas from '../../SceneCanvas';
import {baseline,broken,cases,matches,type Fault,type Values} from '../../../laboratories/debugging/debugModel';
import type {Snapshot,Stats} from '../../scenes/debugging/debugScene';
const loadScene=()=>import('../../scenes/debugging/debugScene').then(m=>m.createDebugScene);
const ignoreMetrics=(_stats:Stats)=>{void _stats;};
const fields=[{key:'alpha',name:'material.alpha',options:[0,.5,1]},{key:'near',name:'camera.minZ',options:[.1,5,10]},{key:'y',name:'mesh.position.y',options:[0,1,12]},{key:'scale',name:'mesh.scaling',options:[0,1,2]},{key:'angle',name:'mesh.rotation.y (рад)',options:[0,Math.PI/2,90]}] as const;
const depthLabels={ 'outside-near':'Целиком перед Near','outside-far':'Целиком за Far',intersects:'Пересекает границу глубины','inside-depth':'Внутри диапазона глубины' };
export default function BrokenScene({inspect=false,initialFault='disabled'}:{inspect?:boolean;initialFault?:Fault}){
 const [fault,setFault]=useState<Fault>(initialFault);const [values,setValues]=useState<Values>(()=>inspect?{...baseline}:broken(initialFault));
 const [active,setActive]=useState(false);const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
 const [hint,setHint]=useState(false);const [checked,setChecked]=useState(false);
 const current=cases.find(c=>c.id===fault);
 const params=useMemo(()=>({values,count:0,report:setSnapshot,metrics:ignoreMetrics}),[values]);
 function reset(id:Fault){setFault(id);setValues(inspect?{...baseline}:broken(id));setSnapshot(null);setHint(false);setChecked(false);}
 function change<K extends keyof Values>(key:K,value:Values[K]){setValues(v=>({...v,[key]:value}));setSnapshot(null);setChecked(false);}
 return <section className="academy-lab" aria-label="Broken Scene" data-lab-kind="webgl"><LabIdentity kind="webgl" />
 <p className="academy-kicker">LAB / SCENE DIAGNOSTICS</p><h2>{inspect?'Панель состояния сцены':'Восстановите контейнер'}</h2>
 <p>{inspect?'Учебная панель читает реальные свойства Babylon.js, но не заменяет официальный Inspector.':'Найдите причину по симптомам, прочитайте фактические свойства, исправьте только ошибочный параметр. Эталон: непрозрачный контейнер на полу с поворотом 90° вокруг Y.'}</p>
 {!inspect&&<><label>Сценарий <select aria-label="Сценарий" value={fault} onChange={e=>reset(e.target.value as Fault)}>{cases.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label><p>{current?.symptom}</p></>}
 <div className="lab-layout">{active?<SceneCanvas parameters={params} loadScene={loadScene} resetVersion={0} label="Диагностическая сцена с контейнером и контрольным маяком"/>:<div className="lab-viewport lab-preview" data-viewport-state="stopped"><div>WebGL не запущен.<p>Запустите сцену для чтения фактического состояния.</p></div></div>}
 <div className="lab-controls" role="group" aria-label="Параметры эксперимента"><button className="button button--primary" onClick={()=>{setSnapshot(null);setChecked(false);setActive(v=>!v);}}>{active?'Остановить 3D':'Запустить 3D'}</button>
 <label><input type="checkbox" checked={values.enabled} onChange={e=>change('enabled',e.target.checked)}/> mesh.isEnabled()</label>
 {fields.map(f=><label key={f.key}>{f.name}<select aria-label={f.name} value={values[f.key]} onChange={e=>change(f.key,Number(e.target.value))}>{f.options.map(n=><option key={n} value={n}>{n===Math.PI/2?'π/2':n}</option>)}</select></label>)}
 <button className="button button--secondary" onClick={()=>reset(fault)}>Сброс сценария</button>
 {!inspect&&<><button className="button button--secondary" onClick={()=>setHint(v=>!v)}>Подсказка</button>{hint&&<p>{current?.hint}</p>}<button className="button button--primary" disabled={!active||!snapshot||!(['enabled','alpha','near','y','scale','angle'] as const).every(k=>snapshot[k]===values[k])} onClick={()=>setChecked(true)}>Проверить исправление</button></>}</div></div>
 {active&&snapshot&&<div className="academy-stat-grid debug-depth-grid" aria-label="Диапазон глубины контейнера">
  <div><strong>{snapshot.depthMin.toFixed(2)} … {snapshot.depthMax.toFixed(2)}</strong><span>Глубина углов в пространстве камеры</span></div>
  <div><strong>{snapshot.near} … {snapshot.far}</strong><span>Near / Far</span></div>
  <div><strong data-testid="depth-state">{depthLabels[snapshot.depthState]}</strong><span>Только проверка глубины</span></div>
 </div>}
 <div className="lab-code"><strong>Фактическое состояние · Babylon.js</strong><pre tabIndex={0} role="region" aria-label="Снимок состояния Babylon.js"><code>{active&&snapshot?JSON.stringify(snapshot,null,2):'Нет данных от запущенной сцены.'}</code></pre></div>
 {checked&&snapshot&&<p role="status">{matches(snapshot)?'Исправление принято: параметры совпадают с эталоном.':'Проверка не пройдена: сравните свойства с ожидаемым состоянием.'}</p>}
 <p>Проверка сравнивает прочитанные значения с контрактом задачи, а не распознаёт изображение. Маяк служит независимым контрольным объектом; ввод камеры отключён. Диапазон глубины рассчитан по восьми углам ограничивающего параллелепипеда после мирового и видового преобразований. Попадание в диапазон Near/Far не гарантирует видимость: есть боковые границы кадра, материал, enabled и перекрытие.</p>
 </section>;
}
