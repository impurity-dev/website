<script lang="ts">
    import { setBrowser } from '#lib/core/runtime/browser-context';
    import { setSettings } from '#lib/core/runtime/settings-context';
    import { Settings } from '#lib/core/runtime/settings';
    import { BrowserService } from '#lib/core/runtime/browser-service';
    import './layout.css';
    import favicon from '#lib/assets/favicon.svg';

    let { children } = $props();

    // the one facade to the browser's window, for every page and screen below
    const browserService = new BrowserService();
    setBrowser(browserService);
    setSettings(new Settings({ matches: browserService.matches }));
    // what happens on the page is announced from here on, for as long as the page lives
    $effect(() => browserService.start());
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
