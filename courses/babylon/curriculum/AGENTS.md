# AGENTS — Учебная программа

Перед изменениями прочитать корневой AGENTS.md и [учебную архитектуру](../../../docs/education/curriculum/index.md), [стандарт урока](../../../docs/education/lessons/rules/lesson-standard.md), [правила проверок](../../../docs/project/code/rules/verification.md). Канонический реестр Beginner — beginner/registry.json; уроки находятся в каталогах модулей рядом с ним.

Один источник метаданных уровня, один ID и один канонический файл урока. Расширять программу только в согласованной области релиза; не публиковать planned-уроки. Сохранять ID, slug, prerequisites и совместимость прогресса. Новые внутренние ссылки используют канонические /courses/babylon/learn/{level}/{lessonId}/ и /courses/babylon/{level}/; прежние адреса поддерживаются только как redirects, не как цели новых ссылок. Не копировать инструкции проекта; применять подходящий skill и проверять код, факты, педагогическую цель и визуализации.

Интерактивные компоненты Babylon подключать из `@site/src/generated/babylon-runtime/demonstrations/`, статические иллюстрации — из `@site/src/generated/babylon-runtime/illustrations/`. Канонический код хранится в runtime и assets курса, не в generated. Не использовать удалённые `@site/src/demonstrations/` и app runtime adapters.
