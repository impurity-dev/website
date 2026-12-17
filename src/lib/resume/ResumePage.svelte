<script lang="ts">
	import type { Settings } from '#lib/core/settings';
	import '@fontsource/jetbrains-mono/400.css';
	import '@fontsource/jetbrains-mono/700.css';
	import { resolve } from '$app/paths';
	import type { Resume } from '#lib/content/resume';
	import { goto } from '$app/navigation';
	import { jobSlugs, slug } from '#lib/content/fs';
	import { HexField } from '#lib/kit/hexfield/ui';
	import { loadTheme, pagePalette } from '#lib/kit/shell';
	import { PipelineView, PlatformView } from '#lib/sims/viz/ui';
	import ResumeTerminal from './ResumeTerminal.svelte';
	import { Lab, LABS } from './lab';

	let {
		resume,
		onenter,
		settings
	}: {
		/** What the visitor asked of the page. */
		settings: Settings;
		resume: Resume;
		/** Choose the live system, handed over by the route: the page does not know the game. */
		onenter: () => Promise<void>;
	} = $props();

	const profile = $derived(resume.profile);
	/** `tyler`, for the shell prompt. */
	const user = $derived(profile.name.split(/\s+/)[0].toLowerCase());
	const primary = $derived(resume.contact.find((c) => c.href));
	const vaults = $derived(jobSlugs(resume.experience));
	/** The live simulations, driven by their panels and by the terminal alike. */
	const lab = new Lab();
	/** The terminal's theme colours the whole page, and is kept between visits. */
	let theme = $state(loadTheme(typeof window === 'undefined' ? undefined : window.localStorage));
	const palette = $derived(pagePalette(theme));
	/** The hex light takes the theme's own colours. */
	const ripple = $derived([...new Set([palette.accent, theme.prompt, theme.input, theme.error])]);
	let active = $state(lab.active);
	$effect(() => lab.subscribe((id) => (active = id)));
	const credentials = $derived(
		resume.education.length +
			resume.certifications.length +
			resume.publications.length +
			resume.awards.length
	);
	const sections = $derived(
		[
			{ id: 'cluster', title: 'lab', shown: true },
			{ id: 'distributed', title: 'distributed', shown: resume.distributed.length > 0 },
			{ id: 'experience', title: 'experience', shown: resume.experience.length > 0 },
			{ id: 'projects', title: 'projects', shown: resume.projects.length > 0 },
			{ id: 'skills', title: 'skills', shown: resume.skills.length > 0 },
			{ id: 'credentials', title: 'credentials', shown: credentials > 0 }
		].filter((s) => s.shown)
	);
	const joined = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(' · ');

	/** Straight into the live system, without being asked again which version. */
	const hackIn = (event: MouseEvent) => {
		// leave new-tab clicks to the browser
		if (event.button || event.metaKey || event.ctrlKey || event.shiftKey) return;
		event.preventDefault();
		onenter().then(() => goto(resolve('/')));
	};
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- section anchors and external https links -->
<div
	class="resume"
	style:--bg={palette.background}
	style:--text={palette.text}
	style:--strong={palette.strong}
	style:--green={palette.accent}
>
	<HexField {settings} tint={palette.accent} colours={ripple} clickColours={ripple} />
	<nav>
		<a class="host" href="#top">{user}@dossier<i>:~$</i></a>
		<div class="jumps">
			{#each sections as { id, title } (id)}
				<a href="#{id}">./{title}</a>
			{/each}
		</div>
		<div class="actions">
			<!-- the way into the live system: a plain link, so it works without JavaScript too -->
			<a class="hack" href={resolve('/')} onclick={hackIn}>▸ hack in</a>
			<button type="button" onclick={() => window.print()}>print/pdf</button>
			{#if primary}
				<a class="solid" href={primary.href} target="_blank" rel="noopener noreferrer">
					{primary.label.toLowerCase()}
				</a>
			{/if}
		</div>
	</nav>

	<main id="top" data-path="/home/tyler">
		<header>
			<div class="who" data-path="/home/tyler/about/profile.txt">
				<p class="cmd">whoami</p>
				<h1>{profile.name}<span class="cursor" aria-hidden="true"></span></h1>
				<p class="role">{profile.headline}</p>
				<p class="focus">{profile.focus}</p>
				<p class="cmd">cat summary.txt</p>
				<p class="summary">{profile.summary}</p>
				<div class="calls">
					<a class="solid" href="#distributed">./view-the-work</a>
					{#if primary}
						<a href={primary.href} target="_blank" rel="noopener noreferrer">
							open {primary.label.toLowerCase()} ↗
						</a>
					{/if}
				</div>
			</div>
		</header>

		{#if resume.metrics.length}
			<ul class="metrics" aria-label="highlights">
				{#each resume.metrics as metric (metric.label)}
					<li>
						<strong>{metric.value}</strong>
						<span>{metric.label}</span>
						{#if metric.org}<em># {metric.org}</em>{/if}
					</li>
				{/each}
			</ul>
		{/if}

		<section id="cluster" class="sim">
			<p class="cmd">./lab.sim --break-me</p>
			<h2>Break a distributed system</h2>
			<p class="lead">
				Two live models of the kind of system I build. Crash nodes, split the network,
				duplicate messages or ship something broken, then watch what happens to the data,
				consistency, throughput and recovery time, with the safety promises checked as you
				go.
			</p>
			<div class="labs" role="tablist" aria-label="choose a simulation">
				{#each LABS as one (one.id)}
					<button
						type="button"
						role="tab"
						aria-selected={active === one.id}
						onclick={() => lab.show(one.id)}
					>
						<b>./{one.title.replaceAll(' ', '-')}</b>
						<span>{one.about}</span>
					</button>
				{/each}
			</div>
			{#if active === 'pipeline'}
				<PipelineView {settings} session={lab.session} />
			{:else}
				<PlatformView {settings} session={lab.session} />
			{/if}
		</section>

		{#if resume.distributed.length}
			<section id="distributed" data-path="/home/tyler/about/distributed-systems.md">
				<p class="cmd">cat distributed-systems/*.md</p>
				<h2>Distributed systems, in production</h2>
				<ul class="evidence">
					{#each resume.distributed as work (work.title)}
						<li>
							<h3>{work.title}</h3>
							<p>{work.detail}</p>
							{#if work.org}<em># {work.org}</em>{/if}
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if resume.expertise.length}
			<section id="expertise" data-path="/home/tyler/about/expertise.txt">
				<p class="cmd">ls core-expertise/</p>
				<h2>Core expertise</h2>
				<ul class="expertise">
					{#each resume.expertise as area (area.name)}
						<li>{area.name}</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if resume.experience.length}
			<section id="experience" data-path="/home/tyler/experience">
				<p class="cmd">git log --career</p>
				<h2>Experience</h2>
				<ol class="history">
					{#each resume.experience as job, i (`${job.company} ${job.period}`)}
						<li data-path="/home/tyler/experience/{vaults[i]}">
							<div class="head">
								<h3>{job.role} <span>@ {job.company}</span></h3>
								<p class="when">
									{#if i === 0}<b>HEAD</b>{/if}
									{job.period}
								</p>
							</div>
							{#if job.summary}<p class="context">{job.summary}</p>{/if}
							<ul class="added">
								{#each job.highlights as highlight (highlight)}
									<li class="key">{highlight}</li>
								{/each}
								{#each job.more ?? [] as item (item)}
									<li>{item}</li>
								{/each}
							</ul>
						</li>
					{/each}
				</ol>
			</section>
		{/if}

		{#if resume.projects.length}
			<section id="projects" data-path="/home/tyler/projects">
				<p class="cmd">ls -l projects/</p>
				<h2>Selected projects</h2>
				<ul class="projects">
					{#each resume.projects as project (project.name)}
						<li data-path="/home/tyler/projects/{slug(project.name)}">
							<p class="path">{slug(project.name)}/</p>
							<h3>{project.name}</h3>
							<p>{project.description}</p>
							<p class="stack">
								{#each project.tech as tech (tech)}<span>[{tech}]</span>
								{/each}
							</p>
							{#if project.org}<em># {project.org}</em>{/if}
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if resume.skills.length}
			<section id="skills" data-path="/home/tyler/skills">
				<p class="cmd">cat skills.yaml</p>
				<h2>Technical skills</h2>
				<dl class="skills">
					{#each resume.skills as group (group.category)}
						<div data-path="/home/tyler/skills/{slug(group.label)}.txt">
							<dt>{group.category}:</dt>
							<dd>
								<ul>
									{#each group.items as item (item)}
										<li>{item}</li>
									{/each}
								</ul>
							</dd>
						</div>
					{/each}
				</dl>
			</section>
		{/if}

		{#if credentials}
			<section id="credentials" data-path="/home/tyler/about">
				<p class="cmd">verify --credentials</p>
				<h2>Credentials</h2>
				<div class="credentials">
					{#if resume.education.length}
						<div data-path="/home/tyler/about/education.txt">
							<h3>Education</h3>
							<ul>
								{#each resume.education as entry (`${entry.degree} ${entry.school}`)}
									<li>
										<b>{entry.degree}</b>
										<span
											>{joined(entry.focus, entry.school, entry.period)}</span
										>
									</li>
								{/each}
							</ul>
						</div>
					{/if}
					{#if resume.certifications.length}
						<div data-path="/home/tyler/about/certifications.txt">
							<h3>Certifications</h3>
							<ul>
								{#each resume.certifications as entry (entry.name)}
									<li>
										<b>{entry.name}</b><span
											>{joined(entry.issuer, entry.year)}</span
										>
									</li>
								{/each}
							</ul>
						</div>
					{/if}
					{#if resume.publications.length}
						<div data-path="/home/tyler/about/publications.txt">
							<h3>Publications</h3>
							<ul>
								{#each resume.publications as entry (entry.title)}
									<li>
										<b>{entry.title}</b>
										<span>{joined(entry.venue, entry.year, entry.note)}</span>
									</li>
								{/each}
							</ul>
						</div>
					{/if}
					{#if resume.awards.length}
						<div data-path="/home/tyler/about/awards.txt">
							<h3>Awards</h3>
							<ul>
								{#each resume.awards as entry (entry.title)}
									<li><b>{entry.title}</b><span>{entry.detail}</span></li>
								{/each}
							</ul>
						</div>
					{/if}
				</div>
			</section>
		{/if}

		<footer data-path="/home/tyler/contact">
			<p class="cmd">./contact --now</p>
			<div class="calls">
				{#each resume.contact as contact (contact.label)}
					{#if contact.href}
						<a
							class="solid"
							href={contact.href}
							target="_blank"
							rel="noopener noreferrer"
						>
							{contact.value} ↗
						</a>
					{:else}
						<span>{contact.label}: {contact.value}</span>
					{/if}
				{/each}
			</div>
			<p class="printed">
				{#each resume.contact as contact (contact.label)}
					<span>{contact.value}</span>
				{/each}
			</p>
			<p class="other">
				# want to see it for yourself?
				<a href={resolve('/')} onclick={hackIn}>ssh into the live system →</a>
			</p>
		</footer>
	</main>
</div>

<!-- eslint-enable svelte/no-navigation-without-resolve -->

<ResumeTerminal bind:theme {lab} {onenter} />

<style>
	:global(html) {
		scroll-behavior: smooth;
	}
	@media (prefers-reduced-motion: reduce) {
		:global(html) {
			scroll-behavior: auto;
		}
	}

	/* a faint honeycomb of flat-topped hexes in the accent; pure CSS, so it needs no script */
	.resume::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		/* grey until a ripple lights it green */
		background: #8b8f94;
		opacity: 0.1;
		pointer-events: none;
		--hex: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='27.71'%3E%3Cpath d='M0 13.86 8 0H24L32 13.86H48M0 13.86 8 27.71H24L32 13.86' fill='none' stroke='black'/%3E%3C/svg%3E");
		mask: var(--hex) 0 0 / 48px 27.71px;
		-webkit-mask: var(--hex) 0 0 / 48px 27.71px;
	}
	.resume {
		/* --bg, --text, --strong and --green come from the chosen terminal theme (inline) */
		--bg: #000;
		--text: #86efac;
		--strong: #bbf7d0;
		--green: #4af2a1;
		--panel: color-mix(in srgb, var(--bg), var(--text) 5%);
		--line: color-mix(in srgb, var(--bg), var(--green) 22%);
		--dim: color-mix(in srgb, var(--text) 58%, var(--bg));
		--amber: #ffb454;
		--cyan: #5ccfe6;
		isolation: isolate;
		flex: 1;
		position: relative;
		background: var(--bg);
		color: var(--text);
		font-family: 'JetBrains Mono', ui-monospace, monospace;
		font-size: 0.875rem;
		line-height: 1.7;
	}
	ul,
	ol,
	dl,
	dd {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	h1,
	h2,
	h3,
	p {
		margin: 0;
	}
	a {
		color: inherit;
		text-decoration: none;
	}
	em {
		font-style: normal;
		color: var(--dim);
		font-size: 0.78rem;
	}
	:focus-visible {
		outline: 1px solid var(--amber);
		outline-offset: 3px;
	}

	/* room for the terminal's prompt, and for what it scrolls to */
	.resume {
		padding-bottom: 4.5rem;
	}
	.resume :global([data-path]) {
		scroll-margin-top: 3.5rem;
	}
	.resume :global(.pinged) {
		outline: 2px solid var(--amber);
		outline-offset: 4px;
		background-color: rgb(255 180 84 / 0.07);
		transition: outline-color 0.3s;
	}
	.labs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin-bottom: 0.75rem;
	}
	.labs button {
		display: flex;
		flex: 1 1 18rem;
		flex-direction: column;
		gap: 0.15rem;
		padding: 0.55rem 0.8rem;
		border: 1px solid var(--line);
		background: transparent;
		color: var(--dim);
		font: inherit;
		font-size: 0.75rem;
		text-align: left;
		cursor: pointer;
	}
	.labs b {
		color: var(--text);
		font-size: 0.85rem;
	}
	.labs button:hover,
	.labs button[aria-selected='true'] {
		border-color: var(--green);
	}
	.labs button[aria-selected='true'] {
		background: color-mix(in srgb, var(--green) 8%, transparent);
	}
	.labs button[aria-selected='true'] b {
		color: var(--green);
	}
	.lead {
		max-width: 70ch;
		margin: -0.6rem 0 1rem;
	}

	nav {
		position: sticky;
		top: 0;
		z-index: 20;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.55rem clamp(1rem, 4vw, 2rem);
		border-bottom: 1px solid var(--line);
		background: var(--bg);
		font-size: 0.8rem;
	}
	.host {
		color: var(--green);
		font-weight: 700;
		white-space: nowrap;
	}
	.host i {
		color: var(--dim);
		font-style: normal;
	}
	.jumps {
		display: flex;
		gap: 1.3rem;
		color: var(--dim);
	}
	.jumps a:hover {
		color: var(--green);
	}
	.actions {
		display: flex;
		gap: 0.5rem;
	}
	nav button,
	nav .solid,
	.calls a {
		padding: 0.25rem 0.75rem;
		border: 1px solid var(--line);
		background: transparent;
		color: var(--text);
		font: inherit;
		cursor: pointer;
	}
	nav button:hover,
	.calls a:hover {
		border-color: var(--green);
		color: var(--green);
	}
	/* the one red thing on the page: the way into the interactive version */
	nav .hack {
		padding: 0.25rem 0.8rem;
		border: 1px solid #ff2a3c;
		background: #ff2a3c;
		color: #0a0204;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-decoration: none;
		box-shadow: 0 0 12px rgb(255 42 60 / 0.45);
		animation: hack-pulse 2.4s ease-in-out infinite;
	}
	nav .hack:hover,
	nav .hack:focus-visible {
		background: #ff5a68;
		border-color: #ff5a68;
		color: #0a0204;
	}
	@keyframes hack-pulse {
		50% {
			box-shadow: 0 0 22px rgb(255 42 60 / 0.75);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		nav .hack {
			animation: none;
		}
	}
	nav .solid,
	.calls .solid {
		border-color: var(--green);
		background: var(--green);
		color: var(--bg);
		font-weight: 700;
	}
	nav .solid:hover,
	.calls .solid:hover {
		background: color-mix(in srgb, var(--green) 70%, white);
		color: var(--bg);
	}

	/* the page itself: a darker sheet over the honeycomb, so the two read apart */
	main {
		max-width: 70rem;
		margin: 0 auto;
		padding: 0 clamp(1rem, 4vw, 2rem) 3rem;
		background: color-mix(in srgb, var(--bg) 84%, transparent);
		border-inline: 1px solid var(--line);
		box-shadow: 0 0 40px rgb(0 0 0 / 0.5);
	}
	header {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		padding: 3rem 0 2.5rem;
	}
	/* every block opens with the command that would print it */
	.cmd {
		color: var(--dim);
		font-size: 0.8rem;
	}
	.cmd::before {
		content: '$ ';
		color: var(--green);
	}
	h1 {
		margin: 0.2rem 0 0.4rem;
		font-size: clamp(2rem, 4.6vw, 3.1rem);
		font-weight: 700;
		line-height: 1.15;
		letter-spacing: -0.04em;
		color: var(--strong);
	}
	.cursor {
		display: inline-block;
		width: 0.45em;
		height: 0.85em;
		margin-left: 0.2em;
		background: var(--green);
		vertical-align: -0.05em;
		animation: blink 1.1s steps(1) infinite;
	}
	@keyframes blink {
		50% {
			opacity: 0;
		}
	}
	.role {
		color: var(--cyan);
	}
	.focus {
		display: inline-block;
		margin: 0.45rem 0 1.3rem;
		padding: 0.15rem 0.6rem;
		border-left: 3px solid var(--amber);
		background: rgb(255 180 84 / 0.09);
		color: var(--amber);
		font-weight: 700;
		font-size: 1rem;
	}
	.summary {
		margin-top: 0.3rem;
		max-width: 60ch;
	}
	.calls {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		margin-top: 1.4rem;
	}
	.calls a {
		padding: 0.5rem 1rem;
	}

	.metrics {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
		border: 1px solid var(--line);
		background: var(--panel);
	}
	.metrics li {
		display: flex;
		flex-direction: column;
		padding: 1rem 1.1rem;
		box-shadow: 0 0 0 0.5px var(--line);
	}
	.metrics strong {
		font-size: 1.9rem;
		line-height: 1.2;
		letter-spacing: -0.04em;
		color: var(--green);
	}
	.metrics span {
		font-size: 0.78rem;
		line-height: 1.5;
	}
	.metrics em {
		margin-top: auto;
		padding-top: 0.5rem;
	}

	section {
		padding-top: 3.5rem;
		scroll-margin-top: 2.5rem;
	}
	h2 {
		margin: 0.2rem 0 1.3rem;
		padding-bottom: 0.4rem;
		border-bottom: 1px dashed var(--line);
		font-size: 1.3rem;
		color: var(--strong);
	}
	h2::before {
		content: '## ';
		color: var(--green);
	}
	h3 {
		font-size: 0.95rem;
		line-height: 1.5;
		color: var(--strong);
	}

	.evidence,
	.projects {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(19rem, 1fr));
		gap: 0.75rem;
	}
	.evidence li,
	.projects li,
	.credentials > div {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		padding: 1rem 1.1rem;
		border: 1px solid var(--line);
		background: var(--panel);
		transition: border-color 0.15s;
	}
	.evidence li:hover,
	.projects li:hover {
		border-color: var(--green);
	}
	.evidence h3::before {
		content: '[ok] ';
		color: var(--green);
		font-weight: 400;
	}
	.evidence p,
	.projects p {
		font-size: 0.82rem;
	}
	.evidence em,
	.projects em {
		margin-top: auto;
	}
	.projects .path {
		color: var(--cyan);
		font-size: 0.75rem;
	}
	.stack {
		color: var(--amber);
	}

	.expertise {
		columns: 3 17rem;
		column-gap: 2rem;
	}
	.expertise li {
		break-inside: avoid;
	}
	.expertise li::before {
		content: '+ ';
		color: var(--green);
	}

	/* a commit graph down the left */
	.history > li {
		position: relative;
		padding: 0 0 2rem 1.9rem;
	}
	.history > li::before {
		content: '';
		position: absolute;
		left: 0.3rem;
		top: 0.7rem;
		bottom: -0.7rem;
		width: 1px;
		background: var(--line);
	}
	.history > li:last-child::before {
		display: none;
	}
	.history > li::after {
		content: '';
		position: absolute;
		left: 0;
		top: 0.4rem;
		width: 0.65rem;
		height: 0.65rem;
		border: 1px solid var(--green);
		background: var(--bg);
	}
	.history > li:first-child::after {
		background: var(--green);
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: baseline;
		gap: 0 1rem;
	}
	.head h3 span {
		color: var(--cyan);
		font-weight: 400;
	}
	.when {
		color: var(--amber);
		font-size: 0.8rem;
		white-space: nowrap;
	}
	.when b {
		margin-right: 0.5rem;
		padding: 0 0.35rem;
		border: 1px solid var(--amber);
		font-size: 0.68rem;
	}
	.context {
		margin-top: 0.3rem;
		color: var(--dim);
	}
	.added {
		margin-top: 0.5rem;
	}
	.added li {
		position: relative;
		padding-left: 1.5rem;
		font-size: 0.83rem;
	}
	.added li::before {
		content: '+';
		position: absolute;
		left: 0.2rem;
		color: var(--green);
	}
	.added .key {
		color: var(--strong);
		font-weight: 700;
	}

	.skills > div {
		display: grid;
		grid-template-columns: 15rem minmax(0, 1fr);
		gap: 0.2rem 1.5rem;
		padding: 0.7rem 0;
		border-bottom: 1px solid var(--line);
	}
	dt {
		color: var(--amber);
		font-weight: 700;
		font-size: 0.82rem;
	}
	.skills dd ul {
		font-size: 0.83rem;
	}
	.skills dd li {
		display: inline;
	}
	.skills dd li:not(:last-child)::after {
		content: ' · ';
		color: var(--green);
	}

	.credentials {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
	}
	.credentials h3 {
		color: var(--cyan);
	}
	.credentials li {
		display: flex;
		flex-direction: column;
		padding: 0.35rem 0;
		font-size: 0.83rem;
	}
	.credentials span {
		color: var(--dim);
		font-size: 0.78rem;
	}

	footer {
		margin-top: 4rem;
		padding: 2rem 0 2.5rem;
		border-top: 1px dashed var(--line);
	}
	footer .calls {
		margin-top: 0.7rem;
	}
	.other {
		margin-top: 1.8rem;
		color: var(--dim);
		font-size: 0.8rem;
	}
	.other a {
		color: var(--green);
		text-decoration: underline;
	}
	.printed {
		display: none;
	}

	@media (max-width: 900px) {
		header {
			grid-template-columns: minmax(0, 1fr);
		}
		.jumps {
			display: none;
		}
	}
	@media (max-width: 640px) {
		nav button {
			display: none;
		}
		.skills > div,
		.credentials {
			grid-template-columns: minmax(0, 1fr);
		}
		.evidence,
		.projects {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.cursor {
			animation: none;
		}
	}

	/* paper: the same document in ink, without the screen furniture */
	@media print {
		.resume::before {
			display: none;
		}
		@page {
			margin: 12mm;
		}
		:global(body),
		:global(.app) {
			background: #fff !important;
			min-height: 0 !important;
		}
		.resume {
			padding-bottom: 0;
			--bg: #fff;
			--strong: #000;
			--panel: #fff;
			--line: #bbb;
			--text: #111;
			--dim: #555;
			--green: #0a6b42;
			--amber: #7a4a00;
			--cyan: #0b5c6e;
			background: #fff;
			font-size: 8.5pt;
			line-height: 1.4;
			zoom: 0.9;
		}
		nav,
		.sim,
		.calls,
		.other,
		.cmd,
		.cursor {
			display: none !important;
		}
		main {
			max-width: none;
			padding: 0;
		}
		header {
			display: block;
			padding: 0 0 0.6rem;
		}
		h1,
		h2,
		h3,
		.added .key,
		.metrics strong {
			color: #000;
		}
		h1 {
			font-size: 20pt;
		}
		.focus {
			margin: 0.2rem 0 0.4rem;
			background: none;
			font-size: 10pt;
		}
		.summary {
			max-width: none;
		}
		.metrics {
			grid-template-columns: repeat(4, 1fr);
		}
		.metrics li {
			padding: 0.35rem 0.5rem;
		}
		.metrics strong {
			font-size: 13pt;
		}
		section {
			padding-top: 0.8rem;
		}
		h2 {
			margin: 0 0 0.4rem;
			font-size: 11pt;
			break-after: avoid;
		}
		h3 {
			font-size: 9pt;
		}
		.evidence,
		.projects {
			grid-template-columns: 1fr 1fr;
			gap: 0.35rem;
		}
		.evidence li,
		.projects li,
		.credentials > div {
			gap: 0.1rem;
			padding: 0.35rem 0.5rem;
			break-inside: avoid;
		}
		.evidence p,
		.projects p,
		.added li,
		.skills dd ul,
		.credentials li {
			font-size: 8pt;
		}
		.expertise {
			columns: 3;
		}
		.history > li {
			padding-bottom: 0.5rem;
			break-inside: avoid;
		}
		.skills > div {
			grid-template-columns: 11rem minmax(0, 1fr);
			padding: 0.2rem 0;
			break-inside: avoid;
		}
		.credentials {
			grid-template-columns: 1fr 1fr;
			gap: 0.35rem;
		}
		.credentials li {
			padding: 0.1rem 0;
		}
		footer {
			margin-top: 0.6rem;
			padding: 0.4rem 0 0;
		}
		.printed {
			display: flex;
			gap: 1.5rem;
		}
	}
</style>
