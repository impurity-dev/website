<script lang="ts">
    /**
     * The landing page's terminal, docked at the bottom: type a word to choose a card, as a click
     * does (`chooser-commands.ts`). It is the same terminal as the résumé's and the world's.
     */
    import { onMount } from 'svelte';
    import { TerminalView } from '#lib/kit/shell/ui';
    import { THEME_REPOSITORY, pagePalette, TerminalSession, hintFor, type Line, type Terminal } from '#lib/kit/shell';
    import { getScope } from '#lib/core/scope-context';
    import type { CardName, Chosen } from './cards';
    import { completeLine, createChooserCommands, WELCOME } from './chooser-commands';

    let { choose }: { choose: (card: CardName) => Chosen } = $props();

    const theme = getScope().get(THEME_REPOSITORY).theme();
    let lines = $state<Line[]>([]);
    let input = $state('');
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
    const commands = createChooserCommands(terminal, { choose: (card) => choose(card) });
    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
    const shell = new TerminalSession({ terminal, commands });
    const names = Object.keys(commands);
    WELCOME.forEach((line) => terminal.print(line));

    const enter = () => {
        const line = input;
        input = '';
        if (!line.trim()) return;
        typed.push(line);
        terminal.input(line);
        collapsed = false;
        void shell.exec(line);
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
            dir="/"
            {theme}
            accent={pagePalette(theme).accent}
            history={typed}
            complete={(line) => completeLine(line, names)}
            onenter={enter}
            onoptions={(options) => {
                terminal.print(options.join('  '));
                collapsed = false;
            }}
            hint={(line) =>
                hintFor(line, {
                    commands,
                    complete: (partial) => completeLine(partial, names),
                    idle: "try 'resume', 'hack' or 'help'"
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
