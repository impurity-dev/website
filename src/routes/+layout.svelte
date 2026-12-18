<script lang="ts">
    import { setWindow } from '#lib/core/window-context';
    import { setSettings } from '#lib/core/settings-context';
    import { Settings } from '#lib/core/settings';
    import { WindowService } from '#lib/core/window-service';
    import './layout.css';
    import favicon from '#lib/assets/favicon.svg';

    let { children } = $props();

    // the one facade to the browser's window, for every page and screen below
    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
    const windowService = new WindowService();
    setWindow(windowService);
    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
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
