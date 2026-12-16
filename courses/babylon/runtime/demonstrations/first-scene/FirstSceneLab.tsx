import LabIdentity from '../../LabIdentity';
import { useState } from 'react';
import SceneCanvas from '../../SceneCanvas';
import { defaults, firstSceneCode } from '../../../laboratories/first-scene/parameters';

const loadScene = () => import('../../scenes/first-scene/scene').then(m => m.createFirstScene);
export default function FirstSceneLab() {
  const [parameters,setParameters] = useState(defaults);
  const [active,setActive] = useState(false);
  const [reset,setReset] = useState(0);
  return <section className="academy-lab" aria-label="Scene Builder" data-lab-kind="webgl"><LabIdentity kind="webgl" />
    <div className="lab-heading"><div><p className="academy-kicker">LAB / SCENE BUILDER</p><h2>Разберите сцену на компоненты</h2></div>
      <div className="lab-actions"><button className="button button--primary" onClick={()=>setActive(a=>!a)}>{active?'Остановить 3D':'Запустить 3D'}</button>
      <button className="button button--secondary" onClick={()=>{setParameters(defaults());setReset(n=>n+1);}}>Сброс</button></div></div>
    <p>Перед каждым изменением предскажите результат. Попробуйте убрать Mesh, затем вернуть его и отключить свет. Сцена и камера при этом остаются существовать.</p>
    <div className="lab-layout">
      {active?<SceneCanvas parameters={parameters} loadScene={loadScene} resetVersion={reset} label="Первая сцена с кубом"/>:<div className="lab-viewport lab-preview" data-viewport-state="stopped"><div><strong>WebGL не запущен</strong><p>Нажмите «Запустить 3D».</p></div></div>}
      <div className="lab-controls" role="group" aria-label="Параметры эксперимента">
        <label><input type="checkbox" checked={parameters.mesh} onChange={e=>setParameters(p=>({...p,mesh:e.target.checked}))}/> Mesh включён</label>
        <label><input type="checkbox" checked={parameters.light} onChange={e=>setParameters(p=>({...p,light:e.target.checked}))}/> Light включён</label>
        <label className="lab-slider"><span>Размер куба <output>{parameters.size.toFixed(1)} ед.</output></span><input aria-label="Размер куба" type="range" min=".5" max="3" step=".1" value={parameters.size} onChange={e=>setParameters(p=>({...p,size:e.target.valueAsNumber}))}/></label>
        <label>Фон <select aria-label="Фон" value={parameters.background} onChange={e=>setParameters(p=>({...p,background:e.target.value==='day'?'day':'night'}))}><option value="night">Тёмный</option><option value="day">Светлый</option></select></label>
        <p role="status">Scene: {active?'запрошена':'остановлена'} · Mesh: {parameters.mesh?'включён':'отключён'} · Light: {parameters.light?'включён':'отключён'}</p>
      </div>
    </div>
    <div className="lab-code"><strong>Изменения уже созданной сцены</strong><pre tabIndex={0} role="region" aria-label="Код изменения сцены"><code>{firstSceneCode(parameters)}</code></pre>
      <p>Размер здесь изменяется через scaling относительно исходной геометрии 1,5. Сама геометрия не пересоздаётся. Камеру можно вращать указателем. Для сравнения размеров сохраняйте один ракурс; «Сброс» возвращает исходную камеру.</p></div>
    <div className="lab-challenge"><h3>Диагностика: объект пропал</h3><p>Сделайте фон светлым, выключите Mesh, верните его и включите Light. Установите размер 2.0. Объясните, почему одно лишь изменение фона не возвращает отключённый объект.</p>
      <p role="status">{parameters.mesh&&parameters.light&&Math.abs(parameters.size-2)<1e-8&&parameters.background==='day'?'Настройки совпали. Проверьте изображение и объясните результат.':'Ожидаются Mesh и Light, размер 2.0, светлый фон.'}</p></div>
  </section>;
}
