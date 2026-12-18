<script lang="ts">
    import { untrack } from 'svelte';
    import type { Messaging } from './messages';
    import { TerminalSession, type Line, type Terminal } from '#lib/kit/shell';
    import { DEFAULT_VOLUME, SOUND } from '#lib/kit/audio';
    import { complete, homePath, inOwnerHome, realmOf, setUser } from '#lib/content/fs';
    import { MACHINES } from '#lib/sims/topology';
    import { landmarkNames } from '#lib/visit/city/metropolis/index';
    import { DOWN_SECONDS, FLEET, RESTART_SECONDS, SERVICES, SERVICE_OUTAGES } from '#lib/kit/watcher';
    import { offersOf, STORY } from '#lib/visit/story';
    import { BLACKOUT } from '#lib/visit/blackout';
    import { INVENTORY } from '#lib/kit/rewards';
    import { createGameCommands } from './game-commands';
    import { hubOwns } from '#lib/visit/city/hub';
    import { LogViewer, type LogView } from '#lib/kit/shell';
    import { SECTIONS } from '#lib/sims/topology';
    import { SPEAKERS } from '#lib/visit/story';
    import { aimFor, facingFor } from '#lib/kit/shell';
    import { arrivalLines, Confirm, FpsMeter, toneOf, createCommands, type NavigationState } from '#lib/kit/shell';
    import { THEME_REPOSITORY } from '#lib/kit/shell';
    import { OutageDesk } from './outage-desk';
    import { SCANS } from '#lib/kit/identity';
    import { TerminalView } from '#lib/kit/shell/ui';
    import { availableCommands, hintFor } from '#lib/kit/shell';
    import { THEMES } from '#lib/kit/shell';
    import { Challenge } from '#lib/kit/watcher/ui';
    import { RULES, SAYS } from '#lib/kit/watcher';
    import { WATCHER } from '#lib/kit/watcher';
    import type { WatcherEvent } from '#lib/kit/watcher';
    import { getLocation, HUB_ID, locationPath, toHex } from '#lib/content/locations';
    import type { Settings } from '#lib/core/settings';
    import { getScope } from '#lib/core/scope-context';
    import { WINDOW } from '#lib/core/window-service';

    const scope = getScope();
    const audio = scope.get(SOUND);
    const scans = scope.get(SCANS);
    const fleet = scope.get(FLEET);
    const services = scope.get(SERVICE_OUTAGES);
    const story = scope.get(STORY);
    const blackout = scope.get(BLACKOUT);
    const inventory = scope.get(INVENTORY);
    const watcher = scope.get(WATCHER);
    type Props = {
        username: string;
        appName: string;
        messages: Messaging;
        /** A burned alias has been replaced. */
        onidentity?: (alias: string) => void;
        onresume?: () => void;
        /** What the visitor asked of the page. */
        settings: Settings;
    };
    let { username, appName, messages, onidentity, onresume, settings }: Props = $props();
    const { events, commands: dispatcher } = $derived(messages);
    let lines = $state<Line[]>([]);
    let input = $state('');

    let id = 0;
    const append = (text: string, type: Line['type']) => (lines = [...lines, { id: id++, text, type }]);
    /** Into the log, and onto the wrist deck's feed. */
    const printed = (text: string, type: Line['type']) => {
        append(text, type);
        const kind = type === 'stderr' ? 'error' : type === 'input' ? 'input' : 'out';
        events.emit('terminal.printed', { kind, text });
    };
    const terminal: Terminal = {
        print: (text: string) => printed(text, 'stdout'),
        error: (text: string) => printed(text, 'stderr'),
        input: (text: string) => printed(text, 'input'),
        clear: () => (lines = [])
    };
    // you start in your own home; it is named for your alias once the scan grants one
    const navigation: NavigationState = { cwd: HUB_ID, dir: homePath() };
    /** Where the prompt says you are. */
    let dir = $state(navigation.dir);
    // your home takes your alias's name: if you are in it, you are still in it after
    $effect(() => {
        const before = homePath();
        setUser(username);
        const after = homePath();
        if (before !== after && (navigation.dir === before || navigation.dir.startsWith(`${before}/`))) navigation.dir = dir = after + navigation.dir.slice(before.length);
    });
    /** Lines typed this visit, for `history` and the arrow keys. */
    const typed: string[] = [];
    /** The command just run put something on show in the world. */
    let showing = false;
    /** The opening walked the visitor somewhere while the command ran. */
    let walked = false;

    /** How much of the log is on show (`kit/shell/log-view.ts`): folded, a peek, or all of it. */
    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
    const log = new LogViewer();
    let logView = $state<LogView>('folded');
    let peekTimer: ReturnType<typeof setTimeout> | undefined;
    log.machine.onChange(({ to }) => {
        logView = to;
        clearTimeout(peekTimer);
        // a peek is a moment's reading: it goes by itself
        if (to === 'peeking') peekTimer = setTimeout(() => log.send({ type: 'expire' }), log.stay * 1000);
    });
    log.start();
    const themes = scope.get(THEME_REPOSITORY);
    let theme = $state(themes.theme());
    const navigate = (move: { from: string; to: string }) => {
        // going somewhere else ends any fight
        dispatcher.dispatch('stage.depart', {});
        // asked first, so the jump already knows if it is being intercepted
        dispatcher.dispatch('watcher.travel', {});
        dispatcher.dispatch('world.travel', move);
    };
    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
    const confirm = new Confirm();
    const commands = createCommands(terminal, navigate, navigation, {
        get alias() {
            return username;
        },
        verify: () => scans.verify(username).then(() => requestAnimationFrame(scrollToBottom)),
        get theme() {
            return theme;
        },
        setTheme: (next) => {
            theme = next;
            themes.save(next.id);
        },
        get vitals() {
            return { ...watcher.snapshot(), maxIntegrity: RULES.maxIntegrity };
        },
        setGhost: (on) => void dispatcher.dispatch('watcher.ghost', { on }),
        intro: () => void dispatcher.dispatch('stage.cinematic', {}),
        show: (path, file) => {
            // something to look at in the world: the log gets out of the way of it
            showing = file !== undefined || realmOf(path) !== HUB_ID;
            events.emit('shell.viewed', { dir: path, file });
        },
        ping: (paths) => events.emit('shell.pinged', { paths }),
        read: (paths) => events.emit('shell.read', { paths }),
        get processes() {
            return story.husks.list().map(({ pid, state }) => ({
                pid,
                name: 'husk',
                state: state === 'running' ? 'after you' : state
            }));
        },
        // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
        drones: new OutageDesk({ outages: fleet, onKilled: () => audio.play('arrive') }),
        serviceNames: SERVICES,
        restartSeconds: { drone: DOWN_SECONDS, service: RESTART_SECONDS },
        defaultVolume: DEFAULT_VOLUME,
        // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
        services: new OutageDesk({
            outages: services,
            onKilled: (i) => {
                audio.play('arrive');
                events.emit('service.killed', { index: i });
            }
        }),
        get watching() {
            const { phase, ghost, traced } = watcher.snapshot();
            if (traced) return 'it has you';
            return ghost ? `${phase} (cannot see you)` : phase;
        },
        provoke: () => {
            if (!watcher.snapshot().ghost) dispatcher.dispatch('watcher.provoke', {});
        },
        open: scope.get(WINDOW).open,
        log: (shown) => void log.send({ type: 'choose', open: shown }),
        // the owner's home is shut until the opening is over (owner, 2026-12-05)
        denied: (path) => story.active && inOwnerHome(path),
        // sudo is FOUR NINES' grant, and the street's stall and bar teach their commands; after the
        // opening everything is yours
        get sudoer() {
            return !story.active || story.sudoer;
        },
        knows: (name) => !story.active || story.knows(name),
        hub: {
            owns: hubOwns,
            exec: (name, path, long) =>
                untrack(() => messages.commands).ask('hub.exec', {
                    name,
                    args: long ? [path, '-l'] : [path]
                })
        },
        get history() {
            return typed;
        },
        resume: () => onresume?.(),
        confirm: (question, yes) => confirm.ask(terminal, question, yes),
        get sound() {
            return audio.config;
        },
        setSound: (changes) => {
            audio.start();
            audio.configure(changes);
        }
    });
    /** The shell's own `top` (what is running), learned on the street: the city's replaces it after. */
    const processTop = commands.top;
    Object.assign(
        commands,
        createGameCommands(terminal, {
            inventory,
            blackout,
            // the messaging never changes for the life of the terminal
            commands: untrack(() => messages.commands),
            get location() {
                return navigation.cwd;
            }
        })
    );
    const cityTop = commands.top;
    commands.top = {
        ...cityTop,
        parse: (args) => (story.active ? processTop : cityTop).parse(args),
        run: (args) => (story.active ? processTop : cityTop).run(args)
    };
    // out on the water nothing has been introduced yet: the hub says what it is once you are in
    if (story.snapshot().finished) arrivalLines(HUB_ID).forEach((line) => terminal.print(line));
    terminal.print("type 'help' for commands.");

    // the crew speaks up when the way changes under you, unasked
    $effect(() => events.on('hub.said', ({ lines }) => lines.forEach((line) => terminal.print(line))));

    $effect(() =>
        events.on('rewards.said', ({ lines }) =>
            // after what the shell has to say of the same moment
            queueMicrotask(() => {
                lines.forEach((line) => terminal.print(line));
                scrollToBottom();
            })
        )
    );

    $effect(() =>
        events.on('ambush.said', ({ lines }) =>
            // after what the Watcher says of the same moment
            queueMicrotask(() => {
                lines.forEach((line) => terminal.print(line));
                scrollToBottom();
            })
        )
    );

    // Narrate the journey: print the destination's summary once the camera lands.
    $effect(() =>
        events.on('world.arrived', ({ to }) => {
            dispatcher.dispatch('watcher.arrive', {});
            // during the opening the crew does the talking
            if (!story.active) {
                arrivalLines(to).forEach((line) => terminal.print(line));
            }
            scrollToBottom();
        })
    );

    /** How long the TRACED screen holds before the identity scan takes over. */
    const BURN_DELAY = 2600;
    let burnTimer: ReturnType<typeof setTimeout> | undefined;

    /** Traced: the old alias is burned, a new one is scanned in, and you wake at the hub. */
    const burn = () => {
        terminal.error(SAYS.traced);
        burnTimer = setTimeout(async () => {
            const alias = await scans.verify();
            onidentity?.(alias);
            dispatcher.dispatch('watcher.restore', {});
            terminal.print(`new identity: ${alias}`);
            terminal.print("lost the trail. if you would rather not be hunted, type 'ghost'.");
            if (navigation.cwd !== HUB_ID) {
                const from = navigation.cwd;
                navigation.cwd = cwd = HUB_ID;
                navigation.dir = dir = homePath();
                dispatcher.dispatch('world.travel', { from, to: HUB_ID });
            }
            scrollToBottom();
            requestAnimationFrame(focusInput);
        }, BURN_DELAY);
    };

    const narrate: Partial<Record<WatcherEvent, () => void>> = {
        stirring: () => terminal.error(SAYS.stirring),
        intercept: () => {
            input = '';
            requestAnimationFrame(focusInput);
        },
        evaded: () => terminal.print(SAYS.evaded(RULES.reward)),
        escaped: () => terminal.print(SAYS.escaped),
        seen: () => terminal.error(SAYS.seen(RULES.damage)),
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

    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
    const terminalManager = new TerminalSession({ terminal, commands, confirm });

    let view: ReturnType<typeof TerminalView>;
    const scrollToBottom = () => view?.scrollToBottom();
    let cwd = $state(HUB_ID);
    const command = (via?: 'tab' | 'history') => {
        if (!input.trim()) return;
        if (watcher.snapshot().encounter) {
            terminal.input(input);
            const answer = dispatcher.ask('watcher.answer', { text: input })?.verdict;
            if (answer === 'rejected') terminal.error('rejected: type it exactly');
            if (answer === 'ghosted') {
                terminal.print("ghost mode on. type 'ghost' again to leave it.");
                log.send({ type: 'said', lines: 1, error: false });
            }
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
        run(input, via);
        input = '';
    };

    const run = (line: string, via?: 'tab' | 'history') => {
        terminal.input(line);
        const before = lines.length;
        showing = false;
        walked = false;
        // a question already waiting (not one this very line raises) is answered by it
        const asking = confirm.open;
        // what the opening says to it arrives as `opening.said`, printed as it is heard
        const reply = dispatcher.ask('opening.input', {
            line,
            unseen: watcher.snapshot().ghost,
            via
        }) ?? {
            handled: false
        };
        if (!reply.handled) terminalManager.exec(line);
        // a line the opening took is not an answer: any question waiting is dropped
        else if (asking && confirm.answer(line) === 'other') terminal.print('cancelled.');
        const [name] = line.trim().split(/\s+/);
        // 'cd' to where the shell already is still means: leave the fight and go there
        if (name === 'cd' && blackout.open) dispatcher.dispatch('stage.leave', {});
        // the fight is watched in the world, not in the log
        if (name === 'blackout' && blackout.open) showing = true;
        if (lines.slice(before).some((l) => l.type === 'stderr')) audio.play('error');
        // One rule for the log (`log-view.ts`): what happens in the world clears the way for it;
        // then a short answer peeks and a long one opens, and the visitor's own choice holds.
        const said = lines.slice(before).filter((l) => l.type !== 'input');
        const failed = said.some((l) => l.type === 'stderr');
        const travelled = navigation.cwd !== cwd;
        if (travelled || showing || walked) log.send({ type: 'acted' });
        // a trip or something shown is looked at out there; a walk's few words still peek
        if (!((travelled || showing) && !failed)) log.send({ type: 'said', lines: said.length, error: failed });
        cwd = navigation.cwd;
        dir = navigation.dir;
        scrollToBottom();
    };

    // What the opening says, to a line typed or by itself, goes in the log.
    $effect(() =>
        events.on('opening.said', ({ lines: said, error }) => {
            said.forEach((text) => terminal.print(text));
            if (error) terminal.error(error);
        })
    );

    // What the crew says is kept in the log too.
    let said = -1;
    $effect(() =>
        story.subscribe(({ message, serial }) => {
            if (!message || serial === said) return;
            said = serial;
            // outside this effect, or printing would make it depend on the log it writes
            queueMicrotask(() => {
                // the deck has it already, in the speaker's colour (`wrist.hear`)
                append(`[${SPEAKERS[message.who].name}] ${message.text}`, 'stdout');
                scrollToBottom();
            });
        })
    );

    $effect(() =>
        dispatcher.handle('shell.run', ({ command }) => {
            if (watcher.snapshot().encounter || watcher.snapshot().traced) return false;
            input = '';
            run(command);
            if (settings.finePointer) requestAnimationFrame(focusInput);
        })
    );

    /** What the opening puts on offer now, over the prompt. */
    const offers = $derived($watcher.encounter || $watcher.traced ? [] : offersOf($story));

    // Reaching for a destination stirs its door out in the world before you go.
    const reaching = $derived($watcher.encounter || $watcher.traced || $story.beat ? undefined : aimFor(input, cwd, dir));
    const aimTo = $derived(reaching?.to);
    const aimStrength = $derived(reaching?.strength ?? 0);
    $effect(() => events.emit('shell.aimed', { to: aimTo, strength: aimStrength }));
    // and the head turns to whatever the line is about
    const places = landmarkNames();
    const facing = $derived($watcher.encounter || $watcher.traced ? undefined : $story.beat ? story.facing(input) : facingFor(input, { cwd, dir, places }));
    const facingWhat = $derived(facing?.what);
    const facingStrength = $derived(facing?.strength ?? 0);
    $effect(() => events.emit('shell.facing', { what: facingWhat, strength: facingStrength }));
    /** What is being looked at, offered at the prompt. */
    let offer = $state<string | undefined>();
    /** The processes in sight, the nearest first: what Tab after `kill ` takes. */
    let targets: readonly number[] = [];
    $effect(() => events.on('world.targets', ({ pids }) => (targets = pids)));
    $effect(() => events.on('world.regarded', ({ command }) => (offer = command)));

    // Clicking a door out there is the same as typing the way to it.
    $effect(() =>
        events.on('world.picked', ({ to }) => {
            if (watcher.snapshot().encounter || watcher.snapshot().traced || story.active) return;
            input = '';
            run(`cd ${locationPath(to)}`);
            // a touch screen would throw up its keyboard
            if (settings.finePointer) requestAnimationFrame(focusInput);
        })
    );

    const focusInput = () => view?.focus();

    // the opening walking the visitor counts as acting in the world
    $effect(() => events.on('opening.stood', () => (walked = true)));
    // and so does looking at your wrist: the log gets out of its way
    $effect(() => events.on('wrist.changed', ({ raised }) => void (walked ||= raised)));

    const accent = $derived(theme.accent ?? toHex(getLocation(cwd)?.accent ?? [0.2, 1, 0.4]));

    // what dives at you is out in the world: the log folds out of its way until it is over
    $effect(() => {
        const off = [
            events.on('ambush.struck', () => void log.send({ type: 'aside' })),
            events.on('watcher.acted', ({ what }) => {
                if (what === 'evaded' || what === 'escaped' || what === 'seen') log.send({ type: 'back' });
            })
        ];
        return () => off.forEach((release) => release());
    });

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
    const clock = $derived(`${String(Math.floor(uptime / 60)).padStart(2, '0')}:${String(uptime % 60).padStart(2, '0')}`);

    /** Frames a second the browser is drawing, for the top bar. */
    let fps = $state<number | undefined>();
    $effect(() => {
        // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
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
            ghost ? ({ label: 'watcher', value: 'cannot see you', tone: 'good' } as const) : { label: 'watcher', value: seen, tone },
            ghost
                ? ({ label: 'signal', value: 'ghost' } as const)
                : ({
                      label: 'signal',
                      value: `${Math.round(integrity)}%`,
                      tone: integrity <= RULES.damage ? 'bad' : 'good'
                  } as const),
            { label: 'in', value: (getLocation(cwd)?.title ?? cwd).toLowerCase() },
            { label: 'up', value: clock },
            ...(fps === undefined ? [] : [{ label: 'fps', value: String(fps), tone: toneOf(fps) } as const])
        ];
    });

    /**
     * The commands on offer now. While a place is explored (the street, the arcade) its machine says
     * which words it answers to (`StorySnapshot.words`) and nothing else is suggested; the ones that
     * never lock (`skip`, `ghost`, `blackout`, `resume`, `help`) are always there.
     */
    const offerable = $derived(availableCommands(commands, $story.words));

    /** Tab after `sudo `: the command to run as root. */
    const afterSudo = (line: string) => {
        const word = /^sudo\s+(\S*)$/.exec(line)?.[1];
        if (word === undefined) return undefined;
        const done = complete(word, navigation.dir, Object.keys(offerable));
        return { line: `sudo ${done.line}`, options: done.options };
    };

    /** Words some commands expect that are not paths. */
    const WORDS = {
        lookat: () => ['menu'],
        walk: () => landmarkNames(),
        listen: () => [...SECTIONS],
        go: () => landmarkNames(),
        run: () => landmarkNames(),
        logs: () => MACHINES.map((m) => m.id),
        blackout: () => ['exit'],
        theme: () => THEMES.map((t) => t.id),
        audio: () => ['on', 'off'],
        volume: () => ['up', 'down'],
        settings: () => ['theme', 'themes', 'volume', 'sound', 'reset'],
        man: () => Object.keys(commands),
        killall: () => ['husk'],
        pkill: () => ['husk'],
        sudo: () => Object.keys(commands),
        kill: () => [...story.husks.list().map((h) => String(h.pid)), ...fleet.status().map((_, i) => `drone.${i}`), ...services.status().map((_, i) => `svc.${SERVICES[i]}`)]
    };
</script>

<TerminalView
    bind:this={view}
    bind:input
    view={logView}
    ontoggle={() => log.send({ type: 'toggle' })}
    onfold={() => log.send({ type: 'fold' })}
    {lines}
    who="{username}@{appName}"
    dir={$story.cwd ?? dir}
    {theme}
    {accent}
    history={typed}
    complete={(line) => story.complete(line, targets) ?? afterSudo(line) ?? complete(line, navigation.dir, Object.keys(offerable), undefined, ['resume'])}
    onenter={command}
    onoptions={(options) => {
        terminal.print(options.join('  '));
        log.send({ type: 'said', lines: 1, error: false });
    }}
    {meta}
    offer={$watcher.encounter ? undefined : offer}
    {offers}
    ontake={(line) => {
        // a tap is the machine typing for you, as Tab is
        input = line;
        command('tab');
    }}
    countdown={$story.quick}
    hint={(line) =>
        hintFor(line, {
            commands: offerable,
            complete: (partial) => complete(partial, navigation.dir, Object.keys(offerable), undefined, ['resume']),
            words: WORDS,
            idle: $watcher.encounter ? '' : (offers[0]?.command ?? offer ?? "try 'help', 'ls' or 'sudo ps aux'")
        })}
    uneasy={$watcher.phase === 'stirring' || $watcher.phase === 'searching'}
    autofocus
>
    {#if $watcher.encounter}
        <Challenge
            encounter={$watcher.encounter}
            typed={input}
            onanswer={(text) => {
                input = text;
                command();
            }}
        />
    {/if}
</TerminalView>
