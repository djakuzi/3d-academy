---
slug: /apps/documentation/verification
sidebar_position: 6
---

# Проверки Academy

Локальная команда npm run verify выполняется в apps/academy. Она включает валидацию curriculum, unit-тесты, lint, TypeScript, сборку и проверку состава маршрутов. Независимые примеры устанавливаются и собираются отдельно.

## Выборочные unit-тесты

Из `apps/academy` после `npm ci`:

```bash
npm run test:list
npm run test:suite -- architecture
npm run test:suite -- tooling
npm test
```

Доступные области: architecture, platform, learning, babylon, tooling, release. Каноническое распределение файлов — `apps/academy/scripts/test-suites.json`: каждый unit-тест в scripts/ и его подкаталогах зарегистрирован ровно один раз относительным путём от scripts/. Выборочный запуск выполняет тот же pretest, проверяет целостность списка и запускает только одну указанную область. `npm test` рекурсивно сверяет инвентарь с реестром и выполняет полный набор без фильтрации, а `npm run verify` дополнительно проверяет приложение целиком. Выборочные тесты предназначены для локальной итерации и не заменяют обязательные CI, браузерные, security и release gates.

## Проверки CI

| Задание | Что проверяет |
| --- | --- |
| verify | Учебные данные, код, типы, сборку, самостоятельные примеры и целостность артефакта |
| browser | Учебный поиск, прогресс, навигацию, WebGL, самостоятельные примеры и Inspector V2 |
| routes | Все учебные маршруты по общему manifest, desktop-dark и mobile-light |
| laboratories | Интерактивные лаборатории, их состояние, жизненный цикл и наблюдаемые результаты |
| visuals | Инвентарь размещений визуализаций в четырёх viewport/theme режимах при явном visual audit или выпуске |
| security | Locked dependency audit, Inspector QA lock и review конкретных advisory |

Скриншоты, JSON-отчёты и исходный Git SHA сохраняются в CI artifacts. Не смешивать наличие рендера с независимой оценкой геометрии и учебного результата.

## Границы проверки

Standalone Academy: postbuild и браузерные проверки требуют отсутствия docs/, project-sources/ и project-search.json; учебный navbar не содержит технического меню. Это требование действует именно для самостоятельного build.

В объединённом Pages preview техническая документация доступна под docs/, но не становится частью Academy. Отдельная проверка composed-browser проверяет оба контекста и технические поисковые якоря. Public-check использует отдельный combined contract: оба SHA, точные HTML и индексы, публичные маршруты и интерактивные сценарии. Прежние проверки 404 для /docs/ остаются только в standalone Academy. Фактическая публичная проверка обязательна после авторизованного выпуска.

Общие критерии доказательств — [проверки кода](../../../project/code/rules/verification.md), технический build — [Documentation](../../documentation/index.md).
