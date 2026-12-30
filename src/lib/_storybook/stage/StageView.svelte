<script lang="ts">
    import { getBrowser } from '#lib/core/runtime/browser-context';
    /**
     * What a story of a 3D part shows: the stage, filling the frame, with the controls of a story
     * (`whole`, `time`, `gameRig`) turned into the stage's options. Drag to orbit, scroll to dolly.
     */
    import StageCanvas from './StageCanvas.svelte';
    import type { Pose } from '#lib/engine/cameras/director';
    import type { RealmTheme } from '#lib/engine/scene/realm';
    import { untrack } from 'svelte';
    import type { Control, Values } from './controls';
    import type { StageBuild } from './stage';

    type Props = {
        build: StageBuild;
        /** Rest the camera where the game does, if the part has a rig. */
        gameRig?: boolean;
        /** Show the part whole; otherwise caught `time` seconds into its build-in. */
        whole?: boolean;
        time?: number;
        pose?: Pose;
        theme?: RealmTheme;
        /** Where the game shows this part (its path), for the look in place: the dev server's. */
        href?: string;
        /** What the story can change about the part; the rest of the props are their values. */
        controls?: readonly Control[];
    };
    let { build, gameRig = true, whole = true, time = 0, pose, theme, href, controls = [], ...rest }: Props & Record<string, unknown> = $props();

    /** What the controls are now: the part reads it as it runs (the live ones), or is built from it. */
    const values: Values = {};
    const valueOf = (c: Control) => (rest[c.name] ?? c.value) as Values[string];
    // a live control is read each frame, so a change needs no new part
    $effect(() => {
        for (const c of controls) if (c.live) values[c.name] = valueOf(c);
    });
    // the others are what the part is made of: a change makes it again
    const made = $derived.by((): StageBuild => {
        const fixed = controls.filter((c) => !c.live).map((c) => [c.name, valueOf(c)] as const);
        return untrack(() => {
            for (const c of controls) values[c.name] = valueOf(c);
            for (const [name, value] of fixed) values[name] = value;
            return (world) => build(world, values);
        });
    });

    /** The game, as `pnpm dev` serves it: Storybook is another origin. */
    const GAME = 'http://localhost:5173';
    const browserService = getBrowser();

    const options = $derived({ gameRig, time: whole ? undefined : time, pose, theme });
</script>

<div class="relative h-screen w-full bg-black">
    <StageCanvas build={made} {options} />
    {#if href}
        <button
            type="button"
            onclick={() => browserService.open(GAME + href)}
            class="absolute top-2 right-2 rounded-terminal border border-hacker-border bg-hacker-panel px-3 py-1 font-mono text-sm text-hacker-primary"
        >
            open in the game
        </button>
    {/if}
</div>
