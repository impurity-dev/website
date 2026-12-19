<script module lang="ts">
    import { defineMeta } from '@storybook/sveltekit';
    import { controlsOf, showing } from '#lib/_storybook/stage/plinth';
    import StageView from '#lib/_storybook/stage/StageView.svelte';
    import { armExhibits } from './Arms.exhibits';

    /** Show the code as written: Storybook's Svelte source step would otherwise blank it. */
    const keep = (code: string) => code;

    const { Story } = defineMeta({
        title: 'exhibits/Arms',
        component: StageView,
        tags: ['autodocs'],
        parameters: {
            docs: {
                description: {
                    component:
                        'Your arms and legs alone: each act and each move, played again and again.\n\n23 stories, each one thing alone. Open a story\u0027s Docs for where its code is and how the game uses it; the Source tab shows the code that builds it.\n\nIn `src/lib/engine/viewmodel`: `Arms: at rest`, `Arms: the wrist deck raised`, `Arm: fire`, `Arm: spray`, `Arm: strike`, `Arm: guard`, `Arm: reel`, `Arm: reach`, `Arm: work`, `Arm: vault`, `Arm: leap`, `Arm: drop`, `Arm: slide`, `Arm: climb`, `Arm: swing`, `Arm: wake`, `Legs: vault`, `Legs: leap`, `Legs: drop`, `Legs: slide`, `Legs: climb`, `Legs: swing`, `Legs: fall`.'
                }
            }
        },
        args: { gameRig: false, whole: true }
    });
</script>

<Story
    name="Arms: at rest"
    args={showing(armExhibits, 'arms-rest')}
    argTypes={controlsOf(armExhibits, 'arms-rest')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `arms-rest`).'
            },
            source: {
                type: 'code',
                code: 'body(\u0027arms-rest\u0027, \u0027Arms: at rest\u0027, (arms) => arms.raise(false), 4),',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arms: the wrist deck raised"
    args={showing(armExhibits, 'arms-deck')}
    argTypes={controlsOf(armExhibits, 'arms-deck')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `arms-deck`).'
            },
            source: {
                type: 'code',
                code: 'body(\u0027arms-deck\u0027, \u0027Arms: the wrist deck raised\u0027, (arms) => arms.raise(true), 4),',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arm: fire"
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
<Story
    name="Arm: spray"
    args={showing(armExhibits, 'arm-spray')}
    argTypes={controlsOf(armExhibits, 'arm-spray')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `arm-spray`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arm: strike"
    args={showing(armExhibits, 'arm-strike')}
    argTypes={controlsOf(armExhibits, 'arm-strike')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `arm-strike`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arm: guard"
    args={showing(armExhibits, 'arm-guard')}
    argTypes={controlsOf(armExhibits, 'arm-guard')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `arm-guard`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arm: reel"
    args={showing(armExhibits, 'arm-reel')}
    argTypes={controlsOf(armExhibits, 'arm-reel')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `arm-reel`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arm: reach"
    args={showing(armExhibits, 'arm-reach')}
    argTypes={controlsOf(armExhibits, 'arm-reach')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `arm-reach`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arm: work"
    args={showing(armExhibits, 'arm-work')}
    argTypes={controlsOf(armExhibits, 'arm-work')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `arm-work`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arm: vault"
    args={showing(armExhibits, 'arm-vault')}
    argTypes={controlsOf(armExhibits, 'arm-vault')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `arm-vault`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arm: leap"
    args={showing(armExhibits, 'arm-leap')}
    argTypes={controlsOf(armExhibits, 'arm-leap')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `arm-leap`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arm: drop"
    args={showing(armExhibits, 'arm-drop')}
    argTypes={controlsOf(armExhibits, 'arm-drop')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `arm-drop`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arm: slide"
    args={showing(armExhibits, 'arm-slide')}
    argTypes={controlsOf(armExhibits, 'arm-slide')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `arm-slide`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arm: climb"
    args={showing(armExhibits, 'arm-climb')}
    argTypes={controlsOf(armExhibits, 'arm-climb')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `arm-climb`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arm: swing"
    args={showing(armExhibits, 'arm-swing')}
    argTypes={controlsOf(armExhibits, 'arm-swing')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `arm-swing`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Arm: wake"
    args={showing(armExhibits, 'arm-wake')}
    argTypes={controlsOf(armExhibits, 'arm-wake')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `arm-wake`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Legs: vault"
    args={showing(armExhibits, 'leg-vault')}
    argTypes={controlsOf(armExhibits, 'leg-vault')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `leg-vault`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Legs: leap"
    args={showing(armExhibits, 'leg-leap')}
    argTypes={controlsOf(armExhibits, 'leg-leap')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `leg-leap`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Legs: drop"
    args={showing(armExhibits, 'leg-drop')}
    argTypes={controlsOf(armExhibits, 'leg-drop')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `leg-drop`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Legs: slide"
    args={showing(armExhibits, 'leg-slide')}
    argTypes={controlsOf(armExhibits, 'leg-slide')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `leg-slide`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Legs: climb"
    args={showing(armExhibits, 'leg-climb')}
    argTypes={controlsOf(armExhibits, 'leg-climb')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `leg-climb`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Legs: swing"
    args={showing(armExhibits, 'leg-swing')}
    argTypes={controlsOf(armExhibits, 'leg-swing')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `leg-swing`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
<Story
    name="Legs: fall"
    args={showing(armExhibits, 'leg-fall')}
    argTypes={controlsOf(armExhibits, 'leg-fall')}
    parameters={{
        docs: {
            description: {
                story: 'Made in `src/lib/engine/viewmodel/Arms.exhibits.ts` (id `leg-fall`).\n\n**`ViewModel`**: The visitor\u0027s body drawn in front of everything, in the view\u0027s own space (the `arms` shader): the voxels are laid down once, and each frame only the placements are sent, of each arm\u0027s forearm and hand and, when they are seen, each leg\u0027s thigh, shin and boot. As the arms come into view they are built in, then the deck powers on (`ArmsPresence`). The arms act on what is typed (`acts.ts`); legs and arms together move over what is vaulted, leapt, fallen from (`legs.ts`).\n\n- Where: `src/lib/engine/viewmodel/body.ts:237`\n- Used by: `src/lib/app/world/entry.ts`'
            },
            source: {
                type: 'code',
                code: 'import { ViewModel } from \u0027#lib/engine/viewmodel/body\u0027;\n\n/** Your arms and legs alone: each act and each move, played again and again. */\n\n/** The arms hang off the camera, so it stays where it was made. */\nconst POSE: Pose = { position: [0, 2, 0], target: [0, 2, 10] };\nconst SIZE = { width: 1600, height: 900 } as const;\n\nconst classOf = controlsFor(\u0027class\u0027);\nconst showcase = controlsFor(\u0027showcase\u0027);\n\n/** The view the arms are drawn for (`ArmsFrame`), all read each frame. */\nconst frameControls: readonly Control[] = [\n\tclassOf.number(\n\t\t\u0027walked\u0027,\n\t\t0,\n\t\t[0, 200],\n\t\t\u0027How far the feet have walked, in all (the legs swing with it).\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.walked\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.number(\u0027yaw\u0027, 0, [-3.2, 3.2], \u0027Which way the head faces, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.yaw\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027pitch\u0027, 0, [-1.4, 1.4], \u0027How far the head is tipped up or down, in radians.\u0027, {\n\t\ton: \u0027ArmsFrame.pitch\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027eye\u0027, 2, [0.5, 4], \u0027How high the eyes are, in the world.\u0027, {\n\t\ton: \u0027ArmsFrame.eye\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.boolean(\n\t\t\u0027still\u0027,\n\t\tfalse,\n\t\t\u0027Less motion: no swing, breath, trail or build; the deck is simply there.\u0027,\n\t\t{\n\t\t\ton: \u0027ArmsFrame.still\u0027,\n\t\t\tlive: true\n\t\t}\n\t),\n\tclassOf.boolean(\u0027hidden\u0027, false, \u0027Nothing of you is drawn (the way between places).\u0027, {\n\t\ton: \u0027ArmsFrame.hidden\u0027,\n\t\tlive: true\n\t}),\n\tshowcase.number(\u0027every\u0027, 4, [1, 12], \u0027Seconds before the act or move is played again.\u0027, {\n\t\tlive: true\n\t})\n];\n\n/** Acts are aimed: where on the view the hand goes. */\nconst aimControls: readonly Control[] = [\n\tclassOf.number(\u0027aimX\u0027, 0.5, [0, 1], \u0027Where on the view the arm acts: across.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[0]\u0027,\n\t\tlive: true\n\t}),\n\tclassOf.number(\u0027aimY\u0027, 0.45, [0, 1], \u0027Where on the view the arm acts: down.\u0027, {\n\t\ton: \u0027ViewBody.act(name, at)[1]\u0027,\n\t\tlive: true',
                transform: keep
            }
        }
    }}
/>
