<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import PlaceLabels from '#lib/visit/city/places/ui/PlaceLabels.svelte';

    const marker = (path: string, label: string, x: number, y: number, extra = {}) => ({
        path,
        kind: 'dir' as const,
        label,
        hidden: false,
        state: 'idle' as const,
        x,
        y,
        shown: true,
        ...extra
    });

    const markers = [
        marker('/home/tyler/about', 'about', 30, 40),
        marker('/home/tyler/projects', 'projects', 60, 55, { state: 'pinged' }),
        marker('/home/tyler/skills', 'skills', 45, 70, { state: 'focused' }),
        marker('/home/tyler/tower', 'tower', 75, 30, { kind: 'tag' })
    ];

    const { Story } = defineMeta({
        title: 'visit/city/PlaceLabels',
        component: PlaceLabels,
        args: { tone: '#4af2a1', onrun: () => {}, markers }
    });
</script>

<Story name="Labels" asChild>
    <div class="relative h-screen w-full bg-hacker-bg">
        <PlaceLabels {markers} tone="#4af2a1" onrun={() => {}} />
    </div>
</Story>
