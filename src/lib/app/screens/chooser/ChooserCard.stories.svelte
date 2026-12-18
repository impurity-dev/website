<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import ChooserCard from './ChooserCard.svelte';
    import { cardOf } from './cards';
    import { CardRegistry } from './registry';
    import HackArt from './HackArt.svelte';
    import ResumeArt from './ResumeArt.svelte';
    import SoonArt from './SoonArt.svelte';

    const registry = new CardRegistry();

    const { Story } = defineMeta({
        title: 'app/chooser/ChooserCard',
        component: ChooserCard,
        args: {
            registry,
            kind: 'button',
            arrived: true,
            departing: false,
            chosen: false,
            waiting: false
        }
    });
</script>

{#snippet resumeArt()}<ResumeArt />{/snippet}
{#snippet hackArt()}<HackArt />{/snippet}
{#snippet soonArt()}<SoonArt />{/snippet}

<Story name="Résumé" args={{ spec: cardOf('plain'), kind: 'link', href: '/resume', art: resumeArt }} />
<Story name="Hack" args={{ spec: cardOf('hack'), art: hackArt }} />
<Story name="Soon" args={{ spec: cardOf('soon'), kind: 'static', art: soonArt }} />
<Story name="Not yet arrived" args={{ spec: cardOf('hack'), art: hackArt, arrived: false }} />
<Story name="Waiting on the GPU check" args={{ spec: cardOf('hack'), art: hackArt, waiting: true }} />
<Story name="Chosen, leaving" args={{ spec: cardOf('hack'), art: hackArt, departing: true, chosen: true }} />
