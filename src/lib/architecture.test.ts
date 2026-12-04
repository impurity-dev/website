/**
 * Holds the package layout to its rules, so it cannot drift:
 *
 *   routes → app → features → engine → content → core
 *
 * A layer may use itself and anything to its right. Features do not depend on each other
 * in circles, and reach one another only through what each chooses to show.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = resolve(import.meta.dirname, '..');

const walk = (dir: string): string[] =>
	readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		return statSync(path).isDirectory() ? walk(path) : [path];
	});

const isCode = (file: string) => /\.(ts|svelte)$/.test(file);
const isTest = (file: string) => /\.test\.ts$/.test(file) || file.startsWith('lib/test/');
const FILES = walk(SRC)
	.map((path) => relative(SRC, path))
	.filter((file) => isCode(file) && !isTest(file));

/** `import … from`, `export … from` and bare imports, indented or not. */
const STATIC =
	/^[ \t]*(?:import|export)[ \t]+(type[ \t]+)?(?:([^;'"]*?)\bfrom[ \t\n]+)?'([^'\n]+)'/gm;
const DYNAMIC = /\bimport\(\s*'([^'\n]+)'\s*\)/g;

type Import = { spec: string; file: string | undefined; typeOnly: boolean; dynamic: boolean };

const find = (path: string) =>
	[path, `${path}.ts`, `${path}/index.ts`].find((p) => existsSync(p) && statSync(p).isFile());

/** `{ type A, type B }` is as gone after building as `import type`. */
const onlyTypes = (clause: string) => {
	const named = /^\s*\{([^}]*)\}\s*$/.exec(clause)?.[1];
	const parts = named?.split(',').filter((part) => part.trim());
	return !!parts?.length && parts.every((part) => part.trim().startsWith('type '));
};

const parseImports = (source: string) => [
	...[...source.matchAll(STATIC)].map(([, type, clause, spec]) => ({
		spec,
		typeOnly: !!type || onlyTypes(clause ?? ''),
		dynamic: false
	})),
	...[...source.matchAll(DYNAMIC)].map(([, spec]) => ({ spec, typeOnly: false, dynamic: true }))
];

const importsOf = (file: string): Import[] =>
	parseImports(readFileSync(join(SRC, file), 'utf8')).map((found) => {
		const clean = found.spec.split('?')[0];
		const path = clean.startsWith('$lib/')
			? join(SRC, 'lib', clean.slice(5))
			: clean.startsWith('.')
				? join(SRC, dirname(file), clean)
				: undefined;
		const target = path && find(path);
		return { ...found, file: target ? relative(SRC, target) : undefined };
	});
const GRAPH = new Map(FILES.map((file) => [file, importsOf(file)]));

const LAYERS = ['core', 'content', 'engine', 'features', 'app', 'routes'] as const;
type Layer = (typeof LAYERS)[number];
const layerOf = (file: string): Layer | undefined => {
	const [first, second] = file.split('/');
	const name = first === 'lib' ? second : first;
	return LAYERS.find((layer) => layer === name);
};

/** The feature a file belongs to. Each simulation counts as one. */
const featureOf = (file: string) => /^lib\/features\/(simulations\/[^/]+|[^/]+)\//.exec(file)?.[1];

/** What a feature shows: its rules, its screens and its part of the 3D world. */
const DOORS = ['index.ts', 'ui.ts', 'world.ts'];

const edges = () =>
	[...GRAPH].flatMap(([from, imports]) =>
		imports.flatMap((i) => (i.file && isCode(i.file) ? [{ ...i, from, to: i.file }] : []))
	);

/** Every module reached from `start` by imports that survive building. */
const reach = (start: string, follow: (i: Import) => boolean) => {
	const seen = new Set([start]);
	for (const file of seen) {
		for (const i of GRAPH.get(file) ?? []) {
			if (i.file && !i.typeOnly && follow(i)) seen.add(i.file);
		}
	}
	return [...seen];
};
const usesBabylon = (file: string) =>
	(GRAPH.get(file) ?? []).some((i) => !i.typeOnly && i.spec.startsWith('@babylonjs'));

describe('the package layout', () => {
	it('reads imports however they are written', () => {
		const source = [
			"\timport type { A } from './a';",
			"import { type B, type C } from './b';",
			"\timport { D, type E } from './c';",
			"export { F } from './d';",
			"export type { G } from './e';",
			"import './f.css';",
			"const g = await import('./g');",
			"import {\n\tH\n} from './h';"
		].join('\n');
		const read = parseImports(source).map(
			(i) => `${i.spec}${i.typeOnly ? ' type' : ''}${i.dynamic ? ' later' : ''}`
		);

		expect(read.sort()).toEqual(
			['./a type', './b type', './c', './d', './e type', './f.css', './g later', './h'].sort()
		);
	});

	it('is being read', () => {
		expect(FILES.length).toBeGreaterThan(100);
		expect(edges().length).toBeGreaterThan(300);
	});

	it('puts every file in a layer', () => {
		expect(
			FILES.filter((f) => !layerOf(f) && f !== 'lib/index.ts' && !f.endsWith('.d.ts'))
		).toEqual([]);
	});

	it('lets a layer use only itself and those beneath it', () => {
		const upward = edges()
			.filter(({ from, to }) => {
				const a = layerOf(from);
				const b = layerOf(to);
				return a && b && LAYERS.indexOf(b) > LAYERS.indexOf(a);
			})
			.map(({ from, to }) => `${from} -> ${to}`);
		expect(upward).toEqual([]);
	});

	it('has no features that depend on each other in a circle', () => {
		const uses = new Map<string, Set<string>>();
		for (const { from, to } of edges()) {
			const [a, b] = [featureOf(from), featureOf(to)];
			if (a && b && a !== b) uses.set(a, (uses.get(a) ?? new Set()).add(b));
		}
		const circles: string[] = [];
		const visit = (feature: string, path: string[]) => {
			if (path.includes(feature)) {
				circles.push([...path.slice(path.indexOf(feature)), feature].join(' -> '));
				return;
			}
			uses.get(feature)?.forEach((next) => visit(next, [...path, feature]));
		};
		uses.forEach((_, feature) => visit(feature, []));
		expect([...new Set(circles)].slice(0, 5)).toEqual([]);
	});

	it('reaches into a feature from outside only through what it shows', () => {
		const around = edges()
			.filter(({ from, to }) => {
				const target = featureOf(to);
				if (!target || featureOf(from) === target) return false;
				return !DOORS.some((door) => to === `lib/features/${target}/${door}`);
			})
			.map(({ from, to }) => `${from} -> ${to}`);
		expect(around).toEqual([]);
	});

	it('keeps screens and the 3D world out of a feature’s rules, and 3D out of its screens', () => {
		const wrong: string[] = [];
		for (const file of FILES.filter((f) => featureOf(f))) {
			const door = file.split('/').at(-1);
			if (door !== 'index.ts' && door !== 'ui.ts') continue;
			for (const reached of reach(file, (i) => !i.dynamic)) {
				if (usesBabylon(reached)) wrong.push(`${file} brings in 3D through ${reached}`);
				if (door === 'index.ts' && reached.endsWith('.svelte'))
					wrong.push(`${file} brings in the screen ${reached}`);
			}
		}
		expect(wrong).toEqual([]);
	});

	it('never loads the 3D library or the game for the plain résumé', () => {
		// what arrives with the page; the game is only fetched on request
		const loaded = reach('routes/resume/+page.svelte', (i) => !i.dynamic);
		expect(loaded).toContain('lib/features/resume/ResumePage.svelte');
		expect(loaded.filter(usesBabylon)).toEqual([]);
		expect(
			loaded.filter(
				(f) =>
					// the one door from outside: it fetches the game only when asked
					(layerOf(f) === 'app' && f !== 'lib/app/enter.ts') ||
					/^lib\/features\/(watcher|opening|arcade|explore|search|rewards|blackout|city|places|stealth|audio)\//.test(
						f
					)
			)
		).toEqual([]);
	});
});
