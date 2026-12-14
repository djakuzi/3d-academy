---
name: babylon-senior
description: Babylon.js senior — Конвейер, шейдеры и графические эффекты. Использовать только для соответствующего уровня курса.
---

# babylon-senior

## Когда применять
Проектирование или проверка Senior: vertex/fragment, координатные пространства, GLSL, BRDF, depth/stencil, проходы и цвет. Только courseId=babylon и levelId=senior. При общей задаче платформы не применять.

## Входы
Согласованный scope, courseId, levelId, задача, целевой outcome, prerequisites и доказательства. Прочитай корневой AGENTS.md, `courses/babylon/AGENTS.md`, curriculum/levels.json курса и `docs/courses/babylon/levels/senior.md`. Для API сверяй закреплённую version policy и подключай babylonjs-development.

## Порядок
1. Выбери стадию конвейера и зафиксируй входные атрибуты, преобразования, единицы и ожидаемое поведение пикселя.
2. Сопоставь независимый расчёт, shader source, порядок проходов и фактический кадр; проверь depth/blending и linear/sRGB при применимости.
3. Проверь ресурсы render targets и эффектов; не подменяй изучение конвейера настройкой готового материала или разработкой собственного GPU API.
4. Выбери общий skill по действию: проектирование, авторство, практика, визуализация или независимая проверка. Не дублируй их алгоритмы.

## Результат и проверка
Самостоятельный эффект, числовое объяснение, реальные кадры и lifecycle evidence; критерии Rendering Showcase. Применяй `docs/education/assessment/rules/assessment-standard.md` и `docs/project/code/rules/verification.md`. Профиль или skill не изменяет доступность уровня и не разрешает реализацию вне текущего scope. Отмечай непроверенные критерии.
