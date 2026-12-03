import { describe, expect, it } from 'vitest';
import { SHADERS, ShaderManager } from './manager';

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
});
