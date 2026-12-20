# WGSL

Shader source, one `.wgsl` file each; `chunks/` holds the parts shared by several (`library.ts` globs
them and `compose.ts` joins a stage with its chunks). They are data: the layout guard counts only
`.ts` and `.svelte` files, so this folder is not held to the twelve-file limit.
