import LabIdentity from '../../LabIdentity';
import { useState } from 'react';

const stages=[
  {name:'Сцена',detail:'Приложение хранит форму, камеру, свет и свойства поверхности.',data:'Точки в мире, параметры объектов'},
  {name:'Проекция',detail:'Положение вершин преобразуется относительно камеры; видимая часть попадает в область изображения.',data:'Координаты вершин на экране (схематично)'},
  {name:'Растеризация',detail:'Из треугольников получаются потенциальные фрагменты, связанные с образцами изображения.',data:'Кандидаты на запись цвета и глубины'},
  {name:'Изображение',detail:'После вычисления цвета и проверок видимости результат становится частью буфера кадра.',data:'Цветовые значения для вывода'},
] as const;
import {coverage} from '../../../laboratories/introduction/rasterMath';
import {frameVertices,frameProjection,frameResolution,worldDiagram,type ImagePoint} from '../../../laboratories/introduction/frameModel';

const viewport={x:82,y:12,size:156};
const imagePoint=([u,v]:ImagePoint):ImagePoint=>[viewport.x+u*viewport.size,viewport.y+v*viewport.size];
const polygon=(points:readonly ImagePoint[])=>points.map(p=>p.join(',')).join(' ');
const projected=frameProjection();
const pixels=coverage(projected,frameResolution);
const world=frameVertices.map(worldDiagram);
const camera=worldDiagram([0,0,0]);
const image=projected.map(imagePoint);
const cell=viewport.size/frameResolution;

export default function FrameExplorer(){
 const [step,setStep]=useState(0);
 const stage=stages[step] ?? stages[0];
 return <section className="academy-experiment" data-lab-kind="model"><LabIdentity kind="model" />
  <p className="academy-kicker">EXPLORE / FRAME PIPELINE</p><h2>Проследите путь одного треугольника</h2>
  <div className="lab-tabs" role="group" aria-label="Этап кадра">{stages.map((s,i)=><button key={s.name} aria-pressed={i===step} onClick={()=>setStep(i)}>{i+1}. {s.name}</button>)}</div>
  <svg viewBox="0 0 320 180" role="img" aria-label={stage.name}>
   <rect width="320" height="180" rx="8" fill="#15232e"/>
   {step===0?<g>
    {world.map((p,i)=><line key={i} x1={camera[0]} y1={camera[1]} x2={p[0]} y2={p[1]} stroke="#ffc16b" strokeDasharray="4 4"/>)}
    <polygon points={polygon(world)} fill="#63cdb6" stroke="#dcfff6" fillOpacity=".75"/>
    {world.map((p,i)=><g key={i}><circle cx={p[0]} cy={p[1]} r="3" fill="#ffc16b"/><text x={p[0]+7} y={p[1]-7} fill="#e7f2f7" fontSize="12">{'ABC'[i]}</text></g>)}
    <circle cx={camera[0]} cy={camera[1]} r="5" fill="#ffc16b"/>
    <text x="12" y="169" fill="#ffc16b" fontSize="12">Камера (0, 0, 0)</text>
    <text x="12" y="18" fill="#d3e2ec" fontSize="11">Условная пространственная схема</text>
   </g>:step===1?<g>
    <rect x={viewport.x} y={viewport.y} width={viewport.size} height={viewport.size} stroke="#8ba9bc" fill="none"/>
    <polygon points={polygon(image)} fill="#63cdb6" stroke="#dcfff6"/>
    {image.map((p,i)=><g key={i}><circle cx={p[0]} cy={p[1]} r="3" fill="#ffc16b"/><text x={p[0]+7} y={p[1]-7} fill="#e7f2f7" fontSize="12">{'ABC'[i]}</text></g>)}
   </g>:<g>
    {pixels.map((on,i)=><rect key={i} x={viewport.x+i%frameResolution*cell} y={viewport.y+Math.floor(i/frameResolution)*cell} width={cell} height={cell} fill={on?'#63cdb6':'#15232e'} stroke={step===2?'#405663':'none'}/>)}
    {step===2&&<polygon points={polygon(image)} fill="none" stroke="#ffc16b" strokeWidth="1.5"/>}
    <rect x={viewport.x} y={viewport.y} width={viewport.size} height={viewport.size} stroke="#8ba9bc" fill="none"/>
   </g>}
  </svg>
  <h3>{stage.name}</h3><p>{stage.detail}</p><p><strong>Данные:</strong> {stage.data}</p>
  {step===0&&<p>Вершины: {frameVertices.map((p,i)=>'ABC'[i]+' ('+p.join(', ')+')').join('; ')}.</p>}
  {step===1&&<p>Нормализованное изображение: u = 0,5 + x/z; v = 0,5 − y/z.</p>}
  {step>=2&&<p role="status">Покрыто {pixels.filter(Boolean).length} из {pixels.length} центров ячеек.</p>}
  <div className="lab-actions"><button className="button button--secondary" disabled={step===0} onClick={()=>setStep(s=>s-1)}>Назад</button><button className="button button--primary" disabled={step===3} onClick={()=>setStep(s=>s+1)}>Следующий этап</button></div>
  <div className="lab-actions"><button type="button" className="button button--secondary" onClick={()=>{setStep(0);}}>Сброс</button></div>
  <p className="academy-note">Один треугольник и одна камера для всех этапов. Для наглядности цвет постоянный, проверяются только центры ячеек; глубина, отсечение и шейдеры не моделируются.</p>
 </section>;
}
