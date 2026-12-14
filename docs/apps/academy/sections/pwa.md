---
slug: /apps/academy/pwa
---

# PWA и офлайн-режим

## Scope и установка

PWA относится только к учебному приложению. Manifest и иконки генерируются при production build, scope соответствует baseUrl. Service worker не перехватывает /docs/, запросы с query и release-info.json. Офлайн-снимок загружается по отдельному действию пользователя: каждый файл сверяется с SHA-256 production build, готовность выставляется только после полного сохранения. При обновлении worker ожидает согласия или закрытия старых клиентов; офлайн-копия предыдущей версии очищается, локальный прогресс не затрагивается. Внешние ссылки и техническая документация не входят в офлайн-пакет. Браузерная проверка не заменяет ручную установку на физических устройствах.

Одна PWA на всю Academy. Manifest name/short_name и site title берутся из deployment.name, start_url/scope относительны manifest location, исторический manifest id сохраняется при Pages rename. Offline inventory включает все доступные курсы и shell; выбор per-course packages не реализован. Historical cache prefix и PWA dismissal не переименовываются: activation удаляет только устаревшие caches своего точного scope, REMOVE — только текущую копию. Старые scope/cache не мигрируются и не очищаются автоматически.

## Жизненный цикл

Active service worker координирует cache mutation и обновление между вкладками. DOWNLOAD/REMOVE/REQUEST_UPDATE взаимоисключающие в пределах живого worker. Protocol 2 передаёт явное разрешение активации waiting worker только при отсутствии активной операции, затем блокирует новые cache mutations. REMOVE сообщает отказ storage и допускает retry. Root блокирует повторное/offline обновление, отображает failed/unconfirmed update; прежние workers используют legacy explicit activation. Это не постоянная распределённая блокировка после завершения worker.

## Проверки

VM-тесты покрывают failed hash cleanup, retry, removal denial и busy update arbitration. Проверять отсутствие автоматической загрузки курса, общий бюджет офлайн-пакета 150 MiB, отсутствие WebGL на главной, локальный прогресс после offline reload и удаления кэша, понятный fallback. Проверять manifest, установку, офлайн-урок, WebGL, прогресс, удаление и обновление.

Локальный two-version PWA audit использует production assets без изменения файлов, отдельный origin и изменённый release version сгенерированного worker; проверяет waiting/approval, конфликт download/update между вкладками, reload, сохранность данных, cache isolation и явную повторную загрузку. Отчёт pwa-update.json привязан к SHA. Это не проверка двух опубликованных сборок; установка в ОС и обновление между реально опубликованными версиями требуют дополнительной проверки.

[Хранилище](progress.md#владение-браузерным-хранилищем) · [Проверки Academy](verification.md).
