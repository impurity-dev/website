<script lang="ts">
	import { BOOT_SCRIPT, type BootLine } from './boot-script';

	type Props = {
		appName: string;
		/** The sequence has run, or been skipped. */
		ondone: () => void;
	};

	let { appName, ondone }: Props = $props();

	let history = $state<BootLine[]>([]);
	let current = $state<BootLine>(BOOT_SCRIPT[0]);
	let typed = $state('');
	let progress = $state(0);

	/** Ramps 0 → 1 over the script; drives the pulse, vignette and jitter. */
	const dread = $derived(progress / BOOT_SCRIPT.length);
	const alarmed = $derived(current.tone === 'alert');

	$effect(() => {
		let cancelled = false;
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- bookkeeping, never rendered
		const timers = new Set<number>();
		const sleep = (ms: number) =>
			new Promise<void>((resolve) => {
				const id = window.setTimeout(() => {
					timers.delete(id);
					if (!cancelled) resolve();
				}, ms);
				timers.add(id);
			});

		const run = async () => {
			for (const [index, line] of BOOT_SCRIPT.entries()) {
				current = line;
				progress = index + 1;
				for (let i = 0; i <= line.text.length; i++) {
					typed = line.text.slice(0, i);
					await sleep(line.speed);
				}
				await sleep(line.hold);
				history = [...history, line];
				typed = '';
			}
			await sleep(600);
			ondone();
		};
		run();

		return () => {
			cancelled = true;
			for (const id of timers) clearTimeout(id);
		};
	});
</script>

<div class="boot" class:alarmed style:--dread={dread}>
	<div class="eye" aria-hidden="true"></div>

	<div class="console">
		<pre class="ascii" data-text={appName}>{appName}</pre>
		<div class="rule"></div>

		<div class="log" role="log">
			{#each history as line, i (i)}
				<div class="line {line.tone}">{line.text}</div>
			{/each}
			{#if typed || history.length < BOOT_SCRIPT.length}
				<div class="line {current.tone}">{typed}<span class="cursor">▌</span></div>
			{/if}
		</div>

		<div class="meter" aria-hidden="true"><div></div></div>
	</div>

	<button type="button" class="skip-boot" onclick={ondone}>skip boot ▸▸</button>

	<div class="vignette" aria-hidden="true"></div>
	<div class="scanlines" aria-hidden="true"></div>
	<div class="roll" aria-hidden="true"></div>
</div>

<style>
	.boot {
		position: relative;
		height: 100vh;
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
		background: #020103;
		color: var(--color-hacker-text);
		font-family: var(--font-mono);
	}

	.console {
		position: relative;
		width: min(92vw, 680px);
		height: min(80vh, 520px);
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.alarmed .console {
		animation: shake 0.45s steps(2) infinite;
	}

	.skip-boot {
		position: absolute;
		right: 1.2rem;
		bottom: 1.2rem;
		z-index: 2;
		border: 1px solid rgb(255 255 255 / 0.2);
		background: rgb(0 0 0 / 0.6);
		padding: 0.35rem 0.8rem;
		color: #9a8f93;
		font: inherit;
		font-size: 0.72rem;
		letter-spacing: 0.1em;
		cursor: pointer;
	}
	.skip-boot:hover,
	.skip-boot:focus-visible {
		color: #fff;
		border-color: #fff;
	}

	.ascii {
		position: relative;
		color: var(--color-hacker-primary-soft);
		text-shadow: var(--shadow-hacker);
		animation: glitch 3.7s steps(1) infinite;
	}
	.alarmed .ascii {
		color: #ff2a3c;
		animation-duration: 1.1s;
	}
	.rule {
		height: 1px;
		background: currentColor;
		opacity: 0.3;
	}

	/* newest line stays pinned to the bottom; older ones scroll off the top */
	.log {
		flex: 1;
		min-height: 0;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 4px;
		font-size: 14px;
	}
	.line {
		flex-shrink: 0;
		white-space: pre-wrap;
	}
	.info {
		color: #7fa890;
	}
	.warn {
		color: #e0a030;
	}
	.alert {
		color: #ff2a3c;
		text-shadow:
			0 0 10px #ff2a3c,
			2px 0 rgba(0, 220, 255, 0.5);
	}
	.whisper {
		color: #e9dde0;
		text-align: center;
		font-style: italic;
		letter-spacing: 0.35em;
		padding: 0.6rem 0;
		text-shadow: 0 0 14px rgba(255, 255, 255, 0.5);
	}
	.cursor {
		animation: blink 0.8s steps(1) infinite;
	}

	.meter {
		height: 3px;
		background: #1a0a0e;
	}
	.meter div {
		height: 100%;
		width: calc(var(--dread) * 100%);
		background: #ff2a3c;
		box-shadow: 0 0 12px #ff2a3c;
		transition: width 0.4s;
	}

	/* something large, watching from behind the text */
	.eye {
		position: absolute;
		width: 70vmin;
		height: 70vmin;
		border-radius: 50%;
		background:
			radial-gradient(circle, #000 0 9%, #ff2a3c 10% 11%, transparent 18%),
			repeating-radial-gradient(circle, transparent 0 12px, rgba(255, 42, 60, 0.18) 13px 14px);
		mask-image: radial-gradient(circle, #000 30%, transparent 70%);
		opacity: calc(var(--dread) * var(--dread) * 0.55);
		transform: scale(calc(0.7 + var(--dread) * 0.5));
		transition:
			opacity 1.2s,
			transform 1.2s;
	}

	.vignette,
	.scanlines,
	.roll {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	/* a slow double-thump heartbeat, kept well under three pulses a second */
	.vignette {
		background: radial-gradient(
			ellipse at center,
			transparent 35%,
			rgba(90, 0, 12, calc(var(--dread) * 0.7)) 75%,
			#000 100%
		);
		animation: heartbeat 1.5s ease-in-out infinite;
	}
	.scanlines {
		background: repeating-linear-gradient(to bottom, transparent 0 2px, rgba(0, 0, 0, 0.4) 2px 4px);
	}
	.roll {
		bottom: auto;
		height: 18vh;
		background: linear-gradient(transparent, rgba(255, 255, 255, 0.04), transparent);
		animation: roll 5s linear infinite;
	}

	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
	@keyframes heartbeat {
		0%,
		30%,
		100% {
			opacity: 0.75;
		}
		10%,
		22% {
			opacity: 1;
		}
		16% {
			opacity: 0.82;
		}
	}
	@keyframes roll {
		from {
			transform: translateY(-20vh);
		}
		to {
			transform: translateY(110vh);
		}
	}
	@keyframes shake {
		0% {
			transform: translate(1px, 0);
		}
		50% {
			transform: translate(-2px, 1px);
		}
		100% {
			transform: translate(1px, -1px);
		}
	}
	@keyframes glitch {
		0%,
		100% {
			transform: none;
			text-shadow: var(--shadow-hacker);
		}
		92% {
			transform: translateX(-4px) skewX(14deg);
			text-shadow:
				5px 0 #ff2a3c,
				-5px 0 #00dcff;
		}
		95% {
			transform: translateX(3px);
			text-shadow:
				-3px 0 #ff2a3c,
				3px 0 #00dcff;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.alarmed .console,
		.ascii,
		.vignette,
		.roll {
			animation: none;
		}
		.roll {
			display: none;
		}
	}
</style>
