<script lang="ts">
    import type { Speaker } from '#lib/content/speakers';
    import type { Settings } from '#lib/core/settings';
    import { onMount, untrack } from 'svelte';
    import { LOOKS, type Emotion } from './expression';
    import { FaceActor, type Gaze } from './gaze';
    import { H, W } from './pixels';
    import { characterFrame } from './sprites';

    type Props = {
        /** Which character: `vesper`, `orin`, `butler`, `overrun`, `attendant`, `watcher`. */
        who: Speaker;
        emotion?: Emotion;
        /** The mouth works and the eyes keep coming back to you. */
        talking?: boolean;
        seed?: number;
        /** Not met yet: a mysterious hooded shape with a "?" burning in it. */
        unknown?: boolean;
        /** 0 to 1: how far something else has hold of them. */
        corruption?: number;
        /** 0 to 1: how far they have come apart. */
        dying?: number;
        /** What the visitor asked of the page. */
        settings: Settings;
    };
    let { who, emotion = 'calm', talking = false, seed = 1, unknown = false, corruption = 0, dying = 0, settings }: Props = $props();

    /** Pixel art moves in steps: twelve frames a second. */
    const FPS = 12;

    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
    const life = new FaceActor({ seed: untrack(() => seed) });
    let canvas: HTMLCanvasElement;
    let gaze: Gaze = { x: 0, y: 0, blink: 1, mouth: 0 };
    let clock = 0;

    const draw = () => {
        const context = canvas?.getContext('2d');
        if (!context) return;
        const grid = characterFrame(who, { emotion, look: LOOKS[emotion], gaze, clock, corruption, dying }, unknown);
        context.putImageData(new ImageData(grid.image(), W, H), 0, 0);
    };

    onMount(() => {
        draw();
        if (settings.reducedMotion) return;
        const timer = setInterval(() => {
            clock += 1 / FPS;
            gaze = life.step(1 / FPS, LOOKS[emotion].restless, talking);
            draw();
        }, 1000 / FPS);
        return () => clearInterval(timer);
    });

    // a still picture (reduced motion) still follows who it is and how they feel
    $effect(() => {
        void [who, emotion, unknown, corruption, dying];
        untrack(draw);
    });
</script>

<canvas bind:this={canvas} width={W} height={H} aria-hidden="true"></canvas>

<style>
    /* always a square, whatever is around it, and the pixels stay hard */
    canvas {
        display: block;
        width: 100%;
        aspect-ratio: 1 / 1;
        height: auto;
        image-rendering: pixelated;
    }
</style>
