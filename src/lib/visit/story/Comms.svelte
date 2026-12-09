<script lang="ts">
	import type { Sends } from '$lib/core/messaging/channels';
	import type { OpeningCommands } from './messages';
	import { Portrait } from '$lib/kit/identity/ui';
	import { ButlerIcon } from '$lib/kit/butler/ui';
	import { SWEEP, SWEEP_PERIOD, sightAt } from '$lib/kit/stealth';
	import { SPEAKERS } from './script';
	import Conductor from './Conductor.svelte';
	import { story } from './story';

	type Props = {
		/** Type a command for the visitor (the button, for taps and the hurried). */
		onrun: (command: string) => void;
		/** For putting a tip away. */
		commands: Sends<OpeningCommands>;
		/** The conductor's speaker is to be heard. */
		onvoice: (sound: 'pa' | 'babble') => void;
	};
	let { onrun, commands, onvoice }: Props = $props();

	/** Characters a second as a message comes in. */
	const TYPE_SPEED = 75;

	let typed = $state(0);

	const message = $derived($story.message);
	const serial = $derived($story.serial);
	const speaker = $derived(message && SPEAKERS[message.who]);
	const active = $derived($story.beat !== undefined);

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

	// each new message types itself in
	$effect(() => {
		void serial;
		const length = story.snapshot().message?.text.length ?? 0;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			typed = length;
			return;
		}
		typed = 0;
		const timer = setInterval(() => {
			typed = Math.min(length, typed + 2);
			if (typed >= length) clearInterval(timer);
		}, 2000 / TYPE_SPEED);
		return () => clearInterval(timer);
	});
</script>

<div class="channel" class:announcing={$story.announcement}>
	{#if $story.announcement}
		<Conductor text={$story.announcement} {onvoice} />
	{/if}
	{#if message && speaker}
		<aside class="comms {message.who}" class:tip={!active} aria-label="crew channel">
			<div class="head">
				<span class="live" aria-hidden="true"></span>
				<b>{speaker.name}</b>
				<span class="role">{speaker.role}</span>
				{#if active}{:else}
					<button
						type="button"
						class="plain"
						onclick={() => commands.dispatch('opening.dismissTip', {})}>dismiss ✕</button
					>
				{/if}
			</div>
			<div class="body">
				{#if message.who === 'butler' || message.who === 'overrun'}
					<!-- WINSLOW: his icon, the one on the recruiting software's screen -->
					<div class="butler-face" aria-hidden="true">
						<ButlerIcon overrun={message.who === 'overrun'} size="2.6rem" />
					</div>
				{:else if message.who !== 'system' && message.who !== 'attendant'}
					<div class="face" aria-hidden="true">
						<Portrait pupil={2.4} />
						<svg viewBox="0 0 200 240" class="hood">
							<path
								d="M100 6C46 6 28 52 30 108C31 138 24 156 10 176L58 168C48 140 46 120 48 96C52 56 72 40 100 40C128 40 148 56 152 96C154 120 152 140 142 168L190 176C176 156 169 138 170 108C172 52 154 6 100 6Z"
							/>
						</svg>
					</div>
				{/if}
				<p aria-hidden="true">{message.text.slice(0, typed)}<i class="caret">▌</i></p>
				<p class="spoken" role="status">{speaker.name}: {message.text}</p>
			</div>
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
						<button type="button" class="run" onclick={() => onrun(choice)}>&gt; {choice}</button>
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
		</aside>
	{/if}
</div>

<style>
	/* the top left: the conductor over the crew, one under the other */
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
	.comms {
		--tone: #ffb454;
		border: 1px solid var(--tone);
		border-left-width: 3px;
		background: rgb(5 7 9 / 0.9);
		color: #e8ece9;
		font-family: var(--font-mono);
		font-size: 0.82rem;
		line-height: 1.6;
		animation: patch 0.35s steps(4);
	}
	.orin {
		--tone: #5ccfe6;
	}
	.system {
		--tone: #ff2a3c;
	}
	.butler {
		--tone: #4af2a1;
	}
	/* WINSLOW with something else's hand in him: red, his words a shade off */
	.overrun {
		--tone: #ff2a3c;
	}
	.overrun p {
		color: #ffc9ce;
	}
	.butler-face {
		display: flex;
		align-items: flex-start;
		--butler: var(--tone);
	}
	@keyframes patch {
		from {
			opacity: 0;
			transform: translateX(-12px) skewX(8deg);
		}
	}
	.head {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		padding: 0.35rem 0.7rem;
		border-bottom: 1px solid color-mix(in srgb, var(--tone) 35%, transparent);
		color: var(--tone);
		font-size: 0.72rem;
		letter-spacing: 0.12em;
	}
	.live {
		width: 6px;
		height: 6px;
		background: var(--tone);
		animation: blink 1.1s steps(1) infinite;
	}
	@keyframes blink {
		50% {
			opacity: 0.15;
		}
	}
	.role {
		color: #7d8a85;
		letter-spacing: 0.05em;
	}
	button {
		font: inherit;
		cursor: pointer;
	}
	.body {
		display: flex;
		gap: 0.7rem;
		padding: 0.65rem 0.7rem;
	}
	.body p {
		margin: 0;
		min-height: 4.8em;
	}
	.face {
		position: relative;
		flex: none;
		width: 3.6rem;
		height: 4.3rem;
		color: var(--tone);
		background: color-mix(in srgb, var(--tone) 9%, transparent);
	}
	.face > :global(svg) {
		position: absolute;
		inset: 0;
	}
	.hood {
		width: 100%;
		height: 100%;
		fill: #05070a;
		stroke: var(--tone);
		stroke-width: 3;
	}
	.caret {
		color: var(--tone);
		font-style: normal;
	}
	.spoken {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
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
	}
	/* narrow screens: the HUD has the top edge */
	@media (max-width: 760px) {
		.channel {
			top: 7.2rem;
		}
		.comms {
			font-size: 0.74rem;
		}
		/* no room for two voices: while the conductor speaks, the crew's words wait */
		.announcing .comms .body {
			display: none;
		}
		.face {
			display: none;
		}
		.body p {
			min-height: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.comms,
		.live {
			animation: none;
		}
	}
</style>
