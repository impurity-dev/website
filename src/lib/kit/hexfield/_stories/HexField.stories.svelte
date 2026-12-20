<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import HexField from '#lib/kit/hexfield/ui/HexField.svelte';

    const { Story } = defineMeta({
        title: 'kit/HexField',
        component: HexField,
        parameters: { docs: { description: { component: 'Click for ripples.' } } },
        args: { tint: '#4af2a1' },
        argTypes: { tint: { control: 'color' } },
        decorators: []
    });
</script>

<script lang="ts">
    import { Settings } from '#lib/core/runtime/settings';
    const settings = new Settings({ matches: () => false });
</script>

<Story name="Green" asChild>
    <div class="relative h-screen w-full"><HexField {settings} tint="#4af2a1" /></div>
</Story>
<Story name="Red" asChild>
    <div class="relative h-screen w-full"><HexField {settings} tint="#ff2a3c" /></div>
</Story>
