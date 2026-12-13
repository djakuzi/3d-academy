---
slug: /project/agents/setup
---

# Подключение Skills

Источники: `.ai-core/academy/skills/` — общие skills, `.ai-core/babylon/skills/` — Babylon.js. Области применения определены `.ai-core/skill-ownership.json`. Исторический marketplace `babylon-academy-local` и ID общего плагина сохранены. Codex использует `.agents/plugins/marketplace.json` и `.codex-plugin/plugin.json` каждого плагина; Claude Code — `.ai-core/.claude-plugin/marketplace.json` и `.claude/settings.json`. В Claude Code CLAUDE.md импортирует корневой AGENTS.md.

Codex: в локальном marketplace установите `babylon-academy` и при работе с Babylon.js — `babylon-course`. Claude Code: подтвердите доверие проекту; при необходимости добавьте marketplace командой `/plugin marketplace add ./.ai-core`, затем установите `babylon-academy@babylon-academy-local` и `babylon-course@babylon-academy-local`. Проверьте `/plugin`, `/babylon-academy:curriculum-architect` и `/babylon-course:babylonjs-development`. Прежняя команда `/babylon-academy:babylonjs-development` заменена новой; обновите локальный кэш/перезагрузите плагины, чтобы исключить старую копию. При отсутствии обнаружения читайте SKILL.md напрямую.

Справка: https://developers.openai.com/plugins/build/plugins и https://code.claude.com/docs/en/plugins. Структурные проверки обоих плагинов прошли в [Verify №551](https://github.com/djakuzi/3d-academy/actions/runs/49164771647) на c7be833: 12 уникальных skills (11 общих и 1 Babylon). Реальная загрузка в обоих клиентах не проверена; это явное ограничение приёмки репозитория. До подтверждения используйте прямое чтение SKILL.md.

## Автоматический контроль

`npm test` в apps/academy проверяет наличие 12 канонических SKILL.md, совпадение имён с каталогами, обязательные метаданные, существование ссылок на канонические правила, единственного владельца каждого skill, существование курса и его AGENTS.md и согласованность обоих marketplace/manifest/settings и отсутствие повторного skill в двух плагинах. Это проверка структуры репозитория, не имитация загрузки в Codex/Claude Code. Реальную активацию необходимо подтвердить в соответствующем клиенте.
