---
slug: /apps/documentation
sidebar_position: 1
---

# Образовательная платформа Academy

Docusaurus — приложение представления учебных материалов, не их каноническое хранилище. Общий registry определяет источники зарегистрированных курсов; Academy строит scoped снимки, каталог, навигацию и поиск. Текущие course-specific источники — `courses/babylon/`. Общие контракты находятся в `packages/learning-core/` и `packages/laboratory-core/`. Проектные знания docs читаются в [независимом приложении Documentation](../documentation/index.md) или в GitHub, не в Academy. Общее устройство описано в [архитектуре платформы](../../project/architecture/index.md).

| Раздел | Содержание |
| --- | --- |
| [Запуск и сборка](sections/setup.md) | Версии, локальная разработка, CI и примеры |
| [Навигация](sections/navigation.md) | Учебный Docs Plugin, каталоги уровней, маршруты |
| [Генерируемые данные](rules/generated-sources.md) | Источники истины и производные артефакты |
| [Поиск и прогресс](sections/progress.md) | Индекс, локальное состояние и рубрика |
| [PWA](sections/pwa.md) | Установка, офлайн-пакет, обновление |
| [Проверки сайта](sections/verification.md) | Сборка, browser, routes и laboratories |

Курс Babylon.js имеет отдельные технические описания: [runtime](../../courses/babylon/sections/runtime.md), [лаборатории Beginner](../../courses/babylon/sections/laboratories.md), [самостоятельные примеры](../../courses/babylon/sections/examples.md). Эти реализации не являются универсальными контрактами платформы.

## Слои приложения

Пути относительно `apps/academy/src/`; они отражают фактически выделенные области, а не структуру будущего курса.

| Слой | Ответственность |
| --- | --- |
| app/ | Композиция зарегистрированных курсов |
| core/ | Чистые модели каталога, маршрутов, прогресса и версии |
| features/catalog/, features/navigation/, features/progress/ | Учебные сценарии, представления и React-состояние |
| integrations/ | Контекст, маршруты и адаптеры зарегистрированных курсов |
| platform/ | Браузерное хранилище, события прогресса, адаптер sidebar |
| shared/ | Переиспользуемое представление версии обучения |
| pages/, theme/ | Точки входа Docusaurus |
| components/ | Существующие UI и стабильные MDX-компоненты |
| styles/ | Глобальный каскад и общие визуальные контракты |

Генерируемые проекции не являются дополнительными каноническими источниками. Границы импортов проверяет существующий architecture-policy, а конкретные правила работы и исключения находятся в [AGENTS.md Academy](https://github.com/djakuzi/3d-academy/blob/main/apps/academy/AGENTS.md). Общие модели не дублировать из пакетов; runtime конкретного курса не переносить в платформенные слои.

## Направления внутренних импортов

Внутренние направления контролирует `scripts/architecture/architecture-policy.mjs`: feature использует core/shared/platform/feature, фасад `integrations/useCourseContext.ts`, type-only контракт `integrations/courseContextModel.ts` и существующий адаптер LearningVersion. Прямой вход в `app/courseComposition.ts` из других слоёв разрешён только фасаду контекста. Shared зависит внутри src только от shared/core; platform — только от platform/core. Другие направления требуют явного пересмотра контракта, а не общего исключения. Для чистоты core и конкретных контрактов сохраняются отдельные AST-тесты; проверка направлений не заменяет сборку и браузерные тесты.

В клиентском src/ прямой импорт из courses/ разрешён только для публичного course-core и точных metadata entry points из architecture-policy.mjs. Build tools читают канонические источники; curriculum/ содержит только generated projections. Сохранять components/ entry points для MDX и pages/theme для Docusaurus. Не восстанавливать удалённые compatibility-модули. Проверка architecture-policy.test.mjs запрещает возврат прежнего catalog.ts и буквальных ссылок на него в исполняемых исходниках и конфигурации.
