<script lang="ts">
    import type { Snippet } from 'svelte';

    type Props = {
        viewport?: Snippet;
        terminal?: Snippet;
        /** Slid out of sight for a cinematic; it stays mounted and focusable. */
        terminalHidden?: boolean;
    };
    let { viewport, terminal, terminalHidden = false }: Props = $props();

    /** How tall the docked terminal is now, so what floats over the world can sit above it. */
    let dock: HTMLDivElement;
    $effect(() => {
        const root = document.documentElement;
        const watch = new ResizeObserver(([entry]) => root.style.setProperty('--dock-height', `${Math.round(entry.contentRect.height)}px`));
        watch.observe(dock);
        return () => {
            watch.disconnect();
            root.style.removeProperty('--dock-height');
        };
    });
</script>

<!-- The world fills the screen; the terminal docks over its bottom edge. -->
<div class="relative h-screen overflow-clip">
    <div class="absolute inset-0">
        {@render viewport?.()}
    </div>
    <div bind:this={dock} class="dock absolute inset-x-0 bottom-0 z-10" class:hidden-away={terminalHidden}>
        {@render terminal?.()}
    </div>
</div>

<style>
    .dock {
        transition:
            transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1),
            opacity 0.6s;
    }
    .hidden-away {
        transform: translateY(100%);
        opacity: 0;
        pointer-events: none;
    }
</style>
