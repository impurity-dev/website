<script lang="ts">
	import { COLD, createIntrusion, STAGES, type Line } from './intrusion';

	type Props = {
		appName: string;
		/** In: the biometric capture comes next. */
		ondone: () => void;
	};
	let { appName, ondone }: Props = $props();

	const way = createIntrusion();
	let lines = $state<Line[]>([]);
	let now = $state(way.snapshot());
	let input = $state('');
	let field = $state<HTMLInputElement>();
	let log = $state<HTMLDivElement>();

	/** How deep in: what little unease the screen shows grows with it. */
	const depth = $derived(STAGES.indexOf(now.stage) / (STAGES.length - 1));

	const refresh = () => {
		lines = [...lines, ...way.drain()];
		now = way.snapshot();
		requestAnimationFrame(() => log?.scrollTo({ top: log.scrollHeight }));
	};
	const enter = (line: string) => {
		input = '';
		way.type(line);
		refresh();
		if (window.matchMedia('(pointer: fine)').matches) field?.focus();
	};
	const skip = () => {
		way.skip();
		refresh();
	};

	// the rig boots by itself, a line at a time
	$effect(() => {
		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		let shown = 0;
		const timer = setInterval(
			() => {
				if (way.machine.state !== 'cold') return clearInterval(timer);
				if (shown < COLD.length) {
					lines = [...lines, COLD[shown++]];
					return;
				}
				clearInterval(timer);
				way.boot();
				// the boot has been shown: what the first stage says follows it
				refresh();
				if (window.matchMedia('(pointer: fine)').matches) field?.focus();
			},
			reduced ? 60 : 380
		);
		return () => clearInterval(timer);
	});

	// in: a moment to read the last of it, then the capture
	$effect(() => {
		if (!now.done) return;
		const timer = setTimeout(ondone, 2200);
		return () => clearTimeout(timer);
	});

	const key = (event: KeyboardEvent) => {
		if (event.key === 'Enter') enter(input || now.offer || '');
		else if ((event.key === 'Tab' || event.key === 'ArrowRight') && !input && now.offer) {
			event.preventDefault();
			input = now.offer;
		}
	};
</script>

<div class="breach" style:--depth={depth}>
	<div class="console">
		<pre class="ascii">{appName}</pre>
		<div class="rule"></div>
		<div class="log" role="log" bind:this={log}>
			{#each lines as line, i (i)}
				<div class="line {line.tone}">{line.text}</div>
			{/each}
		</div>
		{#if now.stage !== 'cold' && !now.done}
			<label class="prompt">
				<span>{now.secret ? 'password:' : 'nobody@ghost:~$'}</span>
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

	{#if !now.done}
		<button type="button" class="skip" onclick={skip}>skip the break-in ▸▸</button>
	{/if}
	<div class="unease" aria-hidden="true"></div>
</div>

<style>
	.breach {
		position: relative;
		height: 100vh;
		overflow: hidden;
		display: flex;
		align-items: center;
		justify-content: center;
		background: #020605;
		color: #9fe8bd;
		font-family: var(--font-mono);
	}
	.console {
		position: relative;
		z-index: 1;
		width: min(94vw, 720px);
		height: min(82vh, 560px);
		display: flex;
		flex-direction: column;
		gap: 10px;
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
	@media (max-width: 640px) {
		.breach {
			align-items: flex-start;
		}
		.console {
			margin-top: 4.2rem;
			height: calc(100vh - 14rem);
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
