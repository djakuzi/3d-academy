import { useState } from 'react';
import { childPosition, parentPosition } from '../laboratories/hierarchy/model.js';
import styles from './lab.module.css';

const decimal = new Intl.NumberFormat('ru', { maximumFractionDigits: 2 });

export default function HierarchyLab() {
  const [angle, setAngle] = useState(0);
  const [offset, setOffset] = useState(2);
  const [x, , z] = childPosition(angle, offset);

  return <section className="academy-experiment" aria-label="Лаборатория графа сцены" data-engine-lab="hierarchy">
    <h2>Как поворот родителя меняет мировую позицию?</h2>
    <p>Родитель находится в точке (2; 0; 0). Предскажите мировую позицию ребёнка при повороте родителя на 90° и смещении ребёнка на 2 вдоль локальной X. Проверьте ответ на виде сверху.</p>
    <div className="lab-layout">
      <svg className={styles.diagram} viewBox="-2.5 -4 9 8" role="img" aria-label="Вид сверху. Ось X направлена вправо, ось Z вниз.">
        <path className={styles.axis} strokeWidth=".06" d="M -2 0 H 6 M 0 -3.5 V 3.5" />
        <line className={styles.axis} strokeWidth=".08" x1={parentPosition[0]} y1={parentPosition[2]} x2={x} y2={z} />
        <circle className={styles.parent} cx={parentPosition[0]} cy={parentPosition[2]} r=".19" />
        <rect className={styles.child} x={x - 0.12} y={z - 0.12} width=".24" height=".24" />
        <g className={styles.label} fontSize=".48">
          <text x="5.6" y="-.25">+X</text><text x=".2" y="3.3">+Z</text>
        </g>
      </svg>
      <div className="lab-controls" role="group" aria-label="Преобразования">
        <label className="lab-slider"><span>Поворот родителя <output>{angle}°</output></span>
          <input type="range" min={-180} max={180} step={15} value={angle} onChange={event => setAngle(event.target.valueAsNumber)} />
        </label>
        <label className="lab-slider"><span>Смещение ребёнка по локальной X <output>{decimal.format(offset)}</output></span>
          <input type="range" min={0} max={3} step={0.5} value={offset} onChange={event => setOffset(event.target.valueAsNumber)} />
        </label>
        <button type="button" className="button button--secondary" onClick={() => { setAngle(0); setOffset(2); }}>Сбросить</button>
      </div>
    </div>
    <p role="status">Локальная позиция ({decimal.format(offset)}; 0; 0). Мировая позиция ({decimal.format(x)}; 0; {decimal.format(z)}).</p>
    <p className="academy-note">Круг — родитель, квадрат — ребёнок. Отрезок показывает смещение ребёнка в мировых координатах.</p>
  </section>;
}
