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
        beams: [],
        shot: undefined,
        locks: [],
        threats: []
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
<Story name="Charging at the centre" args={{ sees: { ...sees, shot: { phase: 'charging', seconds: 1.2 } } as never }} />
<Story name="Holding the charge" args={{ sees: { ...sees, shot: { phase: 'holding', seconds: 0.35 } } as never }} />
<Story name="Firing" args={{ sees: { ...sees, shot: { phase: 'firing', seconds: 1.2 } } as never }} />
<Story name="Warning from the right" args={{ sees: { ...sees, alerts: [{ id: 1, kind: 'warning', level: 1, at: { x: 94, y: 50, off: true } }] } as never }} />
<Story name="Hit" args={{ sees: { ...sees, alerts: [{ id: 2, kind: 'hit', level: 1, at: undefined }] } as never }} />
<Story name="Glitching, failing to lock" args={{ sees: { ...sees, glitch: 0.9, tracking: { x: 60, y: 48, off: false } } as never }} />
<Story name="Beam at one target" args={{ sees: { ...sees, shot: { phase: 'firing', seconds: 0.25 }, beams: [{ x: 66, y: 52, from: [84, 102], id: 1, pulse: false }] } as never }} />
<Story name="Pulse at many" args={{ sees: { ...sees, shot: { phase: 'firing', seconds: 0.25 }, beams: [{ x: 66, y: 52, from: [84, 102], id: 2, pulse: true }] } as never }} />
<Story name="Recharging" args={{ sees: { ...sees, shot: { phase: 'recharging', seconds: 1.5 } } as never }} />
<Story
    name="Incoming"
    args={{
        sees: {
            ...sees,
            threats: [
                { pid: 4021, x: 30, y: 38, off: false, kind: 'attacking', seconds: 3 },
                { pid: 4107, x: 94, y: 56, off: true, kind: 'attacking', seconds: 3 },
                { pid: 4110, x: 6, y: 30, off: true, kind: 'hurled', seconds: 2 }
            ]
        } as never
    }}
/>
<Story
    name="Lock-on"
    args={{
        sees: {
            ...sees,
            shot: { phase: 'charging', seconds: 1.2 },
            locks: [
                { pid: 4021, x: 30, y: 38, off: false },
                { pid: 4107, x: 94, y: 56, off: true }
            ]
        } as never
    }}
/>
