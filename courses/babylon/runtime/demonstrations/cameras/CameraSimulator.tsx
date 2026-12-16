import LabIdentity from '../../LabIdentity';
import { useState } from 'react';
import SceneCanvas from '../../SceneCanvas';
import {cameraDefaults,perspectiveHeight,projectionCode,depthInterval,targetDistance,planarHeightFraction,type CameraFocus,type ProjectionParameters} from '../../../laboratories/cameras/cameraMath';
const loadScene=()=>import('../../scenes/cameras/cameraScene').then(m=>m.createCameraScene);
const sliders=[
  {id:'distance',label:'Расстояние камеры',min:4,max:12,step:1},
  {id:'targetX',label:'Target X',min:-2,max:2,step:.5},
  {id:'fov',label:'FOV (°)',min:30,max:90,step:5},
  {id:'span',label:'Высота ортографической области',min:3,max:12,step:1},
  {id:'near',label:'Near',min:.1,max:8.1,step:1},
  {id:'far',label:'Far',min:10,max:30,step:1},
] as const;
const states={ 'before-near':'Перед Near','after-far':'За Far','intersects':'Пересекает границу','inside':'В диапазоне глубин' };
const prompts:Record<CameraFocus,{title:string;task:string}>={
 camera:{title:'Камера меняет наблюдение, а не мир',task:'Измените Target X, затем расстояние по Z. Объясните, почему положение и размеры Mesh не изменились.'},
 target:{title:'Положение, цель и направление взгляда',task:'Оставьте Z камеры равным −7. Сравните Target X = −2, 0 и 2. Проверьте расстояние до цели и направление взгляда.'},
 perspective:{title:'Перспектива: размер изображения зависит от глубины',task:'Сохраните Target X = 0 и FOV = 55°. Сравните расстояния 7 и 12, затем переключитесь в Orthographic. Объясните изменение отношения размеров.'},
 orthographic:{title:'Параллельная проекция: постоянная высота области',task:'Оставьте Target X = 0 и Orthographic. При высоте 6 измените Distance с 7 до 12: размер не меняется. Установите высоту 4: оба куба увеличатся в 1,5 раза в обычном широком холсте. Затем попробуйте 3: при узком холсте края кубов обрезаются. Если это происходит уже при 4, увеличьте высоту или расширьте холст.'},
 fov:{title:'Поле зрения при фиксированном положении',task:'При расстоянии 7 и Target X = 0 сравните FOV 35°, 55° и 90°, пока оба куба полностью видны. Доли высоты плоских отрезков меняются с общим коэффициентом; отношение глубин не меняется. При 30° в обычном холсте 4:3 ближний куб частично выходит за боковую границу. Это отдельный опыт с отсечением; на более узком холсте увеличьте FOV до полной видимости.'},
 clipping:{title:'Диагностика видимости',task:'При исходных параметрах установите Far = 10, затем 11. Верните Far = 30 и выставьте Near = 8,1. Сравните полностью отсечённые и пересекающие плоскость кубы. Верните Near = 0,1 и измените Target X.'},
};
export default function CameraSimulator({focus='perspective'}:{focus?:CameraFocus}){
  const [p,setP]=useState(()=>cameraDefaults(focus));const [active,setActive]=useState(false);
  const targetDepth=targetDistance(p);
  const lesson=prompts[focus];
  return <section className="academy-lab" aria-label="Camera Simulator" data-lab-kind="webgl" data-lab-layout="compact-metrics"><LabIdentity kind="webgl" />
    <div className="lab-heading"><div><p className="academy-kicker">LAB / CAMERA SIMULATOR</p><h2>{lesson.title}</h2></div><div className="lab-actions"><button className="button button--primary" onClick={()=>setActive(a=>!a)}>{active?'Остановить 3D':'Запустить 3D'}</button><button className="button button--secondary" onClick={()=>setP(cameraDefaults(focus))}>Сброс</button></div></div>
    <p>Два куба имеют одинаковую сторону 1,5, но находятся на разной глубине: Z = 0 и Z = 4. Камера смотрит вдоль +Z при Target X = 0. Сравните их размер в двух режимах. Расстояние в контроле — модуль координаты Z камеры; при смещении Target X расстояние до цели больше. Управление указателем отключено, чтобы параметры оставались точными.</p>
    <div className="lab-layout">{active?<SceneCanvas parameters={p} loadScene={loadScene} resetVersion={0} label="Два куба в перспективной или ортографической проекции"/>:<div className="lab-viewport lab-preview" data-viewport-state="stopped"><div>WebGL не запущен.<p>Запустите сцену для сравнения проекций.</p></div></div>}
    <div className="lab-controls" role="group" aria-label="Параметры эксперимента"><div className="lab-tabs" role="group" aria-label="Проекция"><button aria-pressed={p.projection==='perspective'} onClick={()=>setP(v=>({...v,projection:'perspective'}))}>Perspective</button><button aria-pressed={p.projection==='orthographic'} onClick={()=>setP(v=>({...v,projection:'orthographic'}))}>Orthographic</button></div>
    {sliders.map(({id,label,min,max,step})=><label key={id} className="lab-slider"><span>{label}<output>{p[id]}</output></span><input aria-label={label} aria-describedby={id==='fov'||id==='span'?'camera-projection-help':undefined} type="range" min={min} max={max} step={step} disabled={id==='fov'&&p.projection==='orthographic'||id==='span'&&p.projection==='perspective'} value={p[id]} onChange={e=>{const value=e.target.valueAsNumber;setP(v=>({...v,[id]:value} as ProjectionParameters));}}/></label>)}<p id="camera-projection-help" className="academy-note" aria-live="polite">{p.projection==='perspective'?'В Perspective размер области определяется вертикальным FOV и глубиной; ортографическая высота не используется.':'В Orthographic высота области постоянна; FOV не используется.'}</p></div></div>
    <p role="status">{p.projection==='perspective'?'Высота сечения через target на глубине '+targetDepth.toFixed(2)+': '+perspectiveHeight(targetDepth,p.fov).toFixed(2):'Постоянная высота области: '+p.span.toFixed(2)} ед. Near = {p.near}, Far = {p.far}.</p>
    <div className="academy-stat-grid">{([{name:'Мятный куб',x:-1.6,z:0},{name:'Оранжевый куб',x:1.6,z:4}]).map(c=>{const d=depthInterval(p,c.x,c.z);return <div key={c.name}><strong>{d.min.toFixed(2)}…{d.max.toFixed(2)}</strong><span>{c.name}: {states[d.state]}</span></div>;})}</div>
    <div className="academy-stat-grid">
      <div><strong>{targetDepth.toFixed(2)}</strong><span>Расстояние до target</span></div>
      <div><strong>{(Math.atan2(p.targetX,p.distance)*180/Math.PI).toFixed(1)}°</strong><span>Отклонение взгляда от +Z</span></div>
    </div>
    {(focus==='perspective'||focus==='orthographic'||focus==='fov')&&<>
      <div className="academy-stat-grid">{([{name:'Мятный',x:-1.6,z:0},{name:'Оранжевый',x:1.6,z:4}]).map(c=>{
        const fraction=planarHeightFraction(p,depthInterval(p,c.x,c.z).center);
        return <div key={c.name}><strong>{fraction===null?'—':(fraction*100).toFixed(1)+'%'}</strong><span>{c.name}: доля высоты плоского отрезка</span></div>;
      })}</div>
      <p className="academy-note">Расчёт для отрезков длиной 1,5, перпендикулярных взгляду на глубине центров кубов, без отсечения. Это не измерение силуэта объёмного Mesh.</p>
    </>}
    <p className="academy-note">Расчёт диапазона глубины по восьми углам куба (проекция на направление взгляда). Не проверяет боковые границы кадра, перекрытие объектами или другие причины невидимости.</p>
    <div className="lab-code"><strong>TypeScript · параметры камеры</strong><pre tabIndex={0} role="region" aria-label="Код настройки проекции"><code>{projectionCode(p)}</code></pre><p>Фрагмент предполагает существующие camera и engine; ортографические границы нужно обновлять при resize. Сечение рассчитывается перпендикулярно направлению взгляда.</p></div>
    <div className="lab-challenge"><h3>Эксперимент</h3><p>{lesson.task}</p></div>
  </section>;
}
