import LabIdentity from '../../LabIdentity';
import { useEffect, useRef, useState } from 'react';
import SceneCanvas from '../../SceneCanvas';
import { bounds, changeAxis, codeFor, defaults, initialField, matchesTarget, scaledDimensions, type TransformFocus, type VectorField } from '../../../laboratories/transform/parameters';

const loadScene = () => import('../../scenes/transform/scene').then((module) => module.createTransformScene);
const fields: { id: VectorField; label: string; unit: string }[] = [
  { id: 'position', label: 'Position', unit: ' ед.' },
  { id: 'rotation', label: 'Rotation', unit: '°' },
  { id: 'scale', label: 'Scaling', unit: '×' },
];
const axes = ['X', 'Y', 'Z'] as const;
const indices = [0, 1, 2] as const;

const lessonFocus:Record<TransformFocus,{title:string;task:string;result:string}>={
 combined:{title:'Переместите объект к контрольной точке',task:'Установите Position (2, 1, −1), Rotation (0°, 90°, 0°) и Scaling (1, 1, 1). Проверьте положение относительно сетки и направление маркера.',result:'Объясните, почему положение центра осталось прежним после вращения.'},
 position:{title:'Перемещение центра',task:'Оставьте углы нулевыми и масштаб единичным. Установите Position (2, 1, −1). Поверните камеру: числовая позиция не должна измениться.',result:'Объясните отличие координаты центра от нижней поверхности.'},
 rotation:{title:'Четверть оборота вокруг Y',task:'Сохраните Position (0, 0, 0) и Scaling (1, 1, 1). Задайте Rotation (0°, 90°, 0°). Проследите за маркером и центром.',result:'Объясните, почему ориентация изменилась, а центр остался на месте.'},
 scaling:{title:'Удвоение размеров',task:'Оставьте позицию и углы нулевыми. Выставьте Scaling (2, 2, 2). Сравните итоговые размеры с исходными, затем уменьшите масштаб до 0,5.',result:'Объясните, почему размер изменился, а исходная геометрия нет.'},
 nonuniform:{title:'Масштаб вдоль локальных осей',task:'Установите Scaling (2, 0,5, 1), затем Rotation (0°, 90°, 0°), сохраняя Position (0, 0, 0). Сравните удлинённую сторону с мировыми осями.',result:'Объясните, почему длинная сторона повернулась вместе с объектом.'},
};
export default function TransformLab({focus='combined'}:{focus?:TransformFocus}) {
  const [parameters, setParameters] = useState(defaults);
  const [active, setActive] = useState(false);
  const [resetVersion, setResetVersion] = useState(0);
  const [field, setField] = useState<VectorField>(()=>initialField(focus));
  const [copyFeedback, setCopyFeedback] = useState('');
  const [fullscreenFeedback, setFullscreenFeedback] = useState('');
  const copyAttempt=useRef(0);
  const root = useRef<HTMLElement>(null);
  const [isFullscreen,setIsFullscreen]=useState(false);
  useEffect(()=>{
    const sync=()=>setIsFullscreen(root.current!==null&&document.fullscreenElement===root.current);
    sync();
    document.addEventListener('fullscreenchange',sync);
    return ()=>document.removeEventListener('fullscreenchange',sync);
  },[]);
  const code = codeFor(parameters);
  useEffect(()=>{copyAttempt.current++;setCopyFeedback('');},[code]);
  const challengeSolved = matchesTarget(parameters,focus);
  const localSize=scaledDimensions(parameters.scale);
  const lesson=lessonFocus[focus];

  async function copy() {
    const attempt=++copyAttempt.current;
    try { await navigator.clipboard.writeText(code); if(attempt===copyAttempt.current)setCopyFeedback('Код скопирован.'); }
    catch { if(attempt===copyAttempt.current)setCopyFeedback('Копирование недоступно. Выделите текст кода вручную.'); }
  }
  async function fullscreen() {
    setFullscreenFeedback('');
    try {
      if (document.fullscreenElement === root.current) await document.exitFullscreen();
      else if (root.current?.requestFullscreen) await root.current.requestFullscreen();
      else setFullscreenFeedback('Полноэкранный режим недоступен.');
    } catch { setFullscreenFeedback('Не удалось изменить полноэкранный режим.'); }
  }

  return (
    <section ref={root} className="academy-lab" aria-label="Transform Studio" data-lab-kind="webgl"><LabIdentity kind="webgl" />
      <div className="lab-heading">
        <div><p className="academy-kicker">LAB 01 / TRANSFORM STUDIO</p><h2>Управление объектом</h2></div>
        <div className="lab-actions">
          <button type="button" className="button button--secondary" onClick={() => { setParameters(defaults()); setField(initialField(focus)); setResetVersion((n) => n + 1); copyAttempt.current++; setCopyFeedback(''); setFullscreenFeedback(''); }}>Сброс</button>
          <button type="button" className="button button--secondary" aria-pressed={isFullscreen} onClick={() => { void fullscreen(); }}>{isFullscreen?'Выйти из полноэкранного режима':'Полный экран'}</button>
          <button type="button" className="button button--primary" onClick={() => setActive((value) => !value)}>{active ? 'Остановить 3D' : 'Запустить 3D'}</button>
        </div>
      </div>
      <p role="status" className="lab-feedback">{fullscreenFeedback}</p>
      <p>Поворачивайте камеру мышью или касанием. Колесо меняет расстояние. Оранжевый маркер помогает видеть ориентацию объекта; сетка лежит в плоскости XZ, а золотая точка обозначает начало координат.</p>
      <div className="lab-layout">
        <div>
          {active ? <SceneCanvas parameters={parameters} loadScene={loadScene} resetVersion={resetVersion} label="Трёхмерная сцена с управляемым объектом" /> :
            <div className="lab-viewport lab-preview" data-viewport-state="stopped"><div><strong>3D-лаборатория</strong><p>Запустите сцену для визуального эксперимента. До запуска GPU не используется.</p></div></div>}
          <div className="lab-axis-legend" aria-label="Мировые оси"><span>X — красная</span><span>Y — зелёная</span><span>Z — синяя</span></div>
        </div>
        <div className="lab-controls" role="group" aria-label="Параметры эксперимента">
          <div className="lab-tabs" role="group" aria-label="Тип трансформации">
            {fields.map((item) => <button key={item.id} type="button" aria-pressed={field === item.id} onClick={() => setField(item.id)}>{item.label}</button>)}
          </div>
          {indices.map((axis) => <label key={axis} className="lab-slider">
            <span>{axes[axis]} <output>{parameters[field][axis]}{fields.find((item) => item.id === field)?.unit}</output></span>
            <input type="range" aria-label={field + ' ' + axes[axis]} {...bounds[field]} value={parameters[field][axis]} onChange={(event) => setParameters((previous) => changeAxis(previous, field, axis, event.target.valueAsNumber))} />
          </label>)}
          <label><input type="checkbox" checked={parameters.axes} onChange={(event) => setParameters((p) => ({ ...p, axes: event.target.checked }))} /> Мировые оси</label>
          <label><input type="checkbox" checked={parameters.wireframe} onChange={(event) => setParameters((p) => ({ ...p, wireframe: event.target.checked }))} /> Wireframe объекта</label>
          <p className="academy-note">Rotation задаётся в градусах в интерфейсе, но в радианах в Babylon.js. Масштаб 1 сохраняет исходные размеры.</p>
        </div>
      </div>
      <div className="academy-stat-grid">{localSize.map((size,i)=><div key={i}><strong>{Number(size.toFixed(3))}</strong><span>Размер по локальной {axes[i]}</span></div>)}</div>
      <p className="academy-note">Размеры вычисляются для основного прямоугольного Mesh без маркера. Это размеры вдоль его преобразованных локальных осей, а не мировые габариты после вращения.</p>
      <div className="lab-code">
        <div className="lab-heading"><strong>TypeScript · изменения параметров</strong><button type="button" className="button button--secondary" onClick={() => { void copy(); }}>Копировать</button></div>
        <p role="status" className="lab-feedback">{copyFeedback}</p>
        <pre tabIndex={0} role="region" aria-label="Код трансформации объекта"><code>{code}</code></pre>
        <p>Фрагмент использует уже созданные mesh, material и axes; это не полный файл приложения.</p>
      </div>
      <div className="lab-challenge">
        <p className="academy-kicker">CHALLENGE / PREDICT &amp; APPLY</p>
        <h3>{lesson.title}</h3>
        <p>Сначала предскажите результат. {lesson.task}</p>
        <p role="status">{challengeSolved ? 'Параметры совпали. '+lesson.result : 'Ожидается совпадение всех девяти компонентов.'}</p>
      </div>
    </section>
  );
}
