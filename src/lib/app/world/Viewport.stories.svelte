<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { visitOf } from '../index';
    import { Settings } from '#lib/core/settings';
    import { WindowService } from '#lib/core/window-service';

    const windowService = new WindowService();
    const settings = new Settings({ matches: windowService.matches });
    const { game, scope } = visitOf(windowService, settings);
    import { MOODS } from '../atmosphere';
    import Viewport from './Viewport.svelte';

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
    import { setScope } from '#lib/core/scope-context';
    setScope(scope);
</script>

<Story name="The whole world" asChild>
    <div class="relative h-screen w-full">
        <Viewport {settings} messages={game.messages} />
    </div>
</Story>
