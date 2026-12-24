import { token } from '#lib/core/lifecycle/scope';
import { chunkName, resolveIncludes } from './compose';

export const SHADERS = [
    'grid',
    'ocean',
    'lattice',
    'wormhole',
    'pods',
    'place',
    'sky',
    'monolith',
    'spray',
    'bolt',
    'rain',
    'portal',
    'city',
    'watcher',
    'beam',
    'traffic',
    'town',
    'steam',
    'cabinet',
    'rift',
    'throat',
    'doorway',
    'glass',
    'holo',
    'screen',
    'neon',
    'arms',
    'debris',
    'dissolve',
    'target',
    'kart',
    'confetti',
    'board'
] as const;
export type ShaderName = (typeof SHADERS)[number];

export type ShaderSources = {
    vertexSource: string;
    fragmentSource: string;
};

/** Raw WGSL keyed by path, e.g. `./wgsl/ocean.vertex.wgsl`. */
export type ShaderFiles = Readonly<Record<string, string>>;

// Bundled at build time; Lite's createShaderMaterial is synchronous and takes WGSL strings.
const STAGE_FILES = import.meta.glob<string>('./wgsl/*.wgsl', {
    query: '?raw',
    import: 'default',
    eager: true
});
const CHUNK_FILES = import.meta.glob<string>('./wgsl/chunks/*.wgsl', {
    query: '?raw',
    import: 'default',
    eager: true
});

export type ShaderLibraryProps = {
    /** The shaders' vertex and fragment sources, by path. */
    stages?: ShaderFiles;
    /** The `#include<>` chunks, by path. */
    chunks?: ShaderFiles;
};

/** One per engine: the scene scope provides it (`app/game/services.ts`). */
export const SHADER_LIBRARY = token<ShaderLibrary>('shaders');

export class ShaderLibrary {
    private readonly stages: ShaderFiles;
    private readonly chunks: Record<string, string>;
    private readonly cache = new Map<ShaderName, ShaderSources>();

    constructor(props: ShaderLibraryProps = {}) {
        const { stages = STAGE_FILES, chunks = CHUNK_FILES } = props;
        this.stages = stages;
        this.chunks = Object.fromEntries(Object.entries(chunks).map(([path, source]) => [chunkName(path), source]));
    }

    /** Composed WGSL for a shader, with all `#include<>` chunks inlined. */
    get = (name: ShaderName): ShaderSources => {
        const cached = this.cache.get(name);
        if (cached) return cached;
        const sources = {
            vertexSource: resolveIncludes(this.stage(name, 'vertex'), this.chunks),
            fragmentSource: resolveIncludes(this.stage(name, 'fragment'), this.chunks)
        };
        this.cache.set(name, sources);
        return sources;
    };

    private stage = (name: ShaderName, stage: 'vertex' | 'fragment') => {
        const source = this.stages[`./wgsl/${name}.${stage}.wgsl`];
        if (source === undefined) throw new Error(`Missing ${stage} shader for "${name}"`);
        return source;
    };
}
