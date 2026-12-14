import { describe, expect, it } from 'vitest';
import { wireKey } from '../viz/wires';
import { LAYOUT, nodeAt, WIRES } from './layout';
import { SCENARIOS, ScenarioRun } from './scenarios';
import { NODES, Pipeline } from './system';

describe('the picture', () => {
	it('gives every node a box of its own, inside the frame', () => {
		expect([...LAYOUT.keys()].sort()).toEqual(NODES.map((n) => n.id).sort());
		const boxes = [...LAYOUT.values()];
		boxes.forEach((a, i) => {
			expect(a.x - a.w).toBeGreaterThanOrEqual(0);
			expect(a.x + a.w).toBeLessThanOrEqual(1);
			expect(a.y + a.h).toBeLessThanOrEqual(1);
			for (const b of boxes.slice(i + 1)) {
				const apart = Math.abs(a.x - b.x) > a.w + b.w || Math.abs(a.y - b.y) > a.h + b.h;
				expect(apart).toBe(true);
			}
		});
	});

	it('finds the box under a point, and nothing in open space', () => {
		const { x, y } = LAYOUT.get('graph-w')!;
		expect(nodeAt(x * 900, y * 600 + 10, 900, 600)).toBe('graph-w');
		expect(nodeAt(2, 2, 900, 600)).toBeUndefined();
	});

	it(
		'only ever sends traffic between nodes that have a line drawn between them',
		{ tags: ['integration'] },
		() => {
			const strays = new Set<string>();
			let seen = 0;
			for (const [i, scenario] of SCENARIOS.entries()) {
				const pipeline = new Pipeline(i + 1);
				pipeline.run(5000);
				const playing = new ScenarioRun(scenario, pipeline);
				for (let t = 0; t < 20_000; t += 60) {
					pipeline.run(60);
					playing.tick();
					for (const p of pipeline.packets) {
						seen++;
						if (!WIRES.has(wireKey(p.from, p.to))) strays.add(`${p.from} -> ${p.to}`);
					}
				}
			}
			expect(seen).toBeGreaterThan(10_000);
			expect([...strays]).toEqual([]);
		}
	);
});
