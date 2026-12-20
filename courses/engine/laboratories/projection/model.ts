import { orthographic, perspective, transform } from '../../runtime/math/mat4.js';

export const initialProjection = {
  mode: 'perspective' as 'perspective' | 'orthographic',
  depth: 4,
  degrees: 90,
  aspect: 1,
};

export function projectSquare({ mode, depth, degrees, aspect }: typeof initialProjection) {
  const projection = mode === 'orthographic'
    ? orthographic(4, aspect, 1, 12)
    : perspective(degrees * Math.PI / 180, aspect, 1, 12);
  const [clipX, clipY, clipZ, w] = transform(projection, [0.5, 0.5, -depth, 1]);
  const x = clipX / w;
  const y = clipY / w;
  return { x, y, z: clipZ / w, w };
}
