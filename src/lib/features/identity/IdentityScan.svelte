<script lang="ts">
	import { fade } from 'svelte/transition';
	import Portrait from './Portrait.svelte';
	import { createScanPhases, type ScanPhase } from './phases';
	import { completeScan, type ScanRequest } from './verify';

	let {
		request,
		framed = false
	}: {
		request: ScanRequest;
		/** Inside something (the monitor of the break-in) rather than over the whole page. */
		framed?: boolean;
	} = $props();

	const phases = createScanPhases();
	phases.start();
	let phase = $state<ScanPhase>('acquire');
	phases.onChange(({ to }) => (phase = to));
	let status = $state('LOCATING SUBJECT');
	let countdown = $state<number | undefined>(undefined);
	let flashing = $state(false);
	let readouts = $state<string[]>([]);
	let decoded = $state('');

	const GLYPHS = '!<>-_\\/[]{}=+*^?#01';
	const hex = (length: number) =>
		Array.from({ length }, () => Math.floor(Math.random() * 16).toString(16)).join('');
	const scramble = (text: string, solved: number) =>
		[...text]
			.map((c, i) => (i < solved ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]))
			.join('');

	let overlay: HTMLDivElement;

	$effect(() => {
		const { alias, known } = request;
		let cancelled = false;
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- bookkeeping, never rendered
		const timers = new Set<number>();
		// Never settles once cancelled, which parks the sequence for garbage collection.
		const sleep = (ms: number) =>
			new Promise<void>((resolve) => {
				const id = window.setTimeout(() => {
					timers.delete(id);
					if (!cancelled) resolve();
				}, ms);
				timers.add(id);
			});

		// Take focus so keystrokes can't reach whatever is underneath.
		const previous = document.activeElement as HTMLElement | null;
		overlay.focus();

		const run = async () => {
			await sleep(1100);
			status = 'HOLD STILL';
			for (const n of [3, 2, 1]) {
				countdown = n;
				await sleep(650);
			}
			countdown = undefined;

			// The "photo": one hard flash, then the frozen capture.
			flashing = true;
			phases.send({ type: 'next' });
			status = 'IMAGE CAPTURED';
			await sleep(1300);
			flashing = false;

			status = known ? 'RE-VERIFYING SUBJECT' : 'SCANNING IDENTITY';
			for (const line of [
				`retinal lattice ........ ${hex(8)}`,
				`facial geometry ........ ${hex(8)}`,
				`neural signature ....... ${hex(8)}`,
				`biometric hash ......... ${hex(12)}`,
				known ? 'registry ............... MATCH' : 'registry ............... NO RECORD',
				// a first visit, and yet: not said, only shown
				known ? 'integrity .............. CONFIRMED' : 'copies kept ............ 1',
				known ? '' : 'forging new identity ...'
			].filter(Boolean)) {
				readouts = [...readouts, line];
				await sleep(520);
			}

			phases.send({ type: 'next' });
			status = known ? 'SUBJECT RECOGNIZED' : 'ASSIGNING ALIAS';
			for (let solved = 0; solved <= alias.length; solved += 0.5) {
				decoded = scramble(alias, solved);
				await sleep(55);
			}
			decoded = alias;
			await sleep(700);

			phases.send({ type: 'next' });
			status = 'ACCESS GRANTED';
			await sleep(1500);
			previous?.focus?.();
			completeScan();
		};
		run();

		return () => {
			cancelled = true;
			for (const id of timers) clearTimeout(id);
		};
	});

	// Swallow keys so global shortcuts (like ` for the terminal) stay inert mid-scan.
	const swallow = (e: KeyboardEvent) => {
		e.stopPropagation();
		e.preventDefault();
	};
</script>

<svelte:window onkeydowncapture={swallow} />

<div
	bind:this={overlay}
	class="scan"
	class:framed
	class:granted={phase === 'granted'}
	role="dialog"
	aria-modal="true"
	aria-label="identity verification"
	tabindex="-1"
	out:fade={{ duration: 400 }}
>
	<div class="frame">
		<i class="corner tl"></i><i class="corner tr"></i>
		<i class="corner bl"></i><i class="corner br"></i>

		<div class="figure">
			<Portrait resolved={phase !== 'acquire'} nodes />
		</div>

		{#if phase !== 'granted'}
			<div class="sweep"></div>
		{/if}
		{#if countdown}
			<div class="countdown">{countdown}</div>
		{/if}
	</div>

	<div class="status" aria-live="polite">{status}</div>

	<div class="readouts">
		{#each readouts as line (line)}
			<div>{line}</div>
		{/each}
	</div>

	<div class="alias">
		{#if decoded}
			<span class="label">ALIAS</span>
			<span class="name">{decoded}</span>
		{/if}
	</div>

	{#if flashing}
		<div class="flash"></div>
	{/if}
</div>

<style>
	.scan {
		--tone: #ff2a3c;
		position: fixed;
		inset: 0;
		z-index: 100;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1rem;
		background: radial-gradient(circle at 50% 40%, #16040a 0%, #020103 70%);
		color: var(--tone);
		font-family: var(--font-mono);
		outline: none;
	}
	/* on the monitor's glass: within it, and smaller */
	.scan.framed {
		position: absolute;
		z-index: 1;
		gap: 0.5rem;
		background: radial-gradient(circle at 50% 40%, rgb(22 4 10 / 0.85) 0%, rgb(2 1 3 / 0.92) 75%);
		font-size: 0.85em;
	}
	.scan.framed .frame {
		width: min(36vw, 180px);
	}
	.scan.granted {
		--tone: #39ff88;
	}

	.frame {
		position: relative;
		width: min(60vw, 260px);
		aspect-ratio: 5 / 6;
		overflow: hidden;
	}
	.corner {
		position: absolute;
		width: 28px;
		height: 28px;
		border: 2px solid var(--tone);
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

	.figure {
		position: absolute;
		inset: 6% 7% 3%;
	}

	.sweep {
		position: absolute;
		left: 0;
		right: 0;
		height: 2px;
		background: var(--tone);
		box-shadow: 0 0 18px 4px var(--tone);
		animation: sweep 1.6s ease-in-out infinite alternate;
	}
	@keyframes sweep {
		from {
			top: 2%;
		}
		to {
			top: 97%;
		}
	}

	.countdown {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		font-size: 5rem;
		text-shadow: 0 0 24px var(--tone);
	}

	.status {
		letter-spacing: 0.45em;
		text-shadow: 0 0 12px var(--tone);
	}
	/* fixed heights stop the layout jumping as text arrives */
	.readouts {
		min-height: 7.5rem;
		font-size: 0.75rem;
		white-space: pre;
		color: #c9b7bd;
	}
	.alias {
		display: flex;
		flex-direction: column;
		align-items: center;
		min-height: 3.5rem;
	}
	.label {
		font-size: 0.7rem;
		letter-spacing: 0.5em;
		opacity: 0.7;
	}
	.name {
		font-size: clamp(1.4rem, 5vw, 2.2rem);
		white-space: pre;
		text-shadow: 0 0 16px var(--tone);
	}

	.flash {
		position: fixed;
		inset: 0;
		background: #fff;
		pointer-events: none;
		animation: flash 1.3s ease-out forwards;
	}
	@keyframes flash {
		0%,
		18% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.sweep {
			display: none;
		}
		.flash {
			animation-name: soft-flash;
		}
	}
	@keyframes soft-flash {
		0% {
			opacity: 0;
		}
		30% {
			opacity: 0.3;
		}
		100% {
			opacity: 0;
		}
	}
</style>
