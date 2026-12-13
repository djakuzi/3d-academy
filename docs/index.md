---
slug: /
sidebar_position: 1
---

# Документация проекта

Здесь хранятся технические знания о разработке 3D Academy, а не учебные уроки. [Академия](https://djakuzi.github.io/3d-academy/) — образовательное приложение, [каталог курсов](https://djakuzi.github.io/3d-academy/courses/) — точка входа для учащихся. Целевой адрес текущей миграции требует отдельной публичной приёмки.

Проектные материалы доступны в самостоятельном приложении Documentation и в GitHub. Они не входят в учебный интерфейс Academy. Для поиска используйте отдельный технический индекс или поиск по репозиторию.

## Платформа

| Раздел | Содержание |
| --- | --- |
| [Архитектура](project/architecture/index.md) | Границы ответственности, зависимости, технические решения |
| [Правила кода](project/code/index.md) | TypeScript, границы зависимостей, проверки |
| [Учебная архитектура](project/curriculum/index.md) | Общая модель уровней, реестры, идентичность курса и критерии компетенций |
| [Стандарты контента](project/content/lesson-standard.md) | Структура урока, практика, иллюстрации и проверка |
| [AI-агенты и Skills](project/agents/index.md) | Канонические инструкции и подключение инструментов |
| [Разработка и приёмка](project/workflow/index.md) | Правила разработки, выпуска и история релизов |

## Приложения

| Раздел | Содержание |
| --- | --- |
| [Образовательная платформа Academy](apps/documentation/index.md) | Слои приложения, сборка, навигация, поиск и прогресс |
| [Техническое приложение Documentation](apps/technical-documentation/index.md) | Конфигурация, маршруты, технический поиск и сборка |

## Общие пакеты

Канонические контракты описаны рядом с исходниками, без копирования в технический сайт.

| Пакет | Ответственность |
| --- | --- |
| [Learning Core](https://github.com/djakuzi/3d-academy/blob/main/packages/learning-core/README.md) | Учебные данные, каталог, навигация, поиск и самопроверка |
| [Laboratory Core](https://github.com/djakuzi/3d-academy/blob/main/packages/laboratory-core/README.md) | Чистые механизмы lifecycle, освобождение ресурсов и разрешение рендера |

## Курс Babylon.js

Текущий доступный курс имеет собственные учебные материалы, версию движка и реализации лабораторий. Не переносить его специфические решения в общие контракты без обоснования.

| Раздел | Содержание |
| --- | --- |
| [Дорожная карта Babylon.js](project/curriculum/advanced-roadmap.md) | План Junior–Boss, не готовые уроки |
| [Runtime лабораторий](apps/documentation/sections/runtime.md) | Babylon Engine, SceneCanvas, кадры и освобождение ресурсов |
| [Лаборатории Beginner](apps/documentation/sections/laboratories.md) | Реализованные демонстрации |
| [Самостоятельные примеры](examples/index.md) | First Scene и Lunar Outpost |

## Исходники

Документы хранятся непосредственно в каталоге docs в репозитории. Источник и история изменений доступны в GitHub. [История релизов и доказательства](project/workflow/release-history.md) ссылается на неизменяемые снимки Git; исторические отчёты не входят в актуальную документацию.

[Репозиторий](https://github.com/djakuzi/3d-academy) · [README](https://github.com/djakuzi/3d-academy/blob/main/README.md) · [CONTRIBUTING](https://github.com/djakuzi/3d-academy/blob/main/CONTRIBUTING.md) · [CHANGELOG](https://github.com/djakuzi/3d-academy/blob/main/CHANGELOG.md)
