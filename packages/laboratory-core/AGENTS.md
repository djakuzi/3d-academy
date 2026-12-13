# AGENTS — Laboratory Core

Область: packages/laboratory-core. Сначала прочитать корневой AGENTS.md и docs/project/code/rules/dependencies.md.

Публичные точки входа: cleanupScope.ts и renderGate.ts. Чистые lifecycle-операции не импортируют приложение, другой пакет, курс, Babylon.js, React и browser API. SceneFactory и управление GPU принадлежат конкретному курсу. Сохранять одноразовое освобождение ресурсов, обработку исключений и решение о рендеринге по переданному состоянию.

Проверки: apps/academy npm run verify, тесты architecture-boundaries и проекции runtime; при изменении lifecycle — браузерные лаборатории. Генерируемые копии не редактировать. При изменении публичного пути синхронизировать projection generator и все его потребители.
