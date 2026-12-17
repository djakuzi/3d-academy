---
slug: /project/curriculum/advanced-roadmap
---

# Дорожная карта после Beginner

Junior–Boss остаются planned. Не публиковать фиктивные уроки; полные критерии находятся в профилях компетенций. [Профиль Beginner](../levels/beginner.md) описывает целевой результат доступного уровня.

## Вертикальные траектории компетенций

Таблица задаёт границы содержания, а не реестр будущих уроков. Каждый уровень добавляет новый механизм и самостоятельное действие; предыдущие знания используются как prerequisites. Объяснять необходимую теорию до применения. Понятие следующего уровня допустимо кратко объяснить раньше, если оно необходимо для понимания текущего примера, но не переносить продвинутую реализацию. Сохранять глубину Beginner, не требуя уже освоенного 3D. Полные критерии — в профилях уровней.

| Область | Beginner | Junior | Middle | Senior | Expert | Boss |
| --- | --- | --- | --- | --- | --- | --- |
| Математика и координаты | Оси, знаки, handedness, вектор, длина, угол; локальный смысл операций в примере | Нормализация, dot/cross, интерполяция, геометрия луча | Матричная композиция, quaternion, пространства и иерархия | Model/view/projection, clip/NDC, интерполяция атрибутов | Числовые границы, точность и стоимость пространственных вычислений | Представления данных и преобразования в собственном GPU pipeline |
| Геометрия | Позиции, индексы, winding, нормали, примитивы и детализация | UV, picking и импорт геометрии | Иерархии импортированных объектов, skinning, morph | Вершинные атрибуты, преобразование нормалей и процедурные эффекты | LOD, culling, spatial structures, компрессия | GPU buffers, форматы вершин, собственный draw path |
| Трансформации и состояние | Position, rotation, scaling, pivot, наблюдаемое local/world | Движение во времени, drag, keyframes, easing | Parent-child, матрицы, физическое состояние и fixed step | Преобразования в шейдере, деформация и порядок проходов | Стоимость обновлений, видимость и инстансы | Представление и обновление графа сцены в движке |
| Камеры | Положение, target, FOV, проекция, clipping, встроенный ввод | Пользовательское управление, луч выбора и интерактивный ракурс | Интеграция камеры с состоянием и пространственными подсистемами | Матрицы view/projection, depth, камеры проходов | Стоимость видимости, LOD и culling относительно камеры | Реализация преобразований, viewport и проходов собственного renderer |
| Освещение и материалы | Направление, нормаль, вклад света, StandardMaterial, alpha и wireframe | Изменение свойств в интерактивном сценарии, текстуры и sampling | PBR/IBL/HDR, интерпретация параметров и окружения | Lambert/Phong/BRDF, shadow maps, shader и цвет | Стоимость света, материалов, проходов и overdraw | Архитектуры forward/deferred/clustered, собственные проходы и данные света |
| Рендеринг и GPU | Сцена → кадр, CPU/GPU, движок/API, базовое понятие rasterization | Связь ввода, обновления, времени и кадра | Разделение состояния симуляции и рендера | Конвейер вершина → фрагмент, GLSL, depth/stencil, multipass | CPU/GPU workload, бюджеты и профилирование | WebGL/WebGPU, WGSL, команды, layouts, pipelines и compute |
| Lifecycle, архитектура и производительность | Создание, render loop, resize, dispose, диагностика | Подписки, состояние ввода, ошибки загрузки и повторный запуск | Контракты подсистем, асинхронная загрузка, отмена и владельцы ресурсов | Владение targets и эффектами, порядок проходов | Измерения, память, streaming, adaptive quality | Внутренние владельцы GPU-ресурсов, frame graph и синхронизация |

Граница тени: Beginner объясняет, почему освещение и отбрасываемая тень не одно и то же; не обязан настраивать shadow maps. Junior может использовать ранее объяснённые свойства света в интерактивном сценарии; самостоятельное создание и диагностика теней как механизма рендеринга остаётся Senior. Граница векторной алгебры: Beginner объясняет уже используемые операции на конкретных примерах (включая normalize, dot/cross, если они нужны), Junior изучает их как самостоятельные инструменты.

При проектировании следующего уровня проверить фактическую доступность необходимых знаний в предыдущем: если обнаружен существенный пробел, исправить канонический prerequisite, а не создавать повторяющийся урок. Не повышать статус planned и не добавлять учебные страницы при одном лишь согласовании профиля.

## Junior
[Профиль компетенций](../levels/junior.md).

Вход: самостоятельная сцена, векторы, камеры, жизненный цикл. Модули: pointer/keyboard/touch, observables и подписки, delta time, нормализация и dot/cross product, интерполяция, picking/raycasting, drag/gizmos, keyframe/easing/AnimationGroup, UV и текстуры (sampling/wrapping/filtering), glTF/GLB, Babylon GUI и HTML overlay, пространственный звук. Итог: конфигуратор с выбором, анимацией и заменой материалов. Проверка: работает без зависимости движения от частоты кадров; подписки освобождаются.

## Middle
[Профиль компетенций](../levels/middle.md).

Вход: Junior и интерактивная система. Модули: архитектура и состояние, scene graph и parent-child, матрицы и кватернионы, world/local transforms, asset containers и асинхронная загрузка, Physics V2/Havok, collision/trigger, fixed timestep, skeleton/skinning/blending/morph, PBR и IBL/HDR, frontend lifecycle integration, тестирование и смена сцен. Итог: промышленная симуляция. Проверка: компоненты независимы, ресурсы освобождаются, физическое поведение объяснимо.

## Senior
[Профиль компетенций](../levels/senior.md).

Вход: матрицы, материалы, UV, нормали, архитектура. Модули: vertex attributes, model/view/projection/clip/NDC, rasterization, depth/stencil, GLSL, vertex/fragment shaders, ShaderMaterial и Node Material, Lambert/Phong/BRDF, shadow maps, render targets, multipass, reflections, postprocessing, linear/sRGB/tone mapping, procedural noise, particles, blending. Итог: система собственных эффектов. Проверка: объяснение стадий формирования пикселя и реализация эффекта без копирования.

## Expert
[Профиль компетенций](../levels/expert.md).

Вход: конвейер, графические данные, управление ресурсами. Модули: frame budget, CPU/GPU profiling, draw calls, batching, instancing/thin instances, LOD, culling, spatial structures, geometry compression, mipmaps/KTX2, RAM/GPU memory, shader cost/overdraw, streaming, мобильные GPU, adaptive quality, воспроизводимые benchmarks. Итог: большая сцена с измерениями до/после. Проверка: гипотезы подтверждены метриками при зафиксированных условиях.

## Boss
[Профиль компетенций](../levels/boss.md).

Вход: все предыдущие компетенции. Модули: Babylon.js source, Engine/Scene internals, WebGL buffers/programs/framebuffers, WebGPU device/queue/encoder, WGSL, GPU buffers, bind groups/layouts, pipeline state, render passes, frame graph, compute shaders, forward/deferred/clustered rendering, indirect draws/GPU culling, основы ray/path tracing, расширение движка. Итог: мини-рендерер на WebGPU и сравнение с Babylon.js. Проверка: объяснение GPU-команд, ресурсов, ограничений и архитектурных компромиссов.
