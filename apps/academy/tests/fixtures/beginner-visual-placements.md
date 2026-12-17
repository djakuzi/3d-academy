# Beginner visual placement inventory

Canonical test data for visual-audit.cjs and visual-inventory.test.mjs. The original F01–F06 historical narrative remains in Git history. Placement IDs, lesson paths, source line references, implementation names and observation notes are preserved. Update placement rows with any curriculum visual changes; source line numbers are historical hints, not selectors.

| Placement ID | Module/lesson | Source line | Implementation | Observation contract |
| --- | --- | ---: | --- | --- |
| BEG-V001 | introduction/graphics | 34 | RasterLab | Два SVG, одна исходная геометрия, pixel-center coverage, сетка, outline on/off, минимальное/максимальное разрешение |
| BEG-V002 | introduction/babylon | 31 | Inline SVG | Отношения объектов, Engine/Scene/Mesh и направление связей |
| BEG-V003 | introduction/cpu-gpu | 51 | Inline SVG | Поток данных и команд, не смешивать CPU и GPU ответственность |
| BEG-V004 | introduction/frame | 22 | FrameExplorer | Четыре этапа одной формы, согласованность проекции и растеризации, шаги назад/вперёд |
| BEG-V005 | introduction/graphics-apis | 20 | Inline SVG | Уровни API и движка, корректные отношения |
| BEG-V006 | getting-started/first-scene | 68 | FirstSceneLab | Запуск, управление, соответствие коду, реальный кадр |
| BEG-V007 | getting-started/minimal-app | 22 | Inline SVG | Файлы и точка входа |
| BEG-V008 | getting-started/setup | 37 | Inline SVG | Инструменты и их ответственность |
| BEG-V009 | mathematics/space | 26 | VectorLab: point | Положение точки, базис, камера и координатная сетка |
| BEG-V010 | mathematics/axes | 43 | VectorLab: point | Метки осей, положительные/отрицательные направления, проекции |
| BEG-V011 | mathematics/handedness | 34 | HandednessLab | Одна физическая точка, смена базиса LH/RH, Z=0 и ненулевые знаки |
| BEG-V012 | mathematics/vector3 | 56 | VectorLab: point | Связь компонентов Vector3 с положением и кодом |
| BEG-V013 | mathematics/position-direction | 38 | VectorLab: difference | Точки A/B, направленный B−A, совпадение |
| BEG-V014 | mathematics/vector-add | 22 | VectorLab: sum | Направление смещения, A+B, нулевой вектор |
| BEG-V015 | mathematics/distance | 43 | VectorLab: distance | Длина AB, инвариант при общем переносе, нулевое расстояние |
| BEG-V016 | mathematics/angles | 43 | AngleLab | Знаки, направление дуги, 0/±90/±180/±360°, единичная окружность |
| BEG-V017 | engine-scene/engine | 20 | Inline SVG | Engine, canvas и ответственность |
| BEG-V018 | engine-scene/lifecycle | 20 | Inline SVG | Последовательность создания и освобождения |
| BEG-V019 | engine-scene/lifecycle | 49 | LifecycleLab | Переходы жизненного цикла |
| BEG-V020 | engine-scene/render-loop | 37 | FrameLoopLab | Ручной кадр, пауза, счётчик |
| BEG-V021 | engine-scene/resize | 32 | ResizeLab | CSS-размер и буфер, пропорции |
| BEG-V022 | geometry/mesh | 43 | GeometryExplorer | Mesh, геометрия и данные |
| BEG-V023 | geometry/meshbuilder | 39 | GeometryExplorer | Параметры создания и код |
| BEG-V024 | geometry/normals | 24 | GeometryExplorer | Вершинные нормали, направление и длина |
| BEG-V025 | geometry/primitives | 31 | GeometryExplorer | Примитивы и детализация |
| BEG-V026 | geometry/triangles | 22 | IndexLab | Порядок обхода, индексы, обратная ориентация |
| BEG-V027 | geometry/vertices | 22 | GeometryExplorer | Вершинные записи, индексы и счётчики |
| BEG-V028 | transformations/composition | 27 | CompositionLab | Порядок scale/rotate и вычисленные вершины |
| BEG-V029 | transformations/nonuniform | 30 | TransformLab | Неравномерный масштаб и оси |
| BEG-V030 | transformations/pivot | 32 | SpacePivotLab: pivot | Pivot, центр, траектория вращения |
| BEG-V031 | transformations/position | 38 | TransformLab | Перемещение по заданным осям |
| BEG-V032 | transformations/rotation | 35 | TransformLab | Ось и знак вращения |
| BEG-V033 | transformations/scaling | 33 | TransformLab | Масштаб и размер |
| BEG-V034 | transformations/spaces | 31 | SpacePivotLab: space | Локальный и мировой базисы |
| BEG-V035 | cameras/arcrotate | 38 | NavigationLab | Орбитальная камера и target |
| BEG-V036 | cameras/camera-controls | 40 | NavigationLab | Ввод, управление, reset |
| BEG-V037 | cameras/camera | 41 | CameraSimulator | Роль камеры, направление взгляда |
| BEG-V038 | cameras/clipping | 29 | CameraSimulator | Near/Far и фактическая видимость |
| BEG-V039 | cameras/fov | 37 | CameraSimulator | FOV, фиксированная глубина |
| BEG-V040 | cameras/orthographic | 39 | CameraSimulator | Ортографическая высота и размер объектов |
| BEG-V041 | cameras/perspective | 31 | Inline SVG | Согласованность H/2H, d/2d и угла |
| BEG-V042 | cameras/perspective | 50 | CameraSimulator | Отношение видимых размеров и глубина |
| BEG-V043 | cameras/target | 31 | CameraSimulator | Target и изменение направления взгляда |
| BEG-V044 | cameras/universal | 32 | NavigationLab | Свободная камера и движение |
| BEG-V045 | lighting/directional | 31 | LightStudio: directional | Параллельные направления |
| BEG-V046 | lighting/hemispheric | 32 | LightStudio: hemispheric | Верхняя и нижняя полусферы |
| BEG-V047 | lighting/light-color | 36 | LightStudio: directional | Цвет и интенсивность |
| BEG-V048 | lighting/light-combination | 35 | LightStudio: directional, combine=true | Вклад источников света |
| BEG-V049 | lighting/light | 37 | LightStudio: directional | Роль света в сцене |
| BEG-V050 | lighting/point | 33 | LightStudio: point | Положение и расстояние |
| BEG-V051 | lighting/spot | 33 | LightStudio: spot | Конус, направление и угловое затухание |
| BEG-V052 | materials/alpha | 23 | AlphaLab | Порядок смешивания, alpha=0/1 |
| BEG-V053 | materials/alpha | 36 | MaterialStudio: alpha | Прозрачность, перекрытие |
| BEG-V054 | materials/color | 38 | MaterialStudio: color | Компоненты цвета |
| BEG-V055 | materials/diffuse | 31 | MaterialStudio: diffuse | Диффузный вклад |
| BEG-V056 | materials/emissive | 35 | MaterialStudio: emissive | Самосвечение против освещения сцены |
| BEG-V057 | materials/material | 30 | MaterialStudio: material | Связь Mesh и Material |
| BEG-V058 | materials/specular | 31 | MaterialStudio: specular | Блик, камера и свет |
| BEG-V059 | materials/standard | 43 | MaterialStudio: standard | Параметры StandardMaterial |
| BEG-V060 | materials/wireframe | 29 | MaterialStudio: wireframe | Рёбра треугольников |
| BEG-V061 | debugging/basic-metrics | 43 | MetricsLab | Реальные счётчики, условия измерения |
| BEG-V062 | debugging/debug-transforms | 43 | BrokenScene | Диагностика transform |
| BEG-V063 | debugging/inspect-objects | 40 | BrokenScene: inspect=true | Свойства объекта и наблюдаемая сцена |
| BEG-V064 | debugging/inspector | 22 | Inline SVG | Порядок диагностики Inspector |
| BEG-V065 | debugging/invisible-scene | 20 | Inline SVG | Дерево причин невидимости |
| BEG-V066 | debugging/invisible-scene | 46 | BrokenScene | Неисправности, восстановление, наблюдаемые значения |
| BEG-V067 | practice/architecture-scene | 22 | RelayWorkshop: architecture | Границы ответственности сцены |
| BEG-V068 | practice/architecture-scene | 28 | Inline SVG | Зависимости и порядок сборки |
| BEG-V069 | practice/camera-light-practice | 22 | RelayWorkshop: presentation | Камера, свет, читаемость композиции |
| BEG-V070 | practice/geometry-composition | 35 | RelayWorkshop: composition | Примитивы, положение и композиция |
| BEG-V071 | practice/reproduce | 22 | RelayWorkshop: reproduce | Воспроизведение эталона и критерии |
| BEG-V072 | final-project/brief | 18 | OutpostLab | Эталон, композиция и day/night |
| BEG-V073 | final-project/build | 83 | OutpostLab | Соответствие этапам сборки и эталону |
| BEG-V074 | final-project/review | 35 | ProjectRubric | Понятность критериев, состояния и локальный черновик |
| BEG-V075 | geometry/normals | 55 | Inline SVG | Сечение XY при Z=1: общий угол, отдельные +X/+Y нормали, третья +Z вне плоскости |
