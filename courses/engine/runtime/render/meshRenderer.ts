import { drawingBufferSize } from './drawingBuffer.js';
import { multiply, type Mat4 } from '../math/mat4.js';
import type { Vec3 } from '../math/vec3.js';
import type { Geometry } from './geometry.js';
import { linkProgram } from './program.js';

const vertex = `#version 300 es
layout(location = 0) in vec3 position;
uniform mat4 mvp;
out vec3 localPosition;
void main() {
  localPosition = position;
  gl_Position = mvp * vec4(position, 1.0);
}`;

const fragment = `#version 300 es
precision mediump float;
in vec3 localPosition;
uniform vec3 tint;
out vec4 color;
void main() {
  float variation = clamp(0.76 + 0.25 * localPosition.y + 0.12 * localPosition.z, 0.6, 1.0);
  color = vec4(tint * variation, 1.0);
}`;

export interface RenderMesh {
  geometry: Geometry;
  color: Vec3;
}

function upload(gl: WebGL2RenderingContext, geometry: Geometry) {
  const vao = gl.createVertexArray();
  const vertexBuffer = gl.createBuffer();
  const indexBuffer = gl.createBuffer();
  if (!vao || !vertexBuffer || !indexBuffer) {
    if (vao) gl.deleteVertexArray(vao);
    if (vertexBuffer) gl.deleteBuffer(vertexBuffer);
    if (indexBuffer) gl.deleteBuffer(indexBuffer);
    throw new Error('Не удалось создать GPU-буферы геометрии.');
  }
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, geometry.positions, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geometry.indices, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);

  return { vao, vertexBuffer, indexBuffer, count: geometry.indices.length };
}

export function createMeshRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2');
  if (!gl) throw new Error('Для этой сцены нужен доступный WebGL2.');

  const program = linkProgram(gl, vertex, fragment);
  const mvp = gl.getUniformLocation(program, 'mvp');
  const tint = gl.getUniformLocation(program, 'tint');
  if (!mvp || !tint) {
    gl.deleteProgram(program);
    throw new Error('Программа WebGL не содержит нужных uniforms.');
  }

  const meshes = new Map<Geometry, ReturnType<typeof upload>>();
  let disposed = false;

  return {
    draw(
      entries: readonly { content: RenderMesh; world: Mat4 }[],
      viewProjection: (aspect: number) => Mat4,
      ratio: number,
      depthTest = true,
    ) {
      if (disposed || gl.isContextLost()) return;
      const size = drawingBufferSize(canvas.clientWidth, canvas.clientHeight, ratio);
      if (canvas.width !== size.width) canvas.width = size.width;
      if (canvas.height !== size.height) canvas.height = size.height;
      const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
      if (!width || !height) return;
      const camera = viewProjection(width / height);

      gl.viewport(0, 0, width, height);
      if (depthTest) gl.enable(gl.DEPTH_TEST);
      else gl.disable(gl.DEPTH_TEST);
      gl.clearColor(0.07, 0.10, 0.17, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(program);
      for (const { content, world } of entries) {
        const { geometry, color } = content;
        let mesh = meshes.get(geometry);
        if (!mesh) {
          mesh = upload(gl, geometry);
          meshes.set(geometry, mesh);
        }
        gl.bindVertexArray(mesh.vao);
        gl.uniformMatrix4fv(mvp, false, multiply(camera, world));
        gl.uniform3f(tint, ...color);
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      }
      gl.bindVertexArray(null);
      gl.useProgram(null);
    },
    readCenterPixel() {
      const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
      if (disposed || gl.isContextLost() || !width || !height) return null;
      const rgba = new Uint8Array(4);
      gl.readPixels(Math.floor(width / 2), Math.floor(height / 2), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
      return rgba;
    },
    resourceCounts() {
      return { meshes: meshes.size, buffers: meshes.size * 2, programs: Number(!disposed) };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const { vao, vertexBuffer, indexBuffer } of meshes.values()) {
        gl.deleteVertexArray(vao);
        gl.deleteBuffer(vertexBuffer);
        gl.deleteBuffer(indexBuffer);
      }
      meshes.clear();
      gl.deleteProgram(program);
    },
  };
}
