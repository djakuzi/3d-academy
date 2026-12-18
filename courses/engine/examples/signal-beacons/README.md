# Сигнальные маяки

Эталон проекта Beginner. Сначала выполните самостоятельное [задание и проверки](../../curriculum/beginner/project/beginner-project-signal-beacons.mdx).

Из корня репозитория после установки зависимостей Academy под Node.js 22:

```sh
engine_preview_dir="$(mktemp -d)"
apps/academy/node_modules/.bin/tsc --strict --target ES2022 --module ES2022 --rootDir courses/engine --outDir "$engine_preview_dir" courses/engine/examples/signal-beacons/main.ts
cp courses/engine/examples/signal-beacons/index.html "$engine_preview_dir/examples/signal-beacons/"
python3 -m http.server 8765 --bind 127.0.0.1 --directory "$engine_preview_dir"
```

Откройте <http://127.0.0.1:8765/examples/signal-beacons/>. Переведите фокус в область управления. Стрелки или WASD перемещают дрон. Маяк активируется в радиусе 0,75 единицы на плоскости. Сцена показывает число активированных маяков. Кнопка сброса возвращает игру к началу.

Renderer выводит непрозрачную геометрию простым цветом с градиентом по локальной позиции. Этот градиент помогает различать стороны и работает без модели освещения. Три маяка используют один GPU mesh. После ухода со страницы цикл, слушатели ввода и GPU-ресурсы освобождаются.
