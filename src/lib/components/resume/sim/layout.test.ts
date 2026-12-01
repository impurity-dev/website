import { describe, expect, it } from 'vitest';
import { wireKey } from '../viz/wires';
import { Cluster, NODES } from './cluster';
import { SCENARIOS, ScenarioRun } from './scenarios';
import { LAYOUT, nodeAt, WIRES } from './layout';

describe('the picture', () => {
	it('gives every node a box of its own, inside the frame', () => {
		expect([...LAYOUT.keys()].sort()).toEqual(NODES.map((n) => n.id).sort());
		const boxes = [...LAYOUT.values()];
		boxes.forEach((a, i) => {
			expect(a.x - a.w).toBeGreaterThanOrEqual(0);
			expect(a.x + a.w).toBeLessThanOrEqual(1);
			expect(a.y + a.h).toBeLessThan(0.96);
			for (const b of boxes.slice(i + 1)) {
				const apart = Math.abs(a.x - b.x) > a.w + b.w || Math.abs(a.y - b.y) > a.h + b.h;
				expect(apart).toBe(true);
			}
		});
	});

	it('finds the box under a point, and nothing in open space', () => {
		const { x, y } = LAYOUT.get('node-3')!;
		expect(nodeAt(x * 900 + 20, y * 500 - 30, 900, 500)).toBe('node-3');
		expect(nodeAt(2, 2, 900, 500)).toBeUndefined();
	});
});

describe('traffic', () => {
	it('only ever travels between nodes that have a line drawn between them', () => {
		const strays = new Set<string>();
		let seen = 0;
		for (const [i, scenario] of SCENARIOS.entries()) {
			const cluster = new Cluster(i + 1);
			cluster.run(8000);
			const playing = new ScenarioRun(scenario, cluster);
			for (let t = 0; t < 30_000; t += 60) {
				cluster.run(60);
				playing.tick();
				for (const p of cluster.packets) {
					seen++;
					if (!WIRES.has(wireKey(p.from, p.to))) strays.add(`${p.from} -> ${p.to}`);
				}
			}
		}
		expect(seen).toBeGreaterThan(10_000);
		expect([...strays]).toEqual([]);
	});
});
