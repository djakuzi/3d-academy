---
slug: /apps/documentation/progress
sidebar_position: 5
---

# Поиск и локальный прогресс

Каталог по умолчанию ищет метаданные. Расширенный режим загружает `search/courses/<courseId>/search-index.json` версии 2, генерируемый из MDX соответствующего курса перед dev/build. Идентичность курса проверяется до применения индекса. Включает теорию и код, исключает импорты, внешние URL и конфигурацию KnowledgeCheck; это поиск подстрок по словам, не морфологический поиск. Ошибка загрузки оставляет обычный поиск. Прогресс хранится в отдельном session store для каждого курса на вкладку. При отказе чтения/записи LocalStorage изменения соответствующего курса сохраняются в памяти до полной перезагрузки, без повторного чтения устаревших данных. Babylon мигрирует v1 только при отсутствии v2; исходный ключ не удаляется. События синхронизации привязаны к courseId. Resume вычисляет первый ready-урок без applied/mastered в порядке программы.

## Модели и совместимость

Поиск и самопроверка используют чистые контракты `packages/learning-core/search.mjs` и `assessment.mjs`. Planned courses/lessons не индексируются; корневой v1 — только совместимая производная копия Babylon. Самопроверка не записывает milestones; UI, фокус и состояние React принадлежат Academy.

Прогресс v2 — envelope `{schemaVersion:2,courseId,lessons}`. При миграции Babylon фильтрует ready IDs, сохраняет v2 и не меняет v1. Пустой v2 авторитетен после reset; чужой, повреждённый или более новый envelope не перезаписывается, используется fallback в памяти. События текущей вкладки и storage listener scoped по ключу и courseId; изменения старым клиентом не синхронизируются обратно.

`courseLearningResume(course, scopedProgress)` сверяет идентичность, агрегирует available/ready lessons в порядке реестра, возвращает per-level totals, следующий незавершённый урок и canonical href. Только applied/mastered считаются решённой задачей. Review/planned не учитываются. Home Babylon сохраняет Beginner-specific resume, roadmap и каталог используют общий helper.

## Черновик итоговой рубрики

ProjectRubric хранит оценки и доказательства в отдельном историческом ключе `babylon-academy:capstone:v1`, принадлежащем только Babylon / Beginner / Lunar Outpost. При чтении отбрасываются неизвестные критерии и недопустимые оценки; исходная строка не перезаписывается до явного изменения формы. Новым проектам требуется отдельный ключ с course/project identity. При отказе записи данные остаются в компоненте, отчёт доступен для ручного копирования. Синхронизация между вкладками для рубрики не предусмотрена; это локальная самооценка, не автоматическая аттестация.

## Владение браузерным хранилищем

| Ключ / пространство | Владелец | Политика |
| --- | --- | --- |
| 3d-academy:progress:v2:&lt;courseId&gt; | Конкретный курс | schemaVersion 2, scoped milestones и события |
| babylon-academy:progress:v1 | Исторический Babylon | Только чтение при первой миграции, исходные байты сохраняются |
| babylon-academy:capstone:v1 | Babylon / Beginner / Lunar Outpost | Сохранить старый формат; независим от milestones |
| academy:pwa:offer-dismissed | Оболочка Academy | Общая настройка предложения установки, без course scope |
| theme | Docusaurus | Штатный ключ темы; не мигрировать |
| babylon-academy-offline-v1:&lt;scope pathname&gt;:&lt;release version&gt; | Academy service worker | Cache Storage, исторический namespace намеренно сохранён; очистка только точного deployment scope и версии |

Ключи `localStorage` принадлежат origin, не пути Pages. Совместимость с прежним URL сохраняется только при том же origin; копирование между origin не реализовано. Academy не очищает весь localStorage. Смена формата прогресса не переносит offline cache между deployment scopes. Проверка storage-boundaries анализирует прямые обращения к browser storage в канонических TS/JS исходниках; это не полный аудит зависимостей браузера или будущих MDX.

## Граница технического поиска

Поиск по проектной документации не является режимом учебного поиска. Он принадлежит независимому приложению [Documentation](../../documentation/index.md#поиск), со своим project-search.json и интерфейсом. Academy не загружает этот индекс и не содержит технических страниц.
