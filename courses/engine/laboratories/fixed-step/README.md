# Шаг симуляции

Управляемый опыт к урокам о фиксированном шаге и ограничении догоняющих обновлений. Выберите 30, 60 или 120 кадров за секунду, сравните две модели и добавьте паузу.

Из корня репозитория после установки зависимостей Academy под Node.js 22:

```sh
engine_preview_dir="$(mktemp -d)"
apps/academy/node_modules/.bin/tsc --strict --target ES2022 --module ES2022 --rootDir courses/engine --outDir "$engine_preview_dir" courses/engine/laboratories/fixed-step/main.ts
cp courses/engine/laboratories/fixed-step/index.html "$engine_preview_dir/laboratories/fixed-step/"
python3 -m http.server 8765 --bind 127.0.0.1 --directory "$engine_preview_dir"
```

Откройте <http://127.0.0.1:8765/laboratories/fixed-step/>. При ровном расписании обе модели проходят 3 единицы. Включение паузы меняет результат фиксированного режима из-за бюджета в пять обновлений на кадр. Расписание моделируется из выбранной частоты, числа не зависят от скорости компьютера.
