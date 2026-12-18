<script lang="ts">
	import type { Visor } from './host';
	import { dangerOf } from './danger';
	import { SIGNAL_ARC, TIME_ARC, signalGauge, timeGauge, type EventClock } from './gauge';

	/** What the head has: which way it points, and what it has hold of; and how much signal is left. */
	let {
		sees,
		slowed = false,
		signal = 100,
		max = 100,
		ghost = false,
		clock,
		onkill
	}: {
		sees: Visor;
		slowed?: boolean;
		signal?: number;
		/** What full signal is. */
		max?: number;
		/** Ghost: no signal to lose. */
		ghost?: boolean;
		/** The time left of an open event (a quick-time event or a challenge), if one is open. */
		clock?: EventClock;
		onkill: (pid: number) => void;
	} = $props();

	/** The rings round the cursor: signal to its left, an open event's time to its right. */
	const sig = $derived(signalGauge(signal, max, ghost));
	const time = $derived(clock ? timeGauge(clock.left, clock.seconds) : undefined);

	/** The red at the edges as signal is lost, pulsing faster the less is left. */
	const danger = $derived(dangerOf(signal));
	/** Hit: signal just fell, a flash of red. */
	let hit = $state(false);
	let last = 100;
	$effect(() => {
		const now = signal;
		if (now < last - 0.5) {
			hit = true;
			const off = setTimeout(() => (hit = false), 380);
			last = now;
			return () => clearTimeout(off);
		}
		last = now;
	});

	const POINTS = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
	/** The marks of the compass tape either side of the way ahead: 15 degrees apart. */
	const tape = $derived.by(() => {
		const first = Math.floor((sees.heading - 52) / 15) * 15;
		return Array.from({ length: 9 }, (_, i) => {
			const at = first + i * 15;
			const bearing = ((at % 360) + 360) % 360;
			return {
				at,
				off: ((at - sees.heading) / 60) * 50,
				text: bearing % 45 === 0 ? POINTS[bearing / 45] : '·'
			};
		}).filter((mark) => Math.abs(mark.off) < 48);
	});
	/** Whether one of the ways on offer is being typed: the others fall back. */
	const choosing = $derived(sees.aims.some((aim) => aim.held > 0));
</script>

<!-- a thin frame to see through: nothing here takes a click, and nothing covers the scene -->
<div class="visor" aria-hidden="true">
	<!-- time dragging: the edges close in, cold -->
	<div class="slow" class:on={slowed}></div>
	<!-- signal falling: the edges pulse red; a hit flashes -->
	<div
		class="danger"
		style:--edge={danger.edge}
		style:--beat="{danger.beat}s"
		class:on={danger.edge > 0}
	></div>
	<div class="hit" class:on={hit}></div>
	<!-- curved glass: the edges bend the light; a scan line drifts down it -->
	<div class="glass"></div>
	<div class="sweep"></div>
	<i class="corner tl"></i>
	<!-- the rail runs from the compass tape to the status, which hangs from its end -->
	<i class="rail"></i>
	<!-- the lower frame rides up with the terminal -->
	<i class="corner bl"></i>
	<i class="corner br"></i>
	<i class="rivet a"></i><i class="rivet b"></i><i class="rivet c"></i><i class="rivet d"></i>
	<i class="ladder l"></i><i class="ladder r"></i>
	<span class="cap">VISOR · LINKED</span>
	<span class="hexes"><b></b><b></b><b></b></span>
	<div class="tape">
		{#each tape as mark (mark.at)}
			<span style:left="{50 + mark.off}%">{mark.text}</span>
		{/each}
		<b></b>
	</div>
	<!-- the cursor, with your signal round its left and an open event's time round its right -->
	<div class="centre" class:held={!!sees.lock}>
		<svg viewBox="-50 -50 100 100" aria-hidden="true">
			<path class="track" d={SIGNAL_ARC} pathLength="100" />
			<path
				class="fill"
				d={SIGNAL_ARC}
				pathLength="100"
				stroke-dasharray="{sig.fill * 100} 100"
				style:stroke={sig.tone}
			/>
			<path class="track" d={TIME_ARC} pathLength="100" />
			{#if time}
				<path
					class="fill clock"
					d={TIME_ARC}
					pathLength="100"
					stroke-dasharray="{time.fill * 100} 100"
					style:stroke={time.tone}
				/>
			{/if}
		</svg>
		<i class="diamond"></i>
		<span
			class="num left"
			style:color={sig.tone}
			role="meter"
			aria-label="signal"
			aria-valuenow={Math.round(sig.fill * max)}
			aria-valuemin="0"
			aria-valuemax={max}
		>
			<small>SIG</small>{sig.text}
		</span>
		{#if time}
			<span class="num right" style:color={time.tone}><small>T-</small>{time.text}</span>
		{/if}
	</div>
	{#each sees.aims as aim (aim.label)}
		<!-- a way that may be run: a crosshair on where it goes, what to type under it -->
		<div
			class="aim"
			class:off={aim.off}
			class:held={aim.held > 0}
			class:faded={choosing && aim.held === 0}
			class:west={aim.off && aim.x < 50}
			class:east={aim.off && aim.x > 50}
			style:left="{aim.x}%"
			style:top="{aim.y}%"
			style:--sure={aim.held}
			style:--tone={aim.tones[0]}
			style:--also={aim.tones[1]}
			class:split={aim.tones.length > 1}
			style:--toward="{Math.atan2(aim.y - 50, aim.x - 50)}rad"
		>
			<span class="cross"><i></i><i></i><i></i><i></i></span>
			<span class="name">{aim.label}</span>
		</div>
	{/each}
	{#if sees.lock}
		<div
			class="lock"
			style:left="{sees.lock.x}%"
			style:top="{sees.lock.y}%"
			style:--sure={sees.lock.strength}
		>
			<span class="box"></span>
			<span class="name">{sees.lock.label}</span>
		</div>
	{/if}
</div>

<!-- the deck's shot: out of the emitter on your left arm to what it takes -->
{#each sees.beams as beam (beam.id)}
	<div class="shot" aria-hidden="true">
		<svg viewBox="0 0 100 100" preserveAspectRatio="none">
			{#each ['glow', 'core'] as layer (layer)}
				<line class={layer} x1={beam.from[0]} y1={beam.from[1]} x2={beam.x} y2={beam.y} />
			{/each}
		</svg>
		<i style:left="{beam.x}%" style:top="{beam.y}%"></i>
	</div>
{/each}

<!-- the processes in sight, each under its PID: a tap kills it, as typing it would -->
<div class="tags">
	{#each sees.tags as tag (tag.pid)}
		<button
			class="tag"
			class:west={tag.off && tag.x < 50}
			class:east={tag.off && tag.x > 50}
			style:left="{tag.x}%"
			style:top="{tag.y}%"
			onclick={() => onkill(tag.pid)}
			aria-label="kill process {tag.pid}"
		>
			{tag.pid}
		</button>
	{/each}
</div>

<style>
	.shot {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		animation: shot-fade 0.7s ease-in forwards;
	}
	.shot svg {
		width: 100%;
		height: 100%;
	}
	.shot line {
		vector-effect: non-scaling-stroke;
		stroke-linecap: round;
	}
	.shot .glow {
		stroke: rgb(74 242 161 / 0.55);
		stroke-width: 16px;
		filter: drop-shadow(0 0 10px #4af2a1);
	}
	.shot .core {
		stroke: #eafff4;
		stroke-width: 4px;
	}
	/* where it lands */
	.shot i {
		position: absolute;
		width: 7rem;
		height: 7rem;
		transform: translate(-50%, -50%);
		border-radius: 50%;
		background: radial-gradient(circle, #fff 0 8%, rgb(74 242 161 / 0.8) 18%, transparent 65%);
	}
	@keyframes shot-fade {
		40% {
			opacity: 1;
		}
		to {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.shot {
			animation: none;
		}
	}
	.tags {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		font-family: var(--font-mono);
	}
	.tag {
		position: absolute;
		transform: translate(-50%, -100%);
		pointer-events: auto;
		cursor: crosshair;
		padding: 0.15rem 0.45rem;
		border: 1px solid #ff5a6e;
		background: rgb(14 2 5 / 0.85);
		color: #ff8a98;
		font-size: 0.75rem;
		letter-spacing: 0.1em;
		box-shadow: 0 0 8px rgb(255 60 80 / 0.5);
	}
	.tag:hover,
	.tag:focus-visible {
		border-color: #7ff6ff;
		color: #7ff6ff;
	}
	/* at the edge, kept whole */
	.tag.west {
		transform: translate(0, -100%);
	}
	.tag.east {
		transform: translate(-100%, -100%);
	}
	.visor {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		font-family: var(--font-mono);
		color: #7ff6ff;
	}
	.slow {
		position: absolute;
		inset: 0;
		background: radial-gradient(
			ellipse at center,
			rgb(40 120 255 / 0.04) 35%,
			rgb(20 60 160 / 0.3) 68%,
			rgb(1 4 18 / 0.85) 100%
		);
		box-shadow: inset 0 0 12vmin rgb(80 200 255 / 0.35);
		opacity: 0;
		transition: opacity 0.25s ease-out;
	}
	.slow.on {
		opacity: 1;
	}
	.danger {
		position: absolute;
		inset: 0;
		background: radial-gradient(
			ellipse at center,
			transparent 45%,
			rgb(140 0 20 / 0.35) 78%,
			rgb(60 0 8 / 0.9) 100%
		);
		box-shadow: inset 0 0 14vmin rgb(255 30 60 / 0.5);
		opacity: 0;
		transition: opacity 0.4s ease-out;
	}
	.danger.on {
		opacity: var(--edge);
		animation: pulse var(--beat) ease-in-out infinite;
	}
	@keyframes pulse {
		0%,
		100% {
			opacity: var(--edge);
		}
		15% {
			opacity: calc(var(--edge) * 0.45);
		}
		30% {
			opacity: var(--edge);
		}
	}
	.hit {
		position: absolute;
		inset: 0;
		background: radial-gradient(
			ellipse at center,
			rgb(255 40 60 / 0.15) 30%,
			rgb(200 0 30 / 0.75) 100%
		);
		backdrop-filter: blur(3px);
		opacity: 0;
		transition: opacity 0.3s ease-out;
	}
	.hit.on {
		opacity: 1;
		transition: none;
	}
	.corner {
		position: absolute;
		width: clamp(1.4rem, 4vw, 3rem);
		height: clamp(1.4rem, 4vw, 3rem);
		border: 1px solid rgb(127 246 255 / 0.5);
		/* a chamfered double line, as on a helmet's frame */
		outline: 1px solid rgb(127 246 255 / 0.18);
		outline-offset: 3px;
	}
	.tl {
		top: 0.35rem;
		border-bottom: 0;
	}
	.bl,
	.br {
		bottom: calc(var(--dock-height, 3.25rem) + 0.35rem);
		border-top: 0;
	}
	.tl,
	.bl {
		left: 0.35rem;
		border-right: 0;
	}
	.br {
		right: 0.35rem;
		border-left: 0;
	}
	.glass {
		position: absolute;
		inset: 0 0 var(--dock-height, 0px) 0;
		background: radial-gradient(
			ellipse at center,
			transparent 62%,
			rgb(127 246 255 / 0.05) 84%,
			rgb(127 246 255 / 0.14) 100%
		);
		box-shadow:
			inset 0 0 5vmin rgb(127 246 255 / 0.1),
			inset 0 0 0.12rem rgb(127 246 255 / 0.45);
	}
	.sweep {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 1px;
		background: linear-gradient(90deg, transparent, rgb(127 246 255 / 0.5), transparent);
		opacity: 0.12;
		animation: sweep 9s linear infinite;
	}
	@keyframes sweep {
		to {
			transform: translateY(100vh);
		}
	}
	.rail {
		position: absolute;
		top: 0.35rem;
		left: calc(50% + min(10rem, 17vw));
		right: 0.35rem;
		height: 1px;
		background: linear-gradient(90deg, rgb(127 246 255 / 0.5), rgb(127 246 255 / 0.15));
	}
	.tape {
		position: absolute;
		top: 0.3rem;
		left: 50%;
		width: min(20rem, 34vw);
		height: 1rem;
		transform: translateX(-50%);
		border-bottom: 1px solid rgb(127 246 255 / 0.35);
		font-size: 0.6rem;
		opacity: 0.75;
	}
	.tape span {
		position: absolute;
		transform: translateX(-50%);
	}
	.tape b {
		position: absolute;
		left: 50%;
		bottom: -0.3rem;
		width: 1px;
		height: 0.55rem;
		background: #7ff6ff;
	}
	.centre {
		--ring: 5.5rem;
		position: absolute;
		left: 50%;
		top: 50%;
		width: var(--ring);
		height: var(--ring);
		transform: translate(-50%, -50%);
	}
	.centre svg {
		position: absolute;
		inset: 0;
		overflow: visible;
	}
	.centre path {
		fill: none;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}
	.centre .track {
		stroke: rgb(127 246 255 / 0.2);
		stroke-width: 5px;
	}
	.centre .fill {
		stroke-width: 5px;
		filter: drop-shadow(0 0 3px currentColor);
		transition: stroke-dasharray 0.25s ease-out;
	}
	.centre .clock {
		transition: none;
	}
	.diamond {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 0.5rem;
		height: 0.5rem;
		transform: translate(-50%, -50%) rotate(45deg);
		border: 1px solid rgb(127 246 255 / 0.55);
	}
	.held .diamond {
		border-color: #7ff6ff;
	}
	.num {
		position: absolute;
		top: 50%;
		display: flex;
		flex-direction: column;
		font-size: 0.7rem;
		line-height: 1;
		letter-spacing: 0.05em;
		transform: translateY(-50%);
		text-shadow: 0 0 6px currentColor;
	}
	.num small {
		font-size: 0.45rem;
		letter-spacing: 0.3em;
		opacity: 0.7;
	}
	.num.left {
		right: calc(100% + 0.2rem);
		align-items: flex-end;
	}
	.num.right {
		left: calc(100% + 0.2rem);
	}
	/* Samus-style fittings: rivets in the frame's corners, tick ladders down the sides, a hex cluster */
	.rivet {
		position: absolute;
		width: 4px;
		height: 4px;
		border-radius: 50%;
		background: rgb(127 246 255 / 0.55);
		box-shadow: 0 0 4px rgb(127 246 255 / 0.5);
	}
	.rivet.a {
		top: 0.7rem;
		left: 0.7rem;
	}
	.rivet.b {
		bottom: calc(var(--dock-height, 3.25rem) + 0.7rem);
		left: 0.7rem;
	}
	.rivet.c {
		bottom: calc(var(--dock-height, 3.25rem) + 0.7rem);
		right: 0.7rem;
	}
	.rivet.d {
		top: 0.7rem;
		right: 0.7rem;
	}
	.ladder {
		position: absolute;
		top: 28%;
		bottom: calc(var(--dock-height, 3.25rem) + 18%);
		width: 0.55rem;
		background: repeating-linear-gradient(
			180deg,
			rgb(127 246 255 / 0.45) 0 1px,
			transparent 1px 0.6rem
		);
		-webkit-mask-image: linear-gradient(180deg, transparent, #000 25%, #000 75%, transparent);
		mask-image: linear-gradient(180deg, transparent, #000 25%, #000 75%, transparent);
	}
	.ladder.l {
		left: 0.35rem;
		border-left: 1px solid rgb(127 246 255 / 0.35);
	}
	.ladder.r {
		right: 0.35rem;
		border-right: 1px solid rgb(127 246 255 / 0.35);
	}
	.cap {
		position: absolute;
		left: 2.6rem;
		bottom: calc(var(--dock-height, 3.25rem) + 0.45rem);
		font-size: 0.5rem;
		letter-spacing: 0.35em;
		opacity: 0.5;
	}
	.hexes {
		position: absolute;
		right: 2.6rem;
		bottom: calc(var(--dock-height, 3.25rem) + 0.5rem);
		display: flex;
		gap: 0.25rem;
	}
	.hexes b {
		width: 0.7rem;
		height: 0.8rem;
		background: rgb(127 246 255 / 0.5);
		clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
	}
	.hexes b:nth-child(2) {
		opacity: 0.6;
	}
	.hexes b:nth-child(3) {
		opacity: 0.25;
	}
	/* closing in on a thing as the typing grows sure of it */
	.lock {
		position: absolute;
		transform: translate(-50%, -50%);
		opacity: calc(0.25 + var(--sure) * 0.75);
	}
	.box {
		display: block;
		width: calc(6.5rem - var(--sure) * 3.5rem);
		height: calc(6.5rem - var(--sure) * 3.5rem);
		border: 1px solid #7ff6ff;
		clip-path: polygon(
			0 0,
			28% 0,
			28% 2px,
			2px 2px,
			2px 28%,
			0 28%,
			0 72%,
			2px 72%,
			2px calc(100% - 2px),
			28% calc(100% - 2px),
			28% 100%,
			72% 100%,
			72% calc(100% - 2px),
			calc(100% - 2px) calc(100% - 2px),
			calc(100% - 2px) 72%,
			100% 72%,
			100% 28%,
			calc(100% - 2px) 28%,
			calc(100% - 2px) 2px,
			72% 2px,
			72% 0,
			100% 0,
			100% 100%,
			0 100%
		);
		border-width: 2px;
		box-shadow: 0 0 14px rgb(127 246 255 / calc(var(--sure) * 0.6));
	}
	.name {
		position: absolute;
		top: 100%;
		left: 50%;
		transform: translate(-50%, 0.25rem);
		white-space: nowrap;
		padding: 0.05rem 0.4rem;
		background: rgb(4 10 12 / 0.8);
		font-size: 0.7rem;
		letter-spacing: 0.15em;
	}
	/* a way on offer in the chase: a ring with four ticks, closing and turning as it is typed */
	.aim {
		position: absolute;
		transform: translate(-50%, -50%);
		color: var(--tone, #ff5a6e);
		transition: opacity 0.2s;
		--size: calc(3.4rem - var(--sure) * 1.2rem);
	}
	.aim.faded {
		opacity: 0.35;
	}
	.cross {
		display: block;
		position: relative;
		width: var(--size);
		height: var(--size);
		border: 1px solid currentColor;
		border-radius: 50%;
		box-shadow: 0 0 calc(6px + var(--sure) * 14px)
			color-mix(in srgb, currentColor 55%, transparent);
		animation: aim-breathe 1.2s ease-in-out infinite;
	}
	/* two voices pointing down the one way: the ring is half the one's, half the other's */
	.split .cross {
		border-color: transparent;
		background:
			linear-gradient(#000a, #000a) padding-box,
			linear-gradient(90deg, var(--tone) 50%, var(--also) 50%) border-box;
	}
	.held .cross {
		color: #fff;
		border-width: 2px;
		animation: aim-turn 0.9s linear infinite;
	}
	.cross i {
		position: absolute;
		background: currentColor;
	}
	.cross i:nth-child(1),
	.cross i:nth-child(2) {
		left: 50%;
		width: 2px;
		height: 32%;
		transform: translateX(-50%);
	}
	.cross i:nth-child(1) {
		top: -18%;
	}
	.cross i:nth-child(2) {
		bottom: -18%;
	}
	.cross i:nth-child(3),
	.cross i:nth-child(4) {
		top: 50%;
		height: 2px;
		width: 32%;
		transform: translateY(-50%);
	}
	.cross i:nth-child(3) {
		left: -18%;
	}
	.cross i:nth-child(4) {
		right: -18%;
	}
	/* off the view: a chevron at the edge, pointing the way */
	.off .cross {
		width: 1.4rem;
		height: 1.4rem;
		border-radius: 0;
		border-width: 0 2px 2px 0;
		transform: rotate(calc(var(--toward) - 45deg));
		animation: none;
	}
	.off .cross i {
		display: none;
	}
	.aim .name {
		color: inherit;
		border: 1px solid currentColor;
	}
	.held .name {
		color: #fff;
	}
	/* at the edge, the label reads inward, never cut off */
	.west .name {
		left: 0;
		transform: translate(0, 0.25rem);
	}
	.east .name {
		left: auto;
		right: 0;
		transform: translate(0, 0.25rem);
	}
	@keyframes aim-breathe {
		50% {
			transform: scale(1.12);
		}
	}
	@keyframes aim-turn {
		to {
			transform: rotate(90deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.cross,
		.held .cross,
		.sweep,
		.centre .fill,
		.danger.on {
			animation: none;
		}
	}
	/* a phone's top edge belongs to the HUD */
	@media (max-width: 640px) {
		.tape,
		.tl,
		.rail,
		.cap,
		.hexes,
		.ladder {
			display: none;
		}
		.centre {
			--ring: 4.2rem;
		}
	}
</style>
