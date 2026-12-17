---
name: babylon-expert
description: Babylon.js expert — Измерение и оптимизация крупных сцен. Использовать только для соответствующего уровня курса.
---

# babylon-expert

## Когда применять
Проектирование или проверка Expert: CPU/GPU bottlenecks, memory, frame budget, instancing, LOD, culling, streaming и adaptive quality. Только courseId=babylon и levelId=expert. При общей задаче платформы не применять.

## Входы
Согласованный scope, courseId, levelId, задача, целевой outcome, prerequisites и доказательства. Прочитай корневой AGENTS.md, `courses/babylon/AGENTS.md`, curriculum/levels.json курса и `docs/courses/babylon/levels/expert.md`. Для API сверяй закреплённую version policy и подключай babylonjs-development.

## Порядок
1. Определи workload, baseline, устройство/renderer, бюджет, warmup, sample count и критерий сохранения корректности.
2. Сформулируй гипотезу, измени контролируемый фактор, сравни сопоставимые распределения времени кадра и применимые CPU/GPU/memory metrics.
3. Объясни trade-offs качества, памяти и времени; не выдавай software renderer, отсутствующие метрики или один FPS за доказательство.
4. Выбери общий skill по действию: проектирование, авторство, практика, визуализация или независимая проверка. Не дублируй их алгоритмы.

5. До оптимизации объясняй причинную модель затрат, ограничения измерения и компромиссы каждой стратегии. Разбирай сопоставимые baseline, распределения, шум, bottleneck и регрессии; не учи списку рецептов без механизма и контрпримера. Сверяй границы по `docs/courses/babylon/sections/advanced-roadmap.md`; достаточность объяснений — по `docs/education/lessons/rules/lesson-standard.md` и обязательному gate достаточности теории из стандарта оценки. Не компенсируй неполноту теории тестами, практикой или визуализацией.

## Результат и проверка
Воспроизводимый benchmark до/после и регрессионная проверка; критерии Massive World. Применяй `docs/education/assessment/rules/assessment-standard.md` и `docs/project/code/rules/verification.md`. Профиль или skill не изменяет доступность уровня и не разрешает реализацию вне текущего scope. Отмечай непроверенные критерии.
