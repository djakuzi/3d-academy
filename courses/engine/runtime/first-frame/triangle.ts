import { drawingBufferSize } from '../render/drawingBuffer.js';
import { linkProgram } from '../render/program.js';

const vertexSource = `#version 300 es
layout(location = 0) in vec2 position;

void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const fragmentSource = `#version 300 es
precision mediump float;
out vec4 color;

void main() {
  color = vec4(0.28, 0.86, 0.74, 1.0);
}`;

export function createTriangleRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2');
  if (!gl) throw new Error('WebGL2 недоступен. Проверьте поддержку и настройки браузера.');

  const program = linkProgram(gl, vertexSource, fragmentSource);
  const buffer = gl.createBuffer();
  const vertices = gl.createVertexArray();
  if (!buffer || !vertices) {
    if (buffer) gl.deleteBuffer(buffer);
    if (vertices) gl.deleteVertexArray(vertices);
    gl.deleteProgram(program);
    throw new Error('Не удалось создать ресурсы геометрии.');
  }

  gl.bindVertexArray(vertices);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
     0.0,  0.7,
    -0.7, -0.6,
     0.7, -0.6,
  ]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);

  let disposed = false;

  return {
    draw(ratio: number) {
      if (disposed || gl.isContextLost()) return;
      const size = drawingBufferSize(canvas.clientWidth, canvas.clientHeight, ratio);
      if (canvas.width !== size.width) canvas.width = size.width;
      if (canvas.height !== size.height) canvas.height = size.height;
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(0.08, 0.1, 0.15, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.bindVertexArray(vertices);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
      gl.useProgram(null);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      gl.deleteVertexArray(vertices);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
