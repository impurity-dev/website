/** Matches a Babylon-style `#include<name>` directive on its own line. */
const INCLUDE = /^[ \t]*#include<([A-Za-z0-9_-]+)>[ \t]*$/gm;

export class ShaderIncludeError extends Error {}

/**
 * Resolve `#include<name>` directives against a chunk table.
 *
 * WGSL has no preprocessor, and redeclaring a function is a compile error, so each
 * chunk is emitted at most once per composed shader (include-once semantics), even
 * when reached through several paths (e.g. `fbm` → `noise` plus a direct `noise`).
 *
 * @throws {ShaderIncludeError} on unknown chunks or include cycles.
 */
export const resolveIncludes = (source: string, chunks: Readonly<Record<string, string>>, included: Set<string> = new Set(), stack: readonly string[] = []): string =>
    source.replace(INCLUDE, (_match, name: string) => {
        if (stack.includes(name)) {
            throw new ShaderIncludeError(`Shader include cycle: ${[...stack, name].join(' -> ')}`);
        }
        if (included.has(name)) return '';
        const chunk = chunks[name];
        if (chunk === undefined) {
            throw new ShaderIncludeError(`Unknown shader chunk: ${name}`);
        }
        included.add(name);
        return resolveIncludes(chunk, chunks, included, [...stack, name]);
    });

/** Strip directory and extension: `./wgsl/chunks/fbm.wgsl` → `fbm`. */
export const chunkName = (path: string) => path.replace(/^.*\//, '').replace(/\.wgsl$/, '');
