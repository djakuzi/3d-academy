import { useState } from 'react';
import { initialProjection, projectSquare } from '../laboratories/projection/model.js';
import styles from './lab.module.css';

const decimal = new Intl.NumberFormat('ru', { maximumFractionDigits: 3 });

export default function ProjectionLab() {
  const [settings, setSettings] = useState(initialProjection);
  const { x, y, z, w } = projectSquare(settings);
  const width = 200 * settings.aspect;
  const isPerspective = settings.mode === 'perspective';

  return <section className="academy-experiment" aria-label="Лаборатория проекции камеры" data-engine-lab="projection">
    <h2>Как расстояние влияет на размер в кадре?</h2>
    <p>Предскажите, что станет с квадратом со стороной 1, если отодвинуть его с 4 до 8 единиц. Проверьте прогноз в обеих проекциях.</p>
    <div className="lab-layout">
      <svg className={styles.diagram} viewBox={`0 0 ${width} 200`} role="img" aria-label="Результат проекции квадрата в центре кадра">
        <path className={styles.axis} strokeWidth="1" d={`M 0 100 H ${width} M ${width / 2} 0 V 200`} />
        <rect className={styles.child} x={(1 - x) * width / 2} y={(1 - y) * 100} width={x * width} height={y * 200} />
      </svg>
      <div className="lab-controls" role="group" aria-label="Параметры камеры">
        <label>Проекция<select value={settings.mode} onChange={event => setSettings({ ...settings, mode: event.target.value === 'orthographic' ? 'orthographic' : 'perspective' })}>
          <option value="perspective">Перспективная</option><option value="orthographic">Ортографическая</option>
        </select></label>
        <label className="lab-slider"><span>Расстояние <output>{settings.depth}</output></span>
          <input type="range" min={2} max={9} value={settings.depth} onChange={event => setSettings({ ...settings, depth: event.target.valueAsNumber })} />
        </label>
        <label className="lab-slider"><span>Вертикальный FOV <output>{settings.degrees}°</output></span>
          <input type="range" min={45} max={110} step={5} value={settings.degrees} disabled={!isPerspective} onChange={event => setSettings({ ...settings, degrees: event.target.valueAsNumber })} />
        </label>
        <label>Пропорции кадра<select value={settings.aspect} onChange={event => setSettings({ ...settings, aspect: Number(event.target.value) })}>
          <option value={1}>1:1</option><option value={2}>2:1</option>
        </select></label>
        <button type="button" className="button button--secondary" onClick={() => setSettings(initialProjection)}>Сбросить</button>
      </div>
    </div>
    <p role="status">Верхняя правая вершина в NDC ({decimal.format(x)}; {decimal.format(y)}; {decimal.format(z)}). w = {decimal.format(w)}.</p>
    <p className="academy-note">Перспектива делит координаты на расстояние до камеры. Ортографическая область имеет высоту 4, независимо от расстояния.</p>
  </section>;
}
