<script lang="ts">
	/**
	 * What a story of a 3D part shows: the stage, filling the frame, with the controls of a story
	 * (`whole`, `time`, `gameRig`) turned into the stage's options. Drag to orbit, scroll to dolly.
	 */
	import StageCanvas from './StageCanvas.svelte';
	import type { Pose } from '../cameras/director';
	import type { RealmTheme } from '../scene/realm';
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
	};
	let { build, gameRig = true, whole = true, time = 0, pose, theme, href }: Props = $props();

	/** The game, as `pnpm dev` serves it: Storybook is another origin. */
	const GAME = 'http://localhost:5173';

	const options = $derived({ gameRig, time: whole ? undefined : time, pose, theme });
</script>

<div class="relative h-screen w-full bg-black">
	<StageCanvas {build} {options} />
	{#if href}
		<button
			type="button"
			onclick={() => window.open(GAME + href, '_blank', 'noopener')}
			class="absolute top-2 right-2 rounded-terminal border border-hacker-border bg-hacker-panel px-3 py-1 font-mono text-sm text-hacker-primary"
		>
			open in the game
		</button>
	{/if}
</div>
