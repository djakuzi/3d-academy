import LabIdentity from '../../LabIdentity';
import { useState } from 'react';
import SceneCanvas from '../../SceneCanvas';
import { defaults,lightCode,coneRadius,diffuseFactor,type LightFocus,type Kind } from '../../../laboratories/lighting/lightModel';
const loadScene=()=>import('../../scenes/lighting/lightScene').then(m=>m.createLightScene);
const loadSpotScene=()=>import('../../scenes/lighting/lightScene').then(m=>m.createSpotLightScene);
const kinds:Kind[]=['hemispheric','directional','point','spot'];
const labels:Record<Kind,string>={hemispheric:'Hemispheric',directional:'Directional',point:'Point',spot:'Spot'};
const experiments:Record<LightFocus,{title:string;task:string}>={
 surface:{title:'Нормаль и направление к свету',task:'Отключите fill. Сравните азимуты 0° и 180°, затем поверните только камеру. Какие грани изменили диффузный вклад?'},
 hemispheric:{title:'Небо, земля и ориентация поверхности',task:'Сравните разные цвета неба и земли, затем задайте им одинаковый цвет. Поверните направление условного неба.'},
 directional:{title:'Параллельное направление лучей',task:'Сравните азимуты −90° и +90° при одинаковой интенсивности. Включите fill и сравните тёмную сторону.'},
 point:{title:'Позиция точечного источника',task:'Переместите X от −4 до +4. Затем уменьшите range при неизменной интенсивности. Сравните расстояния до поверхностей, а не только до центров.'},
 spot:{title:'Конус и угловое затухание SpotLight',task:'Сравните углы 20°, 55° и 100° при фиксированной позиции и exponent=2. Затем оставьте angle=55° и сравните exponent=1, 2 и 8: радиус геометрического конуса не изменится, а угловой множитель у края уменьшится. Поверните азимут. Золотой контур — перпендикулярное сечение на глубине 3, не граница пятна на полу. Для сравнения углов не меняйте камеру. Если источник вышел за границы кадра, отдалите камеру или верните исходные настройки.'},
 color:{title:'Цвет и интенсивность независимо',task:'Оставьте белый цвет и сравните интенсивности 0, 0,5, 1 и 2. Верните 1, измените RGB, затем сравните чёрный цвет и отключение источника.'},
 combination:{title:'Основной и заполняющий свет',task:'Сравните четыре комбинации enabled основного и fill. Затем поверните основной свет, сохраняя fill.'},
};
export default function LightStudio({kind='hemispheric',combine=false,focus=combine?'combination':kind}:{kind?:Kind;combine?:boolean;focus?:LightFocus}){
  const [p,setP]=useState(()=>defaults(kind,combine));const [active,setActive]=useState(false);const [reset,setReset]=useState(0);
  const local=p.kind==='point'||p.kind==='spot';
  const sliders=[{id:'intensity',label:'Интенсивность',min:0,max:2,step:.1,show:true},{id:'azimuth',label:'Азимут направления',min:-180,max:180,step:15,show:p.kind!=='point'},{id:'x',label:'Положение X',min:-4,max:4,step:.5,show:local},{id:'height',label:'Высота источника',min:2,max:6,step:.5,show:local},{id:'range',label:'Дальность range',min:2,max:15,step:1,show:local},{id:'angle',label:'Полный угол конуса',min:20,max:100,step:5,show:p.kind==='spot'},{id:'exponent',label:'Показатель углового затухания',min:1,max:8,step:1,show:p.kind==='spot'}] as const;
  return <section className="academy-lab" aria-label="Light Studio" data-lab-kind="webgl" data-lab-density="compact-controls"><LabIdentity kind="webgl" />
    <div className="lab-heading"><div><p className="academy-kicker">LAB / LIGHT STUDIO</p><h2>{experiments[focus].title}</h2></div><div className="lab-actions"><button className="button button--primary" onClick={()=>setActive(a=>!a)}>{active?'Остановить 3D':'Запустить 3D'}</button><button className="button button--secondary" onClick={()=>{setP(defaults(kind,combine));setReset(n=>n+1);}}>Сброс</button></div></div>
    <p>Сфера и куб имеют одинаковый нейтральный материал без бликов. Золотая точка отмечает локальный источник, стрелка — направление распространения (у Hemispheric к условному небу). У Spot золотой контур показывает идеальное сечение на осевой глубине 3, без учёта range и затухания. Тени не включены, поэтому объекты не заслоняют свет. Вращайте камеру, чтобы увидеть обратные стороны.</p>
    <div className="lab-layout">{active?<SceneCanvas parameters={p} loadScene={focus==='spot'?loadSpotScene:loadScene} resetVersion={reset} label="Освещение сферы, куба и пола"/>:<div className="lab-viewport lab-preview" data-viewport-state="stopped"><div>WebGL не запущен.<p>Настройки и код доступны без GPU.</p></div></div>}
    <div className="lab-controls" role="group" aria-label="Параметры эксперимента"><div className="lab-tabs" role="group" aria-label="Тип света">{kinds.map(k=><button key={k} aria-pressed={p.kind===k} onClick={()=>setP(v=>({...v,kind:k}))}>{labels[k]}</button>)}</div>
    <p className="lab-live-summary" role="status">Включённых источников: {Number(p.enabled)+Number(p.fill)}. {p.enabled&&p.intensity===0?'Основной источник включён, но интенсивность равна 0. ':''}{p.kind==='spot'?' Радиус идеального конуса на глубине 3: '+coneRadius(3,p.angle).toFixed(2)+' ед. Угловой множитель у края (без учёта дальности): '+Math.pow(Math.cos(p.angle*Math.PI/360),p.exponent).toFixed(2)+'.':''}</p>
    <label><input type="checkbox" checked={p.enabled} onChange={e=>setP(v=>({...v,enabled:e.target.checked}))}/> Основной свет</label>
    <label><input type="checkbox" checked={p.fill} onChange={e=>setP(v=>({...v,fill:e.target.checked}))}/> Холодный заполняющий свет</label>
    {sliders.filter(s=>s.show).map(({id,label,min,max,step})=><label key={id} className="lab-slider"><span>{label}<output>{p[id]}</output></span><input aria-label={label} type="range" min={min} max={max} step={step} value={p[id]} onChange={e=>{const value=e.target.valueAsNumber;setP(v=>({...v,[id]:value}));}}/></label>)}
    <label>Цвет света <input aria-label="Цвет света" type="color" value={p.color} onChange={e=>setP(v=>({...v,color:e.target.value}))}/></label>
    {p.kind==='hemispheric'&&<label>Цвет земли <input aria-label="Цвет земли" type="color" value={p.ground} onChange={e=>setP(v=>({...v,ground:e.target.value}))}/></label>}</div></div>
    <div className="lab-code"><strong>TypeScript · создание источника и настройки</strong><pre tabIndex={0} role="region" aria-label="Код настройки освещения"><code>{lightCode(p)}</code></pre><p>Фрагмент предполагает импорты классов, scene и заранее созданный fill (HemisphericLight с intensity = 0.25). Направление в коде округлено и явно нормализуется, как в сцене. Радиус конуса — геометрическая оценка. Угловой множитель у края не учитывает дальность, материал и нормаль поверхности. Включённый источник с интенсивностью 0 не вносит светового вклада.</p></div>
    {focus==='surface'&&<div className="academy-stat-grid">{[0,60,90,120].map(a=><div key={a}><strong>{diffuseFactor(a).toFixed(2)}</strong><span>max(0, cos {a}°)</span></div>)}</div>}
    <div className="lab-challenge"><h3>Контрольный эксперимент</h3><p>{experiments[focus].task}</p></div>
  </section>;
}
