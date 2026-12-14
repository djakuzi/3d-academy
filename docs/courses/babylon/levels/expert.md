---
slug: /courses/babylon/levels/expert
---

# Профиль Expert

Проектный профиль компетенций Babylon.js, не учебный урок и не свидетельство приёмки. Доступность определяется каноническим levels.json. Уровень planned; темы и лаборатории ниже — требования к будущей реализации, не готовые материалы.

## Вход

Senior: конвейер, shader effects, графические данные, проходы и управление ресурсами.

## Результаты обучения

- Разделить CPU/GPU bottlenecks и frame budget; построить воспроизводимый benchmark с baseline и метриками.
- Сравнить batching, instancing/thin instances, LOD, culling и пространственные структуры по измерениям и корректности.
- Управлять geometry compression, mipmaps/KTX2, streaming, RAM/GPU memory, shader cost и overdraw.
- Спроектировать adaptive quality и ограничения для целевых устройств; объяснить trade-offs визуального качества, памяти и времени кадра.

## Тематические области

CPU/GPU profiling; draw calls; batching/instancing; LOD/culling; spatial structures; compression; mipmaps/KTX2; memory; shader cost/overdraw; streaming; mobile GPU; adaptive quality; benchmarks.

## Границы глубины

Не выдавать оптимизацию по одному FPS за доказательство. Не реализовывать собственные GPU API, frame graph или compute-based pipeline вместо использования существующего движка; это Boss.

## Лаборатории

Контролируемое сравнение draw calls и instancing; LOD/culling; texture/memory budget; overdraw и shader cost; streaming; адаптивное качество.

## Самостоятельная практика

Optimize, Compare, Debug, Reproduce, Build: измерить baseline, сформулировать гипотезу, изменить одну переменную, сравнить распределения и проверить регрессию.

## Итоговый проект

**Massive World**. Масштабная сцена с воспроизводимыми замерами до и после оптимизации. Эталон не заменяет самостоятельное решение.

## Критерии перехода

- Опубликованы условия измерений, hardware/renderer, workload, warmup, sample count и baseline; метрики до/после сопоставимы.
- Оптимизация подтверждена относительно заранее заявленного бюджета с сохранением согласованной корректности и качества.
- CPU/GPU/память различены; отсутствующие измерения и software renderer не выданы за аппаратные результаты.

Проверять применимые критерии по [стандарту практики](../../../education/practice/rules/practice-standard.md), [лабораторий](../../../education/laboratories/rules/laboratory-standard.md) и [независимой оценки](../../../education/assessment/rules/assessment-standard.md). Профиль не изменяет ready/planned, прогресс или version policy.
