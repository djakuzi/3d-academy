# Первый кадр WebGL2

Запускаемый пример к модулю «Первый кадр». Из корня репозитория после установки зависимостей Academy под Node.js 22:

```sh
engine_preview_dir="$(mktemp -d)"
apps/academy/node_modules/.bin/tsc --strict --target ES2022 --module ES2022 --rootDir courses/engine --outDir "$engine_preview_dir" courses/engine/examples/first-frame/main.ts
cp courses/engine/examples/first-frame/index.html "$engine_preview_dir/examples/first-frame/"
python3 -m http.server 8765 --bind 127.0.0.1 --directory "$engine_preview_dir"
```

Откройте <http://127.0.0.1:8765/examples/first-frame/>. После запуска в центре должен появиться бирюзовый треугольник. Приостановка останавливает счётчик кадров. После освобождения ресурсов новый запуск должен начать счёт заново. Измените ширину окна и проверьте, что Canvas остаётся в пределах страницы.

Координаты первого примера задаются прямо в пространстве отсечения с `w = 1`. Квадрат диапазона от −1 до +1 отображается на прямоугольный viewport, поэтому форма в пикселях зависит от его пропорций. Преобразования из мирового пространства и коррекция пропорций появятся в модулях матриц и камеры.
