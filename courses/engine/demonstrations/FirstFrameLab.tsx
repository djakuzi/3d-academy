import { useEffect, useRef, useState } from 'react';
import { createFrameLoop } from '../runtime/first-frame/frameLoop.js';
import { createTriangleRenderer } from '../runtime/first-frame/triangle.js';
import styles from './lab.module.css';

type Mode = 'idle' | 'paused' | 'running' | 'lost' | 'error';

function release(resources: FrameResources | null) {
  resources?.loop.stop();
  resources?.renderer.dispose();
}

type FrameResources = {
  renderer: ReturnType<typeof createTriangleRenderer>;
  loop: ReturnType<typeof createFrameLoop>;
  count: number;
};

const messages: Record<Mode, string> = {
  idle: 'Ресурсы пока не созданы.',
  paused: 'Цикл приостановлен. Можно нарисовать один кадр.',
  running: 'Цикл работает.',
  lost: 'Контекст WebGL потерян. Ожидается восстановление.',
  error: 'Не удалось запустить лабораторию WebGL2.',
};

export default function FirstFrameLab() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const resources = useRef<FrameResources | null>(null);
  const [mode, setMode] = useState<Mode>('idle');
  const [count, setCount] = useState(0);
  const [error, setError] = useState('');
  const active = mode === 'paused' || mode === 'running';

  function dispose() {
    release(resources.current);
    resources.current = null;
    setCount(0);
    setError('');
    setMode('idle');
  }

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;

    function lost(event: Event) {
      event.preventDefault();
      release(resources.current);
      resources.current = null;
      setCount(0);
      setError('');
      setMode('lost');
    }

    function restored() {
      setMode('idle');
    }

    element.addEventListener('webglcontextlost', lost);
    element.addEventListener('webglcontextrestored', restored);
    return () => {
      element.removeEventListener('webglcontextlost', lost);
      element.removeEventListener('webglcontextrestored', restored);
      release(resources.current);
      resources.current = null;
    };
  }, []);

  function fail(cause: unknown) {
    release(resources.current);
    resources.current = null;
    setError(cause instanceof Error ? cause.message : '');
    setMode('error');
  }

  function create() {
    const element = canvas.current;
    if (!element || resources.current) return;
    try {
      const renderer = createTriangleRenderer(element);
      let lastReport = -Infinity;
      const loop = createFrameLoop({
        request: callback => window.requestAnimationFrame(callback),
        cancel: handle => window.cancelAnimationFrame(handle),
      }, timestamp => {
        const current = resources.current;
        if (!current) return;
        try {
          renderer.draw(Math.min(window.devicePixelRatio, 2));
          current.count++;
          if (timestamp - lastReport >= 250) {
            lastReport = timestamp;
            setCount(current.count);
          }
        } catch (cause) {
          fail(cause);
        }
      });
      resources.current = { renderer, loop, count: 0 };
      setCount(0);
      setError('');
      setMode('paused');
    } catch (cause) {
      fail(cause);
    }
  }

  function step() {
    const current = resources.current;
    if (!current || mode !== 'paused') return;
    try {
      current.renderer.draw(Math.min(window.devicePixelRatio, 2));
      setCount(++current.count);
    } catch (cause) {
      fail(cause);
    }
  }

  function toggle() {
    const current = resources.current;
    if (!current) return;
    if (mode === 'running') {
      current.loop.stop();
      setCount(current.count);
      setMode('paused');
    } else {
      current.loop.start();
      setMode('running');
    }
  }

  return <section className="academy-experiment" aria-label="Лаборатория жизненного цикла кадра" data-engine-lab="first-frame">
    <h2>Один запрос, один кадр</h2>
    <p>Создайте сцену, нарисуйте один кадр, затем запустите цикл. Предскажите, что станет со счётчиком на паузе и при освобождении ресурсов.</p>
    <div className="lab-layout">
      <div className="lab-viewport" data-viewport-state={active ? mode : 'stopped'}>
        <canvas ref={canvas} className={styles.surface} aria-label="Треугольник WebGL2" data-frame-active={active && count > 0} />
        {(!active || count === 0) && <p className="lab-overlay">{active ? 'Нарисуйте первый кадр.' : messages[mode]}</p>}
      </div>
      <div className="lab-controls" role="group" aria-label="Управление кадрами">
        <button type="button" className="button button--primary" disabled={mode === 'lost'} onClick={active ? dispose : create}>
          {active ? 'Освободить ресурсы' : 'Создать сцену'}
        </button>
        <button type="button" className="button button--secondary" disabled={mode !== 'paused'} onClick={step}>Нарисовать кадр</button>
        <button type="button" className="button button--secondary" disabled={!active} onClick={toggle}>
          {mode === 'running' ? 'Пауза' : 'Запустить цикл'}
        </button>
      </div>
    </div>
    <p role="status">{messages[mode]}{error && ' ' + error}</p>
    <p>Нарисовано кадров: <output aria-live="off">{count}</output>.</p>
  </section>;
}
