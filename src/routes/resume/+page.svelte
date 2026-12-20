<script lang="ts">
    import { getWindow } from '#lib/core/runtime/window-context';
    import { ResumePage } from '#lib/resume/ui';
    import { RESUME } from '#lib/content/resume';
    import { enterTerminal } from '#lib/app/game/enter';
    import { getSettings } from '#lib/core/runtime/settings-context';
    import { ThemeRepository } from '#lib/kit/shell';

    const { profile } = RESUME;
    const windowService = getWindow();
    const settings = getSettings();
    const themes = new ThemeRepository({ storage: windowService.storage('local') });
</script>

<svelte:head>
    <title>{profile.name} · {profile.focus}</title>
    <meta name="description" content="{profile.headline}. {profile.summary}" />
</svelte:head>

<ResumePage {settings} {themes} resume={RESUME} onenter={() => enterTerminal(windowService, settings)} />
