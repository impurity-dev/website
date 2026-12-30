<script module lang="ts">
    import { storyCity, storyRealm } from '#lib/_storybook/story-scope';
    import { Settings } from '#lib/core/runtime/settings';
    import { defineMeta } from '@storybook/sveltekit';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import type { StageBuild } from '#lib/_storybook/stage/stage';
    import { ArcadeSet } from '#lib/visit/arcade/world';
    import { arcadeFrame, StreetSet } from '#lib/visit/street/world';
    import { StreetCubesWork } from '#lib/visit/street';

    /** The hub as the game builds it (`entry.ts`): the city with the street and the arcade in it. */
    const hub: StageBuild = async ({ scene, shaders, voxels }) => {
        const street = new StreetSet({ scene, shaders, voxels, settings, cubes: await new StreetCubesWork().run() });
        const arcade = new ArcadeSet({ scene, shaders, voxels, settings, frame: arcadeFrame });
        return storyRealm({
            scene,
            shaders,
            voxels,
            settings,
            ...storyCity,
            districts: [street, arcade]
        });
    };

    const settings = new Settings({ matches: () => false });
    const { Story } = defineMeta({
        title: 'stage/Hub',
        component: StageView,
        args: {
            build: hub,
            gameRig: true,
            whole: true,
            time: 0,
            href: '/hack?state=app:world:stages:explore'
        },
        argTypes: { time: { control: { type: 'range', min: 0, max: 8, step: 0.1 } } }
    });
</script>

<Story name="City with street and arcade" />
<Story name="Building in" args={{ whole: false, time: 2 }} />
