<script lang="ts">
	/**
	 * The terminal as it looks and handles: the log, the prompt, history, completion and
	 * folding away. It runs nothing itself, so the interactive world and the plain résumé
	 * share one terminal and each decides what its commands do.
	 */
	import { untrack, type Snippet } from 'svelte';
	import type { Hint } from './hints';
	import type { Line } from './terminal';
	import type { TerminalTheme } from './themes';
	import { linkParts } from './links';

	type Meta = { label: string; value: string; tone?: 'good' | 'warn' | 'bad' };

	type Props = {
		lines: Line[];
		/** What has been typed and not yet entered. */
		input: string;
		/** Folded away: the log is hidden, the prompt never is. */
		collapsed: boolean;
		/** Who and where, as the prompt shows them: `who:dir$`. */
		who: string;
		dir: string;
		theme: TerminalTheme;
		/** Header and border colour. */
		accent: string;
		/** Lines entered this visit, for the arrow keys. */
		history: readonly string[];
		/** Complete a half-typed line; `options` are the choices when there are several. */
		complete: (line: string) => { line: string; options: string[] };
		onenter: () => void;
		/** What to suggest for what has been typed. */
		hint?: (line: string) => Hint;
		/** A whole command on offer while nothing is typed: Tab takes it. */
		offer?: string;
		/** Facts for the top bar, most important first: narrow screens keep only that one. */
		meta?: readonly Meta[];
		/** Tab found several ways to go on. */
		onoptions: (options: string[]) => void;
		/** Something is wrong out there. */
		uneasy?: boolean;
		/** Take the keyboard as soon as it appears. */
		autofocus?: boolean;
		/** Sits between the log and the prompt. */
		children?: Snippet;
	};
	let {
		lines,
		input = $bindable(),
		collapsed = $bindable(),
		who,
		dir,
		theme,
		accent,
		history,
		complete,
		onenter,
		onoptions,
		hint,
		offer,
		meta = [],
		uneasy = false,
		autofocus = false,
		children
	}: Props = $props();

	const suggestion = $derived(hint?.(input));

	let container: HTMLDivElement;
	let inputEl: HTMLInputElement;
	/** How far back the arrow keys have gone; 0 = what is being typed. */
	let back = 0;

	export const focus = () => inputEl?.focus({ preventScroll: true });
	export const scrollToBottom = () =>
		requestAnimationFrame(() => container && (container.scrollTop = container.scrollHeight));

	$effect(() => {
		if (untrack(() => autofocus)) focus();
	});

	// whatever is printed or unfolded, the newest line is in view
	$effect(() => {
		void lines.length;
		void collapsed;
		scrollToBottom();
	});

	const onInputKey = (event: KeyboardEvent) => {
		if (event.key === 'Enter') {
			back = 0;
			onenter();
		} else if (event.key === 'ArrowRight' && input && suggestion?.ghost) {
			// only from the end of the line, where the faint text begins
			if (inputEl.selectionStart !== input.length) return;
			event.preventDefault();
			input += suggestion.ghost;
		} else if (event.key === 'Tab' && !input && offer && !event.shiftKey) {
			event.preventDefault();
			input = offer;
		} else if (event.key === 'Tab' && input && !event.shiftKey) {
			// only with something to complete, so Tab can still leave an empty prompt
			event.preventDefault();
			const done = complete(input);
			if (done.line === input && !done.options.length && suggestion?.ghost) {
				input += suggestion.ghost;
				return;
			}
			if (done.line === input && done.options.length) {
				onoptions(done.options);
				collapsed = false;
			}
			input = done.line;
		} else if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && history.length) {
			event.preventDefault();
			back = Math.min(history.length, Math.max(0, back + (event.key === 'ArrowUp' ? 1 : -1)));
			input = back ? history[history.length - back] : '';
		}
	};

	const toggle = () => {
		collapsed = !collapsed;
		if (!collapsed) requestAnimationFrame(focus);
	};

	// ` toggles from anywhere; Esc collapses.
	const onWindowKey = (event: KeyboardEvent) => {
		if (event.key === '`' && !event.ctrlKey && !event.metaKey && !event.altKey) {
			event.preventDefault();
			toggle();
		} else if (event.key === 'Escape' && !collapsed) {
			collapsed = true;
		}
	};
</script>

<svelte:window onkeydown={onWindowKey} />

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class="terminal flex flex-col overflow-hidden font-mono text-sm"
	class:watched={uneasy}
	style:--accent={accent}
	style:--term-bg={theme.background}
	style:--term-fg={theme.foreground}
	style:--term-input={theme.input}
	style:--term-prompt={theme.prompt}
	style:--term-error={theme.error}
	onclick={focus}
>
	<!-- HEADER: always visible; click to collapse/expand -->
	<button
		type="button"
		class="header flex items-center justify-between px-3 py-1 text-xs tracking-widest"
		aria-expanded={!collapsed}
		aria-controls="terminal-output"
		onclick={(e) => {
			e.stopPropagation();
			toggle();
		}}
	>
		<span class="whitespace-nowrap">◢ TERMINAL <span class="opacity-60">{dir}</span></span>
		<span class="meta">
			{#each meta as item (item.label)}
				<span class={item.tone}><i>{item.label}</i> {item.value}</span>
			{/each}
		</span>
		<span class="whitespace-nowrap opacity-60"
			><span class="hint">[`] {collapsed ? 'expand' : 'collapse'} </span>{collapsed
				? '▴'
				: '▾'}</span
		>
	</button>

	<!-- OUTPUT (ONLY SCROLL AREA) -->
	<div
		id="terminal-output"
		bind:this={container}
		class="output min-h-0 space-y-1 overflow-y-auto px-3"
		class:collapsed
	>
		<!-- eslint-disable svelte/no-navigation-without-resolve -- only external https links -->
		{#each lines as line (line.id)}
			<div class={line.type}>
				{line.type === 'input'
					? '$ '
					: ''}{#each linkParts(line.text) as part, i (i)}{#if part.href}<a
							href={part.href}
							target="_blank"
							rel="noopener noreferrer">{part.text}</a
						>{:else}{part.text}{/if}{/each}
			</div>
		{/each}
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	</div>

	{@render children?.()}

	<!-- what could be typed next, only while typing -->
	{#if input && suggestion?.about}
		<div class="hints" aria-live="polite">
			<span class="about">{suggestion.about}</span>
			{#if suggestion.options.length}
				<span class="choices">{suggestion.options.join('   ')}</span>
			{/if}
			{#if suggestion.ghost}<span class="keys">tab ⇥</span>{/if}
		</div>
	{/if}

	<!-- INPUT LINE (terminal-style prompt, not a field) — never hidden -->
	<div class="prompt flex items-center px-3 py-2">
		<span class="user mr-2 whitespace-nowrap"><span class="who">{who}:</span>{dir}$</span>

		<!-- input area -->
		<div class="relative flex-1 font-mono leading-tight">
			<!-- text + cursor in same flow (IMPORTANT FIX) -->
			<div class="typed whitespace-pre">
				{input}<span class="user">█</span><span class="ghost" aria-hidden="true"
					>{suggestion?.ghost ?? ''}</span
				>
			</div>

			<!-- hidden real input -->
			<input
				bind:this={inputEl}
				bind:value={input}
				onkeydown={onInputKey}
				class="absolute inset-0 opacity-0"
				autocomplete="off"
				autocapitalize="off"
				spellcheck={false}
				aria-label="terminal input"
			/>
		</div>
	</div>
</div>

<style>
	.terminal {
		background: var(--term-bg);
		color: var(--term-fg);
		backdrop-filter: blur(6px);
		border-top: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
		box-shadow: 0 -8px 30px color-mix(in srgb, var(--accent) 12%, transparent);
		transition:
			border-color 0.4s,
			box-shadow 0.4s;
	}
	.watched .header {
		animation: unease 2.2s steps(1) infinite;
	}
	@keyframes unease {
		41% {
			opacity: 0.45;
		}
		44% {
			opacity: 1;
		}
		73% {
			transform: translateX(2px);
		}
		76% {
			transform: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.watched .header {
			animation: none;
		}
	}
	/* keep indentation and column padding in command output */
	.output > div {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.output a {
		color: var(--accent);
		text-decoration: underline;
	}
	.user {
		color: var(--term-prompt);
	}
	.typed,
	.input {
		color: var(--term-input);
	}
	.stderr {
		color: var(--term-error);
	}
	.header {
		color: var(--accent);
		border-bottom: 1px solid color-mix(in srgb, var(--accent) 20%, transparent);
		cursor: pointer;
		background: transparent;
	}
	.output {
		max-height: 34vh;
		height: 34vh;
		padding-top: 0.5rem;
		transition:
			height 0.25s ease,
			padding 0.25s ease;
	}
	.output.collapsed {
		height: 0;
		padding-top: 0;
	}
	/* a narrow screen has room for where you are, not who and on what */
	@media (max-width: 640px) {
		.who,
		.hint {
			display: none;
		}
		.header {
			letter-spacing: 0.04em;
		}
	}
	.meta {
		display: flex;
		min-width: 0;
		overflow: hidden;
		gap: 1.1rem;
		margin: 0 auto 0 1.2rem;
		white-space: nowrap;
		letter-spacing: 0.04em;
		color: var(--term-fg);
	}
	.meta i {
		font-style: normal;
		opacity: 0.55;
	}
	.meta .good {
		color: var(--term-prompt);
	}
	.meta .warn {
		color: #ffb454;
	}
	.meta .bad {
		color: var(--term-error);
	}
	.hints {
		display: flex;
		flex-wrap: wrap;
		gap: 0.1rem 1.2rem;
		padding: 0.3rem 0.75rem;
		border-top: 1px solid color-mix(in srgb, var(--accent) 20%, transparent);
		font-size: 0.75rem;
		color: color-mix(in srgb, var(--term-fg) 75%, transparent);
	}
	.choices {
		color: var(--term-input);
	}
	.keys {
		margin-left: auto;
		opacity: 0.6;
	}
	.ghost {
		opacity: 0.38;
	}
	@media (max-width: 900px) {
		.meta span:nth-child(n + 3) {
			display: none;
		}
	}
	@media (max-width: 640px) {
		.meta span:nth-child(n + 2) {
			display: none;
		}
		.keys {
			display: none;
		}
	}
	.prompt {
		border-top: 1px solid color-mix(in srgb, var(--accent) 20%, transparent);
	}
</style>
