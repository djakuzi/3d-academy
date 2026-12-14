---
slug: /project/curriculum/advanced-roadmap
---

# Дорожная карта после Beginner

На первом релизе только план; не публиковать фиктивные уроки.

## Junior
Вход: самостоятельная сцена, векторы, камеры, жизненный цикл. Модули: pointer/keyboard/touch, observables и подписки, delta time, нормализация и dot/cross product, интерполяция, picking/raycasting, drag/gizmos, keyframe/easing/AnimationGroup, UV и текстуры (sampling/wrapping/filtering), glTF/GLB, Babylon GUI и HTML overlay, пространственный звук. Итог: конфигуратор с выбором, анимацией и заменой материалов. Проверка: работает без зависимости движения от частоты кадров; подписки освобождаются.

## Middle
Вход: Junior и интерактивная система. Модули: архитектура и состояние, scene graph и parent-child, матрицы и кватернионы, world/local transforms, asset containers и асинхронная загрузка, Physics V2/Havok, collision/trigger, fixed timestep, skeleton/skinning/blending/morph, PBR и IBL/HDR, frontend lifecycle integration, тестирование и смена сцен. Итог: промышленная симуляция. Проверка: компоненты независимы, ресурсы освобождаются, физическое поведение объяснимо.

## Senior
Вход: матрицы, материалы, UV, нормали, архитектура. Модули: vertex attributes, model/view/projection/clip/NDC, rasterization, depth/stencil, GLSL, vertex/fragment shaders, ShaderMaterial и Node Material, Lambert/Phong/BRDF, shadow maps, render targets, multipass, reflections, postprocessing, linear/sRGB/tone mapping, procedural noise, particles, blending. Итог: система собственных эффектов. Проверка: объяснение стадий формирования пикселя и реализация эффекта без копирования.

## Expert
Вход: конвейер, графические данные, управление ресурсами. Модули: frame budget, CPU/GPU profiling, draw calls, batching, instancing/thin instances, LOD, culling, spatial structures, geometry compression, mipmaps/KTX2, RAM/GPU memory, shader cost/overdraw, streaming, мобильные GPU, adaptive quality, воспроизводимые benchmarks. Итог: большая сцена с измерениями до/после. Проверка: гипотезы подтверждены метриками при зафиксированных условиях.

## Boss
Вход: все предыдущие компетенции. Модули: Babylon.js source, Engine/Scene internals, WebGL buffers/programs/framebuffers, WebGPU device/queue/encoder, WGSL, GPU buffers, bind groups/layouts, pipeline state, render passes, frame graph, compute shaders, forward/deferred/clustered rendering, indirect draws/GPU culling, основы ray/path tracing, расширение движка. Итог: мини-рендерер на WebGPU и сравнение с Babylon.js. Проверка: объяснение GPU-команд, ресурсов, ограничений и архитектурных компромиссов.
