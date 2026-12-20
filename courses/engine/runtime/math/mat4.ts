import { cross, dot, length, normalize, subtract, type Vec3 } from './vec3.js';

export type Mat4 = Float32Array;
export type Vec4 = readonly [x: number, y: number, z: number, w: number];

export function identity(): Mat4 {
  return new Float32Array([
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1,
  ]);
}

export function multiply(left: Mat4, right: Mat4): Mat4 {
  const result = new Float32Array(16);
  // Each Mat4 stores exactly four columns of four values.
  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      const offset = column * 4;
      result[offset + row] =
        left[row]! * right[offset]! +
        left[4 + row]! * right[offset + 1]! +
        left[8 + row]! * right[offset + 2]! +
        left[12 + row]! * right[offset + 3]!;
    }
  }
  return result;
}

export function transform(matrix: Mat4, [x, y, z, w]: Vec4): Vec4 {
  return [
    matrix[0]! * x + matrix[4]! * y + matrix[8]! * z + matrix[12]! * w,
    matrix[1]! * x + matrix[5]! * y + matrix[9]! * z + matrix[13]! * w,
    matrix[2]! * x + matrix[6]! * y + matrix[10]! * z + matrix[14]! * w,
    matrix[3]! * x + matrix[7]! * y + matrix[11]! * z + matrix[15]! * w,
  ];
}

export function translation([x, y, z]: Vec3): Mat4 {
  const result = identity();
  result.set([x, y, z], 12);
  return result;
}

export function scaling([x, y, z]: Vec3): Mat4 {
  const result = identity();
  result[0] = x;
  result[5] = y;
  result[10] = z;
  return result;
}

export function rotationY(radians: number): Mat4 {
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);
  return new Float32Array([
    cosine, 0, -sine, 0,
    0, 1, 0, 0,
    sine, 0, cosine, 0,
    0, 0, 0, 1,
  ]);
}

function checkFrustum(aspect: number, near: number, far: number) {
  if (![aspect, near, far].every(Number.isFinite) || aspect <= 0 || near <= 0 || far <= near) {
    throw new RangeError('Ожидаются положительные aspect и near, а также far > near.');
  }
}

export function perspective(fovY: number, aspect: number, near: number, far: number): Mat4 {
  checkFrustum(aspect, near, far);
  if (fovY <= 0 || fovY >= Math.PI || !Number.isFinite(fovY)) {
    throw new RangeError('Вертикальный FOV должен быть между 0 и π радиан.');
  }
  const focal = 1 / Math.tan(fovY / 2);
  return new Float32Array([
    focal / aspect, 0, 0, 0,
    0, focal, 0, 0,
    0, 0, (far + near) / (near - far), -1,
    0, 0, (2 * far * near) / (near - far), 0,
  ]);
}

export function orthographic(height: number, aspect: number, near: number, far: number): Mat4 {
  checkFrustum(aspect, near, far);
  if (height <= 0 || !Number.isFinite(height)) {
    throw new RangeError('Высота ортографической области должна быть положительной.');
  }
  return new Float32Array([
    2 / (height * aspect), 0, 0, 0,
    0, 2 / height, 0, 0,
    0, 0, 2 / (near - far), 0,
    0, 0, (far + near) / (near - far), 1,
  ]);
}

export function lookAt(eye: Vec3, target: Vec3, up: Vec3): Mat4 {
  const back = normalize(subtract(eye, target));
  const lateral = cross(up, back);
  if (length(lateral) < 1e-8) {
    throw new RangeError('Взгляд и вертикаль должны задавать невырожденный базис.');
  }
  const right = normalize(lateral);
  const cameraUp = cross(back, right);
  return new Float32Array([
    right[0]!, cameraUp[0], back[0], 0,
    right[1]!, cameraUp[1], back[1], 0,
    right[2]!, cameraUp[2], back[2], 0,
    -dot(right, eye), -dot(cameraUp, eye), -dot(back, eye), 1,
  ]);
}
