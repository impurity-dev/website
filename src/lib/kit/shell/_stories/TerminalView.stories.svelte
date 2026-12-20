<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { THEMES } from '#lib/kit/shell/themes/themes';
    import TerminalView from '#lib/kit/shell/ui/TerminalView.svelte';

    const lines = [
        { id: 1, type: 'input', text: 'ls' },
        { id: 2, type: 'stdout', text: 'about  experience  projects  skills' },
        { id: 3, type: 'input', text: 'cat nothing' },
        { id: 4, type: 'stderr', text: 'cat: nothing: No such file or directory' }
    ] as const;

    const { Story } = defineMeta({
        title: 'kit/TerminalView',
        component: TerminalView,
        args: {
            lines: [...lines],
            input: '',
            view: 'open',
            ontoggle: () => {},
            onfold: () => {},
            who: 'tyler',
            dir: '~',
            theme: THEMES[0],
            accent: THEMES[0].accent ?? '#4ade80',
            history: ['ls'],
            complete: (line: string) => ({ line, options: [] }),
            onenter: () => {},
            onoptions: () => {}
        },
        argTypes: { view: { control: 'inline-radio', options: ['folded', 'peeking', 'open'] } }
    });
</script>

<Story name="Open" />
<Story name="Peeking" args={{ view: 'peeking' }} />
<Story name="Folded" args={{ view: 'folded' }} />
<Story name="Uneasy" args={{ uneasy: true }} />
<Story
    name="With offers"
    args={{
        offers: [{ command: 'cd experience' }, { command: 'cat about', tones: ['#ffb347'], by: 'ORIN' }]
    }}
/>
<Story name="Countdown" args={{ countdown: { left: 4, seconds: 10 } }} />

<Story name="Every theme" asChild>
    <div class="grid gap-4 p-4">
        {#each THEMES as theme (theme.id)}
            <div class="relative h-56">
                <TerminalView
                    lines={[...lines]}
                    input=""
                    view="open"
                    ontoggle={() => {}}
                    onfold={() => {}}
                    who="tyler"
                    dir="~"
                    {theme}
                    accent={theme.accent ?? '#4ade80'}
                    history={[]}
                    complete={(line) => ({ line, options: [] })}
                    onenter={() => {}}
                    onoptions={() => {}}
                />
            </div>
        {/each}
    </div>
</Story>
