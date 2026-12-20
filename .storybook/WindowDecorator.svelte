<script lang="ts">
    // every story runs inside the page's one window service, as the layout gives the real pages
    import type { Snippet } from 'svelte';
    import { setWindow } from '../src/lib/core/runtime/window-context';
    import { WindowService } from '../src/lib/core/runtime/window-service';

    let { children }: { children?: Snippet } = $props();
    setWindow(new WindowService());
</script>

{@render children?.()}
