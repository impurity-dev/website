<script lang="ts">
	import { untrack } from 'svelte';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion, Tween } from 'svelte/motion';
	import type { Listens } from '$lib/core/messaging/channels';
	import type { WatcherEvents } from './messages';
	import { Portrait } from '$lib/features/identity/ui';
	import { decode } from './decode';
	import { RULES } from './rules';
	import { hudStatus, type HudState } from './status';
	import { watcher } from './store';

	let { alias, events }: { alias: string; events: Listens<WatcherEvents> } = $props();

	const CELLS = 20;
	/** Alarm widens your eyes. */
	const PUPIL: Record<HudState, number> = {
		secure: 2.8,
		noticed: 3.6,
		scanning: 4.4,
		exposed: 5.2,
		traced: 0,
		ghost: 0
	};

	const status = $derived(hudStatus($watcher));
	const value = $derived(Math.round($watcher.integrity));
	const filled = $derived(Math.ceil((value / RULES.maxIntegrity) * CELLS));

	// the number runs to its new value rather than jumping there
	const counter = new Tween(
		untrack(() => value),
		{ duration: 600, easing: cubicOut }
	);
	$effect(() => {
		counter.set(value, prefersReducedMotion.current ? { duration: 0 } : undefined);
	});

	/** How long a new status takes to come out of the noise. */
	const DECODE_MS = 450;
	const DECODE_STEP = 45;
	let shown = $state('');
	// on its own, so that only a new word restarts the effect, not every tick of the countdown
	const label = $derived(status.label);
	$effect(() => {
		const word = label;
		if (untrack(() => prefersReducedMotion.current)) {
			shown = word;
			return;
		}
		let elapsed = 0;
		shown = decode(word, 0);
		const timer = setInterval(() => {
			elapsed += DECODE_STEP;
			shown = decode(word, elapsed / DECODE_MS);
			if (elapsed >= DECODE_MS) clearInterval(timer);
		}, DECODE_STEP);
		return () => clearInterval(timer);
	});

	/** Four heartbeats side by side, each 30 units wide, so one can scroll by and wrap. */
	const BEATS = Array.from({ length: 5 }, (_, i) => {
		const x = i * 30;
		return `L${x + 9} 8L${x + 11} 5L${x + 13} 8L${x + 15} 8L${x + 17} 1L${x + 20} 15L${x + 22} 8L${x + 30} 8`;
	}).join('');
	const flat = $derived(status.state === 'traced');

	/** The last hit or escape, flashed once across the panel. */
	let pulse = $state<{ kind: 'hit' | 'gain'; id: number } | undefined>(undefined);
	let pulses = 0;
	$effect(() =>
		events.on('watcher.acted', ({ what }) => {
			if (what === 'seen') pulse = { kind: 'hit', id: ++pulses };
			if (what === 'evaded') pulse = { kind: 'gain', id: ++pulses };
		})
	);
</script>

<div
	class="hud {status.state}"
	class:critical={status.critical}
	role="group"
	aria-label="identity status"
>
	<div class="shell">
		<div class="readout">
			<div class="alias"><i class="live" aria-hidden="true"></i>{alias}</div>
			<!-- the scramble is for the eyes only; the real word is announced -->
			{#key label}
				<div class="state" aria-hidden="true">{shown}</div>
			{/key}
			<div class="spoken" role="status">{label}</div>
			<div class="signal">
				<span>SIGNAL</span>
				<svg class="vitals" viewBox="0 0 120 16" preserveAspectRatio="none" aria-hidden="true">
					<path d={flat ? 'M0 8H150' : `M0 8${BEATS}`} />
				</svg>
				<span class="value">{$watcher.ghost ? '--' : Math.round(counter.current)}</span>
			</div>
			<div
				class="cells"
				role="meter"
				aria-label="signal integrity"
				aria-valuemin="0"
				aria-valuemax={RULES.maxIntegrity}
				aria-valuenow={value}
			>
				{#each { length: CELLS }, i (i)}
					<i class:full={!$watcher.ghost && i < filled} style:--i={i}></i>
				{/each}
			</div>
			<div class="risk">TRACE RISK: {status.risk}</div>
		</div>

		<div class="id" aria-hidden="true">
			<div class="figure alive">
				<Portrait resolved={status.state !== 'ghost'} pupil={PUPIL[status.state]} />
			</div>
			{#if status.state === 'exposed' || status.state === 'traced'}
				<!-- torn copies of the face slip sideways: the picture of you is breaking up -->
				<div class="figure torn upper"><Portrait pupil={PUPIL[status.state]} /></div>
				<div class="figure torn lower"><Portrait pupil={PUPIL[status.state]} /></div>
			{/if}
			<div class="scanline"></div>
			{#if status.state === 'scanning' || status.state === 'exposed'}
				<svg class="reticle" viewBox="0 0 100 100">
					<circle cx="50" cy="42" r="27" />
					<path d="M50 6v16M50 62v16M14 42h16M70 42h16" />
				</svg>
			{/if}
			{#if status.state === 'noticed' || status.state === 'scanning'}
				<!-- something has an eye on you -->
				<svg class="watching" viewBox="0 0 24 14">
					<path d="M1 7Q12 -5 23 7Q12 19 1 7Z" />
					<circle cx="12" cy="7" r="3" />
				</svg>
			{/if}
			{#if status.state === 'traced'}
				<svg class="strike" viewBox="0 0 100 100" preserveAspectRatio="none">
					<path d="M12 14L88 86M88 14L12 86" />
				</svg>
			{/if}
			<i class="corner tl"></i><i class="corner tr"></i>
			<i class="corner bl"></i><i class="corner br"></i>
		</div>
	</div>

	{#key pulse?.id}
		{#if pulse}
			<div class="pulse {pulse.kind}" aria-hidden="true">
				{pulse.kind === 'hit' ? `-${RULES.damage}` : `+${RULES.reward}`}
			</div>
		{/if}
	{/key}
</div>

<style>
	.hud {
		--tone: #3ef2d0;
		position: absolute;
		top: 0.75rem;
		right: 0.75rem;
		z-index: 5;
		width: 17.5rem;
		font-family: var(--font-mono);
		color: var(--tone);
		pointer-events: none;
		filter: drop-shadow(0 0 8px color-mix(in srgb, var(--tone) 45%, transparent));
	}
	/* it assembles itself when it first appears */
	.shell {
		animation: assemble 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) backwards;
	}
	@keyframes assemble {
		0% {
			opacity: 0;
			transform: scaleY(0.04);
		}
		40% {
			opacity: 1;
			transform: scaleY(0.04);
		}
		100% {
			transform: none;
		}
	}
	.noticed {
		--tone: #ffc23a;
	}
	.scanning {
		--tone: #ff7a2a;
	}
	.exposed,
	.traced,
	.critical.secure {
		--tone: #ff2a3c;
	}
	.ghost {
		--tone: #a79fd0;
	}

	/* notched corners; the 1px padding over a tinted backing draws the border */
	.shell {
		--cut: 14px;
		position: relative;
		display: flex;
		gap: 0.6rem;
		padding: 0.5rem 0.5rem 0.5rem 0.75rem;
		background:
			linear-gradient(rgba(6, 4, 10, 0.84), rgba(6, 4, 10, 0.84)) padding-box,
			var(--tone);
		border: 1px solid transparent;
		clip-path: polygon(
			var(--cut) 0,
			100% 0,
			100% calc(100% - var(--cut)),
			calc(100% - var(--cut)) 100%,
			0 100%,
			0 var(--cut)
		);
		transition: background 0.3s;
	}

	.readout {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		gap: 0.2rem;
		text-align: right;
	}
	.alias {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
		font-size: 0.68rem;
		letter-spacing: 0.08em;
		color: #e9e2e6;
	}
	.spoken {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	.live {
		display: inline-block;
		width: 5px;
		height: 5px;
		margin-right: 0.4rem;
		vertical-align: 1px;
		background: var(--tone);
		animation: live 1.6s steps(1) infinite;
	}
	@keyframes live {
		60% {
			opacity: 0.15;
		}
	}
	.state {
		/* each new word jolts in */
		animation: jolt 0.35s steps(1);
		font-size: 0.85rem;
		font-weight: bold;
		letter-spacing: 0.16em;
		text-shadow: 0 0 10px var(--tone);
	}
	@keyframes jolt {
		0% {
			transform: translateX(-5px);
			text-shadow:
				3px 0 #ff2a3c,
				-3px 0 #3ef2d0;
		}
		35% {
			transform: translateX(4px);
		}
		65% {
			transform: translateX(-2px);
		}
		100% {
			transform: none;
		}
	}
	.signal {
		gap: 0.35rem;
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		font-size: 0.6rem;
		letter-spacing: 0.3em;
	}
	.value {
		font-size: 1rem;
		letter-spacing: 0;
	}
	/* your pulse: it quickens as it closes in */
	.vitals {
		--beat: 1.5s;
		flex: 1;
		min-width: 0;
		height: 13px;
		align-self: center;
		overflow: hidden;
		fill: none;
		stroke: var(--tone);
		stroke-width: 1.2;
		-webkit-mask-image: linear-gradient(90deg, transparent, #000 45%);
		mask-image: linear-gradient(90deg, transparent, #000 45%);
	}
	.vitals path {
		vector-effect: non-scaling-stroke;
		animation: beat var(--beat) linear infinite;
	}
	.noticed .vitals,
	.critical .vitals {
		--beat: 1s;
	}
	.scanning .vitals {
		--beat: 0.65s;
	}
	.exposed .vitals {
		--beat: 0.38s;
	}
	.ghost .vitals {
		--beat: 3.4s;
		opacity: 0.45;
	}
	@keyframes beat {
		to {
			transform: translateX(-30px);
		}
	}

	.cells {
		display: flex;
		gap: 2px;
		height: 9px;
	}
	.cells i {
		flex: 1;
		transform: skewX(-18deg);
		background: color-mix(in srgb, var(--tone) 18%, transparent);
	}
	.cells i.full {
		background: var(--tone);
		/* a charge keeps running along what is left of the signal */
		animation: charge 2.6s linear infinite;
		animation-delay: calc(var(--i) * 0.05s);
	}
	@keyframes charge {
		0%,
		14%,
		100% {
			opacity: 0.72;
		}
		6% {
			opacity: 1;
			background: color-mix(in srgb, var(--tone) 45%, #fff);
		}
	}
	.risk {
		font-size: 0.55rem;
		letter-spacing: 0.2em;
		opacity: 0.75;
	}

	.id {
		position: relative;
		width: 4.6rem;
		height: 5.5rem;
		flex: none;
		overflow: hidden;
		background:
			repeating-linear-gradient(
				0deg,
				transparent 0 3px,
				color-mix(in srgb, var(--tone) 9%, transparent) 3px 4px
			),
			radial-gradient(
				circle at 50% 40%,
				color-mix(in srgb, var(--tone) 18%, transparent),
				transparent 75%
			);
	}
	.figure {
		--mesh-opacity: 0.42;
		position: absolute;
		inset: 3px 4px 0;
	}
	/* the face is you: it breathes, looks about and blinks */
	.alive {
		--glance: 7s;
		animation: breathe 4.4s ease-in-out infinite;
	}
	.alive :global(.eyes),
	.alive :global(.pupils) {
		transform-box: view-box;
		transform-origin: 100px 89px;
	}
	.alive :global(.eyes) {
		animation: lids 5.3s infinite;
	}
	.alive :global(.pupils) {
		animation:
			glance var(--glance) steps(1) infinite,
			lids 5.3s infinite;
	}
	.noticed .alive {
		--glance: 3.2s;
	}
	.scanning .alive {
		--glance: 1.8s;
	}
	.exposed .alive {
		animation: tremble 0.18s steps(2) infinite;
	}
	.traced .alive,
	.ghost .alive {
		--glance: 0s;
	}
	@keyframes breathe {
		50% {
			transform: translateY(-1.5px) scale(1.025);
		}
	}
	@keyframes tremble {
		50% {
			transform: translateX(1px);
		}
	}
	@keyframes lids {
		0%,
		93%,
		97%,
		100% {
			scale: 1 1;
		}
		95% {
			scale: 1 0.08;
		}
	}
	@keyframes glance {
		0% {
			translate: 0 0;
		}
		22% {
			translate: -4px 0;
		}
		41% {
			translate: 4px -1px;
		}
		58% {
			translate: 0 0;
		}
		77% {
			translate: 3px 1px;
		}
		88% {
			translate: 0 0;
		}
	}

	.corner {
		position: absolute;
		width: 9px;
		height: 9px;
		border: 1px solid var(--tone);
	}
	.tl {
		top: 0;
		left: 0;
		border-right: 0;
		border-bottom: 0;
	}
	.tr {
		top: 0;
		right: 0;
		border-left: 0;
		border-bottom: 0;
	}
	.bl {
		bottom: 0;
		left: 0;
		border-right: 0;
		border-top: 0;
	}
	.br {
		bottom: 0;
		right: 0;
		border-left: 0;
		border-top: 0;
	}

	.scanline {
		position: absolute;
		left: 0;
		right: 0;
		height: 1px;
		background: var(--tone);
		box-shadow: 0 0 8px 2px var(--tone);
		opacity: 0.55;
		animation: scan 4s ease-in-out infinite alternate;
	}
	.noticed .scanline {
		animation-duration: 2.2s;
	}
	.scanning .scanline {
		opacity: 1;
		animation-duration: 1.1s;
	}
	.exposed .scanline,
	.traced .scanline,
	.ghost .scanline {
		display: none;
	}
	@keyframes scan {
		from {
			top: 4%;
		}
		to {
			top: 94%;
		}
	}

	.reticle,
	.strike,
	.watching {
		position: absolute;
		fill: none;
		stroke: var(--tone);
		stroke-width: 1.5;
	}
	.reticle,
	.strike {
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.reticle {
		transform-origin: 50% 42%;
	}
	/* hunting: the sight wanders over you; locked: it clamps down */
	.corner {
		animation: seek 3.2s ease-in-out infinite;
	}
	.tl {
		--x: -1;
		--y: -1;
	}
	.tr {
		--x: 1;
		--y: -1;
	}
	.bl {
		--x: -1;
		--y: 1;
	}
	.br {
		--x: 1;
		--y: 1;
	}
	@keyframes seek {
		50% {
			translate: calc(var(--x) * -2px) calc(var(--y) * -2px);
		}
	}
	.scanning .reticle {
		stroke-dasharray: 9 5;
		animation: hunt 3s ease-in-out infinite;
	}
	.exposed .reticle {
		stroke: #fff;
		animation: lock 0.85s ease-out infinite;
	}
	@keyframes hunt {
		0%,
		100% {
			transform: translate(-14%, -6%) scale(1.15);
		}
		33% {
			transform: translate(12%, 8%) scale(0.95);
		}
		66% {
			transform: translate(6%, -10%) scale(1.05);
		}
	}
	@keyframes lock {
		from {
			transform: scale(1.35);
		}
		45%,
		to {
			transform: scale(0.92);
		}
	}
	.watching {
		top: 3px;
		right: 4px;
		width: 18px;
		height: 11px;
		stroke-width: 2;
		animation: blink 2.4s steps(1) infinite;
	}
	.watching circle {
		fill: var(--tone);
		stroke: none;
	}
	@keyframes blink {
		92% {
			opacity: 0.1;
		}
	}
	.strike {
		stroke-width: 3;
		vector-effect: non-scaling-stroke;
	}

	.torn {
		color: #fff;
		opacity: 0.55;
	}
	.upper {
		clip-path: inset(24% 0 62% 0);
		animation: tear 1.3s steps(1) infinite;
	}
	.lower {
		clip-path: inset(58% 0 30% 0);
		animation: tear 1.7s steps(1) -0.6s infinite reverse;
	}
	@keyframes tear {
		0% {
			transform: translateX(0);
		}
		30% {
			transform: translateX(6px);
		}
		55% {
			transform: translateX(-5px);
		}
		75% {
			transform: translateX(2px);
		}
	}
	.traced .figure:first-child {
		opacity: 0.35;
	}
	.ghost .figure {
		opacity: 0.65;
		animation: fade 3.6s ease-in-out infinite;
	}
	@keyframes fade {
		50% {
			opacity: 0.2;
		}
	}
	.critical .cells i.full,
	.critical .value {
		animation: low 1.4s ease-in-out infinite;
	}
	@keyframes low {
		50% {
			opacity: 0.35;
		}
	}

	.pulse {
		position: absolute;
		top: calc(100% + 0.2rem);
		right: 0.2rem;
		font-size: 1.2rem;
		font-weight: bold;
		text-shadow: 0 0 10px currentColor;
		animation: drift 1.8s ease-out forwards;
	}
	.hit {
		color: #ff2a3c;
	}
	.gain {
		color: #3ef2d0;
	}
	@keyframes drift {
		from {
			opacity: 1;
		}
		70% {
			opacity: 1;
		}
		to {
			opacity: 0;
			transform: translateY(10px);
		}
	}

	/* small screens keep the face and the numbers */
	@media (max-width: 640px) {
		.hud {
			width: 11.5rem;
		}
		.alias,
		.risk {
			display: none;
		}
		.state {
			font-size: 0.68rem;
		}
		.id {
			width: 3.4rem;
			height: 4.1rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.hud :global(*) {
			animation: none !important;
		}
		.pulse {
			display: none;
		}
	}
</style>
