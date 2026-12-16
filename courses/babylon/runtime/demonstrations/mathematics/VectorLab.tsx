import LabIdentity from '../../LabIdentity';
import { useState } from 'react';
import SceneCanvas from '../../SceneCanvas';
import { defaults,geometry,vectorCode,type VectorMode,type Triple } from '../../../laboratories/mathematics/vectorMath';

const loadScene=()=>import('../../scenes/mathematics/vectorScene').then(m=>m.createVectorScene);
const axes=['X','Y','Z'] as const;
const indices=[0,1,2] as const;
const format=(v:Triple)=>'('+v.join(', ')+')';
const descriptions:Record<VectorMode,string>={
  point:'Выберите координаты A. Серая ломаная показывает последовательность X, Z, Y от начала координат; зелёный отрезок соединяет O и A.',
  difference:'A и B — положения. Оранжевая стрелка от A к B представляет смещение B − A. Начальная и конечная точки обозначены подписями и цветами.',
  sum:'A — начальная точка, B — смещение, а оранжевая точка C = A + B. Вектор B перенесён к концу A без изменения компонентов.',
  distance:'A и B — точки. Измените обе на одинаковое смещение и сравните расстояние между ними.',
};
export default function VectorLab({mode='point'}:{mode?:VectorMode}){
  const [p,setP]=useState(()=>defaults(mode));
  const [active,setActive]=useState(false);
  const [reset,setReset]=useState(0);
  const g=geometry(p);
  function controls(key:'a'|'b',name:string){
    return <fieldset><legend>{name}</legend>{indices.map(i=><label key={i} className="lab-slider"><span>{axes[i]} <output>{p[key][i]}</output></span><input aria-label={name+' '+axes[i]} type="range" min="-3" max="3" step="1" value={p[key][i]} onChange={e=>{const value=e.target.valueAsNumber;setP(previous=>{const next:Triple=[...previous[key]];next[i]=value;return {...previous,[key]:next};});}}/></label>)}</fieldset>;
  }
  return <section className="academy-lab" aria-label="Vector Laboratory" data-lab-kind="webgl"><LabIdentity kind="webgl" />
    <div className="lab-heading"><div><p className="academy-kicker">LAB / VECTOR LABORATORY</p><h2>Пространственная лаборатория</h2></div><div className="lab-actions"><button className="button button--primary" onClick={()=>setActive(a=>!a)}>{active?'Остановить 3D':'Запустить 3D'}</button><button className="button button--secondary" onClick={()=>{setP(defaults(mode));setReset(n=>n+1);}}>Сброс</button></div></div>
    <p>{descriptions[mode]}</p>
    <div className="lab-layout"><div>{active?<SceneCanvas parameters={p} loadScene={loadScene} resetVersion={reset} label="Векторы и точки в пространстве"/>:<div className="lab-viewport lab-preview" data-viewport-state="stopped"><div>WebGL не запущен.<p>Числа и код доступны без GPU.</p></div></div>}
    <div className="lab-axis-legend"><span>X — красная</span><span>Y — зелёная</span><span>Z — синяя</span></div><p className="academy-note">Стрелки и подписи +X, +Y, +Z обозначают положительные направления. Белая точка — O, мятная — A, оранжевая — {mode==='sum'?'C':'B (если включена)'}. Расстояние отображается ненаправленным отрезком. Стрелки показывают направление, а не пределы координат; крайние значения суммы могут потребовать отдаления камеры.</p></div><div className="lab-controls" role="group" aria-label="Параметры эксперимента">{controls('a','A')}{mode!=='point'&&controls('b','B')}</div></div>
    <div className="academy-stat-grid"><div><strong>{format(p.a)}</strong><span>Положение A</span></div>{mode!=='point'&&<div><strong>{format(g.end)}</strong><span>{mode==='sum'?'C = A + B':'Положение B'}</span></div>}{mode==='difference'&&<div><strong>{format(g.delta)}</strong><span>B − A</span></div>}{mode==='distance'&&<div><strong>{g.distance.toFixed(3)}</strong><span>Расстояние A → B</span></div>}</div>
    {mode!=='point'&&g.coincident&&<p role="status">Начало и конец совпадают: смещение и расстояние равны нулю. Отображается один маркер A.</p>}
    <div className="lab-code"><strong>TypeScript · Vector3</strong><pre tabIndex={0} role="region" aria-label="Код Vector3"><code>{vectorCode(p)}</code></pre><p>Фрагмент предполагает импорт Vector3 и, для position, существующий mesh. Цвета и сетка служат только визуальными ориентирами.</p></div>
  </section>;
}
