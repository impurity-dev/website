<script lang="ts">
    import type { Settings } from '#lib/core/settings';
    import { onMount, untrack } from 'svelte';
    import { MESH_PATH, OUTLINE_PATH, SILHOUETTE_PATH } from '#lib/kit/identity';
    import { LOOKS, type Emotion } from './expression';
    import { FaceActor, type Gaze } from './gaze';

    type Props = {
        /** What the visitor asked of the page. */
        settings: Settings;
        emotion?: Emotion;
        /** The mouth works and the eyes keep coming back to you. */
        talking?: boolean;
        /** Makes one face blink and glance differently from another. */
        seed?: number;
    };
    let { emotion = 'calm', talking = false, seed = 1, settings }: Props = $props();

    const look = $derived(LOOKS[emotion]);
    // eslint-disable-next-line no-restricted-syntax -- a component is a root: it makes what it owns
    const life = new FaceActor({ seed: untrack(() => seed) });

    const REST: Gaze = { x: 0, y: 0, blink: 1, mouth: 0 };
    let gaze = $state<Gaze>(REST);
    let tremble = $state(0);

    onMount(() => {
        if (settings.reducedMotion) return;
        let frame = 0;
        let last = performance.now();
        const tick = (now: number) => {
            const dt = Math.min(0.1, (now - last) / 1000);
            last = now;
            gaze = life.step(dt, look.restless, talking);
            tremble = look.shake ? (Math.random() - 0.5) * 2 * look.shake : 0;
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    });

    const EYES = [78, 122] as const;
    const EYE_Y = 89;
    const lid = $derived(Math.max(0.06, look.lids * gaze.blink));
    const brow = (side: 1 | -1) => {
        const inner = 73 + look.lift + look.tilt * 0.35;
        const outer = 75 + look.lift - look.tilt * 0.35;
        const [a, b] = side === -1 ? [64, 92] : [136, 108];
        return `M${a} ${outer}L${b} ${inner}`;
    };
    const corner = $derived(131 - look.smile * 4);
    const middle = $derived(131 + look.smile * 8);
    const mouth = $derived(`M84 ${corner}Q100 ${middle} 116 ${corner}`);
</script>

<svg viewBox="0 0 200 240" class="face {emotion}" class:talking style:transform="translate({tremble}px, 0)" aria-hidden="true">
    <path class="tint" d={SILHOUETTE_PATH} />
    <path class="mesh" d={MESH_PATH} />
    <path class="contour" d={OUTLINE_PATH} />
    {#each EYES as x (x)}
        <g transform="translate({x} {EYE_Y}) scale(1 {lid}) translate({-x} {-EYE_Y})">
            <ellipse class="eye" cx={x} cy={EYE_Y} rx="12" ry="6" />
        </g>
        {#if look.pupil > 0}
            <ellipse class="pupil" cx={x + gaze.x * 6} cy={EYE_Y + gaze.y * 2} rx={look.pupil} ry={look.pupil * Math.min(1, lid + 0.2)} />
        {/if}
    {/each}
    <path class="brow" d={brow(-1)} />
    <path class="brow" d={brow(1)} />
    <path class="mouth" d={mouth} />
    {#if gaze.mouth > 0.05}
        <ellipse class="open" cx="100" cy={corner + 3} rx="8" ry={gaze.mouth * 6} />
    {/if}
</svg>

<style>
    svg {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
        fill: none;
        stroke: currentColor;
        stroke-linecap: round;
        stroke-linejoin: round;
        filter: drop-shadow(0 0 4px currentColor);
    }
    path,
    ellipse {
        vector-effect: non-scaling-stroke;
    }
    .tint {
        stroke: none;
        fill: currentColor;
        opacity: 0.08;
    }
    .mesh {
        stroke-width: 0.6;
        opacity: 0.4;
    }
    .contour {
        stroke-width: 1.4;
    }
    .eye {
        stroke-width: 1.2;
    }
    .pupil {
        stroke: none;
        fill: currentColor;
    }
    .brow,
    .mouth {
        stroke-width: 2;
    }
    .open {
        fill: currentColor;
        fill-opacity: 0.5;
        stroke-width: 1;
    }
    .monocle {
        stroke-width: 1.4;
    }
    .glitch {
        animation: glitch 0.9s steps(1) infinite;
    }
    @keyframes glitch {
        30% {
            transform: translateX(3px);
            filter: drop-shadow(-3px 0 #3ef2d0) drop-shadow(3px 0 #ff2a3c);
        }
        60% {
            transform: translateX(-2px);
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .glitch {
            animation: none;
        }
    }
</style>
