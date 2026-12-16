import LabIdentity from '../../LabIdentity';
import { useState } from 'react';
import { positions,quadIndices,triangleCount,quadDiagram,windingArrows } from '../../../laboratories/geometry/geometryModel';
const pts=quadDiagram;
export default function IndexLab(){
  const [second,setSecond]=useState(true);const [reverse,setReverse]=useState(false);
  const indices=quadIndices(second,reverse);
  const triangles=Array.from({length:triangleCount(indices)},(_,i)=>indices.slice(i*3,i*3+3));
  return <section className="academy-experiment" aria-label="Index Lab" data-lab-kind="model"><LabIdentity kind="model" /><p className="academy-kicker">LAB / INDEX BUFFER</p><h2>Соберите поверхность из индексов</h2>
  <svg viewBox="0 0 280 175" role="img" aria-label={'Четыре вершины, '+triangles.length+' треугольника'}>
    <rect width="280" height="175" rx="8" fill="#15232e"/>
    {triangles.map((t,i)=><polygon key={i} points={t.map(v=>pts[v]?.join(',')).join(' ')} fill={i?'#377f94':'#419d86'} stroke="#d8f6ef" strokeWidth="1.5"/>)}
    {pts.map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r="5" fill="#ffc16b"/><text x={x+(i===0||i===3?-17:9)} y={y+4} fontSize="13" fill="#fff">{i}</text></g>)}
    {windingArrows(indices).map(a=><g key={a.triangle+'-'+a.edge}>
      <line x1={a.start[0]} y1={a.start[1]} x2={a.tip[0]} y2={a.tip[1]} stroke="#fff" strokeWidth="2"/>
      <polygon points={[a.tip,a.left,a.right].map(p=>p.join(',')).join(' ')} fill="#fff"/>
    </g>)}
  </svg>
  <label className="academy-option"><input type="checkbox" checked={second} onChange={e=>setSecond(e.target.checked)}/> Добавить второй треугольник</label>
  <label className="academy-option"><input type="checkbox" checked={reverse} onChange={e=>setReverse(e.target.checked)}/> Обратить порядок индексов</label>
  <div className="lab-actions"><button type="button" className="button button--secondary" onClick={()=>{setSecond(true);setReverse(false);}}>Сброс</button></div>
  <p role="status">4 позиции · {indices.length} индексов · {triangles.length} треугольника. Порядок обхода: {reverse?'обратный':'исходный'}.</p>
  <pre tabIndex={0} role="region" aria-label="Код вершин и индексов"><code>{'const positions = ['+positions.join(', ')+'];\nconst indices = ['+indices.join(', ')+'];'}</code></pre>
  <p>Это схема в плоскости XY, не WebGL-рендер. Стрелки показывают фактическое направление каждого ребра внутри соответствующего треугольника. Обратный обход сохраняет форму треугольника, но меняет ориентацию грани. Видимость зависит также от handedness и настроек материала.</p></section>;
}
