<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import Call from '#lib/visit/story/ui/Call.svelte';
    import { SPEAKER_IDS, type Speaker } from '#lib/content/speakers';
    import type { CallState } from '#lib/visit/story/script/transmission';

    const call = (who: Speaker, text: string, state: CallState = 'talking', typed = text.length) => ({
        id: 1,
        state,
        line: { who, text, serial: 1 },
        typed,
        left: 4,
        hold: 6
    });

    const { Story } = defineMeta({
        title: 'visit/story/Call',
        component: Call,
        args: {
            call: call('vesper', 'Stay on the line. Do not look up.'),
            ways: ['look'],
            ondismiss: () => {}
        }
    });
</script>

<script lang="ts">
    import { Settings } from '#lib/core/runtime/settings';
    const settings = new Settings({ matches: () => false });
</script>

<Story name="Vesper" />
<Story name="Incoming" args={{ call: call('orin', 'It saw you.', 'incoming', 0) }} />
<Story name="Typing" args={{ call: call('orin', 'It saw you, and it is still looking.', 'talking', 12) }} />
<Story name="The Watcher" args={{ call: call('watcher', 'I see you.'), ways: [] }} />

<Story name="Every speaker" asChild>
    <div class="grid gap-6 p-6">
        {#each SPEAKER_IDS as who (who)}
            <div class="relative h-48">
                <Call {settings} call={call(who, `This is ${who} speaking.`)} ways={[]} ondismiss={() => {}} />
            </div>
        {/each}
    </div>
</Story>
