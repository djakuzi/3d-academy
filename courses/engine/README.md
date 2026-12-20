# Game Engine Development

Beginner — первый доступный уровень курса. [Карта программы и границы уровней](curriculum/index.md). Изучение начинается с первого кадра WebGL2 и заканчивается собственной интерактивной сценой с управляемым объектом.

- [Первый кадр WebGL2](examples/first-frame/README.md)
- [Лаборатория времени](laboratories/fixed-step/README.md)
- [Лаборатория графа сцены](laboratories/hierarchy/README.md)
- [Лаборатория камеры](laboratories/projection/README.md)
- [Самостоятельный проект](curriculum/beginner/project/beginner-project-signal-beacons.mdx) и [запуск эталона](examples/signal-beacons/README.md)

Для строгой компиляции примеров и лаборатории, проверки учебного реестра, разбора написанных MDX и тестов движка выполните из корня репозитория после установки зависимостей Academy под Node.js 22:

```sh
node courses/engine/tests/verify.mjs
```

Изолированную сборку для проверки девяти лабораторий из точного Git-коммита создаёт `node courses/engine/scripts/build-review.mjs`. Независимая педагогическая проверка всех 24 уроков по [рубрике v2](../../docs/education/assessment/rules/assessment-standard.md) запланирована владельцем после релиза; автоматический отчёт сборки не является результатом этой оценки.
