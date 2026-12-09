<script lang="ts">
	import '@fontsource/jetbrains-mono/400.css';
	import '@fontsource/jetbrains-mono/700.css';
	import { resolve } from '$app/paths';
	import type { Profile } from '$lib/content/resume';
	import { gpuStatus, type Gpu, type GpuStatus } from './gpu';

	type Props = {
		profile: Profile;
		/** The visitor picked the interactive version. */
		onhack: () => void;
	};
	let { profile, onhack }: Props = $props();

	/** What going in asks of the machine and the visitor; say so beforehand. */
	let gpu = $state<GpuStatus | undefined>(undefined);
	$effect(() => {
		void gpuStatus((navigator as Navigator & { gpu?: Gpu }).gpu).then((status) => (gpu = status));
	});
</script>

<main class="chooser">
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

		<button type="button" class="path hack" onclick={onhack}>
			<!-- the eye that watches the other version -->
			<div class="art" aria-hidden="true">
				<div class="floor"></div>
				<div class="eye"><div class="iris"><div class="slit"></div></div></div>
			</div>
			<span class="tag">The experience</span>
			<strong>Hack in</strong>
			<span class="about">
				A 3D cyberpunk world you explore from a terminal, while something watches you.
			</span>
			<span class="warnings">
				<span class="status warn"
					><b><i aria-hidden="true"></i>Flashing</b>Lights and glitches.</span
				>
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
			<span class="go">&gt; connect <span class="cursor" aria-hidden="true">▌</span></span>
		</button>
	</div>

	<p class="note">Both show the same résumé. You can switch at any time.</p>
</main>

<style>
	.chooser {
		flex: 1;
		min-height: 100vh;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1.5rem;
		padding: 2.5rem 1rem;
		background:
			linear-gradient(rgb(74 242 161 / 0.035) 1px, transparent 1px) 0 0 / 100% 28px,
			linear-gradient(90deg, rgb(74 242 161 / 0.035) 1px, transparent 1px) 0 0 / 28px 100%,
			#070a08;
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
		grid-template-columns: repeat(2, minmax(0, 23rem));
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
	.hack {
		background: linear-gradient(165deg, #17070d, #050306);
		border-color: rgb(255 42 60 / 0.35);
		color: #f3dde0;
	}
	.hack:hover,
	.hack:focus-visible {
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
	.eye {
		position: absolute;
		left: 50%;
		top: 46%;
		width: 6.4rem;
		height: 6.4rem;
		margin: -3.2rem 0 0 -3.2rem;
		border: 3px dashed #ff2a3c;
		border-radius: 50%;
		background: radial-gradient(circle, #000 55%, #3a050c);
		box-shadow: 0 0 30px rgb(255 42 60 / 0.6);
		display: grid;
		place-items: center;
	}
	.iris {
		width: 2.5rem;
		height: 2.5rem;
		border-radius: 50%;
		background: radial-gradient(circle, #ffd9a0, #ff6a10 50%, #8a0410 100%);
		display: grid;
		place-items: center;
		animation: look 6s steps(1) infinite;
	}
	.hack:hover .iris {
		animation: none;
		transform: scale(1.18);
	}
	.slit {
		width: 0.35rem;
		height: 1.9rem;
		border-radius: 50%;
		background: #000;
	}
	@keyframes look {
		20% {
			transform: translate(-0.8rem, 0.1rem);
		}
		45% {
			transform: translate(0.75rem, 0.35rem);
		}
		70% {
			transform: translate(0.2rem, -0.5rem);
		}
		85% {
			transform: none;
		}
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
		font-size: 1.75rem;
		font-weight: 600;
		line-height: 1.15;
	}
	.hack strong,
	.hack .go {
		font-family: var(--font-mono);
	}
	.about {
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
		.iris,
		.cursor {
			animation: none;
		}
		.path,
		.sheet {
			transition: none;
		}
	}
</style>
