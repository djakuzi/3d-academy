export interface FixedStepOptions {
  stepSeconds: number;
  maxUpdates: number;
}

export function createFixedStep(
  { stepSeconds, maxUpdates }: FixedStepOptions,
  update: (seconds: number) => void,
) {
  if (!Number.isFinite(stepSeconds) || stepSeconds <= 0 ||
      !Number.isSafeInteger(maxUpdates) || maxUpdates < 1) {
    throw new RangeError('Требуются положительный шаг и целое число обновлений.');
  }

  let previousMs: number | undefined;
  let remainder = 0;
  let discardedSeconds = 0;
  // Floating-point rounding can leave an integral step a fraction short.
  const roundingTolerance = stepSeconds * 1e-9;

  return {
    advance(timestampMs: number) {
      if (!Number.isFinite(timestampMs) || (previousMs !== undefined && timestampMs < previousMs)) {
        throw new RangeError('Ожидается конечная монотонная метка времени.');
      }

      if (previousMs !== undefined) remainder += (timestampMs - previousMs) / 1000;
      previousMs = timestampMs;
      const due = Math.floor((remainder + roundingTolerance) / stepSeconds);
      const updates = Math.min(due, maxUpdates);
      discardedSeconds += (due - updates) * stepSeconds;
      remainder = Math.max(0, remainder - due * stepSeconds);

      for (let count = 0; count < updates; count++) update(stepSeconds);
      return { updates, remainderSeconds: remainder, discardedSeconds };
    },
    reset() {
      previousMs = undefined;
      remainder = 0;
      discardedSeconds = 0;
    },
  };
}
