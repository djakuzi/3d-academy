# AGENTS — Learning Core

Область: packages/learning-core. Сначала прочитать корневой AGENTS.md и docs/project/code/rules/dependencies.md.

Публичные точки входа перечислены в README.md. core, navigation, search, assessment и snapshot — чистые операции, получают данные и courseId явно. load.mjs — отдельный Node IO адаптер, не импортировать его из клиентской модели. Не зависеть от приложения, конкретного курса, движка, React, Docusaurus или browser storage. Сохранять локальные ID, схемы, семантику поиска, навигации и prerequisite; менять декларации .d.mts вместе с реализацией.

Проверки: из apps/academy npm run test и npm run verify; architecture-boundaries.test.mjs и architecture-inventory.test.mjs проверяют границы. Изменения контракта проверять у всех реальных потребителей. Не добавлять пакетный manifest или зависимости ради переименования путей.
