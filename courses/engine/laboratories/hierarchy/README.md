# Локальные и мировые координаты

Установите локальное смещение ребёнка в 2 единицы и поверните родителя на +90°. Ожидается локальная позиция (2; 0; 0) и мировая (2; 0; −2). Экранная диаграмма XZ показывает тот же transform, который вычисляет граф сцены.

Из корня репозитория после установки зависимостей Academy под Node.js 22:

```sh
engine_preview_dir="$(mktemp -d)"
apps/academy/node_modules/.bin/tsc --strict --target ES2022 --module ES2022 --rootDir courses/engine --outDir "$engine_preview_dir" courses/engine/laboratories/hierarchy/main.ts
cp courses/engine/laboratories/hierarchy/index.html "$engine_preview_dir/laboratories/hierarchy/"
python3 -m http.server 8765 --bind 127.0.0.1 --directory "$engine_preview_dir"
```

Откройте <http://127.0.0.1:8765/laboratories/hierarchy/>.
