---
name: babylon-beginner
description: Babylon.js beginner — Базовая сцена и пространственное мышление. Использовать только для соответствующего уровня курса.
---

# babylon-beginner

## Когда применять
Проектирование или проверка Beginner: сцена, Vector3, примитивы, transforms, камеры, освещение, материалы и lifecycle. Только courseId=babylon и levelId=beginner. При общей задаче платформы не применять.

## Входы
Согласованный scope, courseId, levelId, задача, целевой outcome, prerequisites и доказательства. Прочитай корневой AGENTS.md, `courses/babylon/AGENTS.md`, curriculum/levels.json курса и `docs/courses/babylon/levels/beginner.md`. Для API сверяй закреплённую version policy и подключай babylonjs-development.

## Порядок
1. Сверь lessonId и модуль с действующим Beginner registry; выбери одну наблюдаемую компетенцию и необходимые предыдущие темы.
2. Проверь координаты, handedness, единицы, pivot, геометрию и результат на минимальной сцене; раздельно проверь render loop, resize и dispose.
3. Проверяй самостоятельную композицию и диагностику ошибки; не скрывай базовый механизм за архитектурой, шейдерами или готовой сценой.
4. Выбери общий skill по действию: проектирование, авторство, практика, визуализация или независимая проверка. Не дублируй их алгоритмы.

## Результат и проверка
Объяснённая сцена, числовые прогнозы, фактическое наблюдение и lifecycle evidence; критерии Lunar Outpost. Применяй `docs/education/assessment/rules/assessment-standard.md` и `docs/project/code/rules/verification.md`. Профиль или skill не изменяет доступность уровня и не разрешает реализацию вне текущего scope. Отмечай непроверенные критерии.
