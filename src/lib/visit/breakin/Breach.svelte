<script lang="ts">
	import { BUTLER } from '$lib/kit/butler';
	import { ButlerIcon } from '$lib/kit/butler/ui';
	import type { Snippet } from 'svelte';
	import { COLD, createIntrusion, STAGES, type Line } from './intrusion';
	import { Typewriter } from './typewriter';

	type Props = {
		appName: string;
		/** In: the biometric capture comes next. */
		ondone: () => void;
		/** Shown on the screen in place of the shell, once in: the capture. */
		children?: Snippet;
		/** The capture has the screen. */
		capturing?: boolean;
		/** A key struck on the rig's keyboard for you (your own keys sound by themselves). */
		onkey?: () => void;
		/** The machine printing its answer: a tick every few characters. */
		onprint?: () => void;
	};
	let { appName, ondone, children, capturing = false, onkey, onprint }: Props = $props();

	const way = createIntrusion();
	let lines = $state<Line[]>([]);
	let now = $state(way.snapshot());
	let input = $state('');
	let field = $state<HTMLInputElement>();
	let log = $state<HTMLDivElement>();

	/** How deep in: what little unease the screen shows grows with it. */
	const depth = $derived(STAGES.indexOf(now.stage) / (STAGES.length - 1));

	/** The dark before anything: the room comes up, then the tube powers on, then the rig boots (s). */
	const DARK = { lights: 1.4, power: 0.9, boot: 1.7 } as const;

	/** The screen types what the rig says, and what it runs for you, a key at a time. */
	const typer = new Typewriter();
	const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	/** `byHand`: the visitor typed the command themselves, so its echo is already done. */
	const refresh = (byHand = false) => {
		for (const line of way.drain()) typer.push([line], byHand && line.tone === 'typed');
		now = way.snapshot();
	};
	const enter = (line: string, byHand = false) => {
		input = '';
		way.type(line);
		refresh(byHand);
		if (window.matchMedia('(pointer: fine)').matches) field?.focus();
	};
	const skip = () => {
		way.skip();
		refresh();
		typer.flush();
	};

	// the screen catches up a frame at a time, ticking with each key
	$effect(() => {
		let frame = 0;
		let last = performance.now();
		const draw = (at: number) => {
			const dt = Math.min(0.1, (at - last) / 1000);
			last = at;
			if (reduced()) typer.flush();
			const before = lines.length ? lines[lines.length - 1].text.length + lines.length * 1000 : 0;
			const { typed, printed } = typer.step(dt);
			// a key or two a frame is all an ear can tell apart
			for (let i = 0; i < Math.min(typed, 2); i++) onkey?.();
			if (printed) onprint?.();
			const shown = typer.lines;
			const after = shown.length ? shown[shown.length - 1].text.length + shown.length * 1000 : 0;
			if (after !== before) {
				lines = shown;
				log?.scrollTo({ top: log.scrollHeight });
			}
			frame = requestAnimationFrame(draw);
		};
		frame = requestAnimationFrame(draw);
		return () => cancelAnimationFrame(frame);
	});

	// the rig boots by itself, a line at a time, once the tube has warmed up out of the dark
	$effect(() => {
		let timer: ReturnType<typeof setInterval> | undefined;
		const warm = setTimeout(() => (timer = boot()), reduced() ? 0 : DARK.boot * 1000);
		return () => {
			clearTimeout(warm);
			clearInterval(timer);
		};
	});
	const boot = () => {
		let shown = 0;
		const timer = setInterval(
			() => {
				if (way.machine.state !== 'cold') return clearInterval(timer);
				if (shown < COLD.length) {
					typer.push([COLD[shown++]]);
					return;
				}
				clearInterval(timer);
				way.boot();
				// the boot has been shown: what the first stage says follows it
				refresh();
				if (window.matchMedia('(pointer: fine)').matches) field?.focus();
			},
			reduced() ? 60 : 380
		);
		return timer;
	};

	// in: a moment to read the last of it, then the capture
	$effect(() => {
		if (!now.done) return;
		const timer = setTimeout(ondone, 2200);
		return () => clearTimeout(timer);
	});

	const key = (event: KeyboardEvent) => {
		if (event.key === 'Enter') enter(input || now.offer || '', !!input);
		else if ((event.key === 'Tab' || event.key === 'ArrowRight') && !input && now.offer) {
			event.preventDefault();
			input = now.offer;
		}
	};
</script>

<div
	class="breach"
	style:--depth={depth}
	style:--dark-lights="{DARK.lights}s"
	style:--dark-power="{DARK.power}s"
>
	<!-- the dark the visitor arrives in: it lifts slowly, and the tube comes on out of it -->
	<div class="dark" aria-hidden="true"></div>
	<!-- the desk in the dark: a keyboard, the recruiter's mug going cold, a cable or two -->
	<div class="desk" aria-hidden="true">
		<div class="keyboard"></div>
		<div class="mug">
			<span class="steam"><i></i><i></i><i></i></span>
			<svg viewBox="0 0 60 64">
				<path class="body" d="M6 14h38v34a10 10 0 0 1-10 10H16A10 10 0 0 1 6 48z" />
				<path class="handle" d="M44 22h4a8 8 0 0 1 0 16h-4" />
				<ellipse class="coffee" cx="25" cy="15" rx="18" ry="3" />
				<text x="25" y="33" text-anchor="middle">WORLD'S</text>
				<text x="25" y="41" text-anchor="middle">BEST</text>
				<text x="25" y="49" text-anchor="middle">RECRUITER</text>
			</svg>
		</div>
		<div class="cable"></div>
	</div>
	<!-- an old tube monitor on the desk in a dark room: the recruiter's machine, WINSLOW's suite on it -->
	<div class="monitor">
		<div class="bezel">
			<div class="screen">
				{#if capturing && children}
					<div class="capture">{@render children()}</div>
				{/if}
				<div class="console" class:away={capturing}>
					<!-- the recruiting software, and its butler: his icon, as everywhere he is -->
					<div class="suite">
						<ButlerIcon size="2.4rem" />
						<div>
							<b>{BUTLER.product.toUpperCase()} <i>{BUTLER.version}</i></b>
							<pre class="ascii">target: {appName}</pre>
						</div>
					</div>
					<div class="rule"></div>
					<div class="log" role="log" bind:this={log}>
						{#each lines as line, i (i)}
							<div class="line {line.tone}">
								{#if line.tone === 'butler'}<ButlerIcon size="1.05em" />{/if}{line.text}
							</div>
						{/each}
					</div>
					{#if now.stage !== 'cold' && !now.done}
						<label class="prompt">
							<span>{now.secret ? 'password:' : 'recruiter@winslow:~$'}</span>
							<span class="field">
								<input
									bind:this={field}
									bind:value={input}
									onkeydown={key}
									type={now.secret ? 'password' : 'text'}
									autocomplete="off"
									autocapitalize="off"
									spellcheck="false"
									aria-label="command"
									placeholder={now.offer}
								/>
							</span>
						</label>
						<div class="help">
							{#if now.offer}
								<button type="button" onclick={() => enter(now.offer!)}>▸ {now.offer}</button>
							{/if}
							<span>enter runs it · tab fills it in · hint · help</span>
						</div>
					{/if}
					<div class="meter" aria-label="access"><div></div></div>
				</div>
				<div class="scanlines" aria-hidden="true"></div>
				<div class="unease" aria-hidden="true"></div>
				<div class="glass" aria-hidden="true"></div>
			</div>
		</div>
		<div class="chin" aria-hidden="true">
			<span class="badge"><ButlerIcon size="1.3em" /> {BUTLER.name} <i>{BUTLER.version}</i></span>
			<span class="knobs"><i></i><i></i></span>
			<span class="led"></span>
		</div>
	</div>

	{#if !now.done}
		<button type="button" class="skip" onclick={skip}>skip the break-in ▸▸</button>
	{/if}
</div>

<style>
	.breach {
		position: relative;
		height: 100vh;
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
		/* a dark room, lit only by the screen */
		background: radial-gradient(ellipse at 50% 45%, #0d1410 0%, #030504 55%, #000 100%);
		color: #9fe8bd;
		font-family: var(--font-mono);
	}
	.monitor {
		position: relative;
		z-index: 1;
		width: min(94vw, 880px);
		filter: drop-shadow(0 30px 60px rgb(0 0 0 / 0.8));
	}
	/* the plastic round the tube: warm grey, a little yellowed */
	.bezel {
		padding: clamp(14px, 3.4vw, 38px) clamp(14px, 3.8vw, 44px);
		border-radius: clamp(14px, 3vw, 30px) clamp(14px, 3vw, 30px) 8px 8px;
		background: linear-gradient(160deg, #3a3530 0%, #2a2622 45%, #1c1916 100%);
		box-shadow:
			inset 0 2px 0 rgb(255 255 255 / 0.08),
			inset 0 -6px 14px rgb(0 0 0 / 0.5);
	}
	/* the glass: rounded, bulging, glowing green */
	.screen {
		position: relative;
		height: min(68vh, 540px);
		overflow: hidden;
		border-radius: 4% / 6%;
		background: radial-gradient(ellipse at center, #08180f 0%, #031009 60%, #010402 100%);
		box-shadow:
			inset 0 0 70px rgb(0 0 0 / 0.95),
			inset 0 0 14px rgb(0 0 0 / 0.9),
			0 0 0 3px #0b0a09;
		animation: power-on 0.7s ease-out var(--dark-power) both;
	}
	.chin {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		height: clamp(26px, 5vw, 44px);
		padding: 0 clamp(14px, 3.8vw, 44px);
		border-radius: 0 0 10px 10px;
		background: linear-gradient(180deg, #24211d, #171512);
		font-size: 0.62rem;
		letter-spacing: 0.3em;
		color: #77706a;
	}
	.badge i {
		font-style: normal;
		color: #5a544e;
	}
	.knobs {
		margin-left: auto;
		display: flex;
		gap: 0.5rem;
	}
	.knobs i {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: radial-gradient(circle at 35% 30%, #4a4540, #141210);
	}
	.led {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: #4af2a1;
		box-shadow: 0 0 8px #4af2a1;
	}
	.capture {
		position: absolute;
		inset: 0;
		z-index: 1;
	}
	.console.away {
		visibility: hidden;
	}
	.console {
		position: relative;
		height: 100%;
		padding: clamp(12px, 3vw, 30px) clamp(14px, 3.4vw, 36px);
		display: flex;
		flex-direction: column;
		gap: 10px;
		/* phosphor: everything on the tube glows a little */
		text-shadow: 0 0 5px rgb(74 242 161 / 0.45);
		animation: flicker 6s steps(1) infinite;
	}
	.scanlines,
	.glass {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.scanlines {
		background: repeating-linear-gradient(to bottom, transparent 0 2px, rgb(0 0 0 / 0.28) 2px 3px);
		mix-blend-mode: multiply;
	}
	/* the curve of the glass catching the room */
	.glass {
		border-radius: inherit;
		background:
			radial-gradient(ellipse at 30% 12%, rgb(255 255 255 / 0.07), transparent 40%),
			radial-gradient(ellipse at center, transparent 62%, rgb(0 0 0 / 0.55) 100%);
	}
	.dark {
		position: absolute;
		inset: 0;
		z-index: 3;
		background: #000;
		pointer-events: none;
		animation: lights-up var(--dark-lights) ease-in both;
	}
	@keyframes lights-up {
		0%,
		45% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}
	@keyframes power-on {
		0% {
			transform: scale(1, 0.004);
			filter: brightness(4);
		}
		45% {
			transform: scale(1, 0.004);
			filter: brightness(4);
		}
		70% {
			transform: scale(1, 1);
			filter: brightness(1.6);
		}
		100% {
			transform: none;
			filter: none;
		}
	}
	@keyframes flicker {
		0%,
		100% {
			opacity: 1;
		}
		47% {
			opacity: 0.93;
		}
		48% {
			opacity: 1;
		}
		81% {
			opacity: 0.96;
		}
	}
	.suite {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		--butler: var(--color-hacker-primary-soft);
	}
	.suite b {
		display: block;
		letter-spacing: 0.18em;
		font-size: clamp(0.6rem, 2vw, 0.85rem);
		color: var(--color-hacker-primary-soft);
		text-shadow: var(--shadow-hacker);
	}
	.suite b i {
		font-style: normal;
		opacity: 0.6;
	}
	.line.butler {
		display: flex;
		gap: 0.5em;
		align-items: baseline;
		color: #8ff5c4;
		--butler: #8ff5c4;
	}
	.badge {
		display: inline-flex;
		align-items: center;
		gap: 0.5em;
		--butler: #8a8178;
	}
	/* the desk the monitor stands on: dark laminate, the screen's green lying on it */
	.desk {
		position: absolute;
		inset: auto 0 0 0;
		top: calc(50% + (min(68vh, 540px) + 120px) / 2 - 14px);
		background:
			radial-gradient(ellipse 45% 60% at 50% 0%, rgb(60 255 160 / 0.1), transparent 70%),
			linear-gradient(180deg, #17130f 0%, #0c0a08 30%, #050403 100%);
		border-top: 1px solid rgb(255 255 255 / 0.06);
	}
	.keyboard {
		position: absolute;
		left: 50%;
		top: 18%;
		width: min(60vw, 520px);
		height: clamp(22px, 5vh, 46px);
		transform: translateX(-50%) perspective(400px) rotateX(38deg);
		border-radius: 6px;
		background:
			repeating-linear-gradient(90deg, #1f1c18 0 calc(100% / 15 - 2px), #0c0b09 0 calc(100% / 15)),
			#1f1c18;
		box-shadow:
			0 6px 14px rgb(0 0 0 / 0.6),
			inset 0 1px 0 rgb(255 255 255 / 0.06);
	}
	.mug {
		position: absolute;
		left: calc(50% + min(47vw, 440px) + 12px);
		bottom: calc(100% - 26px);
		width: clamp(44px, 6vw, 72px);
	}
	.mug svg {
		display: block;
		width: 100%;
		filter: drop-shadow(0 6px 8px rgb(0 0 0 / 0.7));
	}
	.mug .body {
		fill: #141414;
		stroke: #2c2c2c;
		stroke-width: 1.5;
	}
	.mug .handle {
		fill: none;
		stroke: #1d1d1d;
		stroke-width: 5;
	}
	.mug .coffee {
		fill: #2a160b;
	}
	.mug text {
		fill: #3df59a;
		font-family: var(--font-mono);
		font-size: 6.4px;
		font-weight: 700;
		letter-spacing: 0.04em;
		opacity: 0.85;
	}
	.steam {
		position: absolute;
		left: 30%;
		bottom: 100%;
		display: flex;
		gap: 6px;
	}
	.steam i {
		display: block;
		width: 3px;
		height: 22px;
		border-radius: 3px;
		background: linear-gradient(transparent, rgb(200 220 210 / 0.25), transparent);
		animation: steam 3.4s ease-in-out infinite;
	}
	.steam i:nth-child(2) {
		animation-delay: 1.1s;
	}
	.steam i:nth-child(3) {
		animation-delay: 2.2s;
	}
	@keyframes steam {
		0% {
			transform: translateY(6px) scaleY(0.6);
			opacity: 0;
		}
		40% {
			opacity: 1;
		}
		100% {
			transform: translateY(-14px) translateX(3px) scaleY(1.1);
			opacity: 0;
		}
	}
	.cable {
		position: absolute;
		left: calc(50% - min(47vw, 440px) - 60px);
		top: 10%;
		width: 140px;
		height: 60px;
		border-top: 3px solid #0e0d0c;
		border-radius: 50%;
		transform: rotate(-8deg);
	}
	.ascii {
		color: var(--color-hacker-primary-soft);
		text-shadow: var(--shadow-hacker);
		font-size: clamp(0.6rem, 2.4vw, 0.95rem);
		white-space: pre-wrap;
	}
	.rule {
		height: 1px;
		background: currentColor;
		opacity: 0.25;
	}
	.log {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 3px;
		font-size: 0.82rem;
		scrollbar-width: thin;
		scrollbar-color: rgb(159 232 189 / 0.25) transparent;
	}
	.log > :first-child {
		margin-top: auto;
	}
	.line {
		flex-shrink: 0;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.info {
		color: #8fb8a0;
	}
	.good {
		color: #4af2a1;
	}
	.warn {
		color: #e8b04a;
	}
	.bad {
		color: #ff7a6a;
	}
	/* the things that are not quite right: no louder than the rest, only a shade off */
	.note {
		color: #c9a0a6;
	}
	.typed {
		color: #fff;
	}
	.prompt {
		display: flex;
		gap: 0.6rem;
		font-size: 0.9rem;
		color: #4af2a1;
	}
	.field {
		flex: 1;
	}
	/* a shell prompt, not a form: none of the page's own dress for inputs */
	input {
		width: 100%;
		padding: 0;
		background: transparent;
		border: 0;
		box-shadow: none;
		outline: none;
		color: #fff;
		caret-color: #4af2a1;
		font: inherit;
	}
	input:focus {
		box-shadow: none;
		outline: none;
	}
	input::placeholder {
		color: rgb(159 232 189 / 0.35);
	}
	.help {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.7rem;
		font-size: 0.7rem;
		color: #5f7f6d;
	}
	button {
		border: 1px solid rgb(159 232 189 / 0.35);
		background: rgb(0 0 0 / 0.5);
		padding: 0.4rem 0.8rem;
		color: #9fe8bd;
		font: inherit;
		font-size: 0.74rem;
		cursor: pointer;
	}
	button:hover,
	button:focus-visible {
		border-color: #fff;
		color: #fff;
	}
	/* a narrow screen keeps the corner buttons at its foot: the shell stays clear above them */
	/* a narrow screen: the tube takes the room between the skip button and the corner buttons */
	@media (max-width: 640px) {
		.breach {
			align-items: flex-start;
		}
		.monitor {
			margin-top: 3.6rem;
			width: 97vw;
		}
		.screen {
			height: calc(100vh - 15.5rem);
		}
		.knobs {
			display: none;
		}
		/* on a phone the monitor is all there is: the mug, just, at the edge */
		.keyboard,
		.cable {
			display: none;
		}
		.mug {
			left: auto;
			right: 0.6rem;
			bottom: auto;
			top: 0.4rem;
			width: 40px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.screen,
		.console {
			animation: none;
		}
		.dark {
			display: none;
		}
		.steam i {
			animation: none;
			opacity: 0.5;
		}
	}
	.skip {
		position: absolute;
		z-index: 2;
		right: 1.2rem;
		top: 1.2rem;
		color: #6d8578;
		border-color: rgb(255 255 255 / 0.18);
	}
	.meter {
		height: 2px;
		background: #0b1a12;
	}
	.meter div {
		height: 100%;
		width: calc(var(--depth) * 100%);
		background: #4af2a1;
		transition: width 0.4s;
	}
	/* the further in, the faintest red closes in at the edges */
	.unease {
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: radial-gradient(ellipse at center, transparent 55%, rgb(120 10 24 / 0.5) 100%);
		opacity: calc(var(--depth) * var(--depth) * 0.8);
		transition: opacity 1.5s;
	}
</style>
