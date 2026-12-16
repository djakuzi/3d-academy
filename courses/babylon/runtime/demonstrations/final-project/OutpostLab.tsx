import LabIdentity from '../../LabIdentity';
import {useState} from 'react';
import SceneCanvas from '../../SceneCanvas';
import {code,defaults,outpostFootprints,outpostPlanPoint,type View} from '../../../examples/lunar-outpost/src/outpostModel';
const loadScene=()=>import('../../../examples/lunar-outpost/src/outpostWorld').then(m=>m.createOutpost);
const viewOptions:{id:View;label:string}[]=[{id:'overview',label:'Обзор'},{id:'front',label:'Фасад'},{id:'top',label:'Сверху'}];
export default function OutpostLab(){
 const [p,setP]=useState(defaults);const [active,setActive]=useState(false);const [reset,setReset]=useState(0);
 return <section className="academy-lab" aria-label="Lunar Outpost Reference" data-lab-kind="webgl"><LabIdentity kind="webgl" />
 <div className="lab-heading"><div><p className="academy-kicker">CAPSTONE / LUNAR OUTPOST</p><h2>Эталонная лунная станция</h2></div><div className="lab-actions"><button className="button button--primary" onClick={()=>setActive(a=>!a)}>{active?'Остановить 3D':'Запустить 3D'}</button><button className="button button--secondary" onClick={()=>{setP(defaults());setReset(n=>n+1);}}>Сброс</button></div></div>
 <p>Осмотрите жилой модуль, лабораторию, солнечную панель, антенну и транспорт. Это одна из возможных реализаций. Сцена построена из примитивов, без внешних моделей и текстур. Тени и физика не входят в Beginner.</p>
 <div className="lab-layout">{active?<SceneCanvas parameters={p} loadScene={loadScene} resetVersion={reset} label="Интерактивная лунная станция"/>:<div className="lab-viewport lab-preview" data-viewport-state="stopped"><div>WebGL не запущен.<p>Запустите эталон для осмотра станции.</p></div></div>}
 <div className="lab-controls" role="group" aria-label="Параметры эксперимента"><div className="lab-tabs" role="group" aria-label="Ракурс">{viewOptions.map(v=><button key={v.id} aria-pressed={p.view===v.id} onClick={()=>{setP(s=>({...s,view:v.id}));setReset(n=>n+1);}}>{v.label}</button>)}</div>
 <div className="lab-tabs" role="group" aria-label="Освещение"><button aria-pressed={p.lighting==='day'} onClick={()=>setP(s=>({...s,lighting:'day'}))}>День</button><button aria-pressed={p.lighting==='night'} onClick={()=>setP(s=>({...s,lighting:'night'}))}>Ночь</button></div>
 <label><input type="checkbox" checked={p.doorOpen} onChange={()=>setP(s=>({...s,doorOpen:!s.doorOpen}))}/> Открыть шлюз</label>
 <label><input type="checkbox" checked={p.beacon} onChange={()=>setP(s=>({...s,beacon:!s.beacon}))}/> Маяк</label>
 <label><input type="checkbox" checked={p.wireframe} onChange={()=>setP(s=>({...s,wireframe:!s.wireframe}))}/> Wireframe</label>
 <button className="button button--secondary" onClick={()=>setReset(n=>n+1)}>Вернуть ракурс</button></div></div>
 <p className="academy-note">Wireframe — диагностический режим: дополнительный emissive делает рёбра конструкций заметнее даже ночью. Источники света и маяк не меняются; после отключения каркаса восстанавливается обычное затенение.</p>
 <div className="lab-challenge"><h3>Опорный план XZ</h3><svg viewBox="0 0 320 236" role="img" aria-label="Масштабный план основных объектов Lunar Outpost">
 <rect width="320" height="236" rx="8" fill="#15232e"/>
 {outpostFootprints().map(b=>{const [cx,cy]=outpostPlanPoint(b.x,b.z);return b.id==='mast'?<circle key={b.id} data-footprint={b.id} cx={cx} cy={cy} r={b.width*7} fill="#ffc16b" stroke="#fff"/>:<rect key={b.id} data-footprint={b.id} x={cx-b.width*7} y={cy-b.depth*7} width={b.width*14} height={b.depth*14} fill={b.id==='platform'?'#435b6b':b.id==='solar'?'#457bab':'#7aaba7'} stroke="#d3e2ec" strokeWidth=".7"/>;})}
 <path d="M21 112H299M160 198V20M291 108L299 112L291 116M156 28L160 20L164 28" stroke="#e7f2f7" strokeDasharray="3 3" fill="none"/>
 <g fill="#e7f2f7" fontSize="12" fontWeight="600"><text x="299" y="103">X</text><text x="166" y="20">Z</text></g>
 {outpostFootprints().filter(b=>b.id!=='platform'&&b.id!=='connection').map((b,i)=>{const [x,y]=outpostPlanPoint(b.x,b.z);const mast=b.id==='mast';return <g key={b.id} data-plan-marker={b.id}>{mast&&<path d={'M'+x+' '+y+'v-15'} stroke="#e7f2f7" fill="none"/>}<circle cx={x} cy={y-(mast?24:0)} r="9" fill="#15232e" stroke="#e7f2f7"/><text x={x} y={y-(mast?24:0)} fill="#e7f2f7" fontSize="11" textAnchor="middle" dominantBaseline="central">{i+1}</text></g>;})}
 </svg><ol className="academy-diagram-legend">{['Жилой модуль','Лаборатория','Мачта','Солнечная панель','Ровер'].map((name,i)=><li key={name}><span aria-hidden="true">{i+1}</span>{name}</li>)}</ol><p className="academy-note">Фасад −Z · одинаковый масштаб X/Z · соединение между корпусами.</p><p>Показаны основные корпуса, опоры и кузов, без выступающих крыш, колёс и декоративных деталей. Проверяйте полный контур и высоты по 3D.</p></div>
 <div className="lab-code"><strong>TypeScript · переключение состояния</strong><pre tabIndex={0} role="region" aria-label="Код переключения состояния станции"><code>{code(p)}</code></pre><p>Код показывает применение выбранного пресета, а не текущую позу после ручного движения камеры. Полный исходный код эталона находится в outpostWorld.ts.</p></div>
 </section>;
}
