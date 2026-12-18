import { useEffect, useRef, useState } from 'react';
import { bindActions, type ActionSnapshot } from '../runtime/input/actions.js';
import styles from './lab.module.css';

const idle: ActionSnapshot = { x: 0, z: 0, sources: 0 };

export default function InputActionsLab() {
  const region = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLButtonElement>(null);
  const right = useRef<HTMLButtonElement>(null);
  const forward = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const [snapshot, setSnapshot] = useState(idle);

  useEffect(() => {
    if (!region.current || !left.current || !right.current || !forward.current || !back.current) return;
    return bindActions(region.current, {
      left: left.current, right: right.current, forward: forward.current, back: back.current,
    }, setSnapshot).dispose;
  }, []);

  return <section className="academy-experiment" aria-label="Лаборатория игровых действий" data-engine-lab="input-actions">
    <h2>Когда направление перестаёт действовать?</h2>
    <p>Удерживайте стрелку вправо и экранную кнопку «Вправо». Предскажите состояние после отпускания одного источника и после выхода фокуса из области управления.</p>
    <div ref={region} role="group" aria-label="Область игрового ввода" tabIndex={0} className={styles.game}>
      <div className={styles.gameControls} role="group" aria-label="Экранные направления">
        <button ref={left} className="button button--secondary" type="button">Влево</button>
        <button ref={right} className="button button--secondary" type="button">Вправо</button>
        <button ref={forward} className="button button--secondary" type="button">Вперёд</button>
        <button ref={back} className="button button--secondary" type="button">Назад</button>
      </div>
    </div>
    <p role="status">Горизонталь {snapshot.x}, глубина {snapshot.z}. Удерживается источников: {snapshot.sources}.</p>
    <button className="button button--secondary" type="button" onClick={event => event.currentTarget.focus()}>Перевести фокус за пределы управления</button>
    <p className="academy-note">Противоположные направления взаимно компенсируются. Отпускание клавиши не снимает направление, которое продолжает удерживать указатель. При выходе фокуса сбрасываются все источники.</p>
  </section>;
}
