import LabIdentity from '../../LabIdentity';
import { useState } from 'react';
import SceneCanvas from '../../SceneCanvas';
import { defaults,creationCode,geometryKey,type Shape,type GeometryFocus } from '../../../laboratories/geometry/geometryModel';
import type { GeometryStats } from '../../scenes/geometry/geometryScene';
const loadScene=()=>import('../../scenes/geometry/geometryScene').then(m=>m.createGeometryScene);
const shapes: {id:Shape;label:string}[]=[{id:'box',label:'Box'},{id:'sphere',label:'Sphere'},{id:'cylinder',label:'Cylinder'},{id:'plane',label:'Plane'}];
const prompts:Record<GeometryFocus,{title:string;task:string}>={
 mesh:{title:'Форма и данные Mesh',task:'Сравните куб и сферу. Включите wireframe и убедитесь, что меняется представление, а не число вершинных записей.'},
 vertices:{title:'Вершины, рёбра и индексы',task:'Начните с куба в wireframe. Найдите диагонали граней и сравните 24 вершинные записи с восемью пространственными углами.'},
 normals:{title:'Направления нормалей поверхности',task:'Начните с куба и найдите разные направления нормалей в одном углу. Затем выберите сферу и сравните нормали с силуэтом.'},
 primitives:{title:'Сравните четыре базовые формы',task:'Поочерёдно выберите Box, Sphere, Cylinder и Plane. Поверните камеру вокруг плоскости и сравните форму и счётчики.'},
 parameters:{title:'Как размер и детализация меняют Mesh',task:'Зафиксируйте размер сферы. Сравните детализацию 4, 16 и 32; затем измените размер при неизменной детализации.'},
};
export default function GeometryExplorer({focus='parameters'}:{focus?:GeometryFocus}){
  const [p,setP]=useState(()=>defaults(focus));const [active,setActive]=useState(false);const [reset,setReset]=useState(0);
  const [stats,setStats]=useState<GeometryStats|null>(null);
  const currentStats=active&&stats?.key===geometryKey(p)?stats:null;
  return <section className="academy-lab" aria-label="Geometry Explorer" data-lab-kind="webgl"><LabIdentity kind="webgl" />
    <div className="lab-heading"><div><p className="academy-kicker">LAB / GEOMETRY EXPLORER</p><h2>{prompts[focus].title}</h2></div><div className="lab-actions"><button className="button button--primary" onClick={()=>{setStats(null);setActive(v=>!v);}}>{active?'Остановить 3D':'Запустить 3D'}</button><button className="button button--secondary" onClick={()=>{setP(defaults(focus));setReset(n=>n+1);}}>Сброс</button></div></div>
    <p>{prompts[focus].task} Оранжевые стрелки показывают выборку направлений вершинных нормалей одинаковой визуальной длины, не все нормали.</p>
    <div className="lab-layout">{active?<SceneCanvas parameters={{...p,report:setStats}} loadScene={loadScene} resetVersion={reset} label="Геометрия, рёбра треугольников и нормали"/>:<div className="lab-viewport lab-preview" data-viewport-state="stopped"><div>WebGL не запущен.<p>Параметры и код доступны без GPU.</p></div></div>}
    <div className="lab-controls" role="group" aria-label="Параметры эксперимента"><div className="lab-tabs" role="group" aria-label="Примитив">{shapes.map(s=><button key={s.id} aria-pressed={p.shape===s.id} onClick={()=>setP(v=>({...v,shape:s.id}))}>{s.label}</button>)}</div>
    <label className="lab-slider"><span>Размер <output>{p.size}</output></span><input aria-label="Размер примитива" type="range" min="1" max="3" step=".25" value={p.size} onChange={e=>setP(v=>({...v,size:e.target.valueAsNumber}))}/></label>
    <label className="lab-slider"><span>Детализация <output>{p.detail}</output></span><input aria-label="Детализация" aria-describedby="geometry-detail-help" type="range" min="4" max="32" step="4" value={p.detail} disabled={p.shape==='box'||p.shape==='plane'} onChange={e=>setP(v=>({...v,detail:e.target.valueAsNumber}))}/></label>
    <p id="geometry-detail-help" className="academy-note" aria-live="polite">{p.shape==='box'||p.shape==='plane'?'У этого примитива фиксированная топология; детализация не применяется.':p.shape==='sphere'?'Segments — число сегментов сферы.':'Tessellation — число сегментов по окружности цилиндра.'}</p>
    <label><input type="checkbox" checked={p.wireframe} onChange={e=>setP(v=>({...v,wireframe:e.target.checked}))}/> Wireframe</label>
    <label><input type="checkbox" checked={p.normals} onChange={e=>setP(v=>({...v,normals:e.target.checked}))}/> Вершинные нормали</label></div></div>
    <div className="academy-stat-grid" data-geometry-key={currentStats?.key}><div><strong>{currentStats?currentStats.vertices:'—'}</strong><span>Вершинных записей</span></div><div><strong>{currentStats?currentStats.indices:'—'}</strong><span>Индексов</span></div><div><strong>{currentStats?currentStats.indices/3:'—'}</strong><span>Треугольников в индексах</span></div></div>
    <div className="lab-code"><strong>TypeScript · MeshBuilder</strong><pre tabIndex={0} role="region" aria-label="Код создания геометрии"><code>{creationCode(p)}</code></pre><p>Фрагмент предполагает импорт MeshBuilder и уже созданные scene и material. Счётчики читаются из реального Mesh; вспомогательные линии не включены. В режиме Wireframe лаборатория дополнительно использует контрастный цвет без освещения, чтобы рёбра были видны. Это настройка демонстрации, а не обязательное свойство wireframe. Изменение размеров здесь пересоздаёт примитив; обычное масштабирование не требует этого.</p></div>
  </section>;
}
