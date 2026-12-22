<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import Visor from '#lib/app/host/visor/Visor.svelte';
    import type { Visor as Sees } from '#lib/app/host/visor/hud';

    const sees: Sees = {
        heading: 90,
        pitch: 0,
        zoom: 1,
        lock: { x: 52, y: 44, label: 'experience', strength: 0.8 },
        aims: [],
        tags: [
            { x: 30, y: 38, pid: 4021, off: false },
            { x: 66, y: 52, pid: 4107, off: false }
        ],
        beams: []
    } as never;

    const { Story } = defineMeta({
        title: 'app/Visor',
        component: Visor,
        args: { sees, slowed: false, signal: 100, max: 100, ghost: false, onkill: () => {} },
        argTypes: { signal: { control: { type: 'range', min: 0, max: 100, step: 1 } } },
        decorators: []
    });
</script>

<Story name="Full signal" />
<Story name="Losing signal" args={{ signal: 30 }} />
<Story name="Zoomed, looking down" args={{ sees: { ...sees, pitch: -20, zoom: 2.2 } as never }} />
<Story name="Slowed" args={{ slowed: true }} />
<Story name="Ghost" args={{ ghost: true }} />
<Story name="Event clock" args={{ clock: { left: 4, seconds: 10 } as never }} />
