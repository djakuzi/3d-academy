export interface FrameScheduler {
  request(callback: FrameRequestCallback): number;
  cancel(handle: number): void;
}

export function createFrameLoop(
  scheduler: FrameScheduler,
  render: FrameRequestCallback,
) {
  let pending: number | undefined;
  let running = false;

  function frame(timestamp: number) {
    pending = undefined;

    try {
      render(timestamp);
    } catch (error) {
      stop();
      throw error;
    }

    if (running && pending === undefined) pending = scheduler.request(frame);
  }

  function start() {
    if (running) return;
    running = true;
    pending = scheduler.request(frame);
  }

  function stop() {
    running = false;
    if (pending === undefined) return;
    scheduler.cancel(pending);
    pending = undefined;
  }

  return { start, stop };
}
