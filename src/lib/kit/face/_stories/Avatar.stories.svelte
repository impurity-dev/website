<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { EMOTIONS } from '#lib/kit/face/expression';
    import Avatar from '#lib/kit/face/ui/Avatar.svelte';
    import type { Speaker } from '#lib/content/speakers';

    const WHO = ['vesper', 'orin', 'butler', 'overrun', 'attendant', 'watcher'] as const satisfies readonly Speaker[];

    const { Story } = defineMeta({
        title: 'kit/Avatar',
        component: Avatar,
        args: { who: 'vesper', emotion: 'calm', talking: false, corruption: 0, dying: 0 },
        argTypes: {
            who: { control: 'select', options: WHO },
            emotion: { control: 'select', options: [...EMOTIONS] },
            corruption: { control: { type: 'range', min: 0, max: 1, step: 0.05 } },
            dying: { control: { type: 'range', min: 0, max: 1, step: 0.05 } }
        }
    });
</script>

<script lang="ts">
    import { Settings } from '#lib/core/runtime/settings';
    const settings = new Settings({ matches: () => false });
</script>

<Story name="Vesper" />
<Story name="Talking" args={{ who: 'orin', talking: true }} />
<Story name="Unknown" args={{ unknown: true }} />
<Story name="Corrupted" args={{ who: 'vesper', corruption: 0.7, emotion: 'afraid' }} />
<Story name="Dying" args={{ who: 'orin', dying: 0.6 }} />

<Story name="Everyone" asChild>
    <div class="grid grid-cols-3 gap-4 p-6">
        {#each WHO as who (who)}
            <figure class="w-40 text-center text-hacker-text-dim">
                <Avatar {settings} {who} />
                <figcaption>{who}</figcaption>
            </figure>
        {/each}
    </div>
</Story>
