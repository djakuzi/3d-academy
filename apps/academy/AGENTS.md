# Образовательная платформа Academy
Перед задачей прочитать ../../AGENTS.md и ../../docs/project/architecture/index.md. Команды выполнять в apps/academy. Текст уроков Babylon.js хранится только в courses/babylon/curriculum; проектные материалы — в docs/project. Использовать клиентскую границу для Babylon.js, не инициализировать GPU в SSR. TypeScript strict, доступный UI, CSS Modules для локальных компонентов. Проверять npm run verify и браузерные сценарии. Не считать каркас сайта готовым релизом.

Раздельные снимки `src/curriculum/generated/courses/<courseId>.json` с явным courseId генерируются командой `npm run generate:curriculum`, автоматически перед dev/build/typecheck; не редактировать и не коммитить. При изменении реестров во время dev перезапускать npm run dev. Прежний `academy.json` удаляется генератором; каждый адаптер читает только свой снимок. Каталоги доступных уровней регистрирует `plugins/curriculum-routes.cjs`.

`src/generated/reference/` генерируется из courses/babylon/examples командой `npm run generate:references` перед dev/build/test/typecheck. Не редактировать или коммитить копии. При изменении канонической сцены перезапустить dev.

`src/generated/labs/` создаётся из `courses/babylon/laboratories/` перед dev/build/test/typecheck. Не редактировать generated; при изменении модели перезапустить dev. Unit-тесты импортируют канонические модели напрямую.

Проектные знания остаются в корневом docs/ и читаются в независимом Documentation или GitHub, не подключаются к учебному сайту. Не регистрировать в Academy отдельный project docs plugin, страницы /docs/, пункт меню, проектный поисковый индекс или копии Markdown. Независимое приложение Documentation размещается отдельно и не импортирует Academy. Postbuild и standalone browser checks запрещают их появление в Academy. При объединённой публикации проверять отдельно техническое приложение.

`src/generated/babylon-runtime/` создаётся из `courses/babylon/runtime/` и `packages/laboratory-core/` командой `npm run generate:babylon-runtime` перед dev/build/test/typecheck. Проекция включает viewport, 12 scene factories, 24 demonstration components, LabIdentity, course-owned learning-versions.json и 4 SVG illustration sources из courses/babylon/assets/illustrations. MDX и course pages подключают проекцию непосредственно через src/generated/babylon-runtime; прежние source adapters удалены. После изменения исходников перезапустить dev.

Каноническая документация приложения: [обзор](../../docs/apps/documentation/index.md), [генерируемые исходники](../../docs/apps/documentation/rules/generated-sources.md), [проверки](../../docs/apps/documentation/sections/verification.md). Новые правила и описания помещать в соответствующие rules/sections.

Учебный индекс содержит только доступные учебные MDX. Чистые операции учебного поиска принадлежат `packages/learning-core/search.mjs`; приложение генерирует отдельный индекс v2 для каждого available course в static/search/courses/<courseId>/search-index.json; клиент лениво загружает только текущий курс и проверяет courseId. Корневой v1 файл — производный compatibility artifact Babylon. Генератор копий проектных документов удалён; predev и prebuild очищают прежние публичные артефакты. Реализация технического поиска и её тесты принадлежат только Documentation. Standalone route и browser contracts сохраняют запрет проектных ресурсов в Academy.

## Внутренние границы Academy (Architecture Evolution)

Введённые владельцы и действующие направления зависимостей описаны ниже; новые каталоги создавать только при наличии реального владельца и потребителя:

- `app/` — композиция и регистрация реализованных адаптеров, подключение feature и platform. Docusaurus `pages/` и `theme/` остаются входами фреймворка.
- `core/` — чистые платформенные модели, не импортируют React, Docusaurus, браузер, feature, app или course-specific данные. Общие модели, уже принадлежащие packages, не дублировать.
- `features/` — учебные сценарии (каталог, урок, поиск, прогресс), их UI и состояние; использовать core, shared и явные интеграционные контракты, не импортировать app.
- `shared/` — переиспользуемое представление и утилиты без знания курсов, маршрутов конкретного курса и feature.
- `integrations/` — адаптация зарегистрированных курсов и course-specific представление; не переносить сюда канонический runtime курса.
- `platform/` — браузерные и framework adapters, PWA, storage, lifecycle; чистые операции остаются в core/packages.

В клиентском `src/` прямой импорт из `courses/` разрешён только для публичного course-core и точных metadata entry points из architecture-policy.mjs. Генерируемые проекции — отдельный контракт. Build tools вне src читают канонические источники для генерации и проверок. Сохранять существующие components/ entry points для MDX и pages/theme для Docusaurus; изменять только вместе с потребителями. curriculum/ содержит только generated projections. Не создавать обратно удалённые compatibility-модули.

Внутренние направления контролирует `scripts/architecture-policy.mjs`: feature использует core/shared/platform/feature, фасад `integrations/useCourseContext.ts`, type-only контракт `integrations/courseContextModel.ts` и существующий адаптер LearningVersion. Прямой вход в `app/courseComposition.ts` из других слоёв разрешён только фасаду контекста. Shared зависит внутри src только от shared/core; platform — только от platform/core. Другие направления требуют явного пересмотра контракта, а не общего исключения. Для чистоты core и конкретных контрактов сохраняются отдельные AST-тесты; проверка направлений не заменяет сборку и браузерные тесты.

После удаления устаревшего `catalog.ts` каталог `src/curriculum/` предназначен исключительно для генерируемых проекций. Не добавлять туда отслеживаемые Git исходники. Проверка в architecture-policy.test.mjs запрещает возврат compatibility-модуля и буквальные ссылки на его прежний путь в исполняемых исходниках и конфигурации. Канонические данные остаются в courses/, явные контексты — в integrations/.

## CSS Academy

`src/styles/custom.css` — единственная точка входа глобального каскада; явный порядок импортов является контрактом. `tokens.css` владеет шрифтом, семантическими токенами и темами; `laboratory.css` и `platform.css` сохраняют исходный порядок. Отдельные глобальные блоки sidebar, catalog, lesson, home, roadmap, interactions принадлежат соответствующим сценариям. `learning-visuals.css` — общий контракт иллюстраций, легенд и интерактивных учебных визуализаций, используемых в MDX и компонентах курсов. PWA и локальная геометрия перенесённых компонентов принадлежат соседним CSS Modules. `learning-base.css` и `responsive.css` сохраняют общие и framework-зависимые правила; при дальнейшей декомпозиции учитывать specificity и порядок каскада, не менять их вслепую. Локальные новые стили — CSS Modules. Не дублировать font-face и общие токены; проверять desktop/mobile × light/dark, focus, touch, reduced motion и forced colors.

## Unit test suites (A07)

Из `apps/academy`: `npm run test:list` показывает области и число файлов, `npm run test:suite -- architecture` запускает выбранную область (architecture, platform, learning, babylon, tooling, release) с тем же pretest. Каждый `scripts/*.test.mjs` должен принадлежать ровно одной области в `scripts/test-suites.json`; проверка целостности выполняется при выборочном запуске и в полном наборе. `npm test` и `npm run verify` остаются обязательными и не фильтруют тесты. Выборочная проверка не заменяет браузерную, release gate или независимую Documentation.
