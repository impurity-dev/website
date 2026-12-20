<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import HackArt from '#lib/app/screens/chooser/art/HackArt.svelte';
    import ResumeArt from '#lib/app/screens/chooser/art/ResumeArt.svelte';
    import SoonArt from '#lib/app/screens/chooser/art/SoonArt.svelte';

    const { Story } = defineMeta({ title: 'app/chooser/Art' });
</script>

<Story name="Hack" asChild><div class="size-64 p-4 text-hacker-primary"><HackArt /></div></Story>
<Story name="Resume" asChild>
    <div class="size-64 p-4 text-hacker-primary"><ResumeArt /></div>
</Story>
<Story name="Soon" asChild><div class="size-64 p-4 text-hacker-primary"><SoonArt /></div></Story>
