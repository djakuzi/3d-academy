import { useCourseContext } from '../../integrations/useCourseContext';
import { labels, milestones, type Milestone } from '../../core/progress';
import { useProgress } from '../../features/progress/useProgress';
import LessonNavigation from '../../features/navigation/LessonNavigation';

export default function LessonProgress({ id }: { id: string }) {
  const course=useCourseContext();
  const { progress, loaded, storageAvailable, update } = useProgress(course.id);
  if (course.catalog.byId.get(id)?.status !== 'ready') return <LessonNavigation id={id} />;
  return (
    <>
    <section className="academy-progress-control" aria-label="Прогресс урока">
      <h2>Зафиксировать результат</h2>
      <p>Оценивайте фактический результат, а не только чтение страницы. Это самооценка, не сертификат.</p>
      <ol className="academy-milestone-track" aria-label="Этапы самостоятельной работы">
        {milestones.map((milestone,index) => {
          const selected = loaded && progress[id] === milestone;
          return <li key={milestone} aria-current={selected ? 'step' : undefined}><span aria-hidden="true">{String(index+1).padStart(2,'0')}</span>{labels[milestone]}</li>;
        })}
      </ol>
      <label htmlFor={'progress-' + id}>Ваш результат</label>
      <select id={'progress-' + id} disabled={!loaded} value={progress[id] ?? ''} onChange={(event) => {
        const value = event.currentTarget.value;
        update(id, value ? value as Milestone : null);
      }}>
        <option value="">Не начат</option>
        {milestones.map((milestone) => <option key={milestone} value={milestone}>{labels[milestone]}</option>)}
      </select>
      {!storageAvailable && <p role="status">Хранилище недоступно; изменения остаются в памяти этой вкладки до полной перезагрузки. Сохраните результаты самостоятельно.</p>}
    </section>
    <LessonNavigation id={id} />
    </>
  );
}
