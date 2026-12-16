import LabIdentity from '../../LabIdentity';
import { useState } from 'react';
import SceneCanvas from '../../SceneCanvas';
import { defaults,code,channels,diffuseChannels,specularPlotPoint,type Mode } from '../../../laboratories/materials/materialModel';
const loadScene=()=>import('../../scenes/materials/materialScene').then(m=>m.createMaterialScene);
const colors=[{id:'diffuse',label:'Diffuse Color'},{id:'specular',label:'Specular Color'},{id:'emissive',label:'Emissive Color'},{id:'lightColor',label:'Цвет источника'},{id:'background',label:'Цвет фона'}] as const;
// The lesson's current experiment determines the first controls in both
// visual and keyboard order. All other parameters remain editable.
const primaryControls:Record<Mode,readonly string[]>={
 material:['diffuse','shared'],
 standard:['diffuse','power','specular'],
 color:['diffuse','background','alpha'],
 diffuse:['diffuse','lightColor','light'],
 specular:['power','specular','azimuth','light'],
 emissive:['emissive','light','shared'],
 alpha:['alpha','light','background'],
 wireframe:['wireframe','shared','emissive'],
};
const experiments:Record<Mode,{title:string;task:string}>={
 material:{title:'Одна ссылка или два материала',task:'Измените diffuse сферы. Включите общий материал, повторите изменение и отключите общий материал. Сравните состояние пары Mesh.'},
 standard:{title:'Независимые свойства StandardMaterial',task:'Измените только diffuse, сбросьте. Затем измените Specular Power и поверните камеру. Не смешивайте причины.'},
 color:{title:'HEX, RGB и alpha',task:'Задайте diffuse #4080ff, сравните три канала с 64/255, 128/255 и 1. Измените фон и alpha отдельно.'},
 diffuse:{title:'Цвет поверхности и цвет света',task:'Оставьте specular и emissive чёрными. Сравните белый, красный и синий свет, затем выключите основной источник.'},
 specular:{title:'Ширина и положение блика',task:'Зафиксируйте камеру и азимут. Сравните power 4, 32, 128. Обнулите specular, затем верните белый и поверните камеру.'},
 emissive:{title:'Видимая поверхность без источника',task:'Измените emissive сферы при выключенном свете. Куб не получает освещение от сферы. Включите общий материал и сравните результат.'},
 alpha:{title:'Прозрачность и видимость фона',task:'Сравните alpha 1, 0,5 и 0. При 1 выключите свет: потемнение не делает объект прозрачным.'},
 wireframe:{title:'Режим отображения без перестроения Mesh',task:'Выключите wireframe, включите снова и назначьте общий материал. Сравните геометрию и верните независимый материал кубу.'},
};
export default function MaterialStudio({mode='material'}:{mode?:Mode}){
  const [p,setP]=useState(()=>defaults(mode));const [active,setActive]=useState(false);const [reset,setReset]=useState(0);
  const controls=[
    ...colors.map(({id,label})=>({id,element:<label key={id}>{label} <input aria-label={label} type="color" value={p[id]} onChange={e=>{const value=e.target.value;setP(v=>({...v,[id]:value}));}}/> <output>{p[id]}</output></label>})),
    {id:'power',element:<label key="power" className="lab-slider"><span>Specular Power <output>{p.power}</output></span><input aria-label="Specular Power" type="range" min="4" max="128" step="4" value={p.power} onChange={e=>{const value=e.target.valueAsNumber;setP(v=>({...v,power:value}));}}/></label>},
    {id:'alpha',element:<label key="alpha" className="lab-slider"><span>Alpha <output>{p.alpha.toFixed(2)}</output></span><input aria-label="Alpha" type="range" min="0" max="1" step=".05" value={p.alpha} onChange={e=>{const value=e.target.valueAsNumber;setP(v=>({...v,alpha:value}));}}/></label>},
    {id:'azimuth',element:<label key="azimuth" className="lab-slider"><span>Азимут света <output>{p.azimuth}°</output></span><input aria-label="Азимут света" type="range" min="-180" max="180" step="15" value={p.azimuth} onChange={e=>{const value=e.target.valueAsNumber;setP(v=>({...v,azimuth:value}));}}/></label>},
    {id:'light',element:<label key="light"><input type="checkbox" checked={p.light} onChange={()=>setP(v=>({...v,light:!v.light}))}/> Основной свет</label>},
    {id:'shared',element:<label key="shared"><input type="checkbox" checked={p.shared} onChange={()=>setP(v=>({...v,shared:!v.shared}))}/> Общий материал сферы и куба</label>},
    {id:'wireframe',element:<label key="wireframe"><input type="checkbox" checked={p.wireframe} onChange={()=>setP(v=>({...v,wireframe:!v.wireframe}))}/> Wireframe</label>},
  ];
  const priority=primaryControls[mode];
  const rank=(id:string)=>{const index=priority.indexOf(id);return index<0?priority.length:index;};
  controls.sort((a,b)=>rank(a.id)-rank(b.id));
  return <section className="academy-lab" aria-label="Material Studio" data-lab-kind="webgl" data-lab-layout="compact-metrics" data-lab-density="compact-controls"><LabIdentity kind="webgl" />
    <div className="lab-heading"><div><p className="academy-kicker">LAB / MATERIAL STUDIO</p><h2>{experiments[mode].title}</h2></div><div className="lab-actions"><button className="button button--primary" onClick={()=>setActive(a=>!a)}>{active?'Остановить 3D':'Запустить 3D'}</button><button className="button button--secondary" onClick={()=>{setP(defaults(mode));setReset(n=>n+1);}}>Сброс</button></div></div>
    <p>Сфера использует редактируемый StandardMaterial. Куб — независимый серый материал, пока не включено совместное использование. Полосы за сферой помогают исследовать прозрачность. Они не зависят от основного света.</p>
    {mode==='wireframe'&&<p className="academy-note">Для читаемости каркаса выбран ненулевой Emissive Color. Он сохраняется при включении и выключении Wireframe; геометрия не меняется. Можно обнулить emissive и сравнить контраст линий.</p>}
    <div className="lab-layout">{active?<SceneCanvas parameters={p} loadScene={loadScene} resetVersion={reset} label="Сфера, контрольный куб и фон для прозрачности"/>:<div className="lab-viewport lab-preview" data-viewport-state="stopped"><div>WebGL не запущен.<p>Параметры и код доступны без GPU.</p></div></div>}
    <div className="lab-controls" role="group" aria-label="Параметры эксперимента">
    {controls.map(({element})=>element)}</div></div>
    <div className="academy-stat-grid"><div><strong>{channels(p.diffuse).map(n=>n.toFixed(2)).join(' / ')}</strong><span>Diffuse RGB</span></div><div><strong>{p.alpha.toFixed(2)}</strong><span>Alpha материала</span></div><div><strong>{p.shared?'1':'2'}</strong><span>Материалов у пары объектов</span></div></div>
    {mode==='diffuse'&&<div className="academy-experiment-detail">
      <h3>Числовая модель взаимодействия RGB</h3>
      <div className="academy-stat-grid">{diffuseChannels(p.diffuse,p.lightColor).map((value,i)=><div key={i}><strong>{(p.light?value:0).toFixed(3)}</strong><span>{['R','G','B'][i]}</span></div>)}</div>
      <p className="academy-note">Произведение каналов при единичных интенсивности и геометрическом коэффициенте; при отключённом свете вклад равен нулю. Не предсказывает итоговый цвет пикселя.</p>
    </div>}
    {mode==='specular'&&<div className="academy-experiment-detail">
      <h3>Модель концентрации блика</h3>
      <svg viewBox="0 0 300 150" role="img" aria-label="Профиль степени косинуса угла">
        <path d="M34 14V118H282" stroke="currentColor" fill="none"/>
        {[p.power,4].map((power,i)=><polyline key={i} data-specular-curve={i===0?'selected':'reference'} points={Array.from({length:91},(_,a)=>specularPlotPoint(a,power).join(',')).join(' ')} stroke={i===0?'#d99a43':'#6c9fae'} strokeWidth={i===0?3:1.5} strokeDasharray={i===0?undefined:'4 3'} fill="none"/> )}
        <g fill="currentColor" fontSize="11"><text x="11" y="22">1</text><text x="18" y="121">0</text><text x="32" y="136">0°</text><text x="150" y="136">45°</text><text x="265" y="136">90°</text></g>
      </svg><p className="academy-note">Пунктир: степень 4. Сплошная линия: {p.power}. {p.power===4?'Кривые совпадают. ':''}Это max(0, cos θ) в выбранной степени, математическая аналогия, не полный шейдер Babylon.js.</p>
    </div>}
    <div className="lab-code"><strong>TypeScript · настройки материала</strong><pre tabIndex={0} role="region" aria-label="Код настройки материала"><code>{code(p)}</code></pre><p>Фрагмент предполагает импорты и созданные scene, sphere, box, light и referenceMaterial. В лаборатории материал не пересоздаётся при изменении свойств.</p></div>
    <div className="lab-challenge"><h3>Контрольный эксперимент</h3><p>{experiments[mode].task}</p></div>
    <p className="academy-note">Emissive не освещает соседний объект и не создаёт ореол автоматически. Alpha — не симуляция стекла. Порядок прозрачных поверхностей может влиять на результат.</p>
  </section>;
}
