import LabIdentity from '../../LabIdentity';
import { useMemo, useState } from 'react';
import SceneCanvas from '../../SceneCanvas';
import { defaultsFor,spaceCode,type Mode,type Snapshot } from '../../../laboratories/transform/spaceMath';
const loadScene=()=>import('../../scenes/transform/spaceScene').then(m=>m.createSpaceScene);
export default function SpacePivotLab({mode}:{mode:Mode}){
  const [p,setP]=useState(()=>defaultsFor(mode));const [active,setActive]=useState(false);const [reset,setReset]=useState(0);
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
  const parameters=useMemo(()=>({...p,report:setSnapshot}),[p]);
  const format=(values:Snapshot['center']|undefined)=>values?'('+values.map(v=>Math.abs(v)<1e-6?'0':Number(v.toFixed(3))).join('; ')+')':'—';
  return <section className="academy-lab" aria-label={mode==='space'?'Space Explorer':'Pivot Lab'} data-lab-kind="webgl"><LabIdentity kind="webgl" />
    <div className="lab-heading"><div><p className="academy-kicker">LAB / {mode==='space'?'LOCAL VS WORLD':'PIVOT POINT'}</p><h2>{mode==='space'?'Оси объекта и мира':'Где находится центр вращения?'}</h2></div><div className="lab-actions"><button className="button button--primary" onClick={()=>{setSnapshot(null);setActive(a=>!a);}}>{active?'Остановить 3D':'Запустить 3D'}</button><button className="button button--secondary" onClick={()=>{setP(defaultsFor(mode));setReset(n=>n+1);}}>Сброс</button></div></div>
    <p>{mode==='space'?'Длинные оси закреплены в мире, короткие с цветными точками связаны с объектом. Поверните объект на 90°, затем сравните перемещение вдоль мировой и локальной X.':'Золотая сфера показывает фактическую мировую позицию pivot поверх геометрии, даже если точка находится внутри двери. Это диагностический маркер, а не физическая деталь. Сравните вращение вокруг центра и вокруг левого края двери. При изменении угла положение pivot должно сохраняться.'}</p>
    <div className="lab-layout">{active?<SceneCanvas parameters={parameters} loadScene={loadScene} resetVersion={reset} label="Дверь, мировые и локальные оси"/>:<div className="lab-viewport lab-preview" data-viewport-state="stopped"><div>WebGL не запущен.<p>Запустите сцену для эксперимента.</p></div></div>}
      <div className="lab-controls" role="group" aria-label="Параметры эксперимента">
        <label className="lab-slider"><span>Вращение Y <output>{p.angle}°</output></span><input aria-label="Вращение Y" type="range" min="-180" max="180" step="15" value={p.angle} onChange={e=>setP(v=>({...v,angle:e.target.valueAsNumber}))}/></label>
        {mode==='space'?<><label className="lab-slider"><span>Смещение вдоль X <output>{p.distance}</output></span><input aria-label="Смещение вдоль X" type="range" min="-2" max="2" step=".5" value={p.distance} onChange={e=>setP(v=>({...v,distance:e.target.valueAsNumber}))}/></label><div className="lab-tabs" role="group" aria-label="Пространство"><button aria-pressed={!p.local} onClick={()=>setP(v=>({...v,local:false}))}>World</button><button aria-pressed={p.local} onClick={()=>setP(v=>({...v,local:true}))}>Local</button></div></>:<div className="lab-tabs" role="group" aria-label="Pivot"><button aria-pressed={!p.edge} onClick={()=>setP(v=>({...v,edge:false}))}>Центр</button><button aria-pressed={p.edge} onClick={()=>setP(v=>({...v,edge:true}))}>Левый край</button></div>}
        <p>Оранжевый маркер закреплён на +X объекта. Объект не имеет родителя; масштаб равен 1.</p>
      </div></div>
    <div className="academy-stat-grid"><div><strong data-testid="space-center">{format(active?snapshot?.center:undefined)}</strong><span>Геометрический центр · world</span></div>{mode==='pivot'&&<div><strong data-testid="space-pivot">{format(active?snapshot?.pivot:undefined)}</strong><span>Pivot · world</span></div>}</div><p className="academy-note">Координаты считываются из мировой матрицы и getAbsolutePivotPoint() реального Mesh после применения параметров; до запуска данных нет. Округление только для вывода.</p>
    <div className="lab-code"><strong>TypeScript · {mode==='space'?'translate':'setPivotPoint'}</strong><pre tabIndex={0} role="region" aria-label="Код пространственных преобразований"><code>{spaceCode(p)}</code></pre><p>Параметры применяются от исходного состояния, а не накапливаются при движении слайдера. Фрагмент предполагает существующий mesh и импорт Vector3, Axis, Space.</p></div>
  </section>;
}
