import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const dir = join(__dirname, 'wgsl');
const read = (f: string) => readFileSync(join(dir, f), 'utf8');

// The shaders that draw the wards, and the blue, purple or green literals they may not carry.
const WARD = ['pods.fragment.wgsl', 'lattice.fragment.wgsl'];
const cold = /vec3<f32>\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*\)/g;

describe('ward palette', () => {
	it('keeps blue, purple and green out of the pods and the lattice', () => {
		for (const f of WARD) {
			const bad = [...read(f).matchAll(cold)]
				.map((m) => m.slice(1).map(Number))
				.filter(([r, g, b]) => Math.max(r, g, b) > 0.5 && (b > r + 0.2 || g > r + 0.2));
			expect(bad, f).toEqual([]);
		}
	});

	it('defines the palette in one chunk the ward shaders include', () => {
		const chunk = read('chunks/palette.wgsl');
		for (const c of ['WARM_WHITE', 'STEEL', 'RUST', 'BRICK'])
			expect(chunk).toContain(`const ${c}`);
		for (const f of [...WARD, 'town.fragment.wgsl'])
			expect(read(f)).toContain('#include<palette>');
		expect(readdirSync(dir).length).toBeGreaterThan(0);
	});
});
