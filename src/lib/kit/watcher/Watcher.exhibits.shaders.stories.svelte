<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { watcherExhibits } from './Watcher.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'shaders/Watcher',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'The Watcher alone: its eye in each mood, and its drones on patrol, hunting and diving.\n\nEach shader of this part, seen through the class that draws with it. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/kit/watcher`: `watcher`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="watcher"
    args={showing(watcherExhibits, 'eye-locked')}
    argTypes={controlsOf(watcherExhibits, 'eye-locked')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/kit/watcher/Watcher.exhibits.ts` (id `eye-locked`).'
            },
            source: {
                type: 'code',
                code: 'eye(\u0027eye-locked\u0027, \u0027Eye: locked on\u0027, snapshot(\u0027locked\u0027)),',
                transform: keep
            }
        }
    }}
/>
