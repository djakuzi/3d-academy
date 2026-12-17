---
name: babylon-middle
description: Babylon.js middle — Архитектура, иерархии, физика и ресурсы. Использовать только для соответствующего уровня курса.
---

# babylon-middle

## Когда применять
Проектирование или проверка Middle: scene graph, matrices/quaternions, physics, PBR, asset lifecycle и frontend integration. Только courseId=babylon и levelId=middle. При общей задаче платформы не применять.

## Входы
Согласованный scope, courseId, levelId, задача, целевой outcome, prerequisites и доказательства. Прочитай корневой AGENTS.md, `courses/babylon/AGENTS.md`, curriculum/levels.json курса и `docs/courses/babylon/levels/middle.md`. Для API сверяй закреплённую version policy и подключай babylonjs-development.

## Порядок
1. Определи владельцев состояния и ресурсов, границы подсистем и ожидаемую последовательность загрузки/смены сцены.
2. Проверь матричную композицию, parent-child transforms, fixed timestep и допуски; сверяй совместимость physics plugin по закреплённым зависимостям.
3. Проверь отказ и отмену загрузки, повторную инициализацию и очистку; PBR изучай как прикладную модель, не вывод BRDF.
4. Выбери общий skill по действию: проектирование, авторство, практика, визуализация или независимая проверка. Не дублируй их алгоритмы.

5. Раскрывай причины порядка матричной композиции, иерархии, представлений вращения, ownership, асинхронных гонок, fixed step, skinning и прикладного PBR. Сопоставляй числовой прогноз и наблюдаемое поведение; не своди теорию к архитектурным шаблонам или настройкам API. Сверяй границы по `docs/courses/babylon/sections/advanced-roadmap.md`; достаточность объяснений — по `docs/education/lessons/rules/lesson-standard.md` и обязательному gate достаточности теории из стандарта оценки. Не компенсируй неполноту теории тестами, практикой или визуализацией.

## Результат и проверка
Контракты подсистем, числовые и lifecycle проверки, объяснение физики; критерии Industrial Simulation. Применяй `docs/education/assessment/rules/assessment-standard.md` и `docs/project/code/rules/verification.md`. Профиль или skill не изменяет доступность уровня и не разрешает реализацию вне текущего scope. Отмечай непроверенные критерии.
