<script module lang="ts">
    import { Settings } from '#lib/core/runtime/settings';
    import { defineMeta } from '@storybook/sveltekit';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { createSafehouseRealm } from '#lib/visit/later/world';

    const settings = new Settings({ matches: () => false });
    const { Story } = defineMeta({
        title: 'stage/Safehouse',
        component: StageView,
        args: {
            build: ({ scene, shaders, voxels }) => createSafehouseRealm(scene, shaders, voxels, settings),
            gameRig: true,
            whole: true,
            time: 0
        },
        argTypes: { time: { control: { type: 'range', min: 0, max: 8, step: 0.1 } } }
    });
</script>

<Story name="Safehouse" />
<Story name="Building in" args={{ whole: false, time: 1.5 }} />
<Story name="Free orbit" args={{ gameRig: false }} />
