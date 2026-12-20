import { createFixedStep } from '../../runtime/time/fixedStep.js';

export function compareSchedule(rate: number, stalled: boolean) {
  let fixedUpdates = 0;
  let fixedDistance = 0;
  let variableDistance = 0;
  const speed = 3;
  const sim = createFixedStep({ stepSeconds: 1 / 60, maxUpdates: 5 }, seconds => {
    fixedUpdates++;
    fixedDistance += speed * seconds;
  });

  let previousMs = 0;
  let stats = sim.advance(0);
  for (let frame = 1; frame <= rate; frame++) {
    const timestamp = frame * 1000 / rate;
    if (stalled && timestamp >= 200 && timestamp < 700) continue;
    variableDistance += speed * (timestamp - previousMs) / 1000;
    previousMs = timestamp;
    stats = sim.advance(timestamp);
  }
  return { fixedUpdates, fixedDistance, variableDistance, ...stats };
}
