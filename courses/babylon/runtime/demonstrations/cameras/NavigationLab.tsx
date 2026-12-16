import LabIdentity from '../../LabIdentity';
import { useState } from 'react';
import SceneCanvas from '../../SceneCanvas';
import type { NavigationParameters } from '../../scenes/cameras/navigationScene';
const loadScene=()=>import('../../scenes/cameras/navigationScene').then(m=>m.createNavigationScene);
type NavigationFocus='arcrotate'|'universal'|'controls';
const prompts:Record<NavigationFocus,{title:string;task:string}>={
 arcrotate:{title:'Орбита вокруг центра интереса',task:'Измените угол и радиус орбиты, проверьте пределы колеса и верните ракурс.'},
 universal:{title:'Свободное перемещение наблюдателя',task:'Сфокусируйте canvas, пройдите между ориентирами и верните исходную позицию. Сравните с орбитой.'},
 controls:{title:'Управление независимо от рендеринга',task:'Отключите управление, дождитесь остановки инерции и проверьте отсутствие реакции на ввод. Смените камеру и снова подключите управление.'},
};
export default function NavigationLab({focus='controls'}:{focus?:NavigationFocus}){
  const [p,setP]=useState<NavigationParameters>(()=>({kind:focus==='universal'?'free':'orbit',controls:true}));const [active,setActive]=useState(false);const [reset,setReset]=useState(0);
  return <section className="academy-lab" aria-label="Camera Navigation Lab" data-lab-kind="webgl"><LabIdentity kind="webgl" /><p className="academy-kicker">LAB / CAMERA NAVIGATION</p><h2>{prompts[focus].title}</h2>
    <p>ArcRotate: перетаскивание и колесо. Universal: сфокусируйте canvas, используйте стрелки и перетаскивание для обзора. Это учебная сцена без столкновений. При смене типа камеры прежние подписки отключаются.</p>
    <div className="lab-layout">{active?<SceneCanvas parameters={p} loadScene={loadScene} resetVersion={reset} label="Навигация среди ориентиров"/>:<div className="lab-viewport lab-preview" data-viewport-state="stopped"><div>WebGL не запущен.</div></div>}
    <div className="lab-controls" role="group" aria-label="Параметры эксперимента"><button className="button button--primary" onClick={()=>setActive(v=>!v)}>{active?'Остановить 3D':'Запустить 3D'}</button><div className="lab-tabs" role="group" aria-label="Тип камеры"><button aria-pressed={p.kind==='orbit'} onClick={()=>setP(v=>({...v,kind:'orbit'}))}>ArcRotate</button><button aria-pressed={p.kind==='free'} onClick={()=>setP(v=>({...v,kind:'free'}))}>Universal</button></div>
    <label><input type="checkbox" checked={p.controls} onChange={e=>setP(v=>({...v,controls:e.target.checked}))}/> Встроенное управление</label><button className="button button--secondary" onClick={()=>setReset(n=>n+1)}>Вернуть ракурс</button><button type="button" className="button button--secondary" onClick={()=>{setP({kind:focus==='universal'?'free':'orbit',controls:true});setReset(n=>n+1);}}>Сброс</button></div></div>
    <div className="lab-code"><pre tabIndex={0} role="region" aria-label="Код управления камерой"><code>{'orbit.detachControl();\nfree.detachControl();\nscene.activeCamera = '+(p.kind==='orbit'?'orbit':'free')+';\n'+(p.controls?'scene.activeCamera.attachControl(canvas, true);':'// Управление отключено.')}</code></pre></div>
    <p>Отключение ввода не останавливает рендеринг. {prompts[focus].task}</p>
  </section>;
}
