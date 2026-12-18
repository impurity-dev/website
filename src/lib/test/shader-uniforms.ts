import type { ShaderSources } from '#lib/engine/shaders/library';

/** Names a WGSL source reads from `<block>.<name>`, e.g. `shaderUniforms.time`. */
export const referencedFields = (source: string, block: 'shaderUniforms' | 'shaderSystem') =>
    new Set([...source.matchAll(new RegExp(`\\b${block}\\.(\\w+)`, 'g'))].map((m) => m[1]));

/** Uniform names declared in ShaderMaterial options (system names or `{ name }` objects). */
export const declaredUniforms = (uniforms: readonly (string | { name: string })[] = []) => new Set(uniforms.map((u) => (typeof u === 'string' ? u : u.name)));

/** Uniforms the composed WGSL reads that the material options never declare. */
export const undeclaredUniforms = ({ vertexSource, fragmentSource }: ShaderSources, uniforms: readonly (string | { name: string })[] = []) => {
    const declared = declaredUniforms(uniforms);
    const missing = new Set<string>();
    for (const source of [vertexSource, fragmentSource]) {
        for (const block of ['shaderUniforms', 'shaderSystem'] as const) {
            for (const name of referencedFields(source, block)) if (!declared.has(name)) missing.add(name);
        }
    }
    return [...missing];
};
