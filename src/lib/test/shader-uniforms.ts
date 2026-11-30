/** Names a WGSL source reads from `<block>.<name>`, e.g. `shaderUniforms.time`. */
export const referencedFields = (source: string, block: 'shaderUniforms' | 'shaderSystem') =>
	new Set([...source.matchAll(new RegExp(`\\b${block}\\.(\\w+)`, 'g'))].map((m) => m[1]));

/** Uniform names declared in ShaderMaterial options (system names or `{ name }` objects). */
export const declaredUniforms = (uniforms: readonly (string | { name: string })[] = []) =>
	new Set(uniforms.map((u) => (typeof u === 'string' ? u : u.name)));
