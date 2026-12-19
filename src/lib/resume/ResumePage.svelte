<script lang="ts">
    import type { Settings } from '#lib/core/settings';
    import '@fontsource/jetbrains-mono/400.css';
    import '@fontsource/jetbrains-mono/700.css';
    import { resolve } from '$app/paths';
    import type { Resume } from '#lib/content/resume';
    import { goto } from '$app/navigation';
    import { jobSlugs } from '#lib/content/fs';
    import { HexField } from '#lib/kit/hexfield/ui';
    import { pagePalette, type ThemeRepository } from '#lib/kit/shell';
    import ResumeTerminal from './ResumeTerminal.svelte';
    import ResumeNav from './ResumeNav.svelte';
    import ResumeHero from './ResumeHero.svelte';
    import ResumeLab from './ResumeLab.svelte';
    import ResumeDistributed from './ResumeDistributed.svelte';
    import ResumeExpertise from './ResumeExpertise.svelte';
    import ResumeExperience from './ResumeExperience.svelte';
    import ResumeProjects from './ResumeProjects.svelte';
    import ResumeSkills from './ResumeSkills.svelte';
    import ResumeCredentials from './ResumeCredentials.svelte';
    import ResumeContact from './ResumeContact.svelte';
    import { Lab } from './lab';
    import './resume.css';

    let {
        resume,
        onenter,
        settings,
        themes
    }: {
        /** Where the chosen theme is kept: the route makes it, the page does not reach for storage. */
        themes: ThemeRepository;
        /** What the visitor asked of the page. */
        settings: Settings;
        resume: Resume;
        /** Choose the live system, handed over by the route: the page does not know the game. */
        onenter: () => Promise<void>;
    } = $props();

    /** `tyler`, for the shell prompt. */
    const user = $derived(resume.profile.name.split(/\s+/)[0].toLowerCase());
    const primary = $derived(resume.contact.find((c) => c.href));
    const vaults = $derived(jobSlugs(resume.experience));
    /** The live simulations, driven by their panels and by the terminal alike. */
    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
    const lab = new Lab();
    /** The terminal's theme colours the whole page, and is kept between visits. */
    let chosen = $state<ReturnType<ThemeRepository['theme']>>();
    const theme = $derived(chosen ?? themes.theme());
    const palette = $derived(pagePalette(theme));
    /** The hex light takes the theme's own colours. */
    const ripple = $derived([...new Set([palette.accent, theme.prompt, theme.input, theme.error])]);
    let active = $state(lab.active);
    $effect(() => lab.subscribe((id) => (active = id)));
    const credentials = $derived(resume.education.length + resume.certifications.length + resume.publications.length + resume.awards.length);
    const sections = $derived(
        [
            { id: 'cluster', title: 'lab', shown: true },
            { id: 'distributed', title: 'distributed', shown: resume.distributed.length > 0 },
            { id: 'experience', title: 'experience', shown: resume.experience.length > 0 },
            { id: 'projects', title: 'projects', shown: resume.projects.length > 0 },
            { id: 'skills', title: 'skills', shown: resume.skills.length > 0 },
            { id: 'credentials', title: 'credentials', shown: credentials > 0 }
        ].filter((s) => s.shown)
    );

    /** Straight into the live system, without being asked again which version. */
    const hackIn = (event: MouseEvent) => {
        // leave new-tab clicks to the browser
        if (event.button || event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        onenter().then(() => goto(resolve('/')));
    };
</script>

<div class="resume" style:--bg={palette.background} style:--text={palette.text} style:--strong={palette.strong} style:--green={palette.accent}>
    <HexField {settings} tint={palette.accent} colours={ripple} clickColours={ripple} />
    <ResumeNav {user} {sections} {primary} {hackIn} />

    <main id="top" data-path="/home/tyler">
        <ResumeHero {resume} {primary} />
        <ResumeLab {settings} {lab} {active} />
        <ResumeDistributed {resume} />
        <ResumeExpertise {resume} />
        <ResumeExperience {resume} {vaults} />
        <ResumeProjects {resume} />
        <ResumeSkills {resume} />
        <ResumeCredentials {resume} />
        <ResumeContact {resume} {hackIn} />
    </main>
</div>

<ResumeTerminal bind:theme={() => theme, (next) => (chosen = next)} {lab} {onenter} {themes} />
