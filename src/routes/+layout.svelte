<script lang="ts">
    import { setWindow } from '#lib/core/runtime/window-context';
    import { setSettings } from '#lib/core/runtime/settings-context';
    import { Settings } from '#lib/core/runtime/settings';
    import { WindowService } from '#lib/core/runtime/window-service';
    import './layout.css';
    import favicon from '#lib/assets/favicon.svg';

    let { children } = $props();

    // the one facade to the browser's window, for every page and screen below
    const windowService = new WindowService();
    setWindow(windowService);
    setSettings(new Settings({ matches: windowService.matches }));
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>
<div class="app">
    {@render children()}
</div>

<style>
    .app {
        min-height: 100vh;
        display: flex;
        flex-direction: column;
        font-family: var(--font-mono);
        background-color: var(--color-hacker-bg);
        color: var(--color-hacker-primary);
    }
</style>
