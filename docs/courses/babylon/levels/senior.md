---
slug: /courses/babylon/levels/senior
---

# Профиль Senior

Проектный профиль компетенций Babylon.js, не учебный урок и не свидетельство приёмки. Доступность определяется каноническим levels.json. Уровень planned; темы и лаборатории ниже — требования к будущей реализации, не готовые материалы.

## Вход

Middle: архитектура, матрицы, материалы, UV, нормали, управление ресурсами и PBR.

## Результаты обучения

- Проследить vertex attributes → model/view/projection → clip/NDC → rasterization → fragment; объяснить depth/stencil и blending.
- Написать и диагностировать vertex/fragment GLSL, ShaderMaterial и Node Material, интерпретировать Lambert/Phong/BRDF.
- Реализовать тени, render targets, multipass, reflections и postprocessing; объяснить порядок проходов.
- Различать linear/sRGB, tone mapping, procedural noise и particles; проверить числовые ожидания и визуальный результат.

## Тематические области

Графический конвейер; координатные пространства; depth/stencil; GLSL; ShaderMaterial/Node Material; BRDF; shadow maps; render targets; multipass; reflections; postprocessing; color space; noise; particles.

## Границы глубины

Не повторять использование StandardMaterial или настройку PBR. Вывести механизм пикселя, но не строить собственный низкоуровневый renderer. Производительность проходов объяснять качественно; системные benchmarks и бюджеты — Expert.

## Лаборатории

Прослеживание преобразования вершины; depth/stencil и порядок blending; shader inputs; тени и render targets; linear/sRGB; сравнение эффектов.

## Самостоятельная практика

Predict, Implement, Debug, Compare, Build: реализовать собственный эффект и диагностировать ошибку координат, shader или порядка проходов.

## Итоговый проект

**Rendering Showcase**. Собственные графические эффекты с объяснением формирования пикселя. Эталон не заменяет самостоятельное решение.

## Критерии перехода

- Самостоятельные эффекты с собственным shader-кодом и объяснением стадий формирования пикселя.
- Воспроизводимые сравнения depth/blending и color space; проверяемые расчёты и фактические кадры.
- Ресурсы render targets и эффектов освобождаются, порядок проходов и компромиссы обоснованы.

Проверять применимые критерии по [стандарту практики](../../../education/practice/rules/practice-standard.md), [лабораторий](../../../education/laboratories/rules/laboratory-standard.md) и [независимой оценки](../../../education/assessment/rules/assessment-standard.md). Профиль не изменяет ready/planned, прогресс или version policy.
