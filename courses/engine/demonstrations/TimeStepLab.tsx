import { useState } from 'react';
import { compareSchedule } from '../laboratories/fixed-step/model.js';
import styles from './lab.module.css';

const decimal = new Intl.NumberFormat('ru', { maximumFractionDigits: 3 });

export default function TimeStepLab() {
  const [rate, setRate] = useState(60);
  const [stalled, setStalled] = useState(false);
  const result = compareSchedule(rate, stalled);

  return <section className="academy-experiment" aria-label="Лаборатория шага симуляции" data-engine-lab="time-step">
    <h2>Сколько времени обработала симуляция?</h2>
    <p>Дрон движется со скоростью 3 единицы в секунду. Предскажите его путь после паузы между кадрами в фиксированном и переменном режимах, затем включите паузу.</p>
    <div className="lab-layout">
      <dl className={styles.results} aria-live="polite">
        <dt>Фиксированный шаг, единиц пути</dt><dd><output>{decimal.format(result.fixedDistance)}</output></dd>
        <dt>Переменный шаг, единиц пути</dt><dd><output>{decimal.format(result.variableDistance)}</output></dd>
        <dt>Выполнено фиксированных шагов</dt><dd><output>{result.fixedUpdates}</output></dd>
        <dt>Отброшено времени, с</dt><dd><output>{decimal.format(result.discardedSeconds)}</output></dd>
      </dl>
      <div className="lab-controls" role="group" aria-label="Расписание кадров">
        <label>Кадров в секунду<select value={rate} onChange={event => setRate(Number(event.target.value))}>
          <option value={30}>30</option><option value={60}>60</option><option value={120}>120</option>
        </select></label>
        <label className={styles.check}><input type="checkbox" checked={stalled} onChange={event => setStalled(event.target.checked)} /> Пауза между 200 и 700 мс</label>
        <button type="button" className="button button--secondary" onClick={() => { setRate(60); setStalled(false); }}>Сбросить</button>
      </div>
    </div>
    <p className="academy-note">Эксперимент моделирует метки за одну секунду. Фиксированный режим обрабатывает до пяти шагов на кадр и отбрасывает лишние целые шаги. Переменный режим применяет весь интервал сразу.</p>
  </section>;
}
