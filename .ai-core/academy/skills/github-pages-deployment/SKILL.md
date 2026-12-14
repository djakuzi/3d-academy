---
name: github-pages-deployment
description: Диагностирует CI, проверяет статические артефакты и выполняет разрешённую публикацию GitHub Pages.
---

# github-pages-deployment

## Когда применять
CI failure, workflow, compose-preview, проверка релизного кандидата или явно разрешённая публикация.

## Входы
Точный SHA, ветка, run/job/artifact, release intent, deployment base и действующие gates. Перед работой прочитай AGENTS.md, ближайшие инструкции владельца и `docs/project/workflow/rules/git-and-release.md` от корня репозитория.

## Порядок
1. Различай обычный verification, site-only publish и стабильный release; проверь trigger, permissions и соответствие SHA.
2. Разбери первичную ошибку по логам и зависимостям jobs. Не ослабляй тесты, security, проверку Inspector и состав gates ради зелёного CI.
3. Проверь build, route manifests, integrity обоих артефактов и composed preview; при разрешённой публикации проверь текущий HEAD, публичный SHA и неизменяемость тега.

## Результат и проверка
Результат: точные run/job/artifact, причины сбоя и фактические статусы gates. Не публикуй без явного разрешения, не считай queued/skipped/cancelled успешными. Применяй `docs/project/code/rules/verification.md` для записи фактических доказательств и ограничений.
