---
slug: /project/agents
---

# AI-агенты и skills

AGENTS.md — маршрутизатор контекста. Канонические стандарты в docs/project, skills в .ai-core. Не дублировать правила. Каждый skill — SKILL.md с name/description, условиями применения, алгоритмом, ссылками и проверкой. Использовать отдельный skill только при независимом сценарии.

Два независимо подключаемых проектных плагина используют общий marketplace `babylon-academy-local`. Исторический ID `babylon-academy` сохраняется для 11 платформенных skills в `.ai-core/academy/skills/`; `babylon-course` содержит `babylonjs-development` и шесть skills `babylon-<levelId>` в `.ai-core/courses/babylon/skills/`. Владение задаёт `.ai-core/skill-ownership.json`; каждый SKILL.md имеет единственный источник. Команды обоих плагинов и marketplace ID сохраняются при изменении физического пути. Новый course plugin размещать в `.ai-core/courses/<courseId>/`. Для нового курса отдельный плагин создаётся только при наличии собственных skills и явного зарегистрированного владельца. Проверять загрузку в реальном окружении; если клиент недоступен, читать канонический SKILL.md напрямую.


## Рабочий протокол

Skill маршрутизирует задачу к каноническому стандарту, а не заменяет его. Перед изменением определить владельца (platform или courseId), прочитать корневой и ближайшие AGENTS.md, для курса — его `courses/<courseId>/AGENTS.md` и descriptor. Выбирать skills по задаче и реестру владельцев, а не по историческому имени плагина. Проверить действующие стандарты области и применимый контракт релиза. Для передачи результата использовать [единый протокол доказательств](../code/rules/verification.md); в skill не копировать таблицы статусов, числа текущих уроков или изменяемые версии API. Проверка `apps/academy/scripts/skills.test.mjs` подтверждает структуру файлов, владельцев, соответствие course registry и manifests, не запуск клиента. Активацию Codex и Claude Code проверять отдельно по [инструкции подключения](setup.md); если клиент недоступен, использовать чтение канонического SKILL.md и честно фиксировать отсутствие runtime sign-off.

## Маршрутизация задач

Имена skills в таблице соответствуют реестру владения, а не выбору клиента. Для общеплатформенной задачи не подгружать курс без необходимости. Если затронуто несколько областей, применять их инструкции совместно, не заменяя одну другой.

| Задача | Канонический стандарт | Skills |
| --- | --- | --- |
| Программа, уровни, prerequisites | [Учебная архитектура](../../education/curriculum/index.md) | curriculum-architect, curriculum-review |
| Теория и самостоятельная практика | [Стандарт урока](../../education/lessons/rules/lesson-standard.md), [практика](../../education/practice/rules/practice-standard.md) | lesson-author, computer-graphics, assessment-design |
| Лаборатория или визуализация | [Лаборатории](../../education/laboratories/rules/laboratory-standard.md), [визуализации](../../education/visualization/rules/visualization-standard.md) | interactive-demo, educational-visualization |
| Babylon API, сцена и ресурсы | [Контракты курса](../../courses/babylon/index.md) | babylonjs-development (только Babylon), technical-review |
| UI и доступность | [CSS и интерактивность](../code/rules/css-and-interaction.md) | ui-ux-design |
| Технические знания и навигация | [Организация документации](../workflow/rules/documentation.md) | documentation-development |
| Проверка реализации и доказательств | [Проверки](../code/rules/verification.md), [независимая оценка](../../education/assessment/rules/assessment-standard.md) | technical-review; для уроков — curriculum-review |
| CI и Pages | [Git и публикация](../workflow/rules/git-and-release.md) | github-pages-deployment |

Локальные AGENTS.md уточняют область, которую они обслуживают; общие ограничения корня продолжают действовать. При противоречии не выбирать удобное правило: установить фактического владельца, проверить канонический контракт и исправить рассогласование. Рабочий план ограничивает scope независимо от наличия подходящего skill.

## Группы общих компетенций

Группы логические: namespace и физический корень общего плагина пока сохраняются, чтобы не ломать вызовы. Владение по scope остаётся каноническим в skill-ownership.json.

| Группа | Skills | Граница |
| --- | --- | --- |
| Education / Curriculum | curriculum-architect, curriculum-review, lesson-author, assessment-design | Проектирование, авторство и независимая оценка различаются |
| Education / Graphics | computer-graphics, educational-visualization, interactive-demo | Независимая математика, схема и управляемый эксперимент различаются |
| Platform / Delivery | documentation-development, ui-ux-design, github-pages-deployment | Документы и маршруты, интерфейс, CI и публикация |
| Cross-cutting / Quality | technical-review | Фактическая техническая проверка независимо от автора |

Общий skill содержит конкретные условия выбора, входы, последовательность действий и результат с проверкой. Не превращать skill в копию нормативного документа; конкретные критерии принадлежат docs. Для оценки работы автора применять независимый review, а не считать самоотчёт достаточным.

## Skills уровней Babylon.js

При задаче конкретного уровня использовать ровно один подходящий `babylon-<levelId>` совместно с общим skill по действию; при проверке API дополнительно babylonjs-development. Для анализа границы двух уровней прочитать оба профиля, но не смешивать требования. [Профили](../../courses/babylon/index.md) задают глубину и критерии перехода. Level skill не изменяет доступность, не разрешает реализацию planned и не заменяет общие образовательные стандарты.

Проверка `apps/academy/scripts/education-consistency.test.mjs` связывает действующие Markdown-инструкции, concrete references, task routing, зарегистрированные skills, профили и образовательные рубрики. Она проверяет структуру репозитория без сетевых запросов; anchors и HTML подтверждает production build, смысловую согласованность — независимый сценарий.
