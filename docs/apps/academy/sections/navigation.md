---
slug: /apps/documentation/navigation
sidebar_position: 2
---

# Навигация и источники контента

Учебный сайт содержит платформенную главную, каталог доступных курсов и страницы зарегистрированных учебных направлений. Текущая реализованная регистрация — Babylon.js. Корневой docs/ — проектные знания для независимого [Documentation](../../documentation/index.md) и GitHub. Не включать их страницы /docs/, поиск, копии Markdown или ссылки на них в учебное меню. Route manifest и проверки артефакта запрещают проектные маршруты и ресурсы; Standalone Academy должна возвращать 404 для проектных ресурсов. В объединённом Pages preview технические страницы доступны под /docs/, но учебное меню и поиск остаются независимыми; публичный release check проверяет целевой deployment и точный SHA после разрешённой публикации.

## Учебная навигация

Корень и `/courses/` не выбирают курс автоматически. `/courses/<courseId>/` — обзор курса, `/courses/<courseId>/<levelId>/` — доступный уровень, `/courses/<courseId>/learn/` — учебные документы. CourseContext разрешается из URL, включая deployment base; navbar использует generated course-navigation.json. Переключатель показывает только доступные курсы. Прежние 77 некорневых адресов Babylon перенаправляются внутри нового base с сохранением query/hash; обслуживание старого внешнего base этим не гарантируется.

/courses/babylon/beginner/ — каталог, поиск по названиям, ID и результатам обучения, раскрываемые prerequisites и практический прогресс. /courses/babylon/learn/ — учебные материалы из courses/babylon/curriculum/; метаданные Beginner находятся в courses/babylon/curriculum/beginner/registry.json. Запланированные уроки не имеют активных ссылок. Прогресс v2 хранится по courseId и стабильным lessonId; только Babylon мигрирует исторический v1. Данные не синхронизируются с сервером и представляют самооценку. Компоненты LessonPrerequisites и LessonProgress подключаются к готовым MDX-урокам. Полнотекстовый поиск по содержимому доступен в расширенном режиме каталога.

## Регистрация и контекст курса

- `apps/academy/course-registration.mjs` сопоставляет descriptor и docs adapter; Babylon сохраняет default docs plugin ID, другие доступные курсы используют named plugins. Отсутствующие и чужие регистрации отклоняются.
- `loadRegisteredCourse(id)` читает канонический курс. Implemented-course-scope guard блокирует сборку и выпуск при расхождении доступных курсов с реализованными маршрутами; независимые loaders и pure catalog не ограничиваются этим guard.
- CourseContext объединяет catalog, courseId, route policy, searchPath, presentation и version evidence. `courseContextModel.ts` не импортирует выбранный курс; `babylonCourse.ts` — адаптер. `useCourseContext` сверяет URL и route data.
- `createCourseSidebar(courseId, catalog)` добавляет courseId в customProps; прогресс чужого курса игнорируется. Paginator использует lessonPaths активного контекста. Legacy redirects принадлежат только Babylon.
- LevelCatalogView и LearningVersionView получают данные через параметры; тексты и версия принадлежат курсу. Legacy DOM marker версии сохраняет адаптер. Контекст урока и переходы вычисляются в `packages/learning-core/navigation.mjs`.
- Снимки и schemaVersion проверяются по ожидаемому courseId через snapshot.mjs. См. [генерацию](../rules/generated-sources.md). Генерация данных не подтверждает регистрацию второго runtime.

## Каталог и оболочка

`course-directory.json` и `course-navigation.json` — компактные сводки без lesson payload и course runtime. Root и /courses/ используют CourseDirectoryCards; обзор курса получает overviewComponent из регистрации. PWA Root не импортирует course runtime eagerly.

Персональная карточка загружает CourseProgressSlot на клиенте; ошибка chunk или render не скрывает статическую ссылку на обзор. CourseCardProgress получает явный courseId и общий useCourseProgress/courseLearningResume, не scope текущего URL. Loading/empty/started/completed/unavailable-storage не меняют curriculum и milestones. Общий courseRouteScope используется navbar, CourseContext и paginator; неизвестный scope не получает Babylon links.

В каталоге один курс на desktop представлен двухколоночной карточкой, несколько — grid. `src/styles/platform.css` не меняет course/lab tokens. Мобильные CTA ≥44px, прогресс и следующий урок видимы без reliance on color; aria-labelledby, polite count, native progress. Проверять platform browser audit на 320/390/768/997/1024/1440 px, keyboard/touch switcher, overflow, ссылку без JS и отказ storage. F10 измеряет home после загрузки progress card.

## Проектные исходники

Канонический Markdown и история правок доступны в [GitHub](https://github.com/djakuzi/3d-academy/tree/main/docs). Учебные страницы сохраняют собственный Edit Link. Проектные исходники не копируются в статические ресурсы академии.
