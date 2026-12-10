import { describe, expect, it } from 'vitest';
import { systemTemplates } from './templates';
import { isStageMismatch } from './stageGeometry';
import { nodeSize } from './graphGeometry';
import { createDemoWorkspace } from './demo';

function overlaps(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

describe('built-in template layout', () => {
  it('places every component in its own stage column', () => {
    for (const template of systemTemplates) {
      for (const node of template.nodes) expect(isStageMismatch(node.data.stage, node.position), `${template.name}: ${node.data.label}`).toBe(false);
    }
  });

  it('never overlaps component cards, also in the demo workspace', () => {
    const groups = [...systemTemplates.map(t => ({ name: t.name, nodes: t.nodes })), ...createDemoWorkspace().journeys.map(j => ({ name: j.name, nodes: j.nodes }))];
    for (const group of groups) {
      const boxes = group.nodes.map(node => { const size = nodeSize(node); return { label: node.data.label, x: node.position.x, y: node.position.y, w: size.width, h: size.height }; });
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        expect(overlaps(boxes[i], boxes[j]), `${group.name}: ${boxes[i].label} / ${boxes[j].label}`).toBe(false);
      }
    }
  });
});
