<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { visitOf } from '#lib/app/index';
    import { Settings } from '#lib/core/runtime/settings';
    import { BrowserService } from '#lib/core/runtime/browser-service';

    const browserService = new BrowserService();
    browserService.start();
    const settings = new Settings({ matches: browserService.matches });
    const { game, scope } = visitOf(browserService, settings);
    import Terminal from '#lib/app/screens/Terminal.svelte';

    // the game's own channels: the shell answers to the same director the page has
    const { Story } = defineMeta({
        title: 'app/Terminal',
        component: Terminal,
        args: { username: 'ghost_017', appName: 'WINSLOW', messages: game.messages.as('story') }
    });
</script>

<script lang="ts">
    import { setScope } from '#lib/core/lifecycle/scope-context';
    setScope(scope);
</script>

<Story name="Shell" asChild>
    <div class="relative h-screen w-full bg-hacker-bg">
        <Terminal {settings} username="ghost_017" appName="WINSLOW" messages={game.messages.as('story')} />
    </div>
</Story>
