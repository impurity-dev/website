import { describe, expect, it } from 'vitest';
import { MAW } from '$lib/engine/voxels/maw';
import { SHADERS, ShaderManager } from './manager';

/** A number as WGSL source has it here: always with a point. */
const wgslFloat = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(v));

/** Module-scope declarations a composed WGSL source introduces. */
const declarations = (source: string) =>
	[...source.matchAll(/^\s*(?:fn|struct|const)\s+(\w+)/gm)].map((m) => m[1]);

/**
 * A subset of WGSL's reserved words that read like ordinary variable names. Node can't
 * compile WGSL, and one bad module invalidates the whole frame (black screen).
 */
const RESERVED =
	/\b(?:let|var(?:<\w+>)?|const|fn|struct)\s+(?:active|attribute|common|filter|from|handle|layout|match|meta|mod|module|move|new|partition|patch|precision|ref|resource|self|set|shared|smooth|target|type|use|varying)\b/;

describe('ShaderManager (bundled WGSL)', () => {
	const manager = new ShaderManager();

	describe.each(SHADERS)('%s', (name) => {
		const { vertexSource, fragmentSource } = manager.get(name);

		it('has fully resolved includes', () => {
			expect(vertexSource).not.toContain('#include');
			expect(fragmentSource).not.toContain('#include');
		});

		it('defines the entry points Lite expects', () => {
			expect(vertexSource).toMatch(/@vertex\s+fn mainVertex\(input: VertexInput\)/);
			expect(fragmentSource).toMatch(/@fragment\s+fn mainFragment\(input: VertexOutput\)/);
		});

		it.each(['vertex', 'fragment'] as const)('%s stage has no duplicate declarations', (stage) => {
			const names = declarations(stage === 'vertex' ? vertexSource : fragmentSource);
			expect(names.length).toBeGreaterThan(0);
			expect(new Set(names).size).toBe(names.length);
		});

		it('only reads varyings that VertexOutput declares', () => {
			const struct = vertexSource.match(/struct VertexOutput \{([^}]*)\}/)![1];
			const fields = new Set([...struct.matchAll(/(\w+)\s*:/g)].map((m) => m[1]));
			const main = fragmentSource.slice(fragmentSource.indexOf('fn mainFragment'));
			const read = [...main.matchAll(/\binput\.(\w+)/g)].map((m) => m[1]);
			expect(read.filter((name) => !fields.has(name))).toEqual([]);
		});

		it('declares no reserved words as identifiers', () => {
			for (const source of [vertexSource, fragmentSource]) {
				expect(source).not.toMatch(RESERVED);
			}
		});

		it('does not declare anything Lite generates in its prelude', () => {
			for (const source of [vertexSource, fragmentSource]) {
				expect(source).not.toMatch(/struct\s+(VertexInput|ShaderUniforms|ShaderSystemUniforms)\b/);
				expect(source).not.toMatch(/@group\(/);
				expect(source).not.toMatch(/\bvar<uniform>/);
			}
		});

		it('contains no GLSL leftovers', () => {
			for (const source of [vertexSource, fragmentSource]) {
				expect(source).not.toMatch(
					/\b(gl_Position|gl_FragColor|attribute|varying|uniform|precision)\b|\bvec[234]\(|void main/
				);
			}
		});

		it('declares the same VertexOutput struct in both stages', () => {
			const struct = (source: string) => source.match(/struct VertexOutput \{[^}]*\}/)?.[0];
			expect(struct(vertexSource)).toBeDefined();
			expect(struct(vertexSource)).toBe(struct(fragmentSource));
		});
	});

	it('caches composed sources', () => {
		expect(manager.get('ocean')).toBe(manager.get('ocean'));
	});

	it('composes injected sources', () => {
		const custom = new ShaderManager(
			{
				'./wgsl/ocean.vertex.wgsl': '#include<common>\nV',
				'./wgsl/ocean.fragment.wgsl': '#include<common>\nF'
			},
			{ './wgsl/chunks/common.wgsl': 'C' }
		);
		expect(custom.get('ocean')).toEqual({ vertexSource: 'C\nV', fragmentSource: 'C\nF' });
	});

	it('throws a clear error when a stage is missing', () => {
		const custom = new ShaderManager({ './wgsl/sky.vertex.wgsl': 'V' }, {});
		expect(() => custom.get('sky')).toThrow('Missing fragment shader for "sky"');
	});
});

describe('light swelling through the lattice', () => {
	const manager = new ShaderManager();
	const SKINS = ['lattice', 'place', 'pods'] as const;
	const call = (source: string) => {
		const from = source.indexOf('let swell = swellLight(');
		return source.slice(from, source.indexOf(';', from));
	};

	it.each(SKINS)('%s carries a swell of light, and moves no cube for it', (name) => {
		const { vertexSource, fragmentSource } = manager.get(name);
		expect(call(fragmentSource)).toContain('time');
		expect(vertexSource).not.toContain('swellLight');
		expect(vertexSource).not.toMatch(/cellPhase|structureRipple/);
	});

	it('runs along each structure from its root, each in its own time', () => {
		expect(call(manager.get('lattice').fragmentSource)).toContain(
			'swellLight(input.vAlong, input.vWorldPos, input.vSeed, time)'
		);
		const { fragmentSource } = manager.get('lattice');
		const chunk = fragmentSource.slice(fragmentSource.indexOf('fn swellLight'));
		const body = chunk.slice(0, chunk.indexOf('fn mainFragment'));
		expect(body).toMatch(/pace = [^;]*seed/);
		expect(body).toMatch(/own \* 6\.2831/);
		// travelling: the crests move along the run as time passes
		expect(body).toMatch(/bent \* 18\.8496 - time/);
		expect(manager.get('place').fragmentSource).toContain('fract(input.vSeed * 0.6180339');
	});

	it('brightens a tendril as the hunt closes, in light only, and does nothing at patrol', () => {
		const { vertexSource, fragmentSource } = manager.get('lattice');
		const from = fragmentSource.indexOf('if (tendril) {');
		const block = fragmentSource.slice(from, fragmentSource.indexOf('// a door', from));
		// every term of it is scaled by the hunt, so 0 leaves the colour as it was
		for (const line of block.split('\n').filter((l) => l.includes('col +='))) {
			expect(line).toContain('shaderUniforms.menace');
		}
		// it runs along the tendril and in time, and never moves a cube
		expect(block).toMatch(/vAlong \* 9\.0 - time/);
		expect(vertexSource).not.toContain('menace');
	});
});

describe('the Watcher’s maw on the tower', () => {
	const { fragmentSource } = new ShaderManager().get('monolith');

	it('mirrors the rings and numbers of the shared face', () => {
		MAW.rings.forEach((ring, i) => {
			const row = `vec3<f32>(${[ring.out, ring.in, ring.teeth].map(wgslFloat).join(', ')})`;
			expect(fragmentSource, `ring ${i}`).toContain(row);
		});
		expect(fragmentSource).toContain(`MAW_WIDE: f32 = ${wgslFloat(MAW.wide)}`);
		expect(fragmentSource).toContain(`MAW_THROAT: f32 = ${wgslFloat(MAW.throat)}`);
		expect(fragmentSource).toContain(`MAW_IRIS: f32 = ${wgslFloat(MAW.iris)}`);
		// the same jaw as `jaw()`: a stare gapes, half an open lid parts them
		expect(fragmentSource).toMatch(/shut = 1\.0 - clamp\(max\(stare, lid \* 0\.5\), 0\.0, 1\.0\)/);
	});

	it('draws outlines on black, with none of the old flesh', () => {
		expect(fragmentSource).toContain('fn fangTip(');
		const face = fragmentSource.slice(
			fragmentSource.indexOf('fn opticalArray('),
			fragmentSource.indexOf('@fragment')
		);
		expect(face).not.toMatch(/flesh|Stone lids|segMask/);
		// derivatives are not allowed where it is called from (a branch)
		expect(face).not.toMatch(/fwidth|dpdx|dpdy/);
	});
});

describe('the Watcher’s teeth are not the gum’s colour', () => {
	const manager = new ShaderManager();
	const teeth = (name: 'monolith' | 'watcher' | 'town', marker: string) => {
		const { fragmentSource } = manager.get(name);
		const from = fragmentSource.indexOf(marker);
		return fragmentSource.slice(from, from + 900);
	};

	it.each<['monolith' | 'watcher' | 'town', string]>([
		['monolith', 'let toothLight'],
		['watcher', 'let toothLight'],
		['town', 'if (isMaterial(kind, TOOTH))']
	])('%s lights its teeth rust to bone to ember', (name, marker) => {
		const body = teeth(name, marker);
		for (const c of ['RUST', 'WARM_WHITE', 'EMBER']) expect(body, c).toContain(c);
	});

	it('keeps the gum crimson-edged, not bone', () => {
		const gum = teeth('town', 'if (isMaterial(kind, GUM))').split(
			'if (isMaterial(kind, TOOTH))'
		)[0];
		expect(gum).toContain('angry');
		expect(gum).not.toContain('WARM_WHITE');
	});
});

describe('the eyes set on the lattice', () => {
	const manager = new ShaderManager();

	it('burn as the hunt closes, blink, and turn their slit toward you in the vertex shader', () => {
		const { fragmentSource, vertexSource } = manager.get('lattice');
		const from = fragmentSource.indexOf('if (input.vKind > 15.5)');
		const block = fragmentSource.slice(
			from,
			fragmentSource.indexOf('// the front of the change', from)
		);
		expect(block).toContain('shaderUniforms.menace');
		expect(block).toContain('blink');
		expect(vertexSource).toMatch(/kind > 15\.5 && along > 0\.5/);
		expect(vertexSource).toContain('shaderSystem.cameraPosition');
	});

	it('are not the visitor: the avatar branch stops short of them', () => {
		const { fragmentSource } = manager.get('lattice');
		expect(fragmentSource).toContain('input.vKind > 13.5 && input.vKind < 15.5');
	});
});
