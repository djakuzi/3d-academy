import { transform } from '../../runtime/math/mat4.js';
import { SceneNode } from '../../runtime/scene/scene.js';

export const parentPosition = [2, 0, 0] as const;

export function childPosition(degrees: number, offset: number) {
  const pivot = new SceneNode<string>();
  const child = new SceneNode('child');
  pivot.attach(child);
  pivot.transform.position = parentPosition;
  pivot.transform.yaw = degrees * Math.PI / 180;
  child.transform.position = [offset, 0, 0];

  const [entry] = pivot.snapshot();
  if (!entry) throw new Error('В снимке отсутствует дочерний узел.');
  return transform(entry.world, [0, 0, 0, 1]);
}
