<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import Vote from '#lib/visit/arcade/ui/Vote.svelte';

    const { Story } = defineMeta({
        title: 'visit/arcade/Vote',
        component: Vote,
        args: { vote: { phrase: 'we agree', left: 20 } }
    });
</script>

<Story name="Open" />
<Story name="Running out" args={{ vote: { phrase: 'we agree', left: 3 } }} />
<Story name="Without a clock" args={{ vote: { phrase: 'we agree', left: undefined } }} />
