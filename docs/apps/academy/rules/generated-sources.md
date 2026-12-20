---
slug: /apps/documentation/rules/generated-sources
sidebar_position: 1
---

# Правила генерируемых исходников

| Производный файл или каталог | Канонический источник | Команда |
| --- | --- | --- |
| src/curriculum/generated/courses/&lt;courseId&gt;.json | зарегистрированный curriculum соответствующего курса | npm run generate:curriculum |
| src/curriculum/generated/course-directory.json, course-navigation.json | registry, descriptors, curriculum и проверенные course routes; компактные сводки каталога и навигации без полного snapshot маршрутов | npm run generate:curriculum |
| src/generated/reference/ | три исходника сцен и модели в courses/babylon/examples | npm run generate:references |
| src/generated/labs/ | чистые модели courses/babylon/laboratories | npm run generate:labs |
| src/generated/babylon-runtime/ | courses/babylon/runtime + courses/babylon/learning-versions.json + packages/laboratory-core; viewport, contract, lifecycle helpers, 12 scene factories, 24 demonstration components, LabIdentity и 4 исходника courses/babylon/assets/illustrations (byte-for-byte); только локальные пути импортов проецируются к generated shared/labs/reference | npm run generate:babylon-runtime |
| src/generated/engine-runtime/ | courses/engine/demonstrations, используемые ими модели laboratories и runtime; импорты ES-модулей без расширения для сборки Academy | npm run generate:engine-runtime |
| static/search/courses/&lt;courseId&gt;/search-index.json и legacy static/search-index.json (только Babylon) | доступные учебные MDX соответствующего курса | node scripts/search-index.mjs |

Пути производных файлов указаны относительно apps/academy. Не редактировать и не добавлять производные артефакты в Git. Генераторы запускаются штатными npm lifecycle-скриптами перед соответствующими проверками и сборкой. Если канонический источник изменён во время dev, перезапустить dev-сервер.

Не создавать независимый второй источник. Генерируемые копии TypeScript нужны для разрешения зависимостей внутри приложения; unit-тесты чистых моделей читают канонические файлы напрямую. Проверять актуальность и идентичность копий, отсутствие пропущенных файлов и устаревших артефактов. Изменения генератора проверять с чистого checkout.

Проектные Markdown, их метаданные и отдельный индекс не входят в учебную сборку. Predev/prebuild удаляют устаревшие статические project-sources/ и project-search.json; postbuild запрещает их в артефакте.
