<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { armExhibits } from './Arms.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'shaders/Arms',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'Your arms and legs alone: each act and each move, played again and again.\n\nEach shader of this part, seen through the class that draws with it. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/engine/viewmodel`: `arms`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="arms"
    args={showing(armExhibits, 'arm-fire')}
    argTypes={controlsOf(armExhibits, 'arm-fire')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `arm-fire`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
