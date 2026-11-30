import { describe, expect, it } from 'vitest';
import { SHADERS, ShaderManager } from './manager';

/** Module-scope declarations a composed WGSL source introduces. */
const declarations = (source: string) =>
	[...source.matchAll(/^\s*(?:fn|struct|const)\s+(\w+)/gm)].map((m) => m[1]);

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
