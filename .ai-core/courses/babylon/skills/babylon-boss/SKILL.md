---
name: babylon-boss
description: Babylon.js boss — Внутренности движка и низкоуровневые GPU API. Использовать только для соответствующего уровня курса.
---

# babylon-boss

## Когда применять
Проектирование или проверка Boss: Babylon source, WebGL/WebGPU/WGSL, ресурсы, pipelines, render/compute passes и frame graph. Только courseId=babylon и levelId=boss. При общей задаче платформы не применять.

## Входы
Согласованный scope, courseId, levelId, задача, целевой outcome, prerequisites и доказательства. Прочитай корневой AGENTS.md, `courses/babylon/AGENTS.md`, curriculum/levels.json курса и `docs/courses/babylon/levels/boss.md`. Для API сверяй закреплённую version policy и подключай babylonjs-development.

## Порядок
1. Зафиксируй версию исходников Babylon и целевой API; сверяй спецификации и фактические возможности устройства.
2. Проследи вызов до GPU API, опиши ownership ресурсов, layouts и зависимости проходов; проверь минимальный shader/compute пример и обработку ошибок.
3. Сравни архитектуры рендеринга и ограничения, проверь освобождение ресурсов; не заявляй production-полноту и не регистрируй курс Engine.
4. Выбери общий skill по действию: проектирование, авторство, практика, визуализация или независимая проверка. Не дублируй их алгоритмы.

5. Объясняй соответствие Engine/Scene и GPU API, ownership, команды, layouts, зависимости, синхронизацию и ограничения поддержки до минимальной реализации. Различай WebGL и WebGPU; не заменяй понимание исходников копированием renderer-кода. Сверяй границы по `docs/courses/babylon/sections/advanced-roadmap.md`; достаточность объяснений — по `docs/education/lessons/rules/lesson-standard.md` и обязательному gate достаточности теории из стандарта оценки. Не компенсируй неполноту теории тестами, практикой или визуализацией.

## Результат и проверка
Минимальный renderer, объяснённые команды, ресурсы, проходы и воспроизводимое сравнение; критерии Mini Graphics Engine. Применяй `docs/education/assessment/rules/assessment-standard.md` и `docs/project/code/rules/verification.md`. Профиль или skill не изменяет доступность уровня и не разрешает реализацию вне текущего scope. Отмечай непроверенные критерии.
