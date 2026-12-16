import LabIdentity from '../../LabIdentity';
import { useState } from 'react';
import { radians, anglePoint, angleArrow } from '../../../laboratories/mathematics/vectorMath';
export default function AngleLab(){
  const [angle,setAngle]=useState(90);
  const r=radians(angle);
  const count=Math.max(2,Math.ceil(Math.abs(angle)/5)+1);
  const points=Array.from({length:count},(_,i)=>{
    return anglePoint(angle*i/(count-1)).join(',');
  }).join(' ');
  return <section className="academy-experiment" aria-label="Angle Lab" data-lab-kind="model"><LabIdentity kind="model" />
    <p className="academy-kicker">LAB / ANGLE CONVERTER</p><h2>Угол на единичной окружности</h2>
    <svg viewBox="0 0 240 200" role="img" aria-label={'Угол '+angle+' градусов на окружности'}>
      <circle cx="120" cy="100" r="76" fill="none" stroke="currentColor" opacity=".35"/>
      <path d="M22 100H218M120 12V188" stroke="currentColor" opacity=".4"/>
      <path d="M120 100H196" stroke="#8299af" strokeWidth="2"/>
      <polyline points={points} fill="none" stroke="#d99a43" strokeWidth="4"/>
      {angle!==0&&<polygon points={angleArrow(angle).map(p=>p.join(",")).join(" ")} fill="#ffc16b" stroke="var(--ifm-background-surface-color)" strokeWidth=".8"/>}
      <line x1="120" y1="100" x2={120+76*Math.cos(r)} y2={100-76*Math.sin(r)} stroke="#2ba889" strokeWidth="3"/>
      <circle cx={120+76*Math.cos(r)} cy={100-76*Math.sin(r)} r="4" fill="#2ba889"/>
      <text x="202" y="94" fill="currentColor" fontSize="11">0°</text><text x="127" y="17" fill="currentColor" fontSize="11">90°</text>
    </svg>
    <div className="intro-controls"><label>Угол: {angle}°<input aria-label="Угол в градусах" type="range" min="-360" max="360" step="15" value={angle} onChange={e=>setAngle(e.target.valueAsNumber)}/></label>
    <div className="lab-actions">{[-360,-180,-90,0,90,180,360].map(v=><button key={v} type="button" className="button button--secondary button--outline academy-angle-preset" aria-pressed={angle===v} onClick={()=>setAngle(v)}>{v}°</button>)}</div></div>
    <div className="lab-actions"><button type="button" className="button button--secondary" onClick={()=>{setAngle(90);}}>Сброс</button></div>
    <p role="status">{angle}° = {r.toFixed(5)} рад = {(angle/180).toFixed(3)}π. Длина дуги единичной окружности: {Math.abs(r).toFixed(5)}. {angle===0?'Без вращения':angle>0?'Против часовой стрелки':'По часовой стрелке'}{Math.abs(angle)===360?' — полный оборот':''}.</p><pre tabIndex={0} role="region" aria-label="Код преобразования угла"><code>{'const angle = '+angle+' * Math.PI / 180;'}</code></pre>
    <p>Положительное направление на этой математической 2D-схеме — против часовой стрелки. Вращение 3D-объекта зависит от выбранной оси и соглашений движка.</p>
  </section>;
}
