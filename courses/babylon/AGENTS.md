# AGENTS — курс Babylon.js

Применять только к `courseId=babylon`. Перед работой прочитать корневой AGENTS.md и ближайший AGENTS.md изменяемой области. Общий skill выбирается по задаче; для реализации и проверки Babylon API дополнительно использовать `.ai-core/courses/babylon/skills/babylonjs-development/SKILL.md`. Владение skills определено в `.ai-core/skill-ownership.json`.

`course.json` определяет идентичность, curriculumRoot и versionPolicy; `learning-versions.json` — каноническая версия API и evidence по уровням. Не брать версию из rolling-документации. Проверять официальный API против закреплённых зависимостей.

Текст и реестры — в curriculum/, чистые модели — laboratories/, сцены и демонстрации — runtime/, иллюстрации — assets/, независимые Vite-примеры — examples/. SceneCanvas, sceneContract, scene factories и demonstration components принадлежат runtime; три исходника самостоятельных сцен и моделей — examples. Сайт получает производные копии; не редактировать generated. Не восстанавливать прежние app runtime/demonstrations modules. Общие нейтральные контракты принадлежат packages/learning-core и packages/laboratory-core; не переносить Babylon imports туда.

Границы и план уровней: `docs/education/curriculum/index.md`, `docs/courses/babylon/sections/advanced-roadmap.md`. Доступность уровней определяет curriculum/levels.json; Beginner доступен, Junior–Boss planned. Соблюдать текущий scope из корневого AGENTS.md. Сохранять локальные lesson IDs, course-scoped маршруты, прогресс и независимость примеров. Проверки — по `docs/project/code/rules/verification.md`; evidence — точный SHA, фактические тесты и ограничения.

При задаче конкретного уровня прочитать `docs/courses/babylon/levels/<levelId>.md` и соответствующий `.ai-core/courses/babylon/skills/babylon-<levelId>/SKILL.md`. Целевой уровень определяется содержанием задачи и сверяется с каноническим levels.json; не выбирать Beginner по умолчанию. Для API дополнительно применять babylonjs-development; для действия — общий skill. Профиль и skill не дают разрешения реализовать planned.

Перед исполнением skill определить режим по [правилам работы агента](../../docs/project/agents/index.md#режим-и-границы-работы). В текущем образовательном обновлении применять этапы и ограничения корневого AGENTS.md; на этапе стандартов уроки и runtime защищены, после согласованного перехода к пилоту и переработке разрешено менять только соответствующее содержание Beginner. Регистрация Engine и реализация Junior–Boss остаются отдельными задачами. Проверку выполнять без изменения защищённых источников.
