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

Авторизованные сценарии Codex и Claude Code отслеживаются в [Issue #3](https://github.com/djakuzi/babylon-js-ai/issues/3); автоматизированная проверка manifests не заменяет фактическое выполнение. Остаточные advisory и их область воздействия — [Issue #4](https://github.com/djakuzi/babylon-js-ai/issues/4). Визуальная приёмка Chromium в desktop/mobile не является доказательством работы на всех браузерах, физических устройствах или полной доступности.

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

Рабочий план Product Finalization завершил роль активного документа; его [полный неизменяемый архив](https://github.com/djakuzi/babylon-js-ai/blob/b0bbaed79b8afd1dfb24ebbced0dbe15df835bbc/docs/project/workflow/product-finalization.md) сохранён. Исторический [журнал разработки до очистки](https://github.com/djakuzi/babylon-js-ai/blob/b0bbaed79b8afd1dfb24ebbced0dbe15df835bbc/CHANGELOG.md) также сохранён без потери записей. Действующие правила находятся в профильных разделах, не в архиве.

[CI №403](https://github.com/djakuzi/babylon-js-ai/actions/runs/48806850195), SHA b0bbaed79b8afd1dfb24ebbced0dbe15df835bbc: все 14 verification jobs success; публикация не запрашивалась. Это проверенный кандидат, не опубликованный релиз.

| Критерий | Доказательство |
| --- | --- |
| Academy: 325/325 unit, 78 routes, оба standalone examples | [Verify](https://github.com/djakuzi/babylon-js-ai/actions/runs/48806850195/job/150071875864) |
| Documentation: 14/14 unit, 27 routes и metadata, 94 search sections, 108 JS assets без запрещённых модулей | [Independent verify](https://github.com/djakuzi/babylon-js-ai/actions/runs/48806850195/job/150071684610) |
| Совпадение SHA и целостность 472 файлов | [Compose](https://github.com/djakuzi/babylon-js-ai/actions/runs/48806850195/job/150076547042) |
| Девять combined browser checks, включая все четыре режима интерактивных состояний, видимость фокуса, поиск, retry, forced-colors и мобильное меню | [Browser](https://github.com/djakuzi/babylon-js-ai/actions/runs/48806850195/job/150076770396) · [Evidence](https://github.com/djakuzi/babylon-js-ai/actions/runs/48806850195/artifacts/16535867953) |
| Getting Started, Official Inspector V2, standalone browser | [Browser](https://github.com/djakuzi/babylon-js-ai/actions/runs/48806850195/job/150076547025) |
| Лаборатории и маршруты | [Laboratories](https://github.com/djakuzi/babylon-js-ai/actions/runs/48806850195/job/150076547054) · [Routes](https://github.com/djakuzi/babylon-js-ai/actions/runs/48806850195/job/150076546985) |
| Четыре визуальных режима, 74 placement | [CI №403](https://github.com/djakuzi/babylon-js-ai/actions/runs/48806850195) |
| F10: 72 actual / 572 synthetic lessons, 78 / 583 routes, 127/127 budgets, исходный manifest неизменён | [F10](https://github.com/djakuzi/babylon-js-ai/actions/runs/48806850195/job/150071876157) · [Evidence](https://github.com/djakuzi/babylon-js-ai/actions/runs/48806850195/artifacts/16536797514) |
| Security: 12 fingerprints, unreviewed=[], passed:true, High/Critical=0 | [Security](https://github.com/djakuzi/babylon-js-ai/actions/runs/48806850195/job/150085083099) · [Evidence](https://github.com/djakuzi/babylon-js-ai/actions/runs/48806850195/artifacts/16538195199) |

Независимая регрессия [CI №389](https://github.com/djakuzi/babylon-js-ai/actions/runs/48782233873) и [CI №396](https://github.com/djakuzi/babylon-js-ai/actions/runs/48798328434): сопоставлено 3830 PNG (2807 идентичны; 1023 с различиями), один случай изменения высоты обусловлен динамическим статусом измерения FPS. Просмотр репрезентативных кадров и наиболее заметных различий не выявил существенной регрессии. Это не индивидуальная оценка каждого кадра; подтверждение математических моделей и учебных материалов опирается на неизменность источников и актуальные тесты. 72 урока, модели лабораторий и оба standalone examples сохранены относительно v2.1.1; изменения в curriculum/levels.json ограничены позиционированием. Ограничения физических устройств, Safari, авторизованных AI-сценариев (#3), согласованных Moderate advisory (#4) сохраняются. Окончательный выпуск требует нового полного CI после очистки, отдельного разрешения публикации и public-check точного выпущенного SHA.

## Финальная приёмка перед выпуском 3.0.0

[CI №404](https://github.com/djakuzi/babylon-js-ai/actions/runs/48844163760), SHA 6c1553c6690c836ca69657af254e94160d435ce8: 14/14 verification jobs success после архивирования временного плана, включая отсутствие его активных потребителей, 325/325 Academy unit, 14/14 Documentation unit, 105 маршрутов, 472 файла композиции, девять combined browser checks, все четыре режима визуального аудита и интерактивности, Getting Started, Official Inspector V2, лаборатории и [F10 127/127](https://github.com/djakuzi/babylon-js-ai/actions/runs/48844163760/job/150192017556). [Security review](https://github.com/djakuzi/babylon-js-ai/actions/runs/48844163760/job/150206189993): 12 fingerprints, unreviewed=[], passed:true; [артефакт](https://github.com/djakuzi/babylon-js-ai/actions/runs/48844163760/artifacts/16555289233). Между №403 и №404 все 113 файлов curriculum/labs/examples и четыре lock-файла идентичны; runtime и CSS не изменены. Временно заблокированный deploy снимается в отдельном release-коммите по согласованному выпуску, а не изменением предыдущего проверенного SHA. Сам выпуск требует повторных обязательных checks на новом SHA, строгого Security review, проверки фактического Pages и успешного GitHub Release. История не утверждает, что публикация уже выполнена; актуальное состояние — [GitHub Releases](https://github.com/djakuzi/babylon-js-ai/releases/latest).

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
