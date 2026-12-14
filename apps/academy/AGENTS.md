# AGENTS — Образовательная платформа Academy

Перед задачей прочитать [корневые инструкции](../../AGENTS.md) и [архитектуру](../../docs/project/architecture/index.md). Команды выполнять в apps/academy. Канонические знания об приложении:

| Задача | Документ |
| --- | --- |
| Слои и направления импортов | [Обзор Academy](../../docs/apps/academy/index.md) |
| Маршруты и регистрация курсов | [Навигация](../../docs/apps/academy/sections/navigation.md) |
| Генерация curriculum, моделей, сцен и иллюстраций | [Генерируемые исходники](../../docs/apps/academy/rules/generated-sources.md) |
| Поиск, resume и storage | [Прогресс](../../docs/apps/academy/sections/progress.md) |
| Установка, offline, update | [PWA](../../docs/apps/academy/sections/pwa.md) |
| CSS, темы, focus и a11y | [CSS и интерактивность](../../docs/project/code/rules/css-and-interaction.md) |
| Unit suites, build и browser | [Проверки](../../docs/apps/academy/sections/verification.md) |

## Локальные ограничения

- Канонические уроки, runtime, модели и примеры принадлежат зарегистрированным courses; не переносить их в src. Не редактировать и не коммитить generated; при изменении источника перезапускать dev. Не восстанавливать academy.json, catalog.ts и старые runtime adapters.
- Сохранять разделение app/core/features/shared/integrations/platform и публичные точки входа MDX; точные импорты контролирует scripts/architecture/architecture-policy.mjs. Не расширять allowlist без проверяемого изменения контракта.
- TypeScript strict, GPU только на клиенте, корректный lifecycle. Новые локальные стили — CSS Modules, общий каскад и токены не дублировать. Проверять доступность, desktop/mobile и обе темы.
- Не включать технические страницы, проектные ресурсы или индекс в Academy. Независимый Documentation и composed preview проверяются отдельно.
- Каждый unit-тест в scripts/ и его подкаталогах зарегистрировать ровно в одной области scripts/test-suites.json относительным путём. Полный npm test проверяет рекурсивный инвентарь и запускает все зарегистрированные файлы. Выборочная проверка не заменяет npm run verify, браузерные сценарии и release gate.
