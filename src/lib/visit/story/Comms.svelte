<script lang="ts">
	import type { Sends } from '$lib/core/messaging/channels';
	import type { OpeningCommands } from './messages';
	import type { Advice } from './story';
	import { onMount, untrack } from 'svelte';
	import { designOf, voiceOf } from '$lib/kit/face';
	import { SWEEP, SWEEP_PERIOD, sightAt } from '$lib/kit/stealth';
	import type { Speaker } from './script';
	import Call from './Call.svelte';
	import Conductor from './Conductor.svelte';
	import { story } from './story';
	import { CallStack, type TransmissionSound } from './transmission';

	type Props = {
		/** Type a command for the visitor (the button, for taps and the hurried). */
		onrun: (command: string) => void;
		/** For putting a tip away. */
		commands: Sends<OpeningCommands>;
		/** The conductor's speaker is to be heard. */
		onvoice: (sound: 'pa' | 'babble') => void;
		/** A call is to be heard: coming in, going, or a syllable typed by `who`. */
		onsound?: (sound: TransmissionSound & { pitch: number }) => void;
	};
	let { onrun, commands, onvoice, onsound = () => {} }: Props = $props();

	/** Calls stack up, each coming in at the bottom; the story's words feed it. */
	const calls = new CallStack((sound) => onsound({ ...sound, pitch: voiceOf(sound.who).pitch }));
	const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	onMount(() => {
		calls.instant = reduced();
		let last = performance.now();
		const timer = setInterval(() => {
			const now = performance.now();
			calls.tick(Math.min(0.25, (now - last) / 1000));
			last = now;
		}, 40);
		return () => {
			clearInterval(timer);
			calls.clear();
		};
	});

	let heard = -1;
	$effect(() => {
		const { message: said, serial: n, beat } = $story;
		untrack(() => {
			// a tip ending is not a call ending: each call has its own timer
			if (!said) return void (heard = -1);
			if (n === heard) return;
			heard = n;
			calls.say({ who: said.who, text: said.text, serial: n, beat });
		});
	});

	/** How tall each call is, so that it can close up as it leaves (see `.slot`). */
	const heights = $state<Record<number, number>>({});

	/** Whose colour the buttons under the calls take: whoever spoke last. */
	/** The colour of whoever points down the way `choice` (`cd <way>`) names, if anyone does. */
	const adviser = (advice: Advice, choice: string) => {
		const who = advice[choice.slice(3)]?.[0];
		return who ? designOf(who).accent : undefined;
	};
	const tone = $derived(designOf(($story.message?.who ?? 'vesper') as Speaker).accent);

	function dismiss(id: number) {
		calls.dismiss(id);
		commands.dispatch('opening.dismissTip', {});
	}

	/** The round's drill: where in the eye's sweep its meter is (held on you under reduced motion). */
	const drilling = $derived($story.beat === 'round');
	let sweep = $state(0);
	$effect(() => {
		if (!drilling) return;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			sweep = SWEEP.clear + SWEEP.turning;
			return;
		}
		const from = performance.now();
		sweep = 0;
		const timer = setInterval(
			() => (sweep = ((performance.now() - from) / 1000) % SWEEP_PERIOD),
			100
		);
		return () => clearInterval(timer);
	});
	const SIGHT = {
		clear: 'CLEAR: move now',
		turning: 'IT IS TURNING: wait',
		sweeping: 'ON YOU: keep still'
	} as const;
	const share = (seconds: number) => `${(seconds / SWEEP_PERIOD) * 100}%`;
</script>

<div class="channel" class:announcing={$story.announcement}>
	{#if $story.announcement}
		<Conductor text={$story.announcement} {onvoice} />
	{/if}
	<!-- new calls come up at the bottom. A call that is leaving closes up as it swipes away, so the
	     ones below slide up in the same motion, never after it -->
	<div class="stack">
		{#each $calls.calls as call (call.id)}
			{@const gone = call.state === 'leaving'}
			<div
				class="slot"
				class:gone
				style:height={gone ? '0px' : heights[call.id] ? `${heights[call.id]}px` : undefined}
			>
				<div class="fit" bind:clientHeight={heights[call.id]}>
					<Call {call} ways={Object.keys($story.advice)} ondismiss={() => dismiss(call.id)} />
				</div>
			</div>
		{/each}
	</div>
	{#if $story.quick || drilling || $story.choices || $story.command || $story.suggest}
		<div class="footer" style:--tone={tone}>
			{#if drilling}
				{@const sight = sightAt(sweep)}
				<div class="sweep {sight}">
					<div class="bar" aria-hidden="true">
						<span class="safe" style:width={share(SWEEP.clear)}></span>
						<span class="warn" style:width={share(SWEEP.turning)}></span>
						<span class="danger" style:width={share(SWEEP.sweeping)}></span>
						<i style:left={share(sweep)}></i>
					</div>
					<strong role="status">{SIGHT[sight]}</strong>
				</div>
			{/if}
			{#if $story.quick}
				<!-- the fall: the word to type before what is coming lands, and the time draining -->
				<div class="quick" role="status">
					<strong>TYPE: {$story.quick.word}</strong>
					<div class="drain" aria-hidden="true">
						<span style:width="{($story.quick.left / $story.quick.seconds) * 100}%"></span>
					</div>
				</div>
			{/if}
			{#if $story.choices}
				<!-- the chase: a way to run each, or type your own -->
				<div class="ways">
					{#each $story.choices as choice (choice)}
						<!-- a way someone points down takes their colour: the crew's, or the Watcher's lure -->
						<button
							type="button"
							class="run"
							style:--tone={adviser($story.advice, choice)}
							onclick={() => onrun(choice)}>&gt; {choice}</button
						>
					{/each}
				</div>
			{:else if $story.command ?? $story.suggest}
				<button
					type="button"
					class="run"
					onclick={() => onrun(($story.command ?? $story.suggest)!)}
				>
					&gt; {$story.command ?? $story.suggest}
					<span>or type {$story.command ? 'it' : 'your own'}</span>
				</button>
			{/if}
		</div>
	{/if}
</div>

<style>
	/* the top left: the conductor over the crew's calls, one under the other */
	.channel {
		position: absolute;
		top: 3.6rem;
		left: 0.75rem;
		z-index: 12;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		width: min(27rem, calc(100% - 1.5rem));
	}
	.stack {
		display: flex;
		flex-direction: column;
	}
	/* the clip lets a call's glow and shadow show, and, once it is leaving, cuts it off at the slot's
	   bottom as the slot closes (its swipe goes out sideways, so there is room for that) */
	.slot {
		clip-path: inset(-16px -120% -12px -120%);
		transition: height 0.35s cubic-bezier(0.5, 0, 0.2, 1);
	}
	.slot.gone {
		clip-path: inset(-16px -120% 0 -120%);
	}
	/* the space between calls is inside the call's own height, so it closes with it */
	.fit {
		padding-bottom: 0.6rem;
	}
	.footer {
		border: 1px solid var(--tone);
		background: rgb(5 7 9 / 0.9);
		color: #e8ece9;
		font-family: var(--font-mono);
		font-size: 0.82rem;
		line-height: 1.6;
	}
	button {
		font: inherit;
		cursor: pointer;
	}
	.quick {
		padding: 0.45rem 0.7rem;
		border-top: 1px solid color-mix(in srgb, #ff4d5e 45%, transparent);
		color: #ff8a94;
	}
	.quick strong {
		display: block;
		letter-spacing: 0.08em;
	}
	.drain {
		height: 4px;
		margin-top: 0.35rem;
		background: color-mix(in srgb, #ff4d5e 18%, transparent);
	}
	.drain span {
		display: block;
		height: 100%;
		background: #ff4d5e;
	}
	.sweep {
		padding: 0 0.7rem 0.55rem;
	}
	.bar {
		position: relative;
		display: flex;
		height: 10px;
	}
	.bar span {
		opacity: 0.35;
	}
	.safe {
		background: #4af2a1;
	}
	.warn {
		background: #ffb454;
	}
	.danger {
		background: #ff2a3c;
	}
	.clear .safe,
	.turning .warn,
	.sweeping .danger {
		opacity: 1;
	}
	.bar i {
		position: absolute;
		top: -3px;
		bottom: -3px;
		width: 3px;
		margin-left: -1px;
		background: #fff;
	}
	.sweep strong {
		display: block;
		margin-top: 0.35rem;
		letter-spacing: 0.1em;
	}
	.clear strong {
		color: #4af2a1;
	}
	.turning strong {
		color: #ffb454;
	}
	.sweeping strong {
		color: #ff2a3c;
	}
	.run {
		display: flex;
		justify-content: space-between;
		width: 100%;
		padding: 0.5rem 0.7rem;
		border: 0;
		border-top: 1px solid color-mix(in srgb, var(--tone) 35%, transparent);
		background: color-mix(in srgb, var(--tone) 14%, transparent);
		color: var(--tone);
		font-weight: 700;
		text-align: left;
	}
	.run:hover,
	.run:focus-visible {
		background: var(--tone);
		color: #05070a;
	}
	.ways {
		display: flex;
	}
	.ways .run {
		justify-content: center;
		border-left: 1px solid color-mix(in srgb, var(--tone) 35%, transparent);
	}
	.ways .run:first-child {
		border-left: 0;
	}
	.run span {
		opacity: 0.65;
		font-weight: 400;
		font-size: 0.72rem;
	} /* narrow screens: the HUD has the top edge */
	@media (max-width: 760px) {
		.channel {
			top: 7.2rem;
		}
		.footer {
			font-size: 0.74rem;
		}
		/* no room for two voices: while the conductor speaks, the crew's calls wait */
		.announcing .stack {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.slot {
			transition: none;
		}
	}
</style>
