---
slug: /project/workflow/release-history
sidebar_position: 3
---

# История релизов и доказательства

Стабильные релизы, их исходники и отчёты сохраняются в Git. Исторический отчёт описывает только проверенный в нём SHA; он не является действующим стандартом и не подтверждает автоматически более поздний коммит. Не перемещать опубликованные теги.

| Релиз | Назначение |
| --- | --- |
| [v1.0.0](https://github.com/djakuzi/babylon-js-ai/releases/tag/v1.0.0) | Первый публичный курс Beginner |
| [v2.1.1](https://github.com/djakuzi/babylon-js-ai/releases/tag/v2.1.1) | Стабильная версия Foundation; [полная проверка и публикация](https://github.com/djakuzi/babylon-js-ai/actions/runs/48648777412) |

## Beginner v4.3.0

- Релиз [v4.3.0](https://github.com/djakuzi/3d-academy/releases/tag/v4.3.0) опубликован из SHA `9138f37113e6fb54403e3095adef0fa0b95f2dd7`; [CI run 50297472584](https://github.com/djakuzi/3d-academy/actions/runs/50297472584) завершён. Это подтверждает выпуск и технический workflow данного SHA, но не закрывает исторические педагогические замечания.
- Временный подробный [рабочий план и редакционные протоколы](https://github.com/djakuzi/3d-academy/blob/3d038a6b73b0a91c34fe995777fad85ad053a041/plans/beginner-educational-depth-upgrade.md) сохранён в неизменяемом снимке Git 3d038a6b73b0a91c34fe995777fad85ad053a041; удалён из рабочего дерева как временный артефакт. Сведения из него не являются подтверждением независимой педагогической аттестации.
- [Комплексный предрелизный CI](https://github.com/djakuzi/3d-academy/actions/runs/50279423985) на 3d038a6b73b0a91c34fe995777fad85ad053a041: Verify, F10, multi-course, браузер, Inspector V2, Security, лаборатории и четыре визуальных режима — success; публикационные задания штатно skipped.
- Для исторического кандидата E06 оставался открытым: редакционные оценки теории не равны независимым приёмкам по рубрике v2. Chromium не подтверждает Safari и реальные мобильные устройства.

## v4.4.0

Стабильный релиз [v4.4.0](https://github.com/djakuzi/3d-academy/releases/tag/v4.4.0) опубликован из SHA `f758467d8018e56d6d1e5d668efa78f6cc879bd9`. Полный [релизный CI](https://github.com/djakuzi/3d-academy/actions/runs/50624578047) завершился success: Verify, F10, multi-course, Engine review, browser, маршруты, лаборатории, четыре визуальных режима, composed-browser, Security, deploy и public-check.

[Public-check job](https://github.com/djakuzi/3d-academy/actions/runs/50624578047/job/156225370778) подтвердил точный публичный SHA `f758467d8018e56d6d1e5d668efa78f6cc879bd9`, 186 учебных маршрутов, 42 технических маршрута, 218 записей технического поиска и 90 удалённых ресурсов. Публичный сайт: https://djakuzi.github.io/3d-academy/.

Релиз включает Babylon.js Beginner и Game Engine Development Beginner (10 модулей, 24 урока, девять лабораторий). Независимая педагогическая проверка Engine владельцем остаётся ожидающей, как и указано в [релизных заметках](https://github.com/djakuzi/3d-academy/releases/tag/v4.4.0). Физические мобильные устройства не проверялись.

## Архив приёмки Foundation

Следующие отчёты сохранены в неизменяемом снимке Git 23d1adac7af801bee23e49a6f569a538606e875f. Из актуального дерева технических документов они удалены: это завершённые исследования и доказательства, а не инструкции к текущей реализации.

| Материал | Источник |
| --- | --- |
| Architecture 2.0 — проектирование и миграция | [foundation-architecture.md](https://github.com/djakuzi/babylon-js-ai/blob/23d1adac7af801bee23e49a6f569a538606e875f/docs/project/architecture/foundation-architecture.md) |
| Исследование структуры Blind | [foundation-blind-research.md](https://github.com/djakuzi/babylon-js-ai/blob/23d1adac7af801bee23e49a6f569a538606e875f/docs/project/workflow/foundation-blind-research.md) |
| Индивидуальная приёмка 72 уроков | [foundation-curriculum-acceptance.md](https://github.com/djakuzi/babylon-js-ai/blob/23d1adac7af801bee23e49a6f569a538606e875f/docs/project/workflow/foundation-curriculum-acceptance.md) |
| Содержательный аудит Beginner | [foundation-curriculum-audit.md](https://github.com/djakuzi/babylon-js-ai/blob/23d1adac7af801bee23e49a6f569a538606e875f/docs/project/workflow/foundation-curriculum-audit.md) |
| Индивидуальная приёмка 25 лабораторий | [foundation-laboratory-acceptance.md](https://github.com/djakuzi/babylon-js-ai/blob/23d1adac7af801bee23e49a6f569a538606e875f/docs/project/workflow/foundation-laboratory-acceptance.md) |
| Мастер-план Foundation | [foundation-plan.md](https://github.com/djakuzi/babylon-js-ai/blob/23d1adac7af801bee23e49a6f569a538606e875f/docs/project/workflow/foundation-plan.md) |
| Техническое качество и AI-инструменты | [foundation-quality-acceptance.md](https://github.com/djakuzi/babylon-js-ai/blob/23d1adac7af801bee23e49a6f569a538606e875f/docs/project/workflow/foundation-quality-acceptance.md) |
| Исходный аудит репозитория | [foundation-repository-audit.md](https://github.com/djakuzi/babylon-js-ai/blob/23d1adac7af801bee23e49a6f569a538606e875f/docs/project/workflow/foundation-repository-audit.md) |
| Приёмка UI/UX | [foundation-ui-acceptance.md](https://github.com/djakuzi/babylon-js-ai/blob/23d1adac7af801bee23e49a6f569a538606e875f/docs/project/workflow/foundation-ui-acceptance.md) |
| Индивидуальная приёмка 74 визуализаций | [foundation-visual-acceptance.md](https://github.com/djakuzi/babylon-js-ai/blob/23d1adac7af801bee23e49a6f569a538606e875f/docs/project/workflow/foundation-visual-acceptance.md) |
| Исторический инвентарь визуализаций | [foundation-visual-inventory.md](https://github.com/djakuzi/babylon-js-ai/blob/23d1adac7af801bee23e49a6f569a538606e875f/docs/project/workflow/foundation-visual-inventory.md) |
| QA первого релиза | [qa-audit.md](https://github.com/djakuzi/babylon-js-ai/blob/23d1adac7af801bee23e49a6f569a538606e875f/docs/project/workflow/qa-audit.md) |
| План и итог первого релиза | [release-plan.md](https://github.com/djakuzi/babylon-js-ai/blob/23d1adac7af801bee23e49a6f569a538606e875f/docs/project/workflow/release-plan.md) |

Визуальный инвентарь, используемый тестами, находится в [актуальной фикстуре](https://github.com/djakuzi/babylon-js-ai/blob/main/apps/academy/tests/fixtures/beginner-visual-placements.md). Правила независимой приёмки — в [стандарте проверок](../code/rules/verification.md) и [стандарте урока](../../education/lessons/rules/lesson-standard.md).

## Открытые ограничения

Исторические материалы об авторизованных сценариях Codex и Claude Code сохранены в административно закрытом [Issue #3](https://github.com/djakuzi/babylon-js-ai/issues/3); автоматизированная проверка manifests не заменяет фактическое выполнение. Остаточные advisory и их область воздействия — административно закрытый [Issue #4](https://github.com/djakuzi/babylon-js-ai/issues/4). Визуальная приёмка Chromium в desktop/mobile не является доказательством работы на всех браузерах, физических устройствах или полной доступности.

[Все релизы](https://github.com/djakuzi/babylon-js-ai/releases) · [Changelog](https://github.com/djakuzi/babylon-js-ai/blob/main/CHANGELOG.md)

## История экспериментов с зависимостями

Одноразовые workflows удалены из актуальной конфигурации после принятия проверенных версий либо завершения конкретного исследования. Их воспроизводимые исходники сохранены в Git; это не подтверждение безопасности более позднего lock.

| Эксперимент | Неизменяемый исходник |
| --- | --- |
| babylon-dependency-candidate | [Сценарий](https://github.com/djakuzi/babylon-js-ai/blob/8a2cdc6d8d794b01e70691411bec269a91f9a827/.github/workflows/babylon-dependency-candidate.yml) |
| combined-dependency-candidate | [Сценарий](https://github.com/djakuzi/babylon-js-ai/blob/8a2cdc6d8d794b01e70691411bec269a91f9a827/.github/workflows/combined-dependency-candidate.yml) |
| dependency-candidate | [Сценарий](https://github.com/djakuzi/babylon-js-ai/blob/8a2cdc6d8d794b01e70691411bec269a91f9a827/.github/workflows/dependency-candidate.yml) |
| documentation-dependency-candidate | [Сценарий](https://github.com/djakuzi/babylon-js-ai/blob/8a2cdc6d8d794b01e70691411bec269a91f9a827/.github/workflows/documentation-dependency-candidate.yml) |
| katex-dependency-candidate | [Сценарий](https://github.com/djakuzi/babylon-js-ai/blob/8a2cdc6d8d794b01e70691411bec269a91f9a827/.github/workflows/katex-dependency-candidate.yml) |
| selector-dependency-triage | [Сценарий](https://github.com/djakuzi/babylon-js-ai/blob/8a2cdc6d8d794b01e70691411bec269a91f9a827/.github/workflows/selector-dependency-triage.yml) |
| typescript-eslint-dependency-candidate | [Сценарий](https://github.com/djakuzi/babylon-js-ai/blob/8a2cdc6d8d794b01e70691411bec269a91f9a827/.github/workflows/typescript-eslint-dependency-candidate.yml) |
| technical-documentation-cleanup | [Сценарий](https://github.com/djakuzi/babylon-js-ai/blob/8a2cdc6d8d794b01e70691411bec269a91f9a827/.github/workflows/technical-documentation-cleanup.yml) |

Текущая процедура — [изменение дерева зависимостей](../code/rules/dependencies.md#изменение-дерева-зависимостей). Остаточные selector advisory не закрыты удалением диагностического workflow: сборки сохраняют проверки фактических графов, а [Issue #4](https://github.com/djakuzi/babylon-js-ai/issues/4) остаётся источником открытых ограничений.

## Архив разделения приложений

Временный [Reference inventory workflow](https://github.com/djakuzi/babylon-js-ai/blob/038aa72e14484655b77ad8a8a6f6186acf7f2a17/.github/workflows/product-finalization-inventory.yml) завершил исследования структуры и зависимостей. Он не является частью текущего release gate. Неизменяемые доказательства:

| Проверка | Источник |
| --- | --- |
| Исходная инвентаризация всех tracked файлов | [Inventory #1](https://github.com/djakuzi/babylon-js-ai/actions/runs/48772406995) |
| Очистка исторических документов | [Inventory #3](https://github.com/djakuzi/babylon-js-ai/actions/runs/48779078813) |
| Отсутствие прямых потребителей устаревших файлов Academy | [Inventory #4](https://github.com/djakuzi/babylon-js-ai/actions/runs/48781095140) |
| Проверка архивных ссылок и npm-кандидат Documentation | [Inventory #6](https://github.com/djakuzi/babylon-js-ai/actions/runs/48781875254) |
| Базовая регрессия разделённых приложений | [CI #390](https://github.com/djakuzi/babylon-js-ai/actions/runs/48794756601) |
| Проверка масштабируемости и 127 бюджетных критериев | [F10 #10](https://github.com/djakuzi/babylon-js-ai/actions/runs/48795232246) |

Эти свидетельства относятся к конкретным историческим SHA, не к будущему выпуску. Действующие проверки маршрутов, границ приложений, генерации, client graphs, безопасности и масштабируемости остаются в штатном CI.

## Приёмка кандидата 3.0.0

Кандидат Product Finalization принят технически без публикации. [Неизменяемый архив рабочего плана](https://github.com/djakuzi/babylon-js-ai/blob/b0bbaed79b8afd1dfb24ebbced0dbe15df835bbc/docs/project/workflow/product-finalization.md) и [журнал разработки](https://github.com/djakuzi/babylon-js-ai/blob/b0bbaed79b8afd1dfb24ebbced0dbe15df835bbc/CHANGELOG.md) сохранены.

[CI №403](https://github.com/djakuzi/babylon-js-ai/actions/runs/48806850195), SHA b0bbaed79b8afd1dfb24ebbced0dbe15df835bbc: 14/14 verification jobs, 325/325 Academy unit, 14/14 Documentation unit, F10 127/127, четыре визуальных режима, лаборатории, Inspector V2, security. Публикация не запрашивалась. Подробные результаты, сравнение 3830 PNG и ограничения визуальной оценки — в [полном архиве приёмки](https://github.com/djakuzi/3d-academy/blob/20ed486594f5c9cf54ba065deb95b06434e39de7/docs/project/workflow/release-history.md#приёмка-кандидата-300).

## Финальная приёмка перед выпуском 3.0.0

[CI №404](https://github.com/djakuzi/babylon-js-ai/actions/runs/48844163760), SHA 6c1553c6690c836ca69657af254e94160d435ce8: 14/14 verification jobs success после архивирования временного плана. Проверены независимые приложения, 105 маршрутов, 472 файла композиции, четыре визуальных режима, F10 127/127 и security. Между №403 и №404 учебные файлы, runtime, CSS и четыре lock-файла сохранены.

[Подробные исторические доказательства](https://github.com/djakuzi/3d-academy/blob/20ed486594f5c9cf54ba065deb95b06434e39de7/docs/project/workflow/release-history.md#финальная-приёмка-перед-выпуском-300) относятся только к этому кандидату. Наличие успешного CI не означает публикацию. Ограничения реальных устройств, Safari, авторизованных AI-сценариев (#3) и рассмотренных Moderate advisory (#4) сохраняются.

## Приёмка Architecture Evolution

A01–A10 технически приняты без публикации. [Полный архив рабочего плана](https://github.com/djakuzi/3d-academy/blob/97d449c9c23f43eea8f653ff15a3389d76d2f0d2/plans/architecture-evolution.md) сохранён в неизменяемом Git SHA; действующие контракты находятся в [архитектуре платформы](../architecture/index.md) и профильных правилах. Архив не является новым релизом.

| Проверенный SHA | Доказательство |
| --- | --- |
| [c7be833](https://github.com/djakuzi/3d-academy/commit/c7be8330d66531cf175bd231fd71351580373e1d) | [Verify №551](https://github.com/djakuzi/3d-academy/actions/runs/49164771647): 15 обязательных jobs success, 483/483 Academy tests, 296 визуальных размещений, F10 127/127; [Multi-course isolation №40](https://github.com/djakuzi/3d-academy/actions/runs/49164771638) success |
| [97d449c](https://github.com/djakuzi/3d-academy/commit/97d449c9c23f43eea8f653ff15a3389d76d2f0d2) | [Verify №552](https://github.com/djakuzi/3d-academy/actions/runs/49167453478): 9 обязательных jobs success после фиксации доказательств; дополнительные visual/scalability/multi-course gates не запускались |

Тег v4.0.0 остаётся на [95f0108](https://github.com/djakuzi/3d-academy/commit/95f010834aad73d07c82e78b1036c8b30bc139b1). Production audit прошёл с нулём выявленных уязвимостей, 30 moderate в полном dev install не означают нулевого риска. Представительная AI-оценка четырёх визуальных режимов не заменяет оценку каждого состояния человеком. Открытые UX-A05-01–03, реальные устройства и активация Codex/Claude Code остаются в архиве и не выдаются за проверенные или исправленные. Новый архивный коммит не меняет исполняемую реализацию; его собственный CI учитывается отдельно. Деплой, public-check и новый release не запрашивались.

Полный прежний архитектурный обзор с историей PF07–PF10 и A01–A10 сохранён в [архиве 0d437e4](https://github.com/djakuzi/3d-academy/blob/0d437e450eb9ae4c315e0684e637e79b3cd3c22a/docs/project/architecture/index.md). Действующие контракты распределены по разделам Academy. UX-доработки завершены на ffa6216: [Verify №557, попытка 2](https://github.com/djakuzi/3d-academy/actions/runs/49175098096), 13 обязательных jobs success; публикации не было. Реальная активация клиентов и физические устройства отдельно не подтверждены.

## Academy Evolution — предрелизная приёмка 4.1.0

Рабочие планы [Academy Evolution](https://github.com/djakuzi/3d-academy/blob/4a0bca4e1a40b9791f504a1b63255215a97c710e/plans/academy-evolution.md) и [Platform Foundation](https://github.com/djakuzi/3d-academy/blob/4a0bca4e1a40b9791f504a1b63255215a97c710e/plans/platform-foundation.md) архивированы по неизменяемому SHA 4a0bca4e1a40b9791f504a1b63255215a97c710e; финальные доказательства E11 здесь дополняют архив. E01–E10 реализованы, ручная статическая приёмка инструкций не заменяет авторизованную проверку Codex/Claude Code. Версионный монитор [первый запуск](https://github.com/djakuzi/3d-academy/actions/runs/49289183463) успешен.

| Проверенный SHA | Доказательство |
| --- | --- |
| 4a0bca4e1a40b9791f504a1b63255215a97c710e | [Verify](https://github.com/djakuzi/3d-academy/actions/runs/49293172130) success: 493/493 Academy, 17/17 Documentation, 157 Academy routes, 77 legacy redirects, 72 lesson sidebars, 42 Documentation routes, 14 combined browser checks, лаборатории, Inspector V2, security (12 findings, unreviewed=[], passed:true) |
| 4a0bca4e1a40b9791f504a1b63255215a97c710e | [Multi-course](https://github.com/djakuzi/3d-academy/actions/runs/49293172188) success |
| 4f7375fa6596681289fa73d9e5063c11df89fa85 | [Scalability](https://github.com/djakuzi/3d-academy/actions/runs/49290531525) success; предыдущий SHA, не замена релизного gate |

На предрелизном SHA все 154 защищённых Babylon blobs (72 MDX) совпали с baseline ffa621642a8db1a417097319e02f54536f383e0e; изменялись только AGENTS в course tree. Учебные версии, locks и UI сохранены. E12 завершён: [v4.1.0](https://github.com/djakuzi/3d-academy/releases/tag/v4.1.0), SHA d97e7835631365fa64a5b819ee3ed42659b54429, [релизный CI](https://github.com/djakuzi/3d-academy/actions/runs/49303118132) — 18/18 jobs success, включая четыре визуальных режима, scalability, security, deploy, public-check и release. Публичный SHA подтверждён, 157 учебных и 42 технических маршрута, 11 release browser smoke checks. Ограничения реальной активации клиентов, физических устройств и остаточных рассмотренных advisory сохраняются.

### Архив инструментов миграции платформы

Одноразовый [migration-inventory.mjs](https://github.com/djakuzi/3d-academy/blob/d97e7835631365fa64a5b819ee3ed42659b54429/scripts/platform/migration-inventory.mjs) и [его тесты](https://github.com/djakuzi/3d-academy/blob/d97e7835631365fa64a5b819ee3ed42659b54429/scripts/platform/migration-inventory.test.mjs) сохраняются в релизном снимке. После завершения миграции они не участвуют в обычном CI. Постоянные architecture inventory, проверки границ, legacy redirects, PWA и security сохранены.

## Beginner Quality Upgrade — v4.2.0

Стабильный [v4.2.0](https://github.com/djakuzi/3d-academy/releases/tag/v4.2.0) опубликован 16 декабря 2026 UTC, SHA 99d9cf9af0bf2720e4ad786952b65166e5d2516c. [Релизный CI](https://github.com/djakuzi/3d-academy/actions/runs/49927594874) — 19/19 задач success. [Public Check](https://github.com/djakuzi/3d-academy/actions/runs/49927594874/job/153896182441) подтвердил точный SHA, 157 учебных и 42 технических маршрута, 208 записей технического поиска и 90 удалённых ресурсов. Два предыдущих сбоя HTTP 503 устранены на уровне ограниченного повторного запроса без ослабления проверки точных байтов. Протоколы приёмки сохранены в [Issue #8](https://github.com/djakuzi/3d-academy/issues/8); административное закрытие задач #3, #4 и #8 само по себе не подтверждает устранение их ограничений.

Оценки уроков этого выпуска относятся к прежней рубрике; отсутствие дефектов при такой приёмке не доказывает полноту фундаментальной теории по новой рубрике v2. Технические и визуальные доказательства переиспользуются только по правилам регрессии. Авторизованные AI-клиенты, независимая человеческая учебная приёмка, Safari и физические устройства отдельно не подтверждены.
