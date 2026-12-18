import { useEffect, useRef, useState, type ReactNode } from 'react';
import { mountSignalBeacons } from '../examples/signal-beacons/mount.js';
import styles from './lab.module.css';

function SignalBeaconsScene() {
  const region = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const status = useRef<HTMLOutputElement>(null);
  const reset = useRef<HTMLButtonElement>(null);
  const left = useRef<HTMLButtonElement>(null);
  const right = useRef<HTMLButtonElement>(null);
  const forward = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!region.current || !canvas.current || !status.current || !reset.current ||
        !left.current || !right.current || !forward.current || !back.current) return;
    return mountSignalBeacons({
      region: region.current,
      canvas: canvas.current,
      status: status.current,
      reset: reset.current,
      buttons: { left: left.current, right: right.current, forward: forward.current, back: back.current },
    });
  }, []);

  return <div ref={region} role="group" aria-label="Управление дроном" tabIndex={0} className={styles.game}>
    <div className={`lab-viewport ${styles.gameViewport}`}>
      <canvas ref={canvas} className={styles.surface} aria-label="Поле с дроном и тремя сигнальными маяками" />
    </div>
    <output ref={status} role="status">Загрузка сцены…</output>
    <div className={styles.gameControls} role="group" aria-label="Направление движения">
      <button ref={left} type="button" className="button button--secondary" disabled>Влево</button>
      <button ref={right} type="button" className="button button--secondary" disabled>Вправо</button>
      <button ref={forward} type="button" className="button button--secondary" disabled>Вперёд</button>
      <button ref={back} type="button" className="button button--secondary" disabled>Назад</button>
      <button ref={reset} type="button" className="button button--secondary" disabled>Сбросить сцену</button>
    </div>
  </div>;
}

export default function SignalBeaconsPreview({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(false);

  return <details onToggle={event => { if (!event.currentTarget.open) setActive(false); }}>
    <summary>Эталон и проверка после самостоятельной попытки</summary>
    {children}
    <section className="academy-experiment" aria-label="Эталон проекта Сигнальные маяки" data-engine-reference="signal-beacons">
      <h2>Сигнальные маяки</h2>
      <p>Подведите дрон к каждому маяку. Для управления переведите фокус в область сцены и используйте стрелки, WASD или экранные кнопки.</p>
      <button type="button" className="button button--primary" onClick={() => setActive(current => !current)}>
        {active ? 'Остановить эталон' : 'Запустить эталон'}
      </button>
      {active && <SignalBeaconsScene />}
    </section>
  </details>;
}
