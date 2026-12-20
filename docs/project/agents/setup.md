---
slug: /project/agents/setup
---

# Подключение Skills

Источники: `.ai-core/academy/skills/` — общие skills, `.ai-core/courses/babylon/skills/` — Babylon.js. Области применения определены `.ai-core/skill-ownership.json`. Исторический marketplace `babylon-academy-local` и ID общего плагина сохранены. Codex использует `.agents/plugins/marketplace.json` и `.codex-plugin/plugin.json` каждого плагина; Claude Code — `.ai-core/.claude-plugin/marketplace.json` и `.claude/settings.json`. В Claude Code CLAUDE.md импортирует корневой AGENTS.md.

Codex: в локальном marketplace установите `babylon-academy` и при работе с Babylon.js — `babylon-course`. Claude Code: подтвердите доверие проекту; при необходимости добавьте marketplace командой `/plugin marketplace add ./.ai-core`, затем установите `babylon-academy@babylon-academy-local` и `babylon-course@babylon-academy-local`. Проверьте `/plugin`, `/babylon-academy:curriculum-architect` и `/babylon-course:babylonjs-development`. Команда `/babylon-course:babylonjs-development` сохраняется при переносе плагина в `.ai-core/courses/babylon/`. Обновите marketplace и перезагрузите установленные плагины, если клиент продолжает использовать прежний путь. Историческая команда `/babylon-academy:babylonjs-development` не является действующей. При отсутствии обнаружения читайте SKILL.md напрямую.

Справка: https://developers.openai.com/plugins/build/plugins и https://code.claude.com/docs/en/plugins. До переноса пути структурные проверки обоих плагинов прошли в [Verify №551](https://github.com/djakuzi/3d-academy/actions/runs/49164771647) на c7be833: 12 уникальных skills (11 общих и 1 Babylon). Новый путь требует повторного CI и реальной загрузки в обоих клиентах; это явное ограничение приёмки репозитория. До подтверждения используйте прямое чтение SKILL.md.

Для Game Engine Development выберите `engine-course` в том же marketplace. В Claude Code используется `engine-course@babylon-academy-local`. Команда курса — `/engine-course:engine-beginner`. Канонический источник — `.ai-core/courses/engine/skills/engine-beginner/SKILL.md`.

## Автоматический контроль

`npm test` в apps/academy проверяет наличие 19 канонических SKILL.md (11 общих, 7 Babylon.js и 1 Engine), совпадение имён с каталогами, обязательные метаданные, существование ссылок на канонические правила, единственного владельца каждого skill, существование курса и его AGENTS.md и согласованность обоих marketplace/manifest/settings и отсутствие повторной регистрации skill. Проверяется структура корней academy и courses/<courseId>; старый отдельный корень Babylon не допускается. Это проверка структуры репозитория, не имитация загрузки в Codex/Claude Code. Реальную активацию необходимо подтвердить в соответствующем клиенте.

Проверить также обнаружение `/babylon-course:babylon-beginner` и остальных пяти level skills; их выбор зависит от courseId и levelId, а не от доступности команды в клиенте. Наличие команды не означает разрешение менять учебный контент.

## Проверка реальной активации

В доверенном checkout точного SHA отдельно для Codex и Claude Code подтвердить: обнаружены три плагина и 19 уникальных skills; общий skill выбирается для платформенной задачи, Babylon level skill — только для соответствующего курса и уровня. Выполнить пробный read-only запрос по Beginner и planned Junior, проверить отсутствие записи в учебные источники и отказ от чужого курса при отсутствии регистрации. Сохранить версию клиента, SHA, фактическое имя активированного skill и результат запроса; не считать просмотр Markdown, marketplace JSON или прохождение unit-теста активацией клиента. При недоступном клиенте использовать прямое чтение SKILL.md, отметив runtime sign-off открытым.
