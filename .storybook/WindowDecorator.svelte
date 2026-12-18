<script lang="ts">
    // every story runs inside the page's one window service, as the layout gives the real pages
    import type { Snippet } from 'svelte';
    import { setWindow } from '#lib/core/window-context';
    import { WindowService } from '#lib/core/window-service';

    let { children }: { children?: Snippet } = $props();
    setWindow(new WindowService());
</script>

{@render children?.()}
