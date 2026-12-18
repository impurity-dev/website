<script lang="ts">
    import { getWindow } from '#lib/core/window-context';
    import { onMount, untrack } from 'svelte';
    import { goto } from '$app/navigation';
    import { resolve } from '$app/paths';
    import { TerminalView } from '#lib/kit/shell/ui';
    import { Confirm, TerminalSession, type Line, type Terminal } from '#lib/kit/shell';
    import { THEMES, type TerminalTheme, type ThemeRepository } from '#lib/kit/shell';
    import { hintFor, pagePalette } from '#lib/kit/shell';
    import { complete, OWNER_HOME } from '#lib/content/fs';
    import { labWords, type Lab } from './lab';
    import { labFacts } from './lab-facts';
    import { createResumeCommands, WELCOME } from './resume-commands';
    import { show, highlight } from './navigate';

    let {
        theme = $bindable(),
        ...props
    }: {
        /** The page and the terminal wear one theme; the page owns it. */
        theme: TerminalTheme;
        lab: Lab;
        themes: ThemeRepository;
        /** Choose the live system, so that its page does not ask again. */
        onenter: () => Promise<void>;
    } = $props();
    // the page makes one lab and never swaps it
    const windowService = getWindow();
    const lab = untrack(() => props.lab);

    let lines = $state<Line[]>([]);
    let input = $state('');
    let dir = $state('/');
    let collapsed = $state(true);
    /** The prompt only appears once it can actually run something. */
    let ready = $state(false);
    onMount(() => void (ready = true));

    let id = 0;
    const add = (type: Line['type']) => (text: string) => (lines = [...lines, { id: id++, text, type }]);
    const terminal: Terminal = {
        print: add('stdout'),
        error: add('stderr'),
        input: add('input'),
        clear: () => (lines = [])
    };
    const typed: string[] = [];
    // the résumé is in its owner's home; here nothing of it is shut
    const shellState = { cwd: 'hub', dir: OWNER_HOME };

    /** Bring the simulations into view, above the open terminal. */
    const reveal = () => document.getElementById('cluster')?.scrollIntoView({ block: 'start' });

    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
    const confirm = new Confirm();
    const commands = createResumeCommands(terminal, shellState, lab, {
        show,
        ping: highlight,
        get history() {
            return typed;
        },
        get theme() {
            return theme;
        },
        setTheme: (next) => {
            theme = next;
            props.themes.save(next.id);
        },
        reveal,
        log: (shown) => (collapsed = !shown),
        print: windowService.print,
        open: windowService.open,
        confirm: (question, yes) => confirm.ask(terminal, question, yes),
        landing: () => void goto(resolve('/')),
        hack: () => {
            // chosen first, so the other page never flashes the choice again
            props.onenter().then(() => goto(resolve('/')));
        }
    });
    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
    const shell = new TerminalSession({ terminal, commands, confirm });
    WELCOME.forEach((line) => terminal.print(line));

    /** The vital signs of whichever system is in front, for the top bar: most vital first. */
    let tick = $state(0);
    onMount(() => {
        let unfollow = () => {};
        const unwatch = lab.subscribe(() => {
            unfollow();
            unfollow = lab.session.subscribe(() => tick++);
        });
        return () => {
            unwatch();
            unfollow();
        };
    });
    const meta = $derived.by(() => {
        void tick;
        return labFacts(lab);
    });

    const words = {
        ...labWords(lab),
        theme: () => THEMES.map((t) => t.id),
        man: () => []
    };

    const enter = () => {
        const line = input;
        input = '';
        if (!line.trim()) return;
        typed.push(line);
        terminal.input(line);
        // open the log first, so what a command scrolls to lands above it
        collapsed = false;
        void shell.exec(line);
        dir = shellState.dir;
    };
</script>

{#if ready}
    <div class="dock">
        <TerminalView
            bind:input
            view={collapsed ? 'folded' : 'open'}
            ontoggle={() => (collapsed = !collapsed)}
            onfold={() => (collapsed = true)}
            {lines}
            who="guest@dossier"
            {dir}
            {theme}
            accent={pagePalette(theme).accent}
            history={typed}
            complete={(line) => complete(line, shellState.dir, Object.keys(commands), undefined, ['hack'])}
            onenter={enter}
            onoptions={(options) => {
                terminal.print(options.join('  '));
                collapsed = false;
            }}
            {meta}
            hint={(line) =>
                hintFor(line, {
                    commands,
                    complete: (partial) => complete(partial, shellState.dir, Object.keys(commands), undefined, ['hack']),
                    words,
                    idle: "try 'ls' or 'status'"
                })}
        />
    </div>
{/if}

<style>
    .dock {
        position: fixed;
        inset: auto 0 0;
        z-index: 30;
        line-height: 1.5;
    }
    @media print {
        .dock {
            display: none;
        }
    }
</style>
