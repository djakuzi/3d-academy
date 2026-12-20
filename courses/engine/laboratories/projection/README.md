# Перспектива и ортография

Эксперимент использует матрицы из учебного движка. Предскажите размер квадрата после удвоения расстояния в каждом режиме. Сравните координаты верхнего правого угла и значение w. При квадратном буфере, дистанции 4 и FOV 90° координаты x и y близки к 0,125. В ортографической проекции высотой 4 они равны 0,25 независимо от дистанции.

Из корня репозитория после установки зависимостей Academy под Node.js 22:

```sh
engine_preview_dir="$(mktemp -d)"
apps/academy/node_modules/.bin/tsc --strict --target ES2022 --module ES2022 --rootDir courses/engine --outDir "$engine_preview_dir" courses/engine/laboratories/projection/main.ts
cp courses/engine/laboratories/projection/index.html "$engine_preview_dir/laboratories/projection/"
python3 -m http.server 8765 --bind 127.0.0.1 --directory "$engine_preview_dir"
```

Откройте <http://127.0.0.1:8765/laboratories/projection/>.
