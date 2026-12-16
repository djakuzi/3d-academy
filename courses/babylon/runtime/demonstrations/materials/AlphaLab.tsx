import LabIdentity from '../../LabIdentity';
import {useState} from 'react';
import {composite,alphaSamples,layerRegions,type RGB} from '../../../laboratories/materials/materialModel';
export default function AlphaLab(){
 const [alpha,setAlpha]=useState(.5);const {orange:front,blue:back}=alphaSamples;const result=composite(front,back,alpha).map(Math.round);
 const [reverse,setReverse]=useState(false);const regions=layerRegions(alpha,reverse);const layered=regions.overlap.map(Math.round);
 const swatch=(rgb:RGB)=>'rgb('+rgb.map(Math.round).join(',')+')';
 const color='rgb('+result.join(',')+')';
 return <section className="academy-experiment" aria-label="Alpha Blend Lab" data-lab-kind="model"><LabIdentity kind="model" /><p className="academy-kicker">LAB / ALPHA BLEND</p><h2>Смешивание двух цветов</h2><svg viewBox="0 0 300 130" role="img" aria-label="Цвет переднего и заднего слоёв и результат"><rect x="10" y="12" width="82" height="82" rx="5" fill="rgb(240,110,60)"/><rect x="109" y="12" width="82" height="82" rx="5" fill="rgb(40,110,210)"/><rect x="208" y="12" width="82" height="82" rx="5" fill={color}/><g textAnchor="middle" fill="currentColor" fontSize="11"><text x="51" y="111">Передний</text><text x="150" y="111">Задний</text><text x="249" y="111">Результат</text></g></svg><div className="intro-controls"><label>Alpha: {alpha.toFixed(2)}<input aria-label="Alpha blend" type="range" min="0" max="1" step=".05" value={alpha} onChange={e=>setAlpha(e.target.valueAsNumber)}/></label></div><p role="status">RGB результата: {result.join(', ')}</p><pre tabIndex={0} role="region" aria-label="Формула смешивания двух цветов"><code>result = front * alpha + back * (1 - alpha)</code></pre><p>Учебная модель смешивания числовых каналов поверх непрозрачного фона. Не учитывает цветовое пространство, освещение, глубину, сортировку и другие режимы blending.</p><h3>Два прозрачных слоя</h3><p>Оба слоя имеют выбранный alpha, фон непрозрачный RGB(30, 30, 30). Поменяйте порядок и сравните результат. Округление происходит только после смешивания.</p><label className="academy-option"><input type="checkbox" checked={reverse} onChange={e=>setReverse(e.target.checked)}/> Синий слой спереди</label><svg viewBox="0 0 300 94" role="img" aria-label="Результат композиции двух слоёв"><rect x="10" y="10" width="82" height="60" rx="4" fill={reverse?'rgb(40,110,210)':'rgb(240,110,60)'}/><rect x="109" y="10" width="82" height="60" rx="4" fill={reverse?'rgb(240,110,60)':'rgb(40,110,210)'}/><rect x="208" y="10" width="82" height="60" rx="4" fill={'rgb('+layered.join(',')+')'}/><g textAnchor="middle" fontSize="11" fill="currentColor"><text x="51" y="85">Передний</text><text x="150" y="85">Средний</text><text x="249" y="85">Результат</text></g></svg><svg viewBox="0 0 300 154" role="img" aria-label="Перекрытие оранжевого и синего слоя над непрозрачным фоном">
 <rect x="10" y="10" width="280" height="116" rx="5" fill={swatch(regions.background)}/>
 <rect x="30" y="22" width="140" height="70" fill={swatch(regions.orangeOnly)}/>
 <rect x="130" y="46" width="100" height="70" fill={swatch(regions.blueOnly)}/>
 <rect x="130" y="46" width="40" height="46" fill={swatch(regions.overlap)}/>
 <rect x="30" y="22" width="140" height="70" fill="none" stroke="#f6ad82" strokeDasharray={reverse?'4 3':undefined}/>
 <rect x="130" y="46" width="100" height="70" fill="none" stroke="#8dbdff" strokeDasharray={reverse?undefined:'4 3'}/>
 <path d="M150 69 L260 16" stroke="#15232e" strokeWidth="3" fill="none"/>
 <path d="M150 69 L260 16" stroke="#fff" strokeWidth="1" fill="none"/>
 <circle cx="150" cy="69" r="4" fill="none" stroke="#15232e" strokeWidth="3"/>
 <circle cx="150" cy="69" r="4" fill="none" stroke="#fff" strokeWidth="1"/>
 <text x="284" y="16" fontSize="11" fill="#fff" stroke="#15232e" strokeWidth="3" paintOrder="stroke" textAnchor="end">RGB</text>
 <text x="150" y="144" fontSize="11" fill="currentColor" textAnchor="middle">{reverse?'Синий спереди':'Оранжевый спереди'}</text>
 </svg><p className="academy-note">Контуры обозначают границы слоёв даже при alpha = 0. Цвет каждого участка рассчитан численно; SVG не выполняет повторное смешивание.</p><div className="lab-actions"><button type="button" className="button button--secondary" onClick={()=>{setAlpha(.5);setReverse(false);}}>Сброс</button></div><p role="status">RGB двух слоёв: {layered.join(', ')}</p><pre tabIndex={0} role="region" aria-label="Формула смешивания двух прозрачных слоёв"><code>C = front * alpha + (middle * alpha + background * (1 - alpha)) * (1 - alpha)</code></pre></section>;
}
