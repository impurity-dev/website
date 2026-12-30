<script lang="ts">
    import { getBrowser } from '#lib/core/runtime/browser-context';
    import { ResumePage } from '#lib/resume/ui';
    import { RESUME } from '#lib/content/resume';
    import { enterTerminal } from '#lib/app/game/enter';
    import { getSettings } from '#lib/core/runtime/settings-context';
    import { ThemeRepository } from '#lib/kit/shell';

    const { profile } = RESUME;
    const browserService = getBrowser();
    const settings = getSettings();
    const themes = new ThemeRepository({ storage: browserService.storage('local') });
</script>

<svelte:head>
    <title>{profile.name} · {profile.focus}</title>
    <meta name="description" content="{profile.headline}. {profile.summary}" />
</svelte:head>

<ResumePage {settings} {themes} resume={RESUME} onenter={() => enterTerminal(browserService, settings)} />
