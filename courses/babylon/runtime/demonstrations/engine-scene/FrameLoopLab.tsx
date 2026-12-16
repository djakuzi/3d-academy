import LabIdentity from '../../LabIdentity';
import { useCallback, useRef, useState } from 'react';
import SceneCanvas from '../../SceneCanvas';

const loadScene = () => import('../../scenes/engine-scene/frameScene').then(m => m.createFrameScene);
export default function FrameLoopLab() {
  const [active, setActive] = useState(false);
  const [continuous, setContinuous] = useState(false);
  const [step, setStep] = useState(0);
  const [degreesPerFrame, setDegrees] = useState(10);
  const [count, setCount] = useState(0);
  const countRef = useRef(0);
  const lastPublish = useRef(0);
  const onFrame = useCallback(() => {
    countRef.current += 1;
    const now = performance.now();
    // Update the DOM at most four times a second in a continuous loop.
    if (!continuous || now - lastPublish.current >= 250) {
      lastPublish.current = now;
      setCount(countRef.current);
    }
  }, [continuous]);
  function startOrStop() {
    setActive(!active);
    setContinuous(false);
    countRef.current = 0;
    setCount(0);
    setStep(0);
  }
  return <section className="academy-lab" aria-label="Frame Controller" data-lab-kind="webgl"><LabIdentity kind="webgl" />
    <p className="academy-kicker">LAB / FRAME CONTROLLER</p>
    <h2>Один кадр за раз</h2>
    <p>Поверните куб на 10° за каждый фактически отрисованный кадр. Запустите сцену в ручном режиме, сделайте три шага, затем включите непрерывный цикл и остановите его.</p>
    <div className="lab-layout">
      {active ? <SceneCanvas parameters={{degreesPerFrame}} loadScene={loadScene} resetVersion={0} label="Куб с управляемым циклом кадров" continuous={continuous} retainFrame stepRequest={step} onFrame={onFrame} /> : <div className="lab-viewport lab-preview" data-viewport-state="stopped"><div>GPU не запущен.<p>Активируйте лабораторию.</p></div></div>}
      <div className="lab-controls" role="group" aria-label="Параметры эксперимента">
        <button className="button button--primary" onClick={startOrStop}>{active ? 'Освободить сцену' : 'Создать сцену'}</button>
        <button className="button button--secondary" disabled={!active || continuous} onClick={() => setStep(n => n+1)}>Следующий кадр</button>
        <button className="button button--secondary" disabled={!active} onClick={() => {setCount(countRef.current);setContinuous(v=>!v);}}>{continuous?'Пауза цикла':'Непрерывный цикл'}</button>
        <label className="lab-slider"><span>Угол за кадр <output>{degreesPerFrame}°</output></span><input type="range" min="0" max="30" step="5" aria-label="Угол за кадр" value={degreesPerFrame} onChange={e=>setDegrees(e.target.valueAsNumber)}/></label>
        <p role="status">Выполнено вызовов scene.render(): <strong>{count}</strong></p>
        <p>В непрерывном режиме счётчик обновляется периодически. Шаги выполняются только для видимой сцены; быстрые запросы могут объединиться.</p>
      </div>
    </div>
    <div className="lab-code"><strong>Концептуальный код цикла</strong><pre tabIndex={0} role="region" aria-label="Код цикла кадров"><code>{'const render = () => scene.render();\nscene.onBeforeRenderObservable.add(() => {\n  mesh.rotation.y += '+degreesPerFrame+' * Math.PI / 180;\n});\n'+(continuous?'engine.runRenderLoop(render);':'engine.stopRenderLoop(render);\n// Один шаг: запланировать один кадр.')}</code></pre></div>
    <p className="academy-note">Угол намеренно зависит от количества кадров, чтобы показать механизм. Это не корректная анимация реального времени; delta time изучается на Junior. Счётчик вызовов не измеряет время GPU. В этой лаборатории последний кадр сохраняется в буфере, а первый шаг ждёт готовности сцены. Изменение размера буфера или потеря WebGL-контекста может очистить изображение. После восстановления выполните следующий шаг; автоматически добавлять учебный кадр лаборатория не будет.</p>
  </section>;
}
