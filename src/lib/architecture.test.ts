/**
 * Holds the package layout to its rules, so it cannot drift:
 *
 *   routes → app → visit / resume → kit → sims, engine → content → core
 *
 * A layer may use only what `USES` lists for it. Within `kit`, `sims` and `visit` each folder
 * is a unit: units do not depend on each other in circles and reach one another only through
 * what each chooses to show. `visit` holds the visit's chapters, one folder each (the city's
 * parts are one chapter); a chapter never reaches into another, but for the few ways listed
 * in `CROSSINGS`, each with the reason it is there.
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
// stories are tooling (Storybook), read like tests: they sit by what they show
const isStory = (file: string) => /\.stories\.svelte$/.test(file);
const isTest = (file: string) =>
	/\.test\.ts$/.test(file) || file.startsWith('lib/test/') || isStory(file);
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
		const path = clean.startsWith('#lib/')
			? join(SRC, 'lib', clean.slice(5))
			: clean.startsWith('.')
				? join(SRC, dirname(file), clean)
				: undefined;
		const target = path && find(path);
		return { ...found, file: target ? relative(SRC, target) : undefined };
	});
const GRAPH = new Map(FILES.map((file) => [file, importsOf(file)]));

const LAYERS = [
	'core',
	'content',
	'engine',
	'sims',
	'kit',
	'visit',
	'resume',
	'app',
	'routes'
] as const;
type Layer = (typeof LAYERS)[number];
const layerOf = (file: string): Layer | undefined => {
	const [first, second] = file.split('/');
	const name = first === 'lib' ? second : first;
	return LAYERS.find((layer) => layer === name);
};

/** What each layer may use, besides itself. */
const USES: Record<Layer, readonly Layer[]> = {
	core: [],
	content: ['core'],
	engine: ['content', 'core'],
	sims: ['content', 'core'],
	kit: ['engine', 'sims', 'content', 'core'],
	visit: ['kit', 'engine', 'sims', 'content', 'core'],
	resume: ['kit', 'sims', 'content', 'core'],
	app: ['visit', 'resume', 'kit', 'engine', 'sims', 'content', 'core'],
	routes: ['app', 'visit', 'resume', 'kit', 'engine', 'sims', 'content', 'core']
};

/** The unit a file belongs to: a folder of `kit`, `sims` or `visit` (each part of the city one), or the résumé. */
const unitOf = (file: string) =>
	/^lib\/(visit\/city\/[^/]+|(?:kit|sims|visit)\/[^/]+|resume)\//.exec(file)?.[1];

/** The chapter of the visit a file belongs to (the city's parts are all the city's). */
const chapterOf = (file: string) => /^lib\/visit\/([^/]+)\//.exec(file)?.[1];

/**
 * The only ways one chapter reaches into another, and why. Each is meant to go: a new one
 * needs a reason here, and the owner's say.
 */
const CROSSINGS: Record<string, string> = {
	// the opening's machine: each chapter it plays is a child state of one of its beats
	'story -> street': 'the street is the roam beat’s place',
	'story -> arcade': 'the arcade is the arcade beat’s place',
	// the water is drawn by the city's realm, as it stands in its world
	'city -> later': 'the city draws the causeway and the wrecks (until they are redone)'
};

/** What a unit shows: its rules, its screens and its part of the 3D world. */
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

	it('lets a layer use only itself and what it is allowed to', () => {
		const wrong = edges()
			.filter(({ from, to }) => {
				const a = layerOf(from);
				const b = layerOf(to);
				return a && b && a !== b && !USES[a].includes(b);
			})
			.map(({ from, to }) => `${from} -> ${to}`);
		expect(wrong).toEqual([]);
	});

	it('keeps each chapter of the visit to itself, but for the crossings listed', () => {
		const crossed = new Set<string>();
		const wrong = edges()
			.filter(({ from, to }) => {
				const [a, b] = [chapterOf(from), chapterOf(to)];
				if (!a || !b || a === b) return false;
				crossed.add(`${a} -> ${b}`);
				return !Object.hasOwn(CROSSINGS, `${a} -> ${b}`);
			})
			.map(({ from, to }) => `${from} -> ${to}`);
		expect(wrong).toEqual([]);
		// and a crossing no longer made comes off the list
		expect(Object.keys(CROSSINGS).filter((c) => !crossed.has(c))).toEqual([]);
	});

	it('has no units that depend on each other in a circle', () => {
		const uses = new Map<string, Set<string>>();
		for (const { from, to } of edges()) {
			const [a, b] = [unitOf(from), unitOf(to)];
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

	it('reaches into a unit from outside only through what it shows', () => {
		const around = edges()
			.filter(({ from, to }) => {
				const target = unitOf(to);
				if (!target || target === 'resume' || unitOf(from) === target) return false;
				return !DOORS.some((door) => to === `lib/${target}/${door}`);
			})
			.map(({ from, to }) => `${from} -> ${to}`);
		expect(around).toEqual([]);
	});

	it('keeps each story to what the folder it sits in may use', () => {
		const stories = walk(SRC)
			.map((path) => relative(SRC, path))
			.filter(isStory);
		expect(stories.length).toBeGreaterThan(0);
		const wrong = stories.flatMap((story) =>
			importsOf(story).flatMap(({ file }) => {
				if (!file || !isCode(file)) return [];
				const [mine, theirs] = [layerOf(story), layerOf(file)];
				if (mine && theirs && mine !== theirs && !USES[mine].includes(theirs))
					return [`${story} -> ${file}: ${mine} does not use ${theirs}`];
				const unit = unitOf(file);
				if (unit && unit !== 'resume' && unitOf(story) !== unit)
					if (!DOORS.some((door) => file === `lib/${unit}/${door}`))
						return [`${story} -> ${file}: not through a door of ${unit}`];
				const [from, to] = [chapterOf(story), chapterOf(file)];
				if (from && to && from !== to && !(`${from} -> ${to}` in CROSSINGS))
					return [`${story} -> ${file}: chapter ${from} reaches into ${to}`];
				return [];
			})
		);
		expect(wrong).toEqual([]);
	});

	it('keeps screens and the 3D world out of a unit’s rules, and 3D out of its screens', () => {
		const wrong: string[] = [];
		for (const file of FILES.filter((f) => unitOf(f) && unitOf(f) !== 'resume')) {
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
		expect(loaded).toContain('lib/resume/ResumePage.svelte');
		expect(loaded.filter(usesBabylon)).toEqual([]);
		expect(
			loaded.filter(
				(f) =>
					// the one door from outside: it fetches the game only when asked
					(layerOf(f) === 'app' && f !== 'lib/app/enter.ts') ||
					// nothing of the game's own: the visit, or the kit's game parts
					/^lib\/(visit|kit\/(watcher|stealth|rewards|audio|explore|identity))\//.test(f)
			)
		).toEqual([]);
	});
});

describe('the shape of a unit', () => {
	const UNITS = [
		...new Set(
			FILES.flatMap((file) => {
				const unit = unitOf(file);
				return unit && unit !== 'resume' ? [unit] : [];
			})
		)
	].sort();
	const filesOf = (unit: string) => FILES.filter((file) => unitOf(file) === unit);
	const has = (unit: string, name: string) => FILES.includes(`lib/${unit}/${name}`);
	/** The files a unit names for a role; nothing else in its root is called by these names. */
	const ROLES = ['index.ts', 'ui.ts', 'world.ts', 'serve.ts', 'messages.ts', 'stages.ts'];

	it('is read', () => {
		expect(UNITS.length).toBeGreaterThan(25);
	});

	it('has an index.ts, its one front door for rules and data', () => {
		expect(UNITS.filter((unit) => !has(unit, 'index.ts'))).toEqual([]);
	});

	it('has a ui.ts exactly when it has screens, a world.ts exactly when it has 3D', () => {
		const wrong = UNITS.flatMap((unit) => {
			const files = filesOf(unit);
			const screens = files.some((file) => file.endsWith('.svelte'));
			const threeD = files.some(
				(file) =>
					!file.endsWith('.svelte') &&
					!/\/(index|ui|world)\.ts$/.test(file) &&
					reach(file, () => true).some(usesBabylon)
			);
			return [
				...(screens !== has(unit, 'ui.ts')
					? [`${unit}: screens ${screens}, ui.ts ${!screens}`]
					: []),
				...(threeD !== has(unit, 'world.ts')
					? [`${unit}: 3D ${threeD}, world.ts ${!threeD}`]
					: [])
			];
		});
		expect(wrong).toEqual([]);
	});

	it('shows its serve.ts through its index, and has stages.ts only for a machine', () => {
		const wrong = UNITS.flatMap((unit) => [
			...(has(unit, 'serve.ts') &&
			!importsOf(`lib/${unit}/index.ts`).some((i) => i.file === `lib/${unit}/serve.ts`)
				? [`${unit}: serve.ts is not shown by index.ts`]
				: []),
			...(has(unit, 'stages.ts') &&
			!importsOf(`lib/${unit}/stages.ts`).some((i) =>
				i.file?.startsWith('lib/core/state-machine')
			)
				? [`${unit}: stages.ts holds no machine`]
				: [])
		]);
		expect(wrong).toEqual([]);
	});

	it('groups its files one folder deep, and a group is no unit of its own', () => {
		// a group (`visit/street/folk/`) is part of its unit: it is never reached from outside
		// (only the doors are, above), and holds no groups of its own
		const deep = FILES.filter((file) => {
			const unit = unitOf(file);
			return (
				unit && unit !== 'resume' && file.slice(`lib/${unit}/`.length).split('/').length > 2
			);
		});
		expect(deep).toEqual([]);
	});

	it('keeps the role names for the role', () => {
		// a role file lives in a unit's root: `x/ui.ts`, never `x/sub/ui.ts`
		const stray = FILES.filter(
			(file) =>
				ROLES.includes(file.split('/').at(-1) ?? '') &&
				unitOf(file) &&
				unitOf(file) !== 'resume' &&
				dirname(file) !== `lib/${unitOf(file)}`
		);
		expect(stray).toEqual([]);
	});
});

describe('the words for states', () => {
	// owner, 2026-12-15: a scene is only the Babylon scene (`engine/scene/`); the app's are
	// stages, the sound's are arrangements
	it('keep scene for the Babylon scene alone', () => {
		const OLD =
			/\b(SCENES|SceneSpec|SCENE_OF|SCENE_LEVELS|setScene|currentScene|SceneCommands|SceneEvents)\b|'scene\.[a-zA-Z]+'|\btype Scene\b|\/scenes'/;
		const stray = FILES.filter(
			(file) =>
				!file.startsWith('lib/engine/') && OLD.test(readFileSync(join(SRC, file), 'utf8'))
		);
		expect(stray).toEqual([]);
	});
});

describe('constructors', () => {
	/** The text between the parentheses opened at `open`. */
	const paramsAt = (source: string, open: number) => {
		let depth = 0;
		for (let i = open; i < source.length; i++) {
			if (source[i] === '(') depth++;
			else if (source[i] === ')' && --depth === 0) return source.slice(open + 1, i);
		}
		return source.slice(open + 1);
	};

	/** Each constructor that is neither empty nor `props: <Class>Props`, as `file: Class(params)`. */
	const strays = () =>
		FILES.filter((file) => file.endsWith('.ts')).flatMap((file) => {
			const source = readFileSync(join(SRC, file), 'utf8');
			const classes = [...source.matchAll(/\bclass\s+(\w+)/g)];
			return [
				...source.matchAll(/^[ \t]*(?:(?:private|protected|public)\s+)?constructor\s*\(/gm)
			].flatMap((found) => {
				const params = paramsAt(source, found.index + found[0].length - 1)
					.replace(/\/\/.*$/gm, '')
					.replace(/\/\*[\s\S]*?\*\//g, '')
					.trim()
					.replace(/,$/, '');
				const owner = classes.filter((c) => c.index < found.index).at(-1)?.[1] ?? '?';
				const ok =
					params === '' ||
					new RegExp(
						`^(?:private\\s+)?(?:readonly\\s+)?props\\s*:\\s*${owner}Props(?:<[^>]*>)?(?:\\s*=\\s*\\{\\})?$`
					).test(params);
				return ok ? [] : [`${file}: ${owner}(${params.replace(/\s+/g, ' ').slice(0, 60)})`];
			});
		});

	// owner, 2026-12-17: one input, one type named for the class, so a test can build any class
	it('take nothing, or one `props: <Class>Props`', () => {
		expect(strays()).toEqual([]);
	});
});

describe('lint', () => {
	// owner, 2026-12-17: fix what a rule finds; a comment that switches it off hides it
	it('has no comment that switches a check off', () => {
		const OFF = new RegExp(
			['eslint-(?:disable|enable)', '@ts-(?:ignore|expect-error|nocheck)'].join('|')
		);
		const files = walk(SRC)
			.map((path) => relative(SRC, path))
			.filter(
				(file) => /\.(ts|svelte|js)$/.test(file) && !file.endsWith('architecture.test.ts')
			)
			.filter((file) => OFF.test(readFileSync(join(SRC, file), 'utf8')));
		expect(files).toEqual([]);
	});
});

describe('services', () => {
	// plan 03: a service is built where the scopes are (`app/services.ts`), never as a module
	// singleton, so a test or a second world gets its own
	it('are not exported as an instance of a class', () => {
		const offenders = FILES.filter(
			(file) => file.endsWith('.ts') && file !== 'lib/app/index.ts'
		)
			.filter((file) =>
				/^export const \w+ = new [A-Z]/m.test(readFileSync(join(SRC, file), 'utf8'))
			)
			.sort();
		expect(offenders).toEqual([]);
	});
});

describe('class names', () => {
	const EXPORTED = FILES.filter((file) => file.endsWith('.ts')).flatMap((file) =>
		[
			...readFileSync(join(SRC, file), 'utf8').matchAll(/^export (?:abstract )?class (\w+)/gm)
		].map((m) => ({ file, name: m[1] }))
	);

	// the owner's word for teardown (docs/CODEQUALITY.md), the one name of this kind that stays
	const ALLOWED = ['DisposableManager'];

	it('do not end in Manager, Helper, Util or Handler', () => {
		const found = EXPORTED.map((c) => c.name).filter((name) =>
			/(Manager|Helper|Util|Handler)$/.test(name)
		);
		expect(found.filter((name) => !ALLOWED.includes(name))).toEqual([]);
	});

	it('are each exported once', () => {
		const names = EXPORTED.map((c) => c.name);
		const twice = [...new Set(names.filter((n, i) => names.indexOf(n) !== i))];
		expect(twice).toEqual([]);
	});
});

describe('storage', () => {
	// plan 03 (owner, 2026-12-17): anything kept between visits lives in a repository class
	it('is only read or written by a repository', () => {
		const ALLOWED = new Set([
			'lib/core/storage.ts',
			'lib/core/repository.ts',
			'lib/core/window-service.ts'
		]);
		const offenders = FILES.filter(
			(file) => !ALLOWED.has(file) && !file.endsWith('-repository.ts')
		)
			.filter((file) =>
				/\b(?:localStorage|sessionStorage|getItem|setItem|removeItem)\b/.test(
					readFileSync(join(SRC, file), 'utf8')
				)
			)
			.sort();
		expect(offenders).toEqual([]);
	});
});

describe('the window', () => {
	// plan 03: the page's `window` is spoken to through the window service, so a test hands in a fake
	it('is only touched by the window service', () => {
		const offenders = FILES.filter(
			(file) =>
				!file.endsWith('.test.ts') &&
				!file.endsWith('window-service.ts') &&
				/\b(?:window|globalThis)\.(?:addEventListener|removeEventListener|devicePixelRatio|innerWidth|innerHeight|matchMedia|open|print|location)\b/.test(
					readFileSync(join(SRC, file), 'utf8')
				)
		).sort();
		expect(offenders).toEqual([]);
	});
});

describe('teardown', () => {
	// plan 03 (owner, 2026-12-18): every class lets go through `Lifecycle.own()`; no manual manager
	it('is never a hand-made DisposableManager outside core', () => {
		const offenders = FILES.filter(
			(file) =>
				!file.endsWith('.test.ts') &&
				!file.startsWith('lib/core/') &&
				!file.endsWith('shared/disposable.ts') &&
				/new DisposableManager\(/.test(readFileSync(join(SRC, file), 'utf8'))
		).sort();
		expect(offenders).toEqual([]);
	});
});

describe('loose tables', () => {
	// plan 10 (owner, 2026-12-17): name the table (`Registry`, `Tally`, `CellGrid`, `Memo`, a class)
	// instead of a bare string-keyed map. Lower these numbers as tables get a name; never raise them.
	const MAPS = 2;
	const RECORDS = 146;
	const count = (pattern: RegExp) =>
		FILES.reduce(
			(sum, file) =>
				sum + (readFileSync(join(SRC, file), 'utf8').match(pattern)?.length ?? 0),
			0
		);

	it('has no more string-keyed Maps than the bound', () => {
		expect(count(/\bMap<string\b/g)).toBeLessThanOrEqual(MAPS);
	});

	it('has no more string-keyed Records than the bound', () => {
		expect(count(/\bRecord<string\b/g)).toBeLessThanOrEqual(RECORDS);
	});
});
