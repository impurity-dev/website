/**
 * The package layout, held to its rules:
 *
 *   routes → app → player → visit → kit → environment → engine → content → core (sims beside kit, resume beside visit)
 *
 * A layer may use only what `USES` lists for it. Within `kit`, `sims`, `visit` and `player` each folder is
 * a unit: it is reached from outside only through `index.ts` (rules, data), `ui.ts` (screens) or
 * `world.ts` (Babylon). `visit` holds the chapters, one folder each (the city's parts are one
 * chapter); a chapter never reaches into another, but for the `CROSSINGS`, each with its reason.
 * Tests are not held to this; stories are, since they sit by what they show.
 */
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const LIB = 'src/lib';
const dirs = (path) => readdirSync(path).filter((name) => statSync(join(path, name)).isDirectory());

const USES = {
    core: [],
    content: ['core'],
    engine: ['content', 'core'],
    // reusable objects for what a place is made of: they know nothing of content, kit or any chapter
    environment: ['engine', 'core'],
    sims: ['content', 'core'],
    kit: ['environment', 'engine', 'sims', 'content', 'core'],
    visit: ['kit', 'environment', 'engine', 'sims', 'content', 'core'],
    resume: ['kit', 'sims', 'content', 'core'],
    player: ['visit', 'kit', 'environment', 'engine', 'sims', 'content', 'core'],
    app: ['player', 'visit', 'resume', 'kit', 'environment', 'engine', 'sims', 'content', 'core']
};

/** The only ways one chapter reaches into another, and why. A new one needs the owner's say. */
const CROSSINGS = {
    // the opening's machine: each chapter it plays is a child state of one of its beats
    story: ['street', 'arcade'],
    // the water is drawn by the city's realm, as it stands in its world (until it is redone)
    city: ['later']
};

const NOT_TEST = { pathNot: ['\\.test\\.ts$', '^src/lib/_test/', '^src/lib/_storybook/'] };
const layerRules = Object.entries(USES).map(([layer, uses]) => ({
    name: `layer-${layer}`,
    comment: `${layer} may use only itself and ${uses.join(', ') || 'nothing'}`,
    severity: 'error',
    from: { path: `^${LIB}/${layer}/`, ...NOT_TEST },
    to: {
        path: `^${LIB}/(${Object.keys(USES).join('|')})/`,
        pathNot: [`^${LIB}/(${[layer, ...uses].join('|')})/`]
    }
}));

/** Inside `environment`: base < compound < complex, and `control` imports none of them. A sibling kind folder is held by the layout test. */
const LEVELS = ['base', 'compound', 'complex'];
const levelRules = [
    ...LEVELS.map((level, i) => ({
        name: `environment-${level}`,
        comment: `${level} imports only below itself`,
        severity: 'error',
        from: { path: `^${LIB}/environment/${level}/`, ...NOT_TEST },
        to: { path: `^${LIB}/environment/(${LEVELS.slice(i + 1).join('|')})/` }
    })).filter((rule) => !rule.to.path.endsWith('()/')),
    {
        name: 'environment-control',
        comment: 'control imports no level',
        severity: 'error',
        from: { path: `^${LIB}/environment/control/`, ...NOT_TEST },
        to: { path: `^${LIB}/environment/(${LEVELS.join('|')})/` }
    }
];

const chapters = dirs(`${LIB}/visit`);
const chapterRules = chapters.map((chapter) => {
    const allowed = CROSSINGS[chapter] ?? [];
    const others = chapters.filter((c) => c !== chapter && !allowed.includes(c));
    return {
        name: `chapter-${chapter}`,
        comment: `${chapter} never reaches into another chapter, but for the CROSSINGS`,
        severity: 'error',
        from: { path: `^${LIB}/visit/${chapter}/`, ...NOT_TEST },
        to: { path: `^${LIB}/visit/(${others.join('|')})/` }
    };
});

/** The units: a folder of kit, sims, player or visit (the city's parts are each one), never the résumé. */
const units = [
    'environment',
    ...['kit', 'sims', 'player'].flatMap((layer) => dirs(`${LIB}/${layer}`).map((d) => `${layer}/${d}`)),
    ...chapters.filter((c) => c !== 'city').map((c) => `visit/${c}`),
    ...dirs(`${LIB}/visit/city`).map((d) => `visit/city/${d}`)
];
const doorRules = units.map((unit) => ({
    name: `door-${unit.replaceAll('/', '-')}`,
    comment: `${unit} is reached from outside only through index.ts, ui.ts or world.ts`,
    severity: 'error',
    from: { pathNot: [`^${LIB}/${unit}/`, '\\.test\\.ts$', '^src/lib/_test/', '^src/lib/_storybook/'] },
    to: { path: `^${LIB}/${unit}/`, pathNot: `^${LIB}/${unit}/(index|ui|world)\\.ts$` }
}));

/** @type {import('dependency-cruiser').IConfiguration} */
export default {
    forbidden: [...layerRules, ...levelRules, ...chapterRules, ...doorRules],
    options: {
        doNotFollow: { path: 'node_modules' },
        includeOnly: { path: '^src' },
        exclude: { path: ['\\.d\\.ts$'] },
        tsPreCompilationDeps: true,
        tsConfig: { fileName: 'tsconfig.json' },
        enhancedResolveOptions: {
            exportsFields: ['exports'],
            conditionNames: ['import', 'require']
        },
        combinedDependencies: false
    }
};
