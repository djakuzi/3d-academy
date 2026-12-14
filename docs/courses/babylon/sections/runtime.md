---
slug: /apps/documentation/runtime
sidebar_position: 3
---

# Runtime лабораторий

Канонические чистые модели находятся в `courses/babylon/laboratories/`; `npm run generate:labs` копирует их в src/generated/labs перед dev/build/test/typecheck. Babylon SceneCanvas и sceneContract принадлежат courses/babylon/runtime; общие чистые renderGate и cleanupScope — packages/laboratory-core. Academy получает проверенную build-проекцию в src/generated/babylon-runtime; прежние compatibility imports удалены. 12 scene factories принадлежат courses/babylon/runtime/scenes; генерируемая проекция использует те же модели и эталон First Scene. 24 React-компонента принадлежат courses/babylon/runtime/demonstrations; LabIdentity использует courses/babylon/learning-versions.json. Academy подключает генерируемую проекцию напрямую, не владеет реализацией лабораторий. Unit-тесты читают модели непосредственно из courses/babylon/laboratories.

/courses/babylon/labs/transform/ — общая лаборатория трансформаций. GPU инициализируется только по кнопке, через динамический импорт в клиентском effect. SceneCanvas управляет Engine, Scene, IntersectionObserver, ResizeObserver и visibilitychange. При остановке или размонтировании отключаются наблюдатели и render loop, освобождаются Scene и Engine. Сцена получает параметры через типизированный контракт; преобразование градусов и генерация фрагмента кода используют одну функцию. При WebGL-ошибке остаются доступны параметры и пример. Тесты pure functions не заменяют реальный браузерный тест и проверку WebGL.

## Ручной кадр

Frame Controller передаёт retainFrame в SceneCanvas: сохранение drawing buffer включено только для этой лаборатории, первый кадр ожидает scene.isReady(). Это компромисс для пошаговой демонстрации; постоянный цикл остальных лабораторий не использует этот режим. При изменении размера буфера может понадобиться следующий шаг. Проверка labs проверяет не только факт scene.render(), но и наличие цветных пикселей куба после остановки.

## Потеря контекста и освобождение ресурсов

Runtime использует onContextLostObservable / onContextRestoredObservable Babylon.js, а не запускает отрисовку сразу по нативному webglcontextrestored. При потере контекста остановлен цикл, удалён data-rendered и показан отдельный статус. Изменения параметров хранятся в React; на восстановлении применяется последнее состояние и отложенный reset. Непрерывный цикл возобновляется только при видимости. Ручной режим не добавляет кадр автоматически без запроса. При ошибке инициализации, resize, update или render выполняется cleanup; отдельные release-действия предпринимаются один раз и продолжаются при исключении. При изменении размера буфера старый маркер кадра сбрасывается.

[Документация Babylon.js: восстановление контекста](https://doc.babylonjs.com/features/featuresDeepDive/scene/optimize_your_scene/#handling-webgl-context-lost).

Browser lab audit повторно запускает все 15 GPU-сценариев в двух режимах, проверяет новый Canvas, новый отрисованный кадр и остановку. Для first-scene использует WEBGL_lose_context, ожидает статус потери и новый кадр после восстановления. Недоступность расширения считается явной ошибкой прогона, не успешным skip. Unit-тест cleanup проверяет порядок и продолжение release при исключении; это не доказывает отсутствие GPU-утечек. Результаты конкретного прогона и его SHA находятся в CI evidence; [история релизов](../../../project/workflow/release-history.md) отделена от настоящего контракта.


## Наблюдаемые ресурсные доказательства

В Browser QA до запуска GPU устанавливается `document.documentElement.dataset.labAudit = 'true'`. SceneCanvas в этом режиме публикует только сериализуемые события `academy:lab-audit`: ID одного effect, ready, loop-started/stopped, frame (первый после очистки буфера и каждый ручной), resized, context-lost/restored, released. Счётчики освобождения происходят из реальных `onDisposeObservable` Scene/Engine, а не из числа удалённых DOM-узлов; финальный снимок содержит `activeRenderLoops.length`, `engine.scenes.length`, порядок и ошибки cleanup. Нет ссылок на живые Babylon объекты, команд управления, сети или записи в storage; без opt-in события не публикуются и dispose observers аудита не добавляются. В обычной сессии не подсчитываются auditFrames. Это инструмент измерения, не доказательство отсутствия всех утечек GPU/heap.

Для всех 15 GPU-сценариев в desktop-dark/mobile-light тест требует два разных ID, 60 фактических release snapshots с 1 Scene/1 Engine, order Scene→Engine, loops0/scenes0 и без ошибок; после release проверяется отсутствие последующих событий при resize. Frame Controller отдельно выполняет три ручных кадра, проверяет паузу, непрерывный режим, паузу и отсутствие автоматического кадра при resize, затем явные шаги в новом и восстановленном буфере, и новый ID со счётчиком1 при restart. First Scene проверяет реальные context-lost/restored events без преждевременного освобождения Scene/Engine. Отчёт конкретного прогона должен подтверждать эти критерии; число событий не является доказательством отсутствия всех утечек.
