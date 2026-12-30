/**
 * The package layout, held to its rules:
 *
 *   routes → app → player → visit → kit → environment → engine → content → core (sims beside kit, resume beside visit)
 *
 * A layer may use only what `USES` lists for it. Within `kit`, `sims`, `visit` and `player` each folder is
 * a unit: it is reached from outside only through `index.ts` (rules, data), `ui.ts` (screens) or
 * `world.ts` (Babylon). `visit` holds the chapters, one folder each (the city's parts are one
 * chapter); a chapter never reaches into another, but for the `CROSSINGS`, each with its reason.
 * Units of one layer (kit, sims, player, the city's parts) reach each other only along the `PEERS`:
 * systems talk by command and event (`messages.ts`), so a new edge needs the owner's say.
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

/**
 * The only same-layer edges between units: a unit may import these peers' doors and no other
 * peer. Coupling between systems goes over the buses instead (AGENTS.md); a new edge needs the
 * owner's say, and the edges stay acyclic but for the one `CYCLES` names.
 */
export const PEERS = {
    'kit/audio': ['kit/watcher'],
    'kit/face': ['kit/identity'],
    'kit/rewards': ['kit/shell'],
    'kit/shell': ['kit/link'],
    'kit/stealth': ['kit/watcher'],
    'kit/watcher': ['kit/face', 'kit/identity'],
    'player/camera': ['player/feet'],
    'player/feet': ['player/cinema', 'player/head'],
    'player/head': ['player/body'],
    'sims/system': ['sims/topology'],
    'visit/city/ambush': ['visit/city/metropolis'],
    'visit/city/hub': ['visit/city/metropolis']
};

/** Known loops between peers, to be broken; none now. A new loop fails the layout test. */
export const CYCLES = [];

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

/** Units that share a layer: kit, sims, player, and the city's parts (the chapters have the CROSSINGS). */
const families = [...['kit', 'sims', 'player'].map((layer) => units.filter((u) => u.startsWith(`${layer}/`))), units.filter((u) => u.startsWith('visit/city/'))];
export const UNITS = units;
const peerRules = families.flatMap((family) =>
    family.map((unit) => {
        const others = family.filter((u) => u !== unit && !(PEERS[unit] ?? []).includes(u));
        return {
            name: `peer-${unit.replaceAll('/', '-')}`,
            comment: `${unit} reaches only its PEERS (kit/sims/player units talk over messages.ts, not by import)`,
            severity: 'error',
            from: { path: `^${LIB}/${unit}/`, ...NOT_TEST },
            to: { path: `^${LIB}/(${others.join('|')})/` }
        };
    })
);

/** @type {import('dependency-cruiser').IConfiguration} */
export default {
    forbidden: [...layerRules, ...levelRules, ...chapterRules, ...doorRules, ...peerRules],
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
