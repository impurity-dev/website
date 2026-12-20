<script module lang="ts">
    import { storyCity } from '#lib/_storybook/story-scope';
    import { Settings } from '#lib/core/runtime/settings';
    import { defineMeta } from '@storybook/sveltekit';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { CityRealm } from '#lib/visit/city/metropolis/metropolis';

    const settings = new Settings({ matches: () => false });
    const { Story } = defineMeta({
        title: 'stage/City',
        component: StageView,
        args: {
            build: ({ scene, shaders, voxels }) => CityRealm.create({ scene, shaders, voxels, settings, ...storyCity }),
            gameRig: true,
            whole: true,
            time: 0,
            href: '/hack?state=app:world:stages:explore'
        },
        argTypes: { time: { control: { type: 'range', min: 0, max: 8, step: 0.1 } } }
    });
</script>

<Story name="City" />
<Story name="Building in" args={{ whole: false, time: 2 }} />
<Story name="Free orbit" args={{ gameRig: false, pose: { position: [0, 160, -260], target: [0, 20, 0] } }} />
