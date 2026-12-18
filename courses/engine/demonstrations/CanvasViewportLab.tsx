import { useState } from 'react';
import { drawingBufferSize } from '../runtime/render/drawingBuffer.js';
import styles from './lab.module.css';

const initialWidth = 320;
const initialHeight = 180;

export default function CanvasViewportLab() {
  const [width, setWidth] = useState(initialWidth);
  const [height, setHeight] = useState(initialHeight);
  const [ratio, setRatio] = useState(1);
  const [sync, setSync] = useState(true);
  const buffer = drawingBufferSize(width, height, ratio);
  const viewport = sync ? buffer : { width: initialWidth, height: initialHeight };
  const triangle = [
    [viewport.width / 2, buffer.height - viewport.height * 0.85],
    [viewport.width * 0.15, buffer.height - viewport.height * 0.2],
    [viewport.width * 0.85, buffer.height - viewport.height * 0.2],
  ];
  const widthLabel = `Ширина CSS: ${width} px`;
  const heightLabel = `Высота CSS: ${height} px`;

  return <section className="academy-experiment" aria-label="Лаборатория Canvas и viewport" data-engine-lab="canvas-viewport">
    <h2>Какой размер получает треугольник?</h2>
    <p>Предскажите положение треугольника при DPR 1,5, если viewport останется размером 320 × 180. Сравните с viewport, подогнанным под буфер.</p>
    <div className="lab-layout">
      <svg className={styles.diagram} viewBox={`0 0 ${buffer.width} ${buffer.height}`} role="img" aria-label="Схема буфера, viewport и треугольника">
        <rect className={styles.axis} x={0} y={buffer.height - viewport.height} width={viewport.width} height={viewport.height} fill="none" strokeWidth={4} strokeDasharray="9 6" />
        <polygon className={styles.child} points={triangle.map(point => point.join(',')).join(' ')} />
      </svg>
      <div className="lab-controls" role="group" aria-label="Размеры Canvas">
        <label className="lab-slider"><span>{widthLabel}</span><input type="range" min={320} max={640} step={16} value={width} onChange={event => setWidth(event.target.valueAsNumber)} /></label>
        <label className="lab-slider"><span>{heightLabel}</span><input type="range" min={180} max={360} step={12} value={height} onChange={event => setHeight(event.target.valueAsNumber)} /></label>
        <label>DPR<select value={ratio} onChange={event => setRatio(Number(event.target.value))}>
          <option value={1}>1</option><option value={1.5}>1,5</option><option value={2}>2</option>
        </select></label>
        <label className={styles.check}><input type="checkbox" checked={sync} onChange={event => setSync(event.target.checked)} /> Подогнать viewport под буфер</label>
        <button className="button button--secondary" type="button" onClick={() => { setWidth(initialWidth); setHeight(initialHeight); setRatio(1); setSync(true); }}>Сбросить</button>
      </div>
    </div>
    <p role="status">Буфер {buffer.width} × {buffer.height}. Viewport {viewport.width} × {viewport.height} пикселей буфера. Центр треугольника по X: {viewport.width / 2}.</p>
    <p className="academy-note">Рамка с пунктиром показывает viewport. WebGL отсчитывает его от нижнего левого угла. Изменение CSS и DPR меняет размер требуемого буфера, а старый viewport по-прежнему занимает прежнее число пикселей.</p>
  </section>;
}
