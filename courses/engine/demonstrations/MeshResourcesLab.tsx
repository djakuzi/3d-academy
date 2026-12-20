import { useEffect, useRef, useState } from 'react';
import { orthographic, translation } from '../runtime/math/mat4.js';
import type { Geometry } from '../runtime/render/geometry.js';
import { createMeshRenderer, type RenderMesh } from '../runtime/render/meshRenderer.js';
import styles from './lab.module.css';

const triangle: Geometry = {
  positions: new Float32Array([-0.32, -0.5, 0, 0.32, -0.5, 0, 0, 0.5, 0]),
  indices: new Uint16Array([0, 1, 2]),
};
const copy: Geometry = { positions: triangle.positions.slice(), indices: triangle.indices.slice() };
const left: RenderMesh = { geometry: triangle, color: [0.2, 0.85, 0.66] };
const right: RenderMesh = { geometry: triangle, color: [0.4, 0.57, 0.98] };
const rightCopy: RenderMesh = { ...right, geometry: copy };
const leftWorld = translation([-0.48, 0, -2]);
const rightWorld = translation([0.48, 0, -2]);
const projection = (aspect: number) => orthographic(2, aspect, 1, 8);
const empty = { meshes: 0, buffers: 0, programs: 0 };

type Renderer = ReturnType<typeof createMeshRenderer>;

export default function MeshResourcesLab() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<Renderer | null>(null);
  const conditions = useRef({ shared: true, both: true });
  const [shared, setShared] = useState(true);
  const [both, setBoth] = useState(true);
  const [active, setActive] = useState(false);
  const [lost, setLost] = useState(false);
  const [error, setError] = useState('');
  const [counts, setCounts] = useState(empty);

  function release() {
    renderer.current?.dispose();
    renderer.current = null;
  }

  function stop() {
    release();
    setCounts(empty);
    setActive(false);
  }

  function fail(cause: unknown) {
    stop();
    setError(cause instanceof Error ? cause.message : 'Не удалось нарисовать сцену.');
  }

  function draw() {
    const current = renderer.current;
    if (!current) return;
    const entries = [{ content: left, world: leftWorld }];
    if (conditions.current.both) entries.push({ content: conditions.current.shared ? right : rightCopy, world: rightWorld });
    try {
      current.draw(entries, projection, Math.min(window.devicePixelRatio, 2));
      setCounts(current.resourceCounts());
    } catch (cause) {
      fail(cause);
    }
  }

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    function contextLost(event: Event) {
      event.preventDefault();
      stop();
      setLost(true);
    }
    function contextRestored() {
      setLost(false);
    }
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    element.addEventListener('webglcontextlost', contextLost);
    element.addEventListener('webglcontextrestored', contextRestored);
    return () => {
      observer.disconnect();
      element.removeEventListener('webglcontextlost', contextLost);
      element.removeEventListener('webglcontextrestored', contextRestored);
      release();
    };
  }, []);

  function toggle() {
    if (renderer.current) {
      stop();
      return;
    }
    if (!canvas.current) return;
    try {
      renderer.current = createMeshRenderer(canvas.current);
      conditions.current = { shared, both: true };
      setBoth(true);
      setError('');
      setActive(true);
      draw();
    } catch (cause) {
      fail(cause);
    }
  }

  function toggleObject() {
    conditions.current.both = !conditions.current.both;
    setBoth(conditions.current.both);
    draw();
  }

  return <section className="academy-experiment" aria-label="Лаборатория GPU-ресурсов" data-engine-lab="mesh-resources">
    <h2>Сколько буферов нужно двум объектам?</h2>
    <p>Предскажите число буферов для двух экземпляров одного меша и для двух копий геометрии. Уберите один объект, чтобы проверить, что происходит с кешем.</p>
    <div className="lab-layout">
      <div className="lab-viewport">
        <canvas ref={canvas} className={styles.surface} aria-label="Экземпляры геометрии" data-frame-active={active} />
        {!active && <p className="lab-overlay">{lost ? 'Ожидается восстановление WebGL.' : error || 'Выберите режим и запустите сцену.'}</p>}
      </div>
      <div className="lab-controls" role="group" aria-label="Управление GPU-ресурсами">
        <label>Геометрия<select value={shared ? 'shared' : 'copied'} disabled={active} onChange={event => setShared(event.target.value === 'shared')}>
          <option value="shared">Один общий меш</option><option value="copied">Две отдельные копии</option>
        </select></label>
        <button className="button button--primary" type="button" disabled={lost} onClick={toggle}>{active ? 'Освободить ресурсы' : 'Запустить сцену'}</button>
        <button className="button button--secondary" type="button" disabled={!active} onClick={toggleObject}>{both ? 'Убрать второй объект' : 'Вернуть второй объект'}</button>
      </div>
    </div>
    <p role="status">В кадре объектов: {active ? Number(both) + 1 : 0}. VAO: {counts.meshes}. Буферы: {counts.buffers}. Программы: {counts.programs}.</p>
    <p className="academy-note">Renderer хранит загруженные меши до освобождения сцены. Удаление объекта из кадра прекращает отрисовку, но оставляет его меш в кеше.</p>
  </section>;
}
