<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { visitOf } from '#lib/app/index';
    import { Settings } from '#lib/core/runtime/settings';
    import { WindowService } from '#lib/core/runtime/window-service';

    const windowService = new WindowService();
    const settings = new Settings({ matches: windowService.matches });
    const { game, scope } = visitOf(windowService, settings);
    import { MOODS } from '#lib/app/audio/atmosphere';
    import Viewport from '#lib/app/host/Viewport.svelte';

    // the whole world on the game's own channels: slow to build, for the look of it all together;
    // a part alone is a story under `stage/`
    const { Story } = defineMeta({
        title: 'app/Viewport',
        component: Viewport,
        args: { messages: game.messages, intro: false, atmosphere: 'angry' },
        argTypes: { atmosphere: { control: 'inline-radio', options: [...MOODS] } }
    });
</script>

<script lang="ts">
    import { setScope } from '#lib/core/lifecycle/scope-context';
    import { CITADEL_STONE, scenery } from '#lib/visit/city/metropolis';
    import { streetCubes } from '#lib/visit/street';
    setScope(scope);
    // what a state's needs hand the world in the app: here loaded by hand
    const assets = Promise.all([streetCubes(), scenery(), CITADEL_STONE.load()]).then(([cubes, built, stone]) => ({ cubes, scenery: built, stone }));
</script>

<Story name="The whole world" asChild>
    <div class="relative h-screen w-full">
        {#await assets then loaded}
            <Viewport {settings} messages={game.messages} assets={loaded} />
        {/await}
    </div>
</Story>
