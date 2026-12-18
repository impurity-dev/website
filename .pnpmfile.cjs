// typescript-eslint (and eslint-plugin-svelte, which reads types through it) cannot use the
// TypeScript 7 API (typescript-eslint#10940), so those packages get their own TypeScript 6 while the project, SvelteKit and svelte-check use 7.1. Delete this file
// when typescript-eslint supports 7.1.
module.exports = {
    hooks: {
        readPackage(pkg) {
            if (pkg.name === 'typescript-eslint' || pkg.name === 'eslint-plugin-svelte' || pkg.name.startsWith('@typescript-eslint/')) {
                if (pkg.peerDependencies) delete pkg.peerDependencies.typescript;
                if (pkg.peerDependenciesMeta) delete pkg.peerDependenciesMeta.typescript;
                pkg.dependencies = { ...pkg.dependencies, typescript: 'npm:typescript@^6' };
            }
            return pkg;
        }
    }
};
