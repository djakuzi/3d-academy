import { useState } from 'react';
import { cross, dot, length, normalize, type Vec3 } from '../runtime/math/vec3.js';
import styles from './lab.module.css';

const initial = { ax: 3, az: 4, bx: 0, bz: 2, normalized: false };
const number = new Intl.NumberFormat('ru', { maximumFractionDigits: 2 });

function format(value: number) {
  return number.format(Math.abs(value) < 1e-9 ? 0 : value);
}

export default function VectorLab() {
  const [state, setState] = useState(initial);
  const source: Vec3 = [state.ax, 0, state.az];
  const a = state.normalized ? normalize(source) : source;
  const b: Vec3 = [state.bx, 0, state.bz];
  const projection = length(b) === 0 ? null : dot(a, normalize(b));
  const crossY = cross(a, b)[1];
  const controls = [
    { key: 'ax', title: 'A по X' }, { key: 'az', title: 'A по Z' },
    { key: 'bx', title: 'B по X' }, { key: 'bz', title: 'B по Z' },
  ] as const;

  return <section className="academy-experiment" aria-label="Лаборатория векторов" data-engine-lab="vectors">
    <h2>Длина, проекция и перпендикуляр</h2>
    <p>Предскажите, как изменятся длина A и проекция A на B, если нормализовать A. Затем переведите B в ноль и проверьте, определена ли проекция.</p>
    <div className="lab-layout">
      <svg className={styles.diagram} viewBox="-6 -6 12 12" role="img" aria-label="Векторы A и B в плоскости XZ, ось Z вверх">
        <path className={styles.axis} strokeWidth=".05" d="M -5.7 0 H 5.7 M 0 -5.7 V 5.7" />
        <line x1={0} y1={0} x2={b[0]} y2={-b[2]} stroke="currentColor" strokeDasharray=".33 .15" strokeWidth=".11" />
        <circle className={styles.parent} cx={b[0]} cy={-b[2]} r=".21" />
        <line x1={0} y1={0} x2={a[0]} y2={-a[2]} stroke="var(--academy-accent)" strokeWidth=".12" />
        <rect className={styles.child} x={a[0] - 0.15} y={-a[2] - 0.15} width=".3" height=".3" />
        <g className={styles.label} fontSize=".43">
          <text x="5.05" y="-.25">+X</text><text x=".16" y="-5.4">+Z</text>
        </g>
      </svg>
      <div className="lab-controls" role="group" aria-label="Компоненты векторов">
        {controls.map(({ key, title }) => <label key={key} className="lab-slider">
          <span>{title} <output>{state[key]}</output></span>
          <input type="range" min={-5} max={5} value={state[key]} onChange={event => setState({ ...state, [key]: event.target.valueAsNumber })} />
        </label>)}
        <label className={styles.check}><input type="checkbox" checked={state.normalized} onChange={event => setState({ ...state, normalized: event.target.checked })} /> Нормализовать A</label>
        <button className="button button--secondary" type="button" onClick={() => setState(initial)}>Сбросить</button>
      </div>
    </div>
    <p role="status">Длина A {format(length(a))}. Скалярная проекция A на B {projection === null ? 'не определена' : format(projection)}. Компонента Y произведения A × B {format(crossY)}.</p>
    <p className="academy-note">Квадрат — конец A, круг — конец B. Нулевой вектор A движок оставляет нулевым. Проекция требует направления B. Знак ненулевой компоненты Y показывает, куда направлен перпендикуляр.</p>
  </section>;
}
