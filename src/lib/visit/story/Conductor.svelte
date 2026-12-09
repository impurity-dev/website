<script lang="ts">
	import { CONDUCTOR } from './script';

	/**
	 * The train's conductor: no voice, so the words type themselves out with a blip for each
	 * syllable, as speech does in old games.
	 */
	type Props = { text: string; onvoice: (sound: 'pa' | 'babble') => void };
	let { text, onvoice }: Props = $props();

	/** Characters a second, and how many go by to each blip. */
	const SPEED = 28;
	const SYLLABLE = 3;
	/** The speaker's two notes, before the first word. */
	const AFTER_CHIME = 550;

	let typed = $state(0);

	$effect(() => {
		const words = text;
		onvoice('pa');
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			typed = words.length;
			return;
		}
		typed = 0;
		let timer: ReturnType<typeof setInterval>;
		let at = 0;
		const wait = setTimeout(() => {
			timer = setInterval(() => {
				typed = ++at;
				if (at % SYLLABLE === 1 && /\w/.test(words[at - 1] ?? '')) onvoice('babble');
				if (at >= words.length) clearInterval(timer);
			}, 1000 / SPEED);
		}, AFTER_CHIME);
		return () => {
			clearTimeout(wait);
			clearInterval(timer);
		};
	});
</script>

<aside class="conductor" aria-label="train announcement">
	<div class="head">
		<b>{CONDUCTOR.name}</b>
		<span>{CONDUCTOR.role}</span>
	</div>
	<div class="body">
		<!-- a peaked cap with its badge, over a face and a collar -->
		<svg viewBox="0 0 32 32" aria-hidden="true">
			<path d="M6.5 11.5C7 6 11 3.5 16 3.5s9 2.5 9.5 8z" class="fill" />
			<path d="M5.5 13.5h21" />
			<circle cx="16" cy="8" r="1.8" class="badge" />
			<path d="M9.5 14.5c0 5.5 2.8 9 6.5 9s6.5-3.5 6.5-9" />
			<path d="M12 16.5h2M18 16.5h2M13.5 20h5" />
			<path d="M6.5 30l4.5-5.5 5 3 5-3 4.5 5.5M16 27.5V30" />
		</svg>
		<p aria-hidden="true">{text.slice(0, typed)}<i>▌</i></p>
		<p class="spoken" role="status">{CONDUCTOR.name}: {text}</p>
	</div>
</aside>

<style>
	.conductor {
		border: 1px solid #8ee05a;
		border-left-width: 3px;
		background: rgb(5 9 6 / 0.9);
		color: #e8ece9;
		font-family: var(--font-mono);
		font-size: 0.82rem;
		line-height: 1.6;
		animation: patch 0.35s steps(4);
	}
	.head {
		display: flex;
		gap: 0.55rem;
		padding: 0.35rem 0.7rem;
		border-bottom: 1px solid rgb(142 224 90 / 0.35);
		color: #8ee05a;
		font-size: 0.72rem;
		letter-spacing: 0.12em;
	}
	.head span {
		color: #7d8a85;
		letter-spacing: 0.05em;
	}
	.body {
		display: flex;
		gap: 0.7rem;
		padding: 0.65rem 0.7rem;
	}
	svg {
		flex: none;
		width: 2.6rem;
		height: 2.6rem;
		color: #8ee05a;
		filter: drop-shadow(0 0 3px rgb(142 224 90 / 0.6));
	}
	path,
	circle {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.fill {
		fill: currentColor;
	}
	.badge {
		fill: #05090a;
		stroke: #05090a;
	}
	p {
		margin: 0;
		min-height: 3.2em;
	}
	i {
		color: #8ee05a;
		font-style: normal;
	}
	.spoken {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	@keyframes patch {
		from {
			opacity: 0;
			transform: translateX(-12px) skewX(8deg);
		}
	}
	@media (max-width: 760px) {
		.conductor {
			font-size: 0.74rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.conductor {
			animation: none;
		}
	}
</style>
