<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import ChooserCard from '#lib/app/screens/chooser/ChooserCard.svelte';
    import { cardOf } from '#lib/app/screens/chooser/cards';
    import { CardRegistry } from '#lib/app/screens/chooser/chooser-registry';
    import HackArt from '#lib/app/screens/chooser/art/HackArt.svelte';
    import ResumeArt from '#lib/app/screens/chooser/art/ResumeArt.svelte';
    import SoonArt from '#lib/app/screens/chooser/art/SoonArt.svelte';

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
