<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import WristScreen from '#lib/player/wrist/WristScreen.svelte';

    const feed = [
        {
            kind: 'chat',
            serial: 1,
            who: 'vesper',
            name: 'VESPER',
            text: 'You are in.',
            tone: '#4af2a1'
        },
        {
            kind: 'chat',
            serial: 2,
            who: 'orin',
            name: 'ORIN',
            text: 'Keep your head down.',
            tone: '#ffb347'
        },
        { kind: 'input', text: 'ls' },
        { kind: 'out', text: 'about  experience  projects  skills' }
    ] as const;

    const { Story } = defineMeta({
        title: 'kit/WristScreen',
        component: WristScreen,
        args: {
            deck: { state: 'talk', feed: [...feed] },
            at: 'none',
            power: 'on',
            volume: 0.6,
            muted: false,
            onvolume: () => {},
            onlook: () => {},
            onaway: () => {}
        },
        argTypes: { power: { control: 'inline-radio', options: ['off', 'booting', 'on'] } }
    });
</script>

<Story name="Talk" />
<Story name="Menu" args={{ deck: { state: 'menu', feed: [...feed] } }} />
<Story name="Booting" args={{ power: 'booting' }} />
<Story name="Off" args={{ power: 'off' }} />
<Story name="Lowered" args={{ deck: { state: 'lowered', feed: [] } }} />
