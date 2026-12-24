import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SHADERS, type ShaderName } from '#lib/engine/shaders/library';
import { ARM_ACTS } from '#lib/player/body/acts';
import { LEG_MOVES } from '#lib/player/body/legs';
import { WEARS, wearOf } from '#lib/engine/voxels/figures/person';
import type { Exhibit } from '#lib/_storybook/stage/plinth';
import { codeOf, docText, sectionText } from '#lib/_storybook/exhibit-docs';
import { effectExhibits } from '#lib/engine/effects/_stories/Effects.exhibits';
import { sceneExhibits } from '#lib/engine/scene/_stories/Scene.exhibits';
import { armExhibits } from '#lib/player/body/_stories/Arms.exhibits';
import { voxelExhibits } from '#lib/engine/voxels/_stories/Voxels.exhibits';
import { watcherExhibits } from '#lib/kit/watcher/_stories/Watcher.exhibits';
import { arcadeExhibits } from '#lib/visit/arcade/_stories/Arcade.exhibits';
import { citadelExhibits } from '#lib/visit/city/metropolis/_stories/Citadel.exhibits';
import { weatherExhibits } from '#lib/visit/city/metropolis/_stories/Weather.exhibits';
import { streetExhibits } from '#lib/visit/street/_stories/Street.exhibits';
import { shaderExhibits } from '#lib/engine/shaders/_stories/Shaders.exhibits';
import { arcadeStructures } from '#lib/visit/arcade/_stories/ArcadeStructures.exhibits';
import { cityStructures } from '#lib/visit/city/metropolis/_stories/CityStructures.exhibits';
import { placeStructures } from '#lib/visit/city/places/_stories/PlaceStructures.exhibits';
import { laterStructures } from '#lib/visit/later/_stories/LaterStructures.exhibits';
import { streetStructures } from '#lib/visit/street/_stories/StreetStructures.exhibits';
import { environmentExhibits } from '#lib/environment/_stories/Environment.exhibits';
import { environmentParts } from '#lib/environment/_stories/EnvironmentParts.exhibits';
import { environmentStructures } from '#lib/environment/_stories/EnvironmentStructures.exhibits';
import { describeIntegration, integration } from '#lib/_test/integration';

/** One list of exhibits, where its code lives and what its stories are called. */
type Source = {
    dir: string;
    /** The exhibits file (`Effects` for `Effects.exhibits.ts`) and the sidebar group of its stories. */
    base: string;
    list: string;
    group: 'exhibits' | 'structures';
    unit: string;
    exhibits: readonly Exhibit[];
};

const SOURCES: readonly Source[] = [
    {
        dir: 'src/lib/environment/_stories',
        base: 'Environment',
        list: 'environmentExhibits',
        group: 'exhibits',
        unit: 'Environment',
        exhibits: environmentExhibits
    },
    {
        dir: 'src/lib/engine/effects/_stories',
        base: 'Effects',
        list: 'effectExhibits',
        group: 'exhibits',
        unit: 'Effects',
        exhibits: effectExhibits
    },
    {
        dir: 'src/lib/engine/scene/_stories',
        base: 'Scene',
        list: 'sceneExhibits',
        group: 'exhibits',
        unit: 'Scene',
        exhibits: sceneExhibits
    },
    {
        dir: 'src/lib/engine/shaders/_stories',
        base: 'Shaders',
        list: 'shaderExhibits',
        group: 'exhibits',
        unit: 'Sky, grid and bolt',
        exhibits: shaderExhibits
    },
    {
        dir: 'src/lib/player/body/_stories',
        base: 'Arms',
        list: 'armExhibits',
        group: 'exhibits',
        unit: 'Arms',
        exhibits: armExhibits
    },
    {
        dir: 'src/lib/engine/voxels/_stories',
        base: 'Voxels',
        list: 'voxelExhibits',
        group: 'exhibits',
        unit: 'Voxels',
        exhibits: voxelExhibits
    },
    {
        dir: 'src/lib/kit/watcher/_stories',
        base: 'Watcher',
        list: 'watcherExhibits',
        group: 'exhibits',
        unit: 'Watcher',
        exhibits: watcherExhibits
    },
    {
        dir: 'src/lib/visit/arcade/_stories',
        base: 'Arcade',
        list: 'arcadeExhibits',
        group: 'exhibits',
        unit: 'Arcade',
        exhibits: arcadeExhibits
    },
    {
        dir: 'src/lib/visit/city/metropolis/_stories',
        base: 'Citadel',
        list: 'citadelExhibits',
        group: 'exhibits',
        unit: 'Citadel',
        exhibits: citadelExhibits
    },
    {
        dir: 'src/lib/visit/city/metropolis/_stories',
        base: 'Weather',
        list: 'weatherExhibits',
        group: 'exhibits',
        unit: 'Weather',
        exhibits: weatherExhibits
    },
    {
        dir: 'src/lib/visit/street/_stories',
        base: 'Street',
        list: 'streetExhibits',
        group: 'exhibits',
        unit: 'Street',
        exhibits: streetExhibits
    },
    {
        dir: 'src/lib/visit/street/_stories',
        base: 'StreetStructures',
        list: 'streetStructures',
        group: 'structures',
        unit: 'Street',
        exhibits: streetStructures
    },
    {
        dir: 'src/lib/visit/city/metropolis/_stories',
        base: 'CityStructures',
        list: 'cityStructures',
        group: 'structures',
        unit: 'City',
        exhibits: cityStructures
    },
    {
        dir: 'src/lib/visit/city/places/_stories',
        base: 'PlaceStructures',
        list: 'placeStructures',
        group: 'structures',
        unit: 'Places',
        exhibits: placeStructures
    },
    {
        dir: 'src/lib/visit/later/_stories',
        base: 'LaterStructures',
        list: 'laterStructures',
        group: 'structures',
        unit: 'Later',
        exhibits: laterStructures
    },
    {
        dir: 'src/lib/environment/_stories',
        base: 'EnvironmentStructures',
        list: 'environmentStructures',
        group: 'structures',
        unit: 'Environment',
        exhibits: environmentStructures
    },
    {
        dir: 'src/lib/environment/_stories',
        base: 'EnvironmentParts',
        list: 'environmentParts',
        group: 'structures',
        unit: 'Environment parts',
        exhibits: environmentParts
    },
    {
        dir: 'src/lib/visit/arcade/_stories',
        base: 'ArcadeStructures',
        list: 'arcadeStructures',
        group: 'structures',
        unit: 'Arcade',
        exhibits: arcadeStructures
    }
];

const ALL: readonly Exhibit[] = SOURCES.flatMap((source) => source.exhibits);
const STRUCTURES: readonly Exhibit[] = SOURCES.filter((s) => s.group === 'structures').flatMap((s) => s.exhibits);
const ids = new Set(ALL.map((e) => e.id));

/**
 * Where each shader is seen alone (an exhibit id); a new shader fails this until it is placed.
 * A shader with no exhibit says why.
 */
const SEEN: Record<ShaderName, string | { not: string }> = {
    sky: 'shader-sky',
    grid: 'shader-grid',
    bolt: 'shader-bolt',
    ocean: 'ocean',
    lattice: 'spire',
    wormhole: 'wormhole',
    pods: 'pods',
    place: 'place-about-scenery',
    monolith: 'citadel',
    spray: 'spray',
    rain: 'rain',
    town: 'people-stand',
    watcher: 'eye-locked',
    beam: 'beam',
    steam: 'steam',
    cabinet: 'cabinets',
    rift: 'rift',
    throat: 'throat',
    doorway: 'doorway',
    glass: 'glass',
    holo: 'holograms',
    screen: 'screens',
    neon: 'neon',
    arms: 'arm-fire',
    debris: 'debris',
    dissolve: 'dissolve',
    target: 'target',
    kart: 'karts',
    confetti: 'confetti',
    board: 'scoreboard',
    // nothing makes a material from these (grid and bolt are shown anyway); each needs more than
    // its own uniforms: fog, the storm, spotlights, the city's tide
    portal: { not: 'no code uses it, and it needs the city around it' },
    city: { not: 'no code uses it, and it needs the city around it' },
    traffic: { not: 'no code uses it, and it needs the city around it' }
};

type StoryLine = { name: string; list: string; id: string; docs?: string; code?: string };
type StoryFile = {
    file: string;
    title: string;
    imports: string;
    lines: StoryLine[];
    about?: string;
};

/** The story files that should exist: each list's own, and a shaders one for each list that shows a shader. */
const storyFiles = (): StoryFile[] =>
    SOURCES.flatMap((source) => {
        const own: StoryFile = {
            file: `${source.dir}/${source.base}.stories.svelte`,
            title: `${source.group}/${source.unit}`,
            about: sectionText(
                `${source.dir}/${source.base}.exhibits.ts`,
                source.exhibits.map((e) => e.title),
                false
            ),
            imports: `import { ${source.list} } from './${source.base}.exhibits';`,
            lines: source.exhibits.map((e) => ({
                name: e.title,
                list: source.list,
                id: e.id,
                docs: docText(`${source.dir}/${source.base}.exhibits.ts`, e.id, e.title),
                code: codeOf(`${source.dir}/${source.base}.exhibits.ts`, e.id, e.title)
            }))
        };
        const shown = (Object.entries(SEEN) as [ShaderName, string | { not: string }][]).flatMap(([name, id]) =>
            typeof id === 'string' && source.exhibits.some((e) => e.id === id)
                ? [
                      {
                          name,
                          list: source.list,
                          id,
                          docs: docText(`${source.dir}/${source.base}.exhibits.ts`, id, name),
                          code: codeOf(`${source.dir}/${source.base}.exhibits.ts`, id, name)
                      }
                  ]
                : []
        );
        const shaders: StoryFile[] = shown.length
            ? [
                  {
                      ...own,
                      file: `${source.dir}/${source.base}.${source.group}.shaders.stories.svelte`,
                      title: `shaders/${source.unit}`,
                      about: sectionText(
                          `${source.dir}/${source.base}.exhibits.ts`,
                          shown.map((l) => l.name),
                          true
                      ),
                      lines: shown
                  }
              ]
            : [];
        return [own, ...shaders];
    });

/**
 * Storybook reads stories without running them, so each exhibit is named in one by hand. The
 * files are written from the lists: \`WRITE_STORIES=1 pnpm vitest --run src/lib/exhibits.test.ts\`
 * rewrites them; without it a stale file fails here.
 */
/** A string as source text safe inside a story file (no quotes or tags to end it early). */
const esc = (text: string) => JSON.stringify(text).replace(/'/g, '\\u0027').replace(/</g, '\\u003c');

const storyText = ({ title, imports, lines, about }: StoryFile) => `<script module lang="ts">
	import { defineMeta } from '@storybook/sveltekit';
	import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
	import StageView from '#lib/_storybook/stage/StageView.svelte';
	${imports}

	/** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
	const keep = (code: string) => code;

	const { Story } = defineMeta({
		title: '${title}',
		component: StageView,
		tags: ['autodocs'],
		parameters: { docs: { description: { component: ${esc(about ?? '')} } } },
		args: { gameRig: false, whole: true }
	});
</script>

${lines
    .map(
        (l) => `<Story
	name=${JSON.stringify(l.name)}
	args={showing(${l.list}, '${l.id}')}
	argTypes={controlsOf(${l.list}, '${l.id}')}
	parameters={{ docs: { description: { story: ${esc(l.docs ?? '')} }, source: { type: 'code', code: ${esc(l.code ?? '')}, transform: keep } } }}
/>`
    )
    .join('\n')}
`;

/** The \`<Story ... />\` lines of a file, for comparing without the formatter's choices. */
const storyLines = (text: string) => [...text.matchAll(/<Story\s+name=("(?:[^"\\]|\\.)*")[\s\S]*?'([^']+)'\)/g)].map((m) => `${m[1]} ${m[2]}`);

describeIntegration('stories', () => {
    integration('are written for every exhibit, structure and shader', () => {
        for (const story of storyFiles()) {
            if (process.env.WRITE_STORIES) writeFileSync(story.file, storyText(story));
            expect(existsSync(story.file), story.file).toBe(true);
            expect(storyLines(readFileSync(story.file, 'utf8')), story.file).toEqual(storyLines(storyText(story)));
        }
    });
});

describeIntegration('structures', () => {
    integration('each is made by a call with no world round it, and makes something', () => {
        expect(new Set(STRUCTURES.map((e) => e.id)).size).toBe(STRUCTURES.length);
        for (const exhibit of STRUCTURES) expect(exhibit.size?.(), exhibit.id).toBeGreaterThan(0);
    });
});

describe('exhibits', () => {
    it('have unique ids and titles, and a build each', () => {
        expect(ids.size).toBe(ALL.length);
        expect(new Set(ALL.map((e) => e.title)).size).toBe(ALL.length);
        for (const exhibit of ALL) expect(typeof exhibit.build).toBe('function');
    });

    it('can be controlled: each says what it shows and whose every control is', () => {
        // the sky is drawn by the stage behind everything: it has no variables
        for (const exhibit of ALL.filter((e) => e.id !== 'shader-sky')) {
            const names = (exhibit.controls ?? []).map((c) => c.name);
            expect(exhibit.thing, exhibit.id).toBeTruthy();
            expect(names.length, exhibit.id).toBeGreaterThan(0);
            expect(new Set(names).size, exhibit.id).toBe(names.length);
            for (const c of exhibit.controls ?? []) {
                expect(c.doc, `${exhibit.id}.${c.name}`).not.toBe('');
                if (c.owner === 'class') expect(c.on, `${exhibit.id}.${c.name}`).toBeTruthy();
            }
        }
    });

    it('show every shader, or say why not', () => {
        expect(Object.keys(SEEN).sort()).toEqual([...SHADERS].sort());
        for (const seen of Object.values(SEEN)) if (typeof seen === 'string') expect(ids.has(seen)).toBe(true);
    });

    it('show every act, move and pose', () => {
        for (const act of ARM_ACTS) expect(ids.has(`arm-${act}`)).toBe(true);
        for (const move of LEG_MOVES) expect(ids.has(`leg-${move}`)).toBe(true);
        for (const pose of ['stand', 'umbrella', 'sit', 'work', 'play', 'strap', 'phone']) expect(ids.has(`people-${pose}`)).toBe(true);
    });

    it('find a seed for each thing a person can wear', () => {
        for (const wear of WEARS) expect(Array.from({ length: 499 }, (_, i) => wearOf(i + 1)).includes(wear)).toBe(true);
    });
});
