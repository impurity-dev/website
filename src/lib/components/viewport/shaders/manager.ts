import { Effect } from '@babylonjs/core';

const SHADERS = ['grid', 'ocean', 'lightning'] as const;
const CHUNKS = ['math', 'fbm', 'noise'] as const;
export class ShaderManager {
	load = async () => {
		await Promise.all(CHUNKS.map(this.loadChunks));
		await Promise.all(SHADERS.map(this.loadShader));
	};

	private loadShader = async (name: (typeof SHADERS)[number]) => {
		const [vertex, fragment] = await Promise.all([
			fetch(`/shaders/${name}.vertex.fx`).then((r) => r.text()),
			fetch(`/shaders/${name}.fragment.fx`).then((r) => r.text())
		]);

		Effect.ShadersStore[`${name}VertexShader`] = vertex;
		Effect.ShadersStore[`${name}FragmentShader`] = fragment;
	};

	private loadChunks = async (name: (typeof CHUNKS)[number]) => {
		const chunk = await fetch(`/shaders/chunks/${name}.glsl`).then((r) => r.text());
		Effect.IncludesShadersStore[name] = chunk;
	};
}
