# AGENTS — Техническое приложение Documentation

Самостоятельное приложение Docusaurus. Прочитать [корневые инструкции](../../AGENTS.md), [обзор Documentation](../../docs/apps/documentation/index.md) и [правила документации](../../docs/project/workflow/rules/documentation.md).

- Канонический контент — ../../docs/. Не копировать Markdown и не импортировать Academy, Babylon runtime, учебные модели или компоненты.
- Сохранять явные slug, корректные относительные ссылки и единственное членство каждого постоянного документа в sidebars.cjs. Поиск индексирует только docs. Разделять знания по владельцам, а не по историческому URL.
- Deployment определяется config/platform.json и scripts/platform/deployment.cjs. Публичная композиция с Academy — только release tooling.
- Выполнять npm ci и npm run verify в apps/documentation. Сохранять собственные TypeScript, unit, build и search checks. Не возвращать Babylon.js, ESLint, Prettier или typescript-eslint без реального потребителя и проверки границ.
