<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { visitOf } from '#lib/app/index';
    import { Settings } from '#lib/core/runtime/settings';
    import { BrowserService } from '#lib/core/runtime/browser-service';

    const browserService = new BrowserService();
    browserService.start();
    const settings = new Settings({ matches: browserService.matches });
    const { game, scope } = visitOf(browserService, settings);
    import { MOODS } from '#lib/app/audio/atmosphere';
    import Viewport from '#lib/app/host/Viewport.svelte';

    // the whole world on the game's own channels: slow to build, for the look of it all together;
    // a part alone is a story under `stage/`
    const { Story } = defineMeta({
        title: 'app/Viewport',
        component: Viewport,
        args: { messages: game.messages.as('story'), intro: false, atmosphere: 'angry' },
        argTypes: { atmosphere: { control: 'inline-radio', options: [...MOODS] } }
    });
</script>

<script lang="ts">
    import { setScope } from '#lib/core/lifecycle/scope-context';
    import { APP_MESSAGES } from '#lib/app/game/loading';
    setScope(scope);
    // the world asks the app for what it is built from, as in the game
    const app = scope.get(APP_MESSAGES).as('story');
</script>

<Story name="The whole world" asChild>
    <div class="relative h-screen w-full">
        <Viewport {settings} messages={game.messages.as('story')} {app} />
    </div>
</Story>
