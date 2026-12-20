<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { storyBus } from '#lib/_storybook/story-bus';
    import Hud from '#lib/kit/watcher/ui/Hud.svelte';
    import type { WatcherEvents } from '#lib/kit/watcher/messages';
    import type { WatcherEvent } from '#lib/kit/watcher/watcher';

    const EVENTS: WatcherEvent[] = ['stirring', 'searching', 'intercept', 'evaded', 'escaped', 'seen', 'traced', 'scare', 'gone'];
    const events = storyBus<WatcherEvents>();

    const { Story } = defineMeta({
        title: 'kit/Hud',
        component: Hud,
        args: { alias: 'ghost_017', events }
    });
</script>

<script lang="ts">
    import { Settings } from '#lib/core/runtime/settings';
    import { provideStoryScope } from '#lib/_storybook/story-scope';
    provideStoryScope();
    const settings = new Settings({ matches: () => false });
</script>

<Story name="Playground" asChild>
    <div class="relative h-screen w-full bg-hacker-bg">
        <Hud {settings} alias="ghost_017" {events} />
        <div class="absolute bottom-4 left-4 flex flex-wrap gap-2 font-mono text-sm">
            {#each EVENTS as what (what)}
                <button class="rounded-terminal border border-hacker-border px-3 py-1 text-hacker-primary" onclick={() => events.emit('watcher.acted', { what })}>
                    {what}
                </button>
            {/each}
        </div>
    </div>
</Story>
