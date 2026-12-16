import LabIdentity from '../../LabIdentity';
import {useState} from 'react';
import SceneCanvas from '../../SceneCanvas';
import {code,criteria,defaults,geometry,reference,relayFootprints,type Mode,type Parameters} from '../../../laboratories/practice/practiceModel';
const loadScene=()=>import('../../scenes/practice/practiceScene').then(m=>m.createPracticeScene);
const controls=[
 {id:'baseWidth',label:'Ширина платформы',min:4,max:8,step:.5,group:'geometry'},
 {id:'towerHeight',label:'Высота мачты',min:1,max:4,step:.5,group:'geometry'},
 {id:'towerX',label:'Мачта X',min:-3,max:3,step:.25,group:'geometry'},
 {id:'roofWidth',label:'Сторона крыши',min:1.8,max:3.8,step:.2,group:'architecture'},
 {id:'roofY',label:'Крыша Y',min:2.05,max:3.05,step:.05,group:'architecture'},
 {id:'alpha',label:'Alpha камеры',min:-180,max:0,step:15,group:'presentation'},
 {id:'beta',label:'Beta камеры',min:25,max:85,step:5,group:'presentation'},
 {id:'radius',label:'Радиус камеры',min:6,max:18,step:1,group:'presentation'},
 {id:'key',label:'Основной свет',min:0,max:1.5,step:.1,group:'presentation'},
 {id:'fill',label:'Заполняющий свет',min:0,max:.75,step:.05,group:'presentation'},
 {id:'azimuth',label:'Азимут света',min:-180,max:180,step:15,group:'presentation'},
] as const;
const controlGroups=[
 {id:'geometry',title:'Геометрия',parameters:['baseWidth','towerHeight','towerX']},
 {id:'architecture',title:'Архитектура',parameters:['roofWidth','roofY']},
 {id:'camera',title:'Камера',parameters:['alpha','beta','radius']},
 {id:'lighting',title:'Освещение',parameters:['key','fill','azimuth']},
] as const;
const palette=[{value:'#527f96',name:'Серо-синий'},{value:'#bb7555',name:'Терракотовый'},{value:'#369f91',name:'Бирюзовый'}];
function RelayPlan({p,showRoof}:{p:Parameters;showRoof:boolean}){
 const footprints=relayFootprints(p);
 const colors:Record<string,string>={base:'#526d80',body:'#459f91',roof:'#d3e2ec',tower:'#ffc16b'};
 const labels:Record<string,string>={base:'Платформа',body:'Корпус',roof:'Крыша (контур)',tower:'Мачта'};
 return <div className="relay-plan"><h3>Вид сверху XZ</h3>
 <svg viewBox="0 0 320 210" role="img" aria-label="Масштабный план станции сверху">
  <rect x="0" y="0" width="320" height="210" rx="8" fill="#15232e"/>
  {Array.from({length:9},(_,i)=>i-4).map(x=><path key={'x'+x} d={'M'+(160+30*x)+' 24V180'} stroke="#405663" strokeWidth=".6"/>)}
  {[-2,-1,0,1,2].map(z=><path key={z} d={'M25 '+(102-30*z)+'H295'} stroke="#405663" strokeWidth=".6"/>)}
  <path d="M25 102H297M160 180V24M290 98L297 102L290 106M156 31L160 24L164 31" fill="none" stroke="#9eb6c5"/>
  {footprints.filter(b=>showRoof||b.id!=='roof').map(b=>b.id==='tower'?<circle key={b.id} cx={160+30*b.x} cy={102-30*b.z} r={15*b.width} fill={colors[b.id]} stroke="#fff"/>:
  <rect key={b.id} x={160+30*(b.x-b.width/2)} y={102-30*(b.z+b.depth/2)} width={30*b.width} height={30*b.depth} fill={b.id==='roof'?'none':colors[b.id]} fillOpacity=".45" stroke={colors[b.id]} strokeDasharray={b.id==='roof'?'4 3':undefined}/>)}
  <g fill="#e7f2f7" fontSize="11"><text x="298" y="95">+X</text><text x="166" y="22">+Z</text><text x="160" y="106" textAnchor="middle">O</text><text x="160" y="200" textAnchor="middle">Одна ячейка = 1 единица · фасад −Z</text></g>
 </svg><p>{footprints.filter(b=>showRoof||b.id!=='roof').map(b=>labels[b.id]).join(' · ')}. Одинаковый масштаб X/Z; это план проекций, не проверка пересечений по высоте.</p></div>;
}
export default function RelayWorkshop({mode}:{mode:Mode}){
 const [p,setP]=useState(()=>defaults(mode));const [active,setActive]=useState(false);const [showRef,setShowRef]=useState(false);const [checked,setChecked]=useState(false);
 const result=criteria(mode,p),passed=result.filter(c=>c.pass).length,g=geometry(p);
 const visible=(group:string)=>mode==='reproduce'||(mode==='composition'&&group==='geometry')||(mode==='architecture'&&group!=='presentation')||(mode==='presentation'&&group==='presentation');
 function change<K extends keyof Parameters>(key:K,value:Parameters[K]){setP(v=>({...v,[key]:value}));setChecked(false);}
 return <section className="academy-lab" aria-label="Relay Workshop" data-lab-kind="webgl" data-lab-layout="compact-metrics" data-lab-density="compact-controls"><LabIdentity kind="webgl" />
  <div className="lab-heading"><div><p className="academy-kicker">WORKSHOP / RELAY STATION</p><h2>{mode==='reproduce'?'Восстановите эталонную станцию':'Мастерская станции связи'}</h2></div><div className="lab-actions"><button className="button button--primary" onClick={()=>setActive(a=>!a)}>{active?'Остановить 3D':'Запустить 3D'}</button><button className="button button--secondary" onClick={()=>{setP(defaults(mode));setShowRef(false);setChecked(false);}}>Сброс</button></div></div>
  <p>Платформа, корпус, крыша, дверь, панели, мачта и маяк собраны из примитивов. Положение мачты и маяка связано с высотой платформы и мачты. Камера управляется только контролами, чтобы сравнения были воспроизводимыми.</p>
  {mode==='reproduce'&&<div className="lab-tabs" role="group" aria-label="Сравнение сцен"><button aria-pressed={!showRef} onClick={()=>setShowRef(false)}>Моя сцена</button><button aria-pressed={showRef} onClick={()=>setShowRef(true)}>Эталон</button></div>}
  <div className="lab-layout relay-workbench"><div className="relay-observation">{active?<SceneCanvas parameters={showRef?reference:p} loadScene={loadScene} resetVersion={0} label={showRef?'Эталон станции':'Рабочая сцена станции'}/>:<div className="lab-viewport lab-preview" data-viewport-state="stopped"><div>WebGL не запущен.<p>Запустите сцену для визуального сравнения.</p></div></div>}
   <div className="relay-diagnostics" role="group" aria-label="План и геометрические показатели">
    <h3>Зазоры · рабочая сцена</h3>
  {showRef&&<p className="academy-note">План и 3D показывают эталон. Числа зазоров и код ниже по-прежнему описывают вашу рабочую конфигурацию.</p>}
  <div className="academy-stat-grid" aria-label="Геометрические показатели рабочей сцены"><div><strong>{g.edgeClearance.toFixed(2)}</strong><span>Запас до края платформы</span></div><div><strong>{g.towerClearance.toFixed(2)}</strong><span>Зазор между корпусом и мачтой</span></div><div><strong>{(g.roofBottom-g.bodyTop).toFixed(2)}</strong><span>Зазор крыши по Y</span></div>{mode!=='composition'&&<div><strong>{g.roofClearance.toFixed(2)}</strong><span>Горизонтальный зазор мачты до крыши</span></div>}</div>
  <RelayPlan p={showRef?reference:p} showRoof={mode!=='composition'}/>
   </div></div>
   <div className="lab-controls relay-control-groups" role="group" aria-label="Параметры эксперимента">
    {controlGroups.map(({id,title,parameters})=>{
     const members=controls.filter(c=>visible(c.group)&&parameters.some(parameter=>parameter===c.id));
     if(!members.length)return null;
     return <fieldset key={id} className="lab-control-group" data-relay-group={id}><legend>{title}</legend>
      {members.map(({id,label,min,max,step})=><label key={id} className="lab-slider"><span>{label} <output>{p[id]}</output></span><input aria-label={label} type="range" min={min} max={max} step={step} disabled={showRef} value={p[id]} onChange={e=>change(id,e.target.valueAsNumber)}/></label>)}
     </fieldset>;
    })}
    {mode==='reproduce'&&<fieldset className="lab-control-group" data-relay-group="appearance"><legend>Оформление</legend><label>Цвет корпуса<select aria-label="Цвет корпуса" value={p.bodyColor} disabled={showRef} onChange={e=>change('bodyColor',e.target.value)}>{palette.map(c=><option key={c.value} value={c.value}>{c.name}</option>)}</select></label><label><input type="checkbox" checked={p.beacon} disabled={showRef} onChange={e=>change('beacon',e.target.checked)}/> Маяк</label></fieldset>}
   </div></div>
  <div className="lab-challenge"><h3>Контроль требований</h3><button className="button button--primary" disabled={showRef} onClick={()=>setChecked(true)}>Проверить композицию</button>{checked&&<><p role="status">Выполнено {passed} из {result.length} требований.</p><ul>{result.map(c=><li key={c.id}>{c.pass?'Выполнено: ':'Не выполнено: '}{c.label}</li>)}</ul></>}</div>
  <div className="lab-code"><strong>TypeScript · изменения вашей сцены</strong><pre tabIndex={0} role="region" aria-label="Код изменения станции"><code>{code(p)}</code></pre><p>Фрагмент предполагает уже созданные примитивы: платформа шириной 6, квадратная крыша 2,8 × 2,8, мачта высотой 2,5. Числа описывают рабочую конфигурацию, даже при показе эталона. Проверка оценивает параметры, не изображение. Для самостоятельной работы необходимо реализовать сцену в коде.</p></div>
 </section>;
}
