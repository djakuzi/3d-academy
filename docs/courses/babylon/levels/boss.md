---
slug: /courses/babylon/levels/boss
---

# Профиль Boss

Проектный профиль компетенций Babylon.js, не учебный урок и не свидетельство приёмки. Доступность определяется каноническим levels.json. Уровень planned; темы и лаборатории ниже — требования к будущей реализации, не готовые материалы.

## Вход

Компетенции предыдущих пяти уровней, включая профилирование и объяснение графического конвейера.

## Результаты обучения

- Проследить реализацию Engine/Scene в исходниках Babylon.js закреплённой версии и сопоставить её с низкоуровневым API.
- Реализовать WebGL buffers/programs/framebuffers и WebGPU device/queue/encoder, GPU buffers, bind groups/layouts, pipeline и render passes на минимальных примерах.
- Написать WGSL vertex/fragment и compute shader; спроектировать зависимости проходов/frame graph и управление ресурсами.
- Сравнить forward/deferred/clustered rendering, indirect draws/GPU culling и основы ray/path tracing; объяснить ограничения, расширение движка и компромиссы.

## Тематические области

Babylon.js internals; WebGL; WebGPU/WGSL; buffers; layouts; pipeline; render passes; frame graph; compute; forward/deferred/clustered; indirect/GPU culling; основы ray/path tracing; расширение движка.

## Границы глубины

Задача — понимание и минимальная реализация механизмов, а не производство полноценной альтернативы Babylon или регистрация отдельного курса Engine. Не заявлять поддержку API/устройства без проверки; ray/path tracing — основы, не обещание полного production renderer.

**Обязательная основа.** Использовать модели конвейера, ресурсов и измерений всех предыдущих уровней. Раскрыть соответствие абстракций Engine/Scene конкретным вызовам, жизненный цикл GPU-ресурсов, модель команд, bindings, layout, pipeline, зависимости проходов и синхронизацию в пределах выбранного API. Отделять WebGL state machine от WebGPU command model; выводить минимальные примеры от входных данных до кадра, проверять validation errors, поддержку устройства и ограничения. Сравнить архитектуры по их данным, проходам и измеряемым компромиссам. Выход — самостоятельный минимальный renderer и объяснение его устройства; не требовать полноценного production engine, не считать отдельный курс Engine реализованным.

Сверять межуровневые зависимости по [вертикальным траекториям](../sections/advanced-roadmap.md#вертикальные-траектории-компетенций) и достаточность объяснений по [стандарту урока](../../../education/lessons/rules/lesson-standard.md). Профиль задаёт целевую глубину, а не готовность уроков.

## Лаборатории

Минимальный GPU buffer и pipeline; bind group и layout; render/compute pass; граф зависимостей проходов; сравнение нескольких архитектур рендеринга.

## Самостоятельная практика

Implement, Debug, Compare, Optimize, Build: проследить вызов до GPU API, собрать минимальный renderer, объяснить ресурсы, порядок команд и измеримые ограничения.

## Итоговый проект

**Mini Graphics Engine**. Мини-рендерер на WebGPU и объяснение архитектурных компромиссов. Эталон не заменяет самостоятельное решение.

## Критерии перехода

- Работающий минимальный WebGPU renderer с явно описанными ресурсами, pipeline, render passes и освобождением ресурсов.
- Самостоятельный shader и compute-пример; проверяемые зависимости проходов, обработка ошибок и ограничения поддержки.
- Сравнение с Babylon.js по исходникам, архитектуре и воспроизводимому сценарию; аргументированный выбор подхода без заявления о production-полноте.

Проверять применимые критерии по [стандарту практики](../../../education/practice/rules/practice-standard.md), [лабораторий](../../../education/laboratories/rules/laboratory-standard.md) и [независимой оценки](../../../education/assessment/rules/assessment-standard.md). Профиль не изменяет ready/planned, прогресс или version policy.
