---
slug: /examples
sidebar_position: 1
---

# Самостоятельные примеры

First Scene и Lunar Outpost — отдельные TypeScript/Vite-приложения. Они демонстрируют переход от учебной лаборатории к самостоятельной реализации Babylon.js и не требуют установленных зависимостей Academy или Documentation.

| Проект | Учебное назначение | Канонические исходники |
| --- | --- | --- |
| First Scene | Первая рабочая 3D-сцена, камера, освещение, объект | [courses/babylon/examples/first-scene](https://github.com/djakuzi/3d-academy/tree/main/courses/babylon/examples/first-scene) |
| Lunar Outpost | Эталон итогового проекта Beginner, композиция сцены и управление | [courses/babylon/examples/lunar-outpost](https://github.com/djakuzi/3d-academy/tree/main/courses/babylon/examples/lunar-outpost) |

Оба приложения используют Babylon.js Core 9.39.0, TypeScript 5.9.3 и Vite 7.3.8. Источник точных версий — package.json и package-lock.json каждого примера. Требуется Node.js ветки 22, не ниже 22.12.0.

## Локальный запуск

Из корня репозитория перейти в нужный каталог: courses/babylon/examples/first-scene или courses/babylon/examples/lunar-outpost. Команды для каждого проекта одинаковы:

```bash
npm ci
npm run dev
```

Открыть URL из терминала. Для проверки production после остановки dev-сервера:

```bash
npm run build
npm run preview
```

Build проверяет TypeScript без emit и собирает Vite-артефакт. Preview обслуживает этот артефакт. Не использовать dev-сервер как production hosting.

## Ответственность исходников

| Проект | Файл | Ответственность |
| --- | --- | --- |
| First Scene | src/main.ts | Canvas, Engine, render loop, освобождение ресурсов |
| First Scene | src/world.ts | Построение канонической сцены |
| Lunar Outpost | src/main.ts | Engine, ResizeObserver, подписки, dispose |
| Lunar Outpost | src/outpostWorld.ts | Построение сцены и управление ею |
| Lunar Outpost | src/outpostModel.ts | Размеры, пресеты и чистая модель оценки |

Lunar Outpost не моделирует физику, текстуры, тени и оборудование интерьера. Панели окон декоративные. Жилой модуль имеет действительный дверной проём. Это эталон для сравнения после самостоятельного решения, а не обязательный шаблон.

## Связь с Academy

Штатный генератор apps/academy/scripts/generators/generate-references.mjs копирует world.ts, outpostModel.ts и outpostWorld.ts в src/generated/reference. Направление данных одностороннее: courses/babylon/examples → generated Academy. Примеры не импортируют приложение и не используют его generated-файлы. Изменять канонические исходники в courses/babylon/examples, а не их копии.

Правила генерации описаны в [генерируемых исходниках](../../../apps/academy/rules/generated-sources.md). Изменение канонической сцены требует согласованной проверки учебной лаборатории и самостоятельной сборки.

## Проверки и добавление примера

CI собирает зарегистрированные standalone-проекты отдельно через `scripts/release/build-standalone.cjs` и `config/npm-projects.json`; артефакт содержит SHA и перечень владельцев, а браузерный аудит сверяет его с реестром. Новый проект без собственного browser adapter блокирует проверку. Browser audit standalone-audit.cjs проверяет фактическое WebGL-изображение, движение камеры First Scene, ракурсы и режимы Lunar Outpost, resize и повторное открытие, отсутствие ошибок. Getting Started independent exercise проверяется отдельным сценарием; Inspector V2 имеет собственную временную зависимость и проверку. Пиксельный smoke не доказывает правильность каждой геометрической детали или самостоятельное выполнение задания.

Новый пример добавлять, если он проверяет конкретный результат обучения, не дублирует лабораторию без причины и может запускаться независимо. Определить входную точку, источник сцены, модель и lifecycle; закрепить зависимости, обновить связи с curriculum и генератором только при действительном использовании кода. Добавить независимую сборку, соответствующий browser scenario и рубрику самостоятельного задания. Сохранять evidence точного SHA. Не добавлять пример в публичный учебный каталог как готовый до приёмки.

См. [стандарт урока](../../../education/lessons/rules/lesson-standard.md), [границы зависимостей](../../../project/code/rules/dependencies.md), [проверки](../../../project/code/rules/verification.md).
