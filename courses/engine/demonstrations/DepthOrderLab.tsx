import { useEffect, useRef, useState } from 'react';
import { orthographic, translation } from '../runtime/math/mat4.js';
import { createMeshRenderer, type RenderMesh } from '../runtime/render/meshRenderer.js';
import styles from './lab.module.css';

const triangle = {
  positions: new Float32Array([-0.7, -0.6, 0, 0.7, -0.6, 0, 0, 0.7, 0]),
  indices: new Uint16Array([0, 1, 2]),
};
const near: RenderMesh = { geometry: triangle, color: [0.87, 0.28, 0.18] };
const far: RenderMesh = { geometry: triangle, color: [0.18, 0.47, 0.98] };
const nearEntry = { content: near, world: translation([0, 0, -2]) };
const farEntry = { content: far, world: translation([0, 0, -4]) };
const initial = { depthTest: true, nearFirst: true };
const projection = (aspect: number) => orthographic(2, aspect, 1, 8);

function render(renderer: ReturnType<typeof createMeshRenderer>, settings: typeof initial) {
  const entries = settings.nearFirst ? [nearEntry, farEntry] : [farEntry, nearEntry];
  renderer.draw(entries, projection, Math.min(window.devicePixelRatio, 2), settings.depthTest);
  const rgba = renderer.readCenterPixel();
  if (!rgba) return null;
  const [red = 0, , blue = 0] = rgba;
  const visible = Math.max(red, blue) < 32 ? 'фон' : red > blue ? 'ближний треугольник' : 'дальний треугольник';
  return `${visible}, RGBA (${Array.from(rgba).join(', ')}).`;
}

export default function DepthOrderLab() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<ReturnType<typeof createMeshRenderer> | null>(null);
  const settings = useRef(initial);
  const [parameters, setParameters] = useState(initial);
  const [mode, setMode] = useState<'idle' | 'active' | 'lost'>('idle');
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState('');

  function dispose() {
    renderer.current?.dispose();
    renderer.current = null;
  }

  function draw() {
    if (!renderer.current) return;
    try {
      setResult(render(renderer.current, settings.current));
    } catch (cause) {
      dispose();
      setMode('idle');
      setResult(null);
      setError(cause instanceof Error ? cause.message : 'Не удалось нарисовать кадр.');
    }
  }

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    function lost(event: Event) {
      event.preventDefault();
      dispose();
      setResult(null);
      setMode('lost');
    }
    function restored() {
      setMode('idle');
    }
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    element.addEventListener('webglcontextlost', lost);
    element.addEventListener('webglcontextrestored', restored);
    return () => {
      observer.disconnect();
      element.removeEventListener('webglcontextlost', lost);
      element.removeEventListener('webglcontextrestored', restored);
      dispose();
    };
  }, []);

  function update(next: typeof initial) {
    settings.current = next;
    setParameters(next);
    draw();
  }

  function startOrStop() {
    if (renderer.current) {
      dispose();
      setResult(null);
      setMode('idle');
      return;
    }
    if (!canvas.current) return;
    try {
      renderer.current = createMeshRenderer(canvas.current);
      setError('');
      setMode('active');
      draw();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'WebGL2 недоступен.');
    }
  }

  const prompt = mode === 'lost' ? 'Ожидается восстановление контекста WebGL.' : error || 'Запустите сцену для измерения пикселя.';
  return <section className="academy-experiment" aria-label="Лаборатория проверки глубины" data-engine-lab="depth-order">
    <h2>Какой треугольник закрасит центр?</h2>
    <p>Оранжевый треугольник находится на z = −2, синий — на z = −4. До запуска предскажите результат для обоих порядков с включённым и выключенным тестом глубины.</p>
    <div className="lab-layout">
      <div className="lab-viewport">
        <canvas ref={canvas} className={styles.surface} aria-label="Два перекрывающихся треугольника" data-frame-active={result !== null} />
        {!result && <p className="lab-overlay">{prompt}</p>}
      </div>
      <div className="lab-controls" role="group" aria-label="Порядок отрисовки и проверка глубины">
        <label>Порядок отрисовки<select value={parameters.nearFirst ? 'near' : 'far'} onChange={event => update({ ...parameters, nearFirst: event.target.value === 'near' })}>
          <option value="near">Ближний первым</option><option value="far">Дальний первым</option>
        </select></label>
        <label className={styles.check}><input type="checkbox" checked={parameters.depthTest} onChange={event => update({ ...parameters, depthTest: event.target.checked })} /> Тест глубины</label>
        <button type="button" className="button button--primary" disabled={mode === 'lost'} onClick={startOrStop}>{mode === 'active' ? 'Освободить ресурсы' : 'Запустить сцену'}</button>
        <button type="button" className="button button--secondary" onClick={() => update(initial)}>Сбросить параметры</button>
      </div>
    </div>
    <p role="status">{result ? 'Центральный пиксель: ' + result : prompt}</p>
  </section>;
}
