# AGENTS — 3D Academy

Образовательная платформа 3D для веб-разработчиков. Рабочая ветка — main; development, QA-ветки и стабильные теги сохранять как историю. Blind и ChatForge AI — только архитектурные референсы, не изменять.

## Текущая задача

Завершение Academy Evolution (v4.1.0): дождаться полного release gate и проверки опубликованного SHA. [Архив Academy Evolution](https://github.com/djakuzi/3d-academy/blob/4a0bca4e1a40b9791f504a1b63255215a97c710e/plans/academy-evolution.md), [архив Platform Foundation](https://github.com/djakuzi/3d-academy/blob/4a0bca4e1a40b9791f504a1b63255215a97c710e/plans/platform-foundation.md) и [доказательства релизов](docs/project/workflow/release-history.md) — исторические источники, не действующие планы. Не изменять учебное содержание до отдельной согласованной задачи улучшения Beginner. Не регистрировать Engine и не реализовывать Junior–Boss без отдельного согласованного этапа. После подтверждения публикации сначала отдельный аудит и улучшение Beginner, затем интеграция Engine; не начинать автоматически.

## Выбор контекста

| Область | Вход |
| --- | --- |
| Общая архитектура | [Архитектура](docs/project/architecture/index.md) |
| Academy | [Локальные инструкции](apps/academy/AGENTS.md) |
| Documentation | [Локальные инструкции](apps/documentation/AGENTS.md) |
| Общие модели | [Learning Core](packages/learning-core/AGENTS.md), [Laboratory Core](packages/laboratory-core/AGENTS.md) |
| Конкретный курс | `courses/<courseId>/AGENTS.md` и ближайшие AGENTS.md; [Babylon](courses/babylon/AGENTS.md) |
| Учебные стандарты | [Education](docs/education/index.md) |
| Код и UI | [Правила кода](docs/project/code/index.md) |
| Документация | [Правила документации](docs/project/workflow/rules/documentation.md) |
| Skills | [Маршрутизация задач](docs/project/agents/index.md), [подключение](docs/project/agents/setup.md) |
| Проверки и публикация | [Доказательства](docs/project/code/rules/verification.md), [Git и release gate](docs/project/workflow/rules/git-and-release.md) |

## Порядок работы

1. Проверить ветку, HEAD, состояние файлов и согласованный scope. Определить владельца: platform или зарегистрированный courseId.
2. Прочитать инструкции владельца и ближайшие AGENTS.md; выбрать skill по задаче и `.ai-core/skill-ownership.json`. Course-specific skill применять только для совпадающего courseId. При недоступном клиенте читать канонический SKILL.md напрямую.
3. Найти источник истины и потребителей. Не создавать дублирующие реализации; согласованно менять код, документы, тесты и ссылки.
4. Проверить применимые типы, тесты, сборку, метаданные, ссылки и браузерные сценарии. Зафиксировать точный SHA, реальные результаты и ограничения по протоколу доказательств. Ожидающий CI не считать успешным.

## Непересекаемые границы

Academy и Documentation независимы, без взаимных импортов. Технические страницы, индекс и копии Markdown не входят в самостоятельную учебную сборку; Documentation публикуется отдельно под /docs/. Общие пакеты не зависят от конкретного курса. Учебные источники принадлежат зарегистрированному curriculumRoot; проектные знания — docs/. Не редактировать generated и не восстанавливать удалённые корневые curriculum или старые runtime adapters.

Ровно шесть уровней на курс. Сохранять URL, стабильные lesson IDs, course-scoped прогресс и действующий UI. Не объявлять planned материалы готовыми; не переносить ограничения Babylon на другие курсы. Не выдумывать API: сверять закреплённые версии и официальные источники. Русская документация, английские идентификаторы и TS-код. Не добавлять backend, Editor или зависимости без обоснованного потребителя.

Расширение программы — через `node scripts/platform/academy.mjs --help` по [контракту CLI](docs/education/curriculum/index.md#cli-для-расширения-программы). Engine регистрировать только отдельным согласованным вертикальным срезом с route/render/progress/version проверками.

Публикация только по явному разрешению и полному release gate. Обычный коммит не публикует сайт; режимы publish=true, [publish-site] и [publish-release] определены правилами Git. Не изменять стабильные теги и исторические доказательства. Реальную активацию Skills, физические устройства и UX-приёмку подтверждать отдельно.
