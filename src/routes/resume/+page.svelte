<script lang="ts">
    import { getWindow } from '#lib/core/window-context';
    import { ResumePage } from '#lib/resume/ui';
    import { RESUME } from '#lib/content/resume';
    import { enterTerminal } from '#lib/app/enter';
    import { getSettings } from '#lib/core/settings-context';
    import { ThemeRepository } from '#lib/kit/shell';

    const { profile } = RESUME;
    const windowService = getWindow();
    const settings = getSettings();
    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
    const themes = new ThemeRepository({ storage: windowService.storage('local') });
</script>

<svelte:head>
    <title>{profile.name} · {profile.focus}</title>
    <meta name="description" content="{profile.headline}. {profile.summary}" />
</svelte:head>

<ResumePage {settings} {themes} resume={RESUME} onenter={() => enterTerminal(windowService, settings)} />
