import { identity, multiply, rotationY, scaling, translation, type Mat4 } from '../math/mat4.js';
import type { Vec3 } from '../math/vec3.js';

export interface Transform {
  position: Vec3;
  yaw: number;
  scale: Vec3;
}

export function localMatrix(transform: Transform): Mat4 {
  const { position, yaw, scale } = transform;
  return multiply(translation(position), multiply(rotationY(yaw), scaling(scale)));
}

export class SceneNode<T> {
  #parent?: SceneNode<T>;
  #children = new Set<SceneNode<T>>();

  readonly transform: Transform = { position: [0, 0, 0], yaw: 0, scale: [1, 1, 1] };

  constructor(readonly content?: T) {}

  attach(child: SceneNode<T>) {
    let ancestor = this.#parent;
    while (ancestor && ancestor !== child) {
      ancestor = ancestor.#parent;
    }
    if (child === this || ancestor === child) throw new Error('В графе сцены возникнет цикл.');
    child.detach();
    this.#children.add(child);
    child.#parent = this;
  }

  detach() {
    if (this.#parent) this.#parent.#children.delete(this);
    this.#parent = undefined;
  }

  snapshot() {
    const entries: { content: T; world: Mat4 }[] = [];
    function collect(node: SceneNode<T>, parentWorld: Mat4) {
      const world = multiply(parentWorld, localMatrix(node.transform));
      if (node.content !== undefined) entries.push({ content: node.content, world });
      for (const child of node.#children) collect(child, world);
    }
    collect(this, identity());
    return entries;
  }
}
