<script lang="ts">
	import { untrack } from 'svelte';
	import type { Messaging } from './messages';
	import { TerminalManager, type Line, type Terminal } from '$lib/features/terminal';
	import { DEFAULT_VOLUME, sound } from '$lib/features/audio';
	import { complete, realmOf } from '$lib/content/fs';
	import { MACHINES } from '$lib/features/topology';
	import { landmarkNames } from '$lib/features/city';
	import { fleet } from '$lib/features/watcher';
	import { DOWN_SECONDS, RESTART_SECONDS, SERVICES, services } from '$lib/features/watcher';
	import { story } from '$lib/features/opening';
	import { blackout } from '$lib/features/blackout';
	import { rewardFor } from '$lib/features/rewards';
	import { collection } from '$lib/features/rewards';
	import { createGameCommands } from './game-commands';
	import { hubOwns } from '$lib/features/hub';
	import { held } from '$lib/features/city';
	import { DISTRICTS } from '$lib/features/search';
	import { hunt } from '$lib/features/search';
	import { SPEAKERS } from '$lib/features/opening';
	import { aimFor } from '$lib/features/terminal';
	import {
		arrivalLines,
		Confirm,
		FpsMeter,
		toneOf,
		createCommands,
		type NavigationState
	} from '$lib/features/terminal';
	import { loadTheme, saveTheme } from '$lib/features/terminal';
	import { verifyIdentity } from '$lib/features/identity';
	import { TerminalView } from '$lib/features/terminal/ui';
	import { hintFor } from '$lib/features/terminal';
	import { THEMES } from '$lib/features/terminal';
	import { Challenge } from '$lib/features/watcher/ui';
	import { RULES } from '$lib/features/watcher';
	import { watcher } from '$lib/features/watcher';
	import type { WatcherEvent } from '$lib/features/watcher';
	import { getLocation, HUB_ID, toHex } from '$lib/content/locations';
	type Props = {
		username: string;
		appName: string;
		messages: Messaging;
		/** A burned alias has been replaced. */
		onidentity?: (alias: string) => void;
		onresume?: () => void;
	};
	let { username, appName, messages, onidentity, onresume }: Props = $props();
	const { events, commands: dispatcher } = $derived(messages);
	let lines = $state<Line[]>([]);
	let input = $state('');

	let id = 0;
	const terminal: Terminal = {
		print: (text: string) => (lines = [...lines, { id: id++, text, type: 'stdout' }]),
		error: (text: string) => (lines = [...lines, { id: id++, text, type: 'stderr' }]),
		input: (text: string) => (lines = [...lines, { id: id++, text, type: 'input' }]),
		clear: () => (lines = [])
	};
	const navigation: NavigationState = { cwd: HUB_ID, dir: '/' };
	/** Where the prompt says you are. */
	let dir = $state('/');
	/** Lines typed this visit, for `history` and the arrow keys. */
	const typed: string[] = [];
	/** The command just run put something on show in the world. */
	let showing = false;
	let theme = $state(loadTheme(typeof window === 'undefined' ? undefined : window.localStorage));
	const navigate = (move: { from: string; to: string }) => {
		// going somewhere else ends any search or fight
		dispatcher.dispatch('scene.depart', {});
		// asked first, so the jump already knows if it is being intercepted
		dispatcher.dispatch('watcher.travel', {});
		dispatcher.dispatch('world.travel', move);
	};
	const confirm = new Confirm();
	const commands = createCommands(terminal, navigate, navigation, {
		get alias() {
			return username;
		},
		verify: () => verifyIdentity(username).then(() => requestAnimationFrame(scrollToBottom)),
		theme: () => theme,
		setTheme: (next) => {
			theme = next;
			saveTheme(next.id, window.localStorage);
		},
		vitals: () => ({ ...watcher.snapshot(), maxIntegrity: RULES.maxIntegrity }),
		setGhost: (on) => void dispatcher.dispatch('watcher.ghost', { on }),
		intro: () => void dispatcher.dispatch('scene.cinematic', {}),
		show: (path, file) => {
			// something to look at in the world: the log gets out of the way of it
			showing = file !== undefined || realmOf(path) !== HUB_ID;
			events.emit('shell.viewed', { dir: path, file });
		},
		ping: (paths) => events.emit('shell.pinged', { paths }),
		drones: fleet.status,
		serviceNames: SERVICES,
		restartSeconds: { drone: DOWN_SECONDS, service: RESTART_SECONDS },
		defaultVolume: DEFAULT_VOLUME,
		killDrone: (i) => {
			const killed = fleet.kill(i);
			if (killed) sound.play('arrive');
			return killed;
		},
		services: services.status,
		killService: (i) => {
			const killed = services.kill(i);
			if (killed) {
				sound.play('arrive');
				events.emit('service.killed', { index: i });
			}
			return killed;
		},
		watching: () => {
			const { phase, ghost, traced } = watcher.snapshot();
			if (traced) return 'it has you';
			return ghost ? `${phase} (cannot see you)` : phase;
		},
		provoke: () => {
			if (!watcher.snapshot().ghost) dispatcher.dispatch('watcher.provoke', {});
		},
		open: (href) => void window.open(href, '_blank', 'noopener,noreferrer'),
		hub: {
			owns: hubOwns,
			exec: (name, path) => untrack(() => messages.commands).ask('hub.exec', { name, args: [path] })
		},
		history: () => typed,
		resume: () => onresume?.(),
		confirm: (question, yes) => confirm.ask(terminal, question, yes),
		sound: () => sound.config,
		setSound: (changes) => {
			sound.start();
			sound.configure(changes);
		}
	});
	Object.assign(
		commands,
		createGameCommands(terminal, {
			hunt,
			collection,
			blackout,
			// the messaging never changes for the life of the terminal
			commands: untrack(() => messages.commands),
			location: () => navigation.cwd,
			toHub: () => {
				navigation.cwd = HUB_ID;
				navigation.dir = '/';
			},
			ghost: () => watcher.snapshot().ghost
		})
	);
	arrivalLines(HUB_ID).forEach((line) => terminal.print(line));
	terminal.print("type 'help' for commands.");

	// the crew speaks up when the way changes under you, unasked
	$effect(() =>
		events.on('hub.said', ({ lines }) => lines.forEach((line) => terminal.print(line)))
	);

	// Narrate the journey: print the destination's summary once the camera lands.
	$effect(() =>
		events.on('world.arrived', ({ to }) => {
			dispatcher.dispatch('watcher.arrive', {});
			// during the opening the crew does the talking
			if (!story.active) {
				arrivalLines(to).forEach((line) => terminal.print(line));
				const reward = rewardFor(to);
				if (reward && !collection.has(reward.id))
					terminal.print(`  something here will matter later. when you have looked: take`);
			}
			scrollToBottom();
		})
	);

	/** How long the TRACED screen holds before the identity scan takes over. */
	const BURN_DELAY = 2600;
	let burnTimer: ReturnType<typeof setTimeout> | undefined;

	/** Traced: the old alias is burned, a new one is scanned in, and you wake at the hub. */
	const burn = () => {
		terminal.error('TRACED. your alias is burned.');
		burnTimer = setTimeout(async () => {
			const alias = await verifyIdentity();
			onidentity?.(alias);
			dispatcher.dispatch('watcher.restore', {});
			terminal.print(`new identity: ${alias}`);
			terminal.print("lost the trail. if you would rather not be hunted, type 'ghost'.");
			if (navigation.cwd !== HUB_ID) {
				const from = navigation.cwd;
				navigation.cwd = cwd = HUB_ID;
				navigation.dir = dir = '/';
				dispatcher.dispatch('world.travel', { from, to: HUB_ID });
			}
			scrollToBottom();
			requestAnimationFrame(focusInput);
		}, BURN_DELAY);
	};

	const narrate: Partial<Record<WatcherEvent, () => void>> = {
		stirring: () => terminal.error('warning: something is stirring.'),
		intercept: () => {
			input = '';
			requestAnimationFrame(focusInput);
		},
		evaded: () => terminal.print(`slipped past it. signal +${RULES.reward}`),
		seen: () => terminal.error(`it saw you. signal -${RULES.damage}`),
		traced: burn
	};
	$effect(() => {
		const off = events.on('watcher.acted', ({ what }) => {
			narrate[what]?.();
			scrollToBottom();
		});
		return () => {
			off();
			clearTimeout(burnTimer);
		};
	});

	const terminalManager = new TerminalManager({ terminal, commands, confirm });

	let view: ReturnType<typeof TerminalView>;
	const scrollToBottom = () => view?.scrollToBottom();
	let cwd = $state(HUB_ID);
	const command = () => {
		if (!input.trim()) return;
		if (watcher.snapshot().encounter) {
			terminal.input(input);
			const answer = dispatcher.ask('watcher.answer', { text: input })?.verdict;
			if (answer === 'rejected') terminal.error('rejected: type it exactly');
			if (answer === 'ghosted') terminal.print("ghost mode on. type 'ghost' again to leave it.");
			input = '';
			scrollToBottom();
			return;
		}
		if (watcher.snapshot().traced) {
			terminal.input(input);
			terminal.error('connection locked');
			input = '';
			return;
		}
		typed.push(input);
		run(input);
		input = '';
	};

	const run = (line: string) => {
		terminal.input(line);
		const before = lines.length;
		const reply = dispatcher.ask('opening.input', { line, unseen: watcher.snapshot().ghost }) ?? {
			handled: false
		};
		reply.lines?.forEach((text) => terminal.print(text));
		if (reply.error) terminal.error(reply.error);
		showing = false;
		if (!reply.handled) terminalManager.exec(line);
		const [name] = line.trim().split(/\s+/);
		// 'cd' to where the shell already is still means: stop searching and go there
		if (name === 'cd' && (hunt.active || blackout.open)) {
			dispatcher.dispatch('scene.leave', {});
		}
		// the search and the fight are watched in the world, not in the log
		if ((name === 'hunt' && hunt.active) || ((name === 'walk' || name === 'go') && hunt.active))
			showing = true;
		if (name === 'blackout' && blackout.open) showing = true;
		if (lines.slice(before).some((l) => l.type === 'stderr')) sound.play('error');
		// Open the log so output can be read; travelling stays collapsed to show the flight.
		// during the opening the log opens only when a command has something to show
		// something shown in the world is looked at there, so the log folds out of its way
		const failed = lines.slice(before).some((l) => l.type === 'stderr');
		if (navigation.cwd === cwd || showing) collapsed = reply.handled || (showing && !failed);
		cwd = navigation.cwd;
		dir = navigation.dir;
		scrollToBottom();
	};

	// What the crew says is kept in the log too.
	let said = -1;
	$effect(() =>
		story.subscribe(({ message, serial }) => {
			if (!message || serial === said) return;
			said = serial;
			// outside this effect, or printing would make it depend on the log it writes
			queueMicrotask(() => {
				terminal.print(`[${SPEAKERS[message.who].name}] ${message.text}`);
				scrollToBottom();
			});
		})
	);

	$effect(() =>
		dispatcher.handle('shell.run', ({ command }) => {
			if (watcher.snapshot().encounter || watcher.snapshot().traced) return false;
			input = '';
			run(command);
			if (window.matchMedia('(pointer: fine)').matches) requestAnimationFrame(focusInput);
		})
	);

	// Reaching for a destination stirs its door out in the world before you go.
	const reaching = $derived(
		$watcher.encounter || $watcher.traced || $story.beat ? undefined : aimFor(input, cwd)
	);
	const aimTo = $derived(reaching?.to);
	const aimStrength = $derived(reaching?.strength ?? 0);
	$effect(() => events.emit('shell.aimed', { to: aimTo, strength: aimStrength }));

	// Clicking a door out there is the same as typing the way to it.
	$effect(() =>
		events.on('world.picked', ({ to }) => {
			if (watcher.snapshot().encounter || watcher.snapshot().traced || story.active) return;
			input = '';
			// the first visit to a district is a search for its door
			const reward = rewardFor(to);
			run(reward && !collection.has(reward.id) ? `hunt ${to}` : `cd ${to}`);
			// a touch screen would throw up its keyboard
			if (window.matchMedia('(pointer: fine)').matches) requestAnimationFrame(focusInput);
		})
	);

	const focusInput = () => view?.focus();

	/** Collapsed hides the output log; the prompt line always stays so you can type. */
	let collapsed = $state(true);

	const accent = $derived(theme.accent ?? toHex(getLocation(cwd)?.accent ?? [0.2, 1, 0.4]));

	const WATCHING = {
		dormant: ['asleep', 'good'],
		stirring: ['stirring', 'warn'],
		searching: ['searching', 'warn'],
		locked: ['ON YOU', 'bad'],
		withdrawing: ['turning away', 'good']
	} as const;

	/** How long this visit has run, for the top bar. */
	let uptime = $state(0);
	$effect(() => {
		const timer = setInterval(() => uptime++, 1000);
		return () => clearInterval(timer);
	});
	const clock = $derived(
		`${String(Math.floor(uptime / 60)).padStart(2, '0')}:${String(uptime % 60).padStart(2, '0')}`
	);

	/** Frames a second the browser is drawing, for the top bar. */
	let fps = $state<number | undefined>();
	$effect(() => {
		const meter = new FpsMeter();
		let frame = 0;
		let last = 0;
		const tick = (now: number) => {
			// a gap this long is a hidden tab, not a slow frame
			if (now - last > 1000) meter.reset();
			last = now;
			const next = meter.frame(now);
			if (next !== undefined) fps = Math.round(next);
			frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	});

	/** What matters about where you are, most important first. */
	const meta = $derived.by(() => {
		const { phase, integrity, ghost } = $watcher;
		const [seen, tone] = WATCHING[phase];
		return [
			ghost
				? ({ label: 'watcher', value: 'cannot see you', tone: 'good' } as const)
				: { label: 'watcher', value: seen, tone },
			ghost
				? ({ label: 'signal', value: 'ghost' } as const)
				: ({
						label: 'signal',
						value: `${Math.round(integrity)}%`,
						tone: integrity <= RULES.damage ? 'bad' : 'good'
					} as const),
			{ label: 'in', value: (getLocation(cwd)?.title ?? cwd).toLowerCase() },
			{ label: 'up', value: clock },
			...(fps === undefined
				? []
				: [{ label: 'fps', value: String(fps), tone: toneOf(fps) } as const])
		];
	});

	// how much of the view the terminal covers, so that the city is framed above it
	$effect(() => {
		held.cover = collapsed ? 0.08 : Math.min(0.6, 372 / Math.max(1, window.innerHeight));
	});
	// the hands in the city tap along with the keys
	$effect(() => {
		void input;
		held.tap();
	});

	/** Words some commands expect that are not paths. */
	const WORDS = {
		hunt: () => DISTRICTS.map((d) => d.realm),
		walk: () => hunt.ways,
		go: () => landmarkNames(),
		run: () => landmarkNames(),
		logs: () => MACHINES.map((m) => m.id),
		blackout: () => ['exit'],
		theme: () => THEMES.map((t) => t.id),
		audio: () => ['on', 'off'],
		volume: () => ['up', 'down'],
		settings: () => ['theme', 'themes', 'volume', 'sound', 'reset'],
		man: () => Object.keys(commands),
		kill: () => [
			...fleet.status().map((_, i) => `drone.${i}`),
			...services.status().map((_, i) => `svc.${SERVICES[i]}`)
		]
	};
</script>

<TerminalView
	bind:this={view}
	bind:input
	bind:collapsed
	{lines}
	who="{username}@{appName}"
	{dir}
	{theme}
	{accent}
	history={typed}
	complete={(line) => complete(line, navigation.dir, Object.keys(commands), undefined, ['resume'])}
	onenter={command}
	onoptions={(options) => terminal.print(options.join('  '))}
	{meta}
	hint={(line) =>
		hintFor(line, {
			commands,
			complete: (partial) =>
				complete(partial, navigation.dir, Object.keys(commands), undefined, ['resume']),
			words: WORDS,
			idle: $watcher.encounter ? '' : "try 'help', 'ls' or 'ps'"
		})}
	uneasy={$watcher.phase === 'stirring' || $watcher.phase === 'searching'}
	autofocus
>
	{#if $watcher.encounter}
		<Challenge encounter={$watcher.encounter} typed={input} />
	{/if}
</TerminalView>
