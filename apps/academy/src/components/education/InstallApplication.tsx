import {useAcademyPwa} from '../../theme/Root';
import styles from './InstallApplication.module.css';

export default function InstallApplication(){
  const pwa=useAcademyPwa();
  return <section className={`academy-pwa-panel ${styles.panel}`} aria-labelledby="academy-pwa-heading">
    <div><p className="academy-kicker">ПРИЛОЖЕНИЕ / OFFLINE</p><h2 id="academy-pwa-heading">Учитесь в приложении</h2>
      <p>Установите 3D Academy на компьютер или смартфон. Одно приложение для всех доступных курсов. Установка не загружает офлайн-пакет автоматически.</p>
      {pwa?.installed?<p role="status">Приложение установлено.</p>:pwa?.canInstall?<button className="button button--primary" type="button" onClick={()=>void pwa.install()}>Установить приложение</button>:<details className={`academy-pwa-instructions ${styles.instructions}`}><summary>Как установить приложение</summary>
        <dl className={`academy-pwa-methods ${styles.methods}`}>
          <div><dt>Chrome / Edge</dt><dd>Меню браузера → Установить приложение</dd></div>
          <div><dt>Safari на Mac</dt><dd>Файл → Добавить в Dock</dd></div>
          <div><dt>iPhone / iPad</dt><dd>Поделиться → На экран «Домой»</dd></div>
        </dl>
      </details>}
    </div>
    <div className={`academy-pwa-download ${styles.download}`}>
      <h3>Академия без интернета</h3>
      <p>Сохраните текущую версию платформы: доступные курсы, учебные ресурсы и встроенные лаборатории. Внешние ссылки требуют сети. Удаление офлайн-копии не сбрасывает учебный прогресс.</p>
      {pwa?.status?<><p role="status">{pwa.status.ready?'Офлайн-пакет сохранён.':'Размер загрузки: '+(pwa.status.bytes/1024/1024).toFixed(1)+' МБ (без сетевого сжатия).'}</p>
      <button type="button" className="button button--outline button--secondary" disabled={pwa.busy||(!pwa.online&&!pwa.status.ready)} onClick={pwa.status.ready?pwa.remove:pwa.download}>{pwa.status.ready?'Удалить офлайн-копию':'Скачать'}</button></>:<p>{pwa?.supported?'Подготовка офлайн-режима…':'Офлайн-загрузка доступна в поддерживаемом браузере на опубликованной версии.'}</p>}
      {pwa?.downloaded&&<progress value={pwa.downloaded.done} max={Math.max(1,pwa.downloaded.total)} aria-label="Загрузка офлайн-пакета"/>}
      {pwa?.progress&&<p role="status">{pwa.progress}</p>}
      {pwa?.error&&<p role="alert">{pwa.error}</p>}
    </div>
  </section>;
}
