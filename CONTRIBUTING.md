# Работа над 3D Academy

Этот документ — навигатор по постоянным правилам разработки. Перед изменениями прочитайте [AGENTS.md](AGENTS.md), определите затронутую область и её канонические источники.

[Техническая документация проекта](https://djakuzi.github.io/3d-academy/docs/)

README предназначен для учащихся: краткое описание академии, доступных курсов и их программ и ссылки на обучение. Сведения о структуре репозитория, стеке разработки и локальном запуске находятся в технической документации и CONTRIBUTING.

## Начало работы

| Задача | Документ |
| --- | --- |
| Устройство репозитория и границы приложений | [Архитектура](docs/project/architecture/index.md) |
| Установка, локальная разработка и сборка Academy | [Запуск Academy](docs/apps/documentation/sections/setup.md) |
| Технический сайт, его конфигурация и поиск | [Documentation](docs/apps/technical-documentation/index.md) |
| TypeScript, React, зависимости и проверки | [Правила кода](docs/project/code/index.md) |
| CSS, темы, доступность и интерактивные состояния | [CSS и интерактивность](docs/project/code/rules/css-and-interaction.md) |
| Git, CI, release gate и Pages | [Git и публикация](docs/project/workflow/rules/git-and-release.md) |
| Создание и организация технических материалов | [Правила документации](docs/project/workflow/rules/documentation.md) |

## Учебные материалы и интерактивность

| Задача | Документ |
| --- | --- |
| Новая тема, уровень или prerequisite | [Учебная архитектура](docs/project/curriculum/index.md) |
| Написание и независимая оценка урока | [Стандарт урока](docs/project/content/lesson-standard.md) |
| Модель, сцена и жизненный цикл лаборатории | [Runtime](docs/apps/documentation/sections/runtime.md), [лаборатории](docs/apps/documentation/sections/laboratories.md) |
| Самостоятельные примеры | [Устройство и проверка примеров](docs/examples/index.md), [First Scene](courses/babylon/examples/first-scene/README.md), [Lunar Outpost](courses/babylon/examples/lunar-outpost/README.md) |
| Генерация данных и канонические источники | [Правила генерации](docs/apps/documentation/rules/generated-sources.md) |
| Поиск, навигация и прогресс | [Навигация](docs/apps/documentation/sections/navigation.md), [поиск и прогресс](docs/apps/documentation/sections/progress.md) |
| AI-агенты и подключение Skills | [AI-инструменты](docs/project/agents/index.md), [настройка](docs/project/agents/setup.md) |

## Порядок изменения

1. Определить источник истины, прочитать правила области и проверить текущий HEAD.
2. Выполнить целостное изменение вместе с потребителями, тестами и документацией.
3. Провести применимые локальные проверки и изучить diff.
4. Зафиксировать изменение в main в соответствии с [правилами Git](docs/project/workflow/rules/git-and-release.md), подтвердить результаты CI.
5. Зафиксировать проверенный SHA, доказательства и ограничения по [стандарту проверок](docs/project/code/rules/verification.md).

Публикация не является следствием обычного коммита: необходимы явный запрос и все критерии выпуска. Исторические результаты доступны в [истории релизов](docs/project/workflow/release-history.md) и [CHANGELOG](CHANGELOG.md).
