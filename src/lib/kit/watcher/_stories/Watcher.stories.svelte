<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { watcherExhibits } from './Watcher.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'exhibits/Watcher',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'The Watcher alone: its eye in each mood, and its drones on patrol, hunting and diving.\n\n10 stories, each one thing alone. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/kit/watcher/_stories`: `Eye: resting`, `Eye: stirring`, `Eye: searching`, `Eye: locked on`, `Eye: intercept (time running out)`, `Eye: traced`, `Drones: patrol`, `Drones: hunt`, `Drones: dive`, `Drones: one killed`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="Eye: resting"
    args={showing(watcherExhibits, 'eye-resting')}
    argTypes={controlsOf(watcherExhibits, 'eye-resting')}
    parameters={{
        docs: {
            description: { story: 'Made in `src/lib/kit/watcher/_stories/Watcher.exhibits.ts` (id `eye-resting`).' },
            source: {
                type: 'code',
                code: '    eye(\u0027eye-resting\u0027, \u0027Eye: resting\u0027, snapshot(\u0027dormant\u0027)),\n    eye(\u0027eye-stirring\u0027, \u0027Eye: stirring\u0027, snapshot(\u0027stirring\u0027, { kind: \u0027idle\u0027 })),\n    eye(\u0027eye-searching\u0027, \u0027Eye: searching\u0027, snapshot(\u0027searching\u0027, { kind: \u0027idle\u0027 })),\n    eye(\u0027eye-locked\u0027, \u0027Eye: locked on\u0027, snapshot(\u0027locked\u0027)),\n    eye(\u0027eye-intercept\u0027, \u0027Eye: intercept (time running out)\u0027, snapshot(\u0027locked\u0027, { kind: \u0027intercept\u0027 })),\n    eye(\u0027eye-traced\u0027, \u0027Eye: traced\u0027, snapshot(\u0027locked\u0027, { traced: true, integrity: 0 })),\n    drones(\u0027drones-patrol\u0027, \u0027Drones: patrol\u0027, snapshot(\u0027dormant\u0027)),\n    drones(\u0027drones-hunt\u0027, \u0027Drones: hunt\u0027, snapshot(\u0027locked\u0027)),\n    drones(\u0027drones-dive\u0027, \u0027Drones: dive\u0027, snapshot(\u0027locked\u0027), { dive: true }),\n    drones(\u0027drones-downed\u0027, \u0027Drones: one killed\u0027, snapshot(\u0027searching\u0027), { downed: true })\n];',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Eye: stirring"
    args={showing(watcherExhibits, 'eye-stirring')}
    argTypes={controlsOf(watcherExhibits, 'eye-stirring')}
    parameters={{
        docs: {
            description: { story: 'Made in `src/lib/kit/watcher/_stories/Watcher.exhibits.ts` (id `eye-stirring`).' },
            source: {
                type: 'code',
                code: '    eye(\u0027eye-stirring\u0027, \u0027Eye: stirring\u0027, snapshot(\u0027stirring\u0027, { kind: \u0027idle\u0027 })),\n    eye(\u0027eye-searching\u0027, \u0027Eye: searching\u0027, snapshot(\u0027searching\u0027, { kind: \u0027idle\u0027 })),\n    eye(\u0027eye-locked\u0027, \u0027Eye: locked on\u0027, snapshot(\u0027locked\u0027)),\n    eye(\u0027eye-intercept\u0027, \u0027Eye: intercept (time running out)\u0027, snapshot(\u0027locked\u0027, { kind: \u0027intercept\u0027 })),\n    eye(\u0027eye-traced\u0027, \u0027Eye: traced\u0027, snapshot(\u0027locked\u0027, { traced: true, integrity: 0 })),\n    drones(\u0027drones-patrol\u0027, \u0027Drones: patrol\u0027, snapshot(\u0027dormant\u0027)),\n    drones(\u0027drones-hunt\u0027, \u0027Drones: hunt\u0027, snapshot(\u0027locked\u0027)),\n    drones(\u0027drones-dive\u0027, \u0027Drones: dive\u0027, snapshot(\u0027locked\u0027), { dive: true }),\n    drones(\u0027drones-downed\u0027, \u0027Drones: one killed\u0027, snapshot(\u0027searching\u0027), { downed: true })\n];',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Eye: searching"
    args={showing(watcherExhibits, 'eye-searching')}
    argTypes={controlsOf(watcherExhibits, 'eye-searching')}
    parameters={{
        docs: {
            description: { story: 'Made in `src/lib/kit/watcher/_stories/Watcher.exhibits.ts` (id `eye-searching`).' },
            source: {
                type: 'code',
                code: '    eye(\u0027eye-searching\u0027, \u0027Eye: searching\u0027, snapshot(\u0027searching\u0027, { kind: \u0027idle\u0027 })),\n    eye(\u0027eye-locked\u0027, \u0027Eye: locked on\u0027, snapshot(\u0027locked\u0027)),\n    eye(\u0027eye-intercept\u0027, \u0027Eye: intercept (time running out)\u0027, snapshot(\u0027locked\u0027, { kind: \u0027intercept\u0027 })),\n    eye(\u0027eye-traced\u0027, \u0027Eye: traced\u0027, snapshot(\u0027locked\u0027, { traced: true, integrity: 0 })),\n    drones(\u0027drones-patrol\u0027, \u0027Drones: patrol\u0027, snapshot(\u0027dormant\u0027)),\n    drones(\u0027drones-hunt\u0027, \u0027Drones: hunt\u0027, snapshot(\u0027locked\u0027)),\n    drones(\u0027drones-dive\u0027, \u0027Drones: dive\u0027, snapshot(\u0027locked\u0027), { dive: true }),\n    drones(\u0027drones-downed\u0027, \u0027Drones: one killed\u0027, snapshot(\u0027searching\u0027), { downed: true })\n];',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Eye: locked on"
    args={showing(watcherExhibits, 'eye-locked')}
    argTypes={controlsOf(watcherExhibits, 'eye-locked')}
    parameters={{
        docs: {
            description: { story: 'Made in `src/lib/kit/watcher/_stories/Watcher.exhibits.ts` (id `eye-locked`).' },
            source: {
                type: 'code',
                code: '    eye(\u0027eye-locked\u0027, \u0027Eye: locked on\u0027, snapshot(\u0027locked\u0027)),\n    eye(\u0027eye-intercept\u0027, \u0027Eye: intercept (time running out)\u0027, snapshot(\u0027locked\u0027, { kind: \u0027intercept\u0027 })),\n    eye(\u0027eye-traced\u0027, \u0027Eye: traced\u0027, snapshot(\u0027locked\u0027, { traced: true, integrity: 0 })),\n    drones(\u0027drones-patrol\u0027, \u0027Drones: patrol\u0027, snapshot(\u0027dormant\u0027)),\n    drones(\u0027drones-hunt\u0027, \u0027Drones: hunt\u0027, snapshot(\u0027locked\u0027)),\n    drones(\u0027drones-dive\u0027, \u0027Drones: dive\u0027, snapshot(\u0027locked\u0027), { dive: true }),\n    drones(\u0027drones-downed\u0027, \u0027Drones: one killed\u0027, snapshot(\u0027searching\u0027), { downed: true })\n];',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Eye: intercept (time running out)"
    args={showing(watcherExhibits, 'eye-intercept')}
    argTypes={controlsOf(watcherExhibits, 'eye-intercept')}
    parameters={{
        docs: {
            description: { story: 'Made in `src/lib/kit/watcher/_stories/Watcher.exhibits.ts` (id `eye-intercept`).' },
            source: {
                type: 'code',
                code: '    eye(\u0027eye-intercept\u0027, \u0027Eye: intercept (time running out)\u0027, snapshot(\u0027locked\u0027, { kind: \u0027intercept\u0027 })),\n    eye(\u0027eye-traced\u0027, \u0027Eye: traced\u0027, snapshot(\u0027locked\u0027, { traced: true, integrity: 0 })),\n    drones(\u0027drones-patrol\u0027, \u0027Drones: patrol\u0027, snapshot(\u0027dormant\u0027)),\n    drones(\u0027drones-hunt\u0027, \u0027Drones: hunt\u0027, snapshot(\u0027locked\u0027)),\n    drones(\u0027drones-dive\u0027, \u0027Drones: dive\u0027, snapshot(\u0027locked\u0027), { dive: true }),\n    drones(\u0027drones-downed\u0027, \u0027Drones: one killed\u0027, snapshot(\u0027searching\u0027), { downed: true })\n];',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Eye: traced"
    args={showing(watcherExhibits, 'eye-traced')}
    argTypes={controlsOf(watcherExhibits, 'eye-traced')}
    parameters={{
        docs: {
            description: { story: 'Made in `src/lib/kit/watcher/_stories/Watcher.exhibits.ts` (id `eye-traced`).' },
            source: {
                type: 'code',
                code: '    eye(\u0027eye-traced\u0027, \u0027Eye: traced\u0027, snapshot(\u0027locked\u0027, { traced: true, integrity: 0 })),\n    drones(\u0027drones-patrol\u0027, \u0027Drones: patrol\u0027, snapshot(\u0027dormant\u0027)),\n    drones(\u0027drones-hunt\u0027, \u0027Drones: hunt\u0027, snapshot(\u0027locked\u0027)),\n    drones(\u0027drones-dive\u0027, \u0027Drones: dive\u0027, snapshot(\u0027locked\u0027), { dive: true }),\n    drones(\u0027drones-downed\u0027, \u0027Drones: one killed\u0027, snapshot(\u0027searching\u0027), { downed: true })\n];',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Drones: patrol"
    args={showing(watcherExhibits, 'drones-patrol')}
    argTypes={controlsOf(watcherExhibits, 'drones-patrol')}
    parameters={{
        docs: {
            description: { story: 'Made in `src/lib/kit/watcher/_stories/Watcher.exhibits.ts` (id `drones-patrol`).' },
            source: {
                type: 'code',
                code: '    drones(\u0027drones-patrol\u0027, \u0027Drones: patrol\u0027, snapshot(\u0027dormant\u0027)),\n    drones(\u0027drones-hunt\u0027, \u0027Drones: hunt\u0027, snapshot(\u0027locked\u0027)),\n    drones(\u0027drones-dive\u0027, \u0027Drones: dive\u0027, snapshot(\u0027locked\u0027), { dive: true }),\n    drones(\u0027drones-downed\u0027, \u0027Drones: one killed\u0027, snapshot(\u0027searching\u0027), { downed: true })\n];',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Drones: hunt"
    args={showing(watcherExhibits, 'drones-hunt')}
    argTypes={controlsOf(watcherExhibits, 'drones-hunt')}
    parameters={{
        docs: {
            description: { story: 'Made in `src/lib/kit/watcher/_stories/Watcher.exhibits.ts` (id `drones-hunt`).' },
            source: {
                type: 'code',
                code: '    drones(\u0027drones-hunt\u0027, \u0027Drones: hunt\u0027, snapshot(\u0027locked\u0027)),\n    drones(\u0027drones-dive\u0027, \u0027Drones: dive\u0027, snapshot(\u0027locked\u0027), { dive: true }),\n    drones(\u0027drones-downed\u0027, \u0027Drones: one killed\u0027, snapshot(\u0027searching\u0027), { downed: true })\n];',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Drones: dive"
    args={showing(watcherExhibits, 'drones-dive')}
    argTypes={controlsOf(watcherExhibits, 'drones-dive')}
    parameters={{
        docs: {
            description: { story: 'Made in `src/lib/kit/watcher/_stories/Watcher.exhibits.ts` (id `drones-dive`).' },
            source: {
                type: 'code',
                code: '    drones(\u0027drones-dive\u0027, \u0027Drones: dive\u0027, snapshot(\u0027locked\u0027), { dive: true }),\n    drones(\u0027drones-downed\u0027, \u0027Drones: one killed\u0027, snapshot(\u0027searching\u0027), { downed: true })\n];',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Drones: one killed"
    args={showing(watcherExhibits, 'drones-downed')}
    argTypes={controlsOf(watcherExhibits, 'drones-downed')}
    parameters={{
        docs: {
            description: { story: 'Made in `src/lib/kit/watcher/_stories/Watcher.exhibits.ts` (id `drones-downed`).' },
            source: {
                type: 'code',
                code: '    drones(\u0027drones-downed\u0027, \u0027Drones: one killed\u0027, snapshot(\u0027searching\u0027), { downed: true })\n];',
                transform: keep
            }
        }
    }}
/>
