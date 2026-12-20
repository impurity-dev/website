<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { visitOf } from '#lib/app/index';
    import { Settings } from '#lib/core/runtime/settings';
    import { WindowService } from '#lib/core/runtime/window-service';

    const windowService = new WindowService();
    const settings = new Settings({ matches: windowService.matches });
    const { game, scope } = visitOf(windowService, settings);
    import Terminal from '#lib/app/screens/Terminal.svelte';

    // the game's own channels: the shell answers to the same director the page has
    const { Story } = defineMeta({
        title: 'app/Terminal',
        component: Terminal,
        args: { username: 'ghost_017', appName: 'WINSLOW', messages: game.messages }
    });
</script>

<script lang="ts">
    import { setScope } from '#lib/core/lifecycle/scope-context';
    setScope(scope);
</script>

<Story name="Shell" asChild>
    <div class="relative h-screen w-full bg-hacker-bg">
        <Terminal {settings} username="ghost_017" appName="WINSLOW" messages={game.messages} />
    </div>
</Story>
