<script lang="ts">
	import '@fontsource/jetbrains-mono/400.css';
	import '@fontsource/jetbrains-mono/700.css';
	import { resolve } from '$app/paths';
	import type { Profile } from '$lib/content/resume';
	import { HexField } from '$lib/kit/hexfield/ui';
	import { gpuStatus, type Gpu, type GpuStatus } from './gpu';

	/** The least time the card stays grey while it checks. */
	const CHECK_BUFFER_MS = 900;

	type Props = {
		profile: Profile;
		/** The visitor picked the interactive version. */
		onhack: () => void;
	};
	let { profile, onhack }: Props = $props();

	/** A sword as a constellation: the lines between its stars, and the stars as x, y, size. */
	const SWORD = {
		lines: ['M60 6 55 24 56 68', 'M60 6 65 24 64 68', 'M60 6V93.5', 'M44 70H76'],
		stars: [
			[60, 6, 2.6],
			[55, 24, 1.5],
			[65, 24, 1.5],
			[60, 40, 1.3],
			[56, 68, 1.4],
			[64, 68, 1.4],
			[44, 70, 2.1],
			[76, 70, 2.1],
			[60, 70, 1.7],
			[60, 82, 1.3],
			[60, 93.5, 2.3]
		]
	} as const;

	/** The Résumé Campaign card: a tap draws its constellation, where there is no hover. */
	let lit = $state(false);

	/** What going in asks of the machine and the visitor; say so beforehand. */
	let gpu = $state<GpuStatus | undefined>(undefined);
	/** Going in waits until every check has answered. */
	const checking = $derived(gpu === undefined);
	$effect(() => {
		// held for a beat, so a fast answer doesn't flicker the card from grey to red
		const buffer = new Promise((done) => setTimeout(done, CHECK_BUFFER_MS));
		let live = true;
		void Promise.all([gpuStatus((navigator as Navigator & { gpu?: Gpu }).gpu), buffer]).then(
			([status]) => live && (gpu = status)
		);
		return () => (live = false);
	});
</script>

{#snippet warnings()}
	<span class="warnings">
		<span class="status warn"><b><i aria-hidden="true"></i>Flashing</b>Lights and glitches.</span>
		<span class="status warn"><b><i aria-hidden="true"></i>Sound</b>On once you connect.</span>
		<span class="status {gpu?.level}">
			<b><i aria-hidden="true"></i>GPU</b>{gpu?.text ?? 'Checking…'}
		</span>
		<!-- decided by CSS, so it is right from the first paint -->
		<span class="status screen">
			<b><i aria-hidden="true"></i>Screen</b>
			<span class="roomy">Good fit.</span>
			<span class="cramped">Best on a computer.</span>
		</span>
	</span>
{/snippet}

<main class="chooser">
	<HexField />
	<header>
		<h1>{profile.name}</h1>
		<p>{profile.headline} // {profile.focus}</p>
	</header>

	<h2>How would you like to look around?</h2>

	<div class="paths">
		<a class="path plain" href={resolve('/resume')}>
			<!-- a page, standing up off the card -->
			<div class="art" aria-hidden="true">
				<div class="sheet back"></div>
				<div class="sheet front">
					<i class="title"></i><i></i><i></i><i class="short"></i>
					<div class="stats"><b></b><b></b><b></b></div>
					<i></i><i class="short"></i>
				</div>
			</div>
			<span class="tag">Recommended for recruiters</span>
			<strong>Read the résumé</strong>
			<span class="about"
				>The straight facts: experience, systems and skills on one page. Prints cleanly.</span
			>
			<span class="go">cat resume <span aria-hidden="true">→</span></span>
		</a>

		<button
			type="button"
			class="path hack"
			class:checking
			disabled={checking}
			aria-busy={checking}
			onclick={onhack}
		>
			<!-- a neon wireframe cube with a prompt on its face, over the grid -->
			<div class="art" aria-hidden="true">
				<div class="floor"></div>
				<svg class="vector" viewBox="0 0 120 120">
					<g class="frame">
						<polygon points="60,10 102,35 102,85 60,110 18,85 18,35" />
						<polyline points="18,35 60,60 102,35" />
						<line x1="60" y1="60" x2="60" y2="110" />
					</g>
					<!-- on hover: a smaller cube powers up inside, and light runs the edges -->
					<g class="core">
						<polygon points="60,10 102,35 102,85 60,110 18,85 18,35" />
						<polyline points="18,35 60,60 102,35" />
						<line x1="60" y1="60" x2="60" y2="110" />
					</g>
					<g class="pulse">
						<polygon pathLength="100" points="60,10 102,35 102,85 60,110 18,85 18,35" />
						<polyline pathLength="100" points="18,35 60,60 102,35" />
						<line pathLength="100" x1="60" y1="60" x2="60" y2="110" />
					</g>
					<!-- drawn flat, then sheared onto the cube's left face -->
					<g class="prompt" transform="matrix(1 0.595 0 1 18 35)">
						<polyline points="9,17 19,25 9,33" />
						<line x1="23" y1="35" x2="33" y2="35" />
					</g>
				</svg>
			</div>
			<span class="tag">The experience</span>
			<strong>Hack the résumé</strong>
			<span class="about">
				The same résumé, built as a 3D cyberpunk world you explore from a terminal.
			</span>
			{@render warnings()}
			<span class="go">
				{#if checking}&gt; checking…{:else}&gt; connect <span class="cursor" aria-hidden="true"
						>▌</span
					>{/if}
			</span>
		</button>

		<!-- not built yet: a card to look at; a click lights its stars -->
		<button
			class="path soon"
			class:lit
			type="button"
			aria-pressed={lit}
			aria-label="Recruiters &amp; Résumés, coming soon: hover or tap to draw the constellation"
			onclick={() => (lit = !lit)}
		>
			<div class="art" aria-hidden="true">
				<!-- a star chart: two swords as stars alone; a hover or tap draws the lines between them -->
				<svg class="stars" viewBox="0 0 120 120">
					{#each [-42, 42] as turn (turn)}
						<g transform="rotate({turn} 60 52)">
							{#each SWORD.lines as d (d)}
								<path {d} pathLength="1" />
							{/each}
							{#each SWORD.stars as [cx, cy, r] (`${cx},${cy}`)}
								<circle class:big={r > 2} {cx} {cy} {r} />
							{/each}
						</g>
					{/each}
					<g class="dust">
						<circle cx="12" cy="20" r="1" />
						<circle cx="104" cy="14" r="1.2" />
						<circle cx="108" cy="96" r="1" />
						<circle cx="10" cy="100" r="1.2" />
						<circle cx="22" cy="58" r="0.9" />
						<circle cx="98" cy="54" r="0.9" />
						<circle cx="36" cy="10" r="0.8" />
						<circle cx="84" cy="108" r="0.8" />
					</g>
				</svg>
			</div>
			<span class="tag">Coming soon</span>
			<strong>Recruiters &amp; Résumés</strong>
			<span class="about">
				The same résumé as a tabletop adventure: roll for initiative, level up through every role.
			</span>
			{@render warnings()}
			<span class="go">&gt; rolling a d20<span class="dots" aria-hidden="true">…</span></span>
		</button>
	</div>

	<p class="note">Both show the same résumé. You can switch at any time.</p>
</main>

<style>
	.chooser {
		isolation: isolate;
		flex: 1;
		min-height: 100vh;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1.5rem;
		padding: 2.5rem 1rem;
		background:
			url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='27.71'%3E%3Cpath d='M0 13.86 8 0H24L32 13.86H48M0 13.86 8 27.71H24L32 13.86' fill='none' stroke='rgb(170,175,180)' stroke-opacity='.08'/%3E%3C/svg%3E")
				0 0 / 48px 27.71px,
			#050505;
		color: #e8f3ec;
		font-family: var(--font-mono);
		text-align: center;
	}
	h1 {
		margin: 0;
		font-family: var(--font-mono);
		font-size: clamp(2.2rem, 5vw, 3.6rem);
		font-weight: 560;
		letter-spacing: -0.02em;
		line-height: 1.1;
	}
	header p {
		margin: 0.4rem 0 0;
		color: #ffb454;
		font-size: 0.82rem;
		font-weight: 600;
		letter-spacing: 0.22em;
		text-transform: uppercase;
	}
	h2 {
		margin: 0.5rem 0 0;
		font-size: 1.05rem;
		font-weight: 450;
		color: #7d9787;
	}
	.paths {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 21rem));
		gap: 1.4rem;
		perspective: 1100px;
	}
	.path {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.75rem;
		padding: 1.4rem;
		border: 1px solid;
		border-radius: 2px;
		font: inherit;
		text-align: left;
		text-decoration: none;
		cursor: pointer;
		transition:
			box-shadow 0.3s,
			border-color 0.3s;
	}
	.path:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 4px;
	}
	.plain {
		background: #0a100c;
		border-color: rgb(74 242 161 / 0.45);
		color: #c8d6cc;
	}
	.plain:hover,
	.plain:focus-visible {
		border-color: #4af2a1;
		box-shadow: 0 30px 60px -25px rgb(74 242 161 / 0.55);
	}
	/* --heat runs 0 (grey, checking) to 1 (red, ready); the colours are lerped from it */
	@property --heat {
		syntax: '<number>';
		inherits: true;
		initial-value: 1;
	}
	.hack {
		--heat: 1;
		--red: calc(var(--heat) * 100%);
		background: linear-gradient(
			165deg,
			color-mix(in srgb, #17070d var(--red), #121212),
			color-mix(in srgb, #050306 var(--red), #0b0b0b)
		);
		border-color: color-mix(in srgb, rgb(255 42 60 / 0.35) var(--red), rgb(140 140 140 / 0.35));
		color: color-mix(in srgb, #f3dde0 var(--red), #8b8f94);
		filter: grayscale(calc(1 - var(--heat)));
		transition:
			--heat 1.1s ease,
			box-shadow 0.3s;
	}
	.hack:not(:disabled):hover,
	.hack:not(:disabled):focus-visible {
		border-color: #ff2a3c;
		box-shadow: 0 30px 60px -25px rgb(255 42 60 / 0.8);
	}

	.art {
		position: relative;
		align-self: stretch;
		height: 11rem;
		border-radius: 0;
		overflow: hidden;
		perspective: 600px;
	}
	.plain .art {
		background: #040705;
	}
	.sheet {
		position: absolute;
		left: 50%;
		top: 1.4rem;
		width: 8.6rem;
		height: 11rem;
		margin-left: -4.3rem;
		border-radius: 0;
		border: 1px solid #1d4a33;
		background: #08110c;
		box-shadow: 0 16px 30px -12px #000;
		transform: rotateX(18deg) rotateY(-16deg);
		transition: transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.back {
		opacity: 0.65;
		transform: translate(1.6rem, -0.4rem) rotateX(18deg) rotateY(-16deg) rotate(6deg);
	}
	.front {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		padding: 0.9rem;
		box-sizing: border-box;
	}
	.plain:hover .front {
		transform: translateY(-0.5rem) rotateX(6deg) rotateY(-6deg);
	}
	.plain:hover .back {
		transform: translate(2.6rem, -0.2rem) rotateX(14deg) rotateY(-16deg) rotate(11deg);
	}
	.sheet i {
		height: 4px;
		border-radius: 2px;
		background: #2f5a43;
	}
	.sheet .title {
		width: 70%;
		height: 9px;
		background: #4af2a1;
	}
	.sheet .short {
		width: 60%;
	}
	.stats {
		display: flex;
		gap: 0.3rem;
		margin: 0.2rem 0;
	}
	.stats b {
		flex: 1;
		height: 1.5rem;
		border-radius: 0.25rem;
		border: 1px solid #ffb454;
	}

	.hack {
		position: relative;
	}
	.hack:disabled {
		cursor: progress;
	}
	.hack:disabled .about,
	.hack:disabled .art {
		opacity: 0.55;
	}
	.hack .about,
	.hack .art {
		transition: opacity 1.1s ease;
	}
	.hack.checking {
		--heat: 0;
		animation: pulse 1.6s ease-in-out infinite;
	}
	/* a soft skeleton shimmer: the whole card breathes, the lines drift */
	@keyframes pulse {
		50% {
			opacity: 0.62;
		}
	}
	.hack.checking .about,
	.hack.checking .tag,
	.hack.checking strong {
		animation: shimmer 1.6s ease-in-out infinite;
	}
	@keyframes shimmer {
		50% {
			opacity: 0.45;
		}
	}

	.hack .art {
		background: #07020a;
	}
	.floor {
		position: absolute;
		left: -50%;
		right: -50%;
		top: 55%;
		bottom: -40%;
		background:
			linear-gradient(rgb(255 42 60 / 0.4) 1px, transparent 1px) 0 0 / 100% 20px,
			linear-gradient(90deg, rgb(255 42 60 / 0.4) 1px, transparent 1px) 50% 0 / 28px 100%;
		transform: rotateX(62deg);
		transform-origin: 50% 0;
		mask-image: linear-gradient(transparent, #000 50%);
		animation: roll 1.6s linear infinite;
	}
	@keyframes roll {
		to {
			background-position:
				0 20px,
				50% 0;
		}
	}
	.vector {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 8.4rem;
		height: 8.4rem;
		margin: -4.2rem 0 0 -4.2rem;
		fill: none;
		stroke: #ff2a3c;
		stroke-width: 1.6;
		stroke-linejoin: round;
		stroke-linecap: square;
		filter: drop-shadow(0 0 5px rgb(255 42 60 / 0.85));
	}
	.prompt {
		stroke: #ffd9a0;
		stroke-width: 2.4;
		animation: blink 1.2s steps(1) infinite;
	}
	.vector {
		transition: transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.core,
	.pulse {
		opacity: 0;
		transition: opacity 0.3s;
	}
	.core {
		stroke-width: 1.1;
		transform: scale(0.42);
		transform-origin: 60px 60px;
	}
	.pulse {
		stroke: #ffd9a0;
		stroke-width: 2.2;
		stroke-dasharray: 14 86;
	}
	/* the cube stays as drawn: it floats, its core wakes, light runs its edges, the floor speeds up */
	.hack:not(:disabled):hover .vector {
		transform: translateY(-0.4rem);
		filter: drop-shadow(0 0 9px rgb(255 42 60 / 1));
	}
	.hack:not(:disabled):hover .core {
		opacity: 0.9;
		animation: wake 1.2s ease-in-out infinite;
	}
	.hack:not(:disabled):hover .pulse {
		opacity: 1;
	}
	.hack:not(:disabled):hover .pulse * {
		animation: run 1.1s linear infinite;
	}
	.hack:not(:disabled):hover .prompt {
		animation-duration: 0.45s;
	}
	@keyframes wake {
		50% {
			transform: scale(0.55);
			opacity: 0.5;
		}
	}
	@keyframes run {
		from {
			stroke-dashoffset: 0;
		}
		to {
			stroke-dashoffset: -100;
		}
	}
	.hack:not(:disabled):hover .floor {
		animation-duration: 0.6s;
	}
	/* a card of its own: night-blue stone with a gold edge, to be looked at and not pressed */
	.soon {
		background: linear-gradient(165deg, #151024, #0a0812);
		border-color: rgb(214 170 80 / 0.4);
		color: #d9cfe6;
		cursor: pointer;
		/* greyed out: it cannot be entered yet */
		filter: grayscale(1);
		opacity: 0.85;
	}
	.soon .art {
		background:
			radial-gradient(circle at 50% 55%, rgb(150 150 165 / 0.14), transparent 62%), #0b0b10;
		border: 1px solid rgb(214 170 80 / 0.22);
	}
	/* a chart of stars alone, like the sky in a game: the lines between them draw on a hover */
	.stars {
		position: absolute;
		left: 50%;
		top: 50%;
		height: 10.2rem;
		transform: translate(-50%, -50%);
		color: #c9c9d6;
		pointer-events: none;
		transition: filter 0.5s;
	}
	.stars circle {
		fill: currentColor;
		opacity: 0.55;
		transition:
			opacity 0.5s,
			r 0.5s;
	}
	.stars circle.big {
		opacity: 0.8;
	}
	.stars path {
		fill: none;
		stroke: currentColor;
		stroke-width: 0.6;
		stroke-linecap: round;
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		opacity: 0;
		transition:
			stroke-dashoffset 0.9s ease-out,
			opacity 0.3s;
	}
	.soon:hover .stars,
	.soon:focus-visible .stars,
	.lit .stars {
		filter: drop-shadow(0 0 2.5px #fff) drop-shadow(0 0 7px rgb(190 200 255 / 0.6));
	}
	.soon:hover .stars path,
	.soon:focus-visible .stars path,
	.lit .stars path {
		opacity: 0.9;
		stroke-dashoffset: 0;
	}
	.soon:hover .stars circle,
	.soon:focus-visible .stars circle,
	.lit .stars circle {
		opacity: 1;
		animation: twinkle 2.6s ease-in-out infinite;
	}
	.soon:hover .stars circle.big,
	.soon:focus-visible .stars circle.big,
	.lit .stars circle.big {
		animation-duration: 1.9s;
	}
	.dust circle {
		animation: twinkle 4s ease-in-out infinite;
	}
	.dust circle:nth-child(2n) {
		animation-delay: 1.3s;
	}
	@keyframes twinkle {
		50% {
			opacity: 0.4;
		}
	}
	@keyframes glow {
		50% {
			opacity: 0.55;
		}
	}
	.soon .tag,
	.soon .go {
		color: #d6aa50;
	}
	.dots {
		animation: glow 1.6s ease-in-out infinite;
	}

	.tag {
		font-size: 0.68rem;
		font-weight: 700;
		letter-spacing: 0.15em;
		text-transform: uppercase;
	}
	.plain .tag {
		color: #ffb454;
	}
	.hack .tag {
		color: #ff6b76;
	}
	strong {
		font-family: var(--font-mono);
		/* a title is one line; about 20 characters fit the card, and it shrinks on a very narrow screen */
		font-size: clamp(1.1rem, 5.8vw, 1.45rem);
		font-weight: 600;
		line-height: 1.15;
		white-space: nowrap;
	}
	.hack strong,
	.hack .go {
		font-family: var(--font-mono);
	}
	.about {
		/* three lines on every card, so what follows lines up across them */
		min-height: 4.5rem;
		font-size: 0.93rem;
		line-height: 1.55;
		opacity: 0.8;
	}
	.go {
		margin-top: auto;
		font-weight: 700;
		font-size: 0.92rem;
	}
	.plain .go {
		color: #4af2a1;
	}
	.hack .go {
		color: #4ade80;
	}
	.cursor {
		animation: blink 1s steps(1) infinite;
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
	.warnings {
		align-self: stretch;
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		padding-top: 0.75rem;
		border-top: 1px solid rgb(255 42 60 / 0.25);
		font-size: 0.75rem;
		line-height: 1.45;
	}
	.warnings > span {
		display: grid;
		grid-template-columns: 6rem 1fr;
	}
	.warnings b {
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.status {
		--status: #8b8f94;
		color: var(--status);
	}
	.status.ok,
	.screen {
		--status: #4ade80;
	}
	.status.warn {
		--status: #ffc23a;
	}
	.status.bad {
		--status: #ff5b66;
	}
	.status i {
		display: inline-block;
		width: 0.5rem;
		height: 0.5rem;
		margin-right: 0.4rem;
		border-radius: 50%;
		background: var(--status);
		box-shadow: 0 0 8px var(--status);
	}
	.cramped {
		display: none;
	}
	@media (pointer: coarse), (max-width: 760px) {
		.screen {
			--status: #ffc23a;
		}
		.roomy {
			display: none;
		}
		.cramped {
			display: inline;
		}
	}
	.note {
		margin: 0;
		color: #7d9787;
		font-size: 0.82rem;
	}

	/* the résumé sits in the middle of the three; the page keeps it first for readers and tabbing */
	@media (min-width: 1161px) {
		.hack {
			order: 1;
		}
		.plain {
			order: 2;
		}
		.soon {
			order: 3;
		}
	}
	@media (max-width: 1160px) {
		.paths {
			grid-template-columns: repeat(2, minmax(0, 23rem));
		}
		.soon {
			grid-column: 1 / -1;
			justify-self: center;
			width: min(100%, 23rem);
			box-sizing: border-box;
		}
	}
	@media (max-width: 760px) {
		.chooser {
			justify-content: flex-start;
		}
		.paths {
			grid-template-columns: minmax(0, 24rem);
		}
		.art {
			height: 7.5rem;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.floor,
		.prompt,
		.core,
		.pulse *,
		.hack.checking,
		.stars circle,
		.dots,
		.hack.checking .about,
		.hack.checking .tag,
		.hack.checking strong,
		.cursor {
			animation: none !important;
		}
		.path,
		.sheet,
		.vector {
			transition: none;
		}
	}
</style>
