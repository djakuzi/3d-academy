export function drawingBufferSize(width: number, height: number, ratio: number) {
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}
