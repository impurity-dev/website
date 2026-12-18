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
            const bad = [...read(f).matchAll(cold)].map((m) => m.slice(1).map(Number)).filter(([r, g, b]) => Math.max(r, g, b) > 0.5 && (b > r + 0.2 || g > r + 0.2));
            expect(bad, f).toEqual([]);
        }
    });

    it('defines the palette in one chunk the ward shaders include', () => {
        const chunk = read('chunks/palette.wgsl');
        for (const c of ['OUR_LIGHT', 'LAMP', 'BONE', 'STEEL', 'RUST', 'BRICK']) expect(chunk).toContain(`const ${c}`);
        for (const f of [...WARD, 'town.fragment.wgsl']) expect(read(f)).toContain('#include<palette>');
        expect(readdirSync(dir).length).toBeGreaterThan(0);
    });

    // three owners of colour: what we make, what the world is, what the Watcher grows
    const OURS_ONLY = /\bOUR_LIGHT\b/;
    const WATCHER = /\b(CRIMSON|BLOOD|EMBER|EMBER_DEEP|EMBER_HOT)\b/;
    const shaders = readdirSync(dir).filter((f) => f.endsWith('.wgsl'));

    it('keeps our light out of everything that is the Watcher’s', () => {
        for (const f of ['watcher.fragment.wgsl', 'monolith.fragment.wgsl', 'ocean.fragment.wgsl', 'city.fragment.wgsl']) expect(read(f), f).not.toMatch(OURS_ONLY);
    });

    it('keeps the Watcher’s red out of what we make: the spray and the portal ours', () => {
        for (const f of ['spray.fragment.wgsl']) {
            const ours = read(f).split('// ours:')[1] ?? '';
            expect(ours, f).toContain('OUR_LIGHT');
            expect(ours, f).not.toMatch(WATCHER);
        }
        expect(shaders.length).toBeGreaterThan(10);
    });

    it('gives the world a lamp-light that is dimmer and more orange than ours', () => {
        const rgb = (name: string) => [...read('chunks/palette.wgsl').matchAll(new RegExp(`const ${name} = vec3<f32>\\(([^)]*)\\)`, 'g'))][0][1].split(',').map(Number);
        const [ours, lamp] = [rgb('OUR_LIGHT'), rgb('LAMP')];
        expect(Math.max(...lamp)).toBeLessThan(Math.max(...ours));
        expect(lamp[2] / lamp[0]).toBeLessThan(ours[2] / ours[0]);
    });
});
