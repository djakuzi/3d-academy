---
slug: /courses/babylon/version-monitor
---

# Мониторинг версий Babylon.js

Подтверждённая учебная версия принадлежит courses/babylon/learning-versions.json. Rolling документация, latest npm и новый GitHub Release не являются подтверждением совместимости.

## Источники и запуск

Workflow Course / Babylon version monitor выполняется каждый понедельник в 06:17 UTC, вручную и при изменении самого монитора. Локально из чистого Git checkout с Node.js 22: `node scripts/platform/babylon-version-monitor.mjs`. Без npm install, без изменения manifest/lock, с read-only permissions. Проверяется pinned policy трёх учебных npm-проектов. Источники: [GitHub Releases](https://github.com/BabylonJS/Babylon.js/releases), [npm Core](https://www.npmjs.com/package/@babylonjs/core) и [npm Inspector](https://www.npmjs.com/package/@babylonjs/inspector). Сопоставляются последний опубликованный стабильный GitHub Release и оба npm latest dist-tag; prerelease не считается кандидатом.

| Статус отчёта | Значение |
| --- | --- |
| current | Все источники совпадают с учебной версией |
| update-available | Источники согласованы, стабильный кандидат новее |
| sources-disagree | Источники не согласованы; кандидат не назначается |
| source-error | Запрос или данные невалидны; кандидат не назначается |
| upstream-behind | Источники согласованы, но ниже pinned; требуется разбор |

Последние три статуса завершают монитор ненулевым кодом, сохраняя отчёт при наличии валидного локального checkout. Обнаружение кандидата не является провалом учебной сборки и не разрешает upgrade. JSON artifact содержит SHA, время, версию, исходные URLs, наблюдаемые версии/ошибки и потенциальный scope.

## Анализ влияния

Для кандидата или неопределённого результата отчёт перечисляет ready/review уроки доступных уровней по модулям, runtime, модели лабораторий, иллюстрации, примеры, manifest/lock и planned уровни отдельно. Это консервативный инвентарь для review, не перечень доказанных API breakages. Не объявлять весь курс несовместимым только по наличию новой версии.

Отдельное исследование кандидата сравнивает release notes и pinned исходники по всему диапазону, фактическое использование API, deprecated/removed API и требования зависимостей. Затем сужает scope с доказательствами, проверяет кандидат в изолированном checkout, npm audit, типы, сборку, браузер, визуализации и изменённый учебный материал. Применять [правила зависимостей](../../../project/code/rules/dependencies.md) и [протокол проверок](../../../project/code/rules/verification.md). Только отдельное согласованное изменение после приёмки обновляет policy, locks и историю evidence. Монитор не создаёт PR, issue, release, tag или Pages deployment.
