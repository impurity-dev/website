<script lang="ts">
    /** The city behind the fight: its windows go out, and the eye opens wider, as it is lost. */
    type Props = {
        /** Percent gone dark. */
        darkness: number;
        /** Changes on each mistake, to shake the city once. */
        shake: number;
    };
    let { darkness, shake }: Props = $props();

    /** Deterministic, so the same city stands there every time. */
    const noise = (n: number) => {
        const x = Math.sin(n * 127.1) * 43758.5453;
        return x - Math.floor(x);
    };

    const TOWERS = Array.from({ length: 34 }, (_, i) => {
        const height = 40 + noise(i) * 150;
        const x = i * 30 + noise(i + 99) * 8;
        const width = 18 + noise(i + 7) * 10;
        const windows = [];
        for (let y = 300 - height + 8; y < 292; y += 11)
            for (let wx = x + 4; wx < x + width - 5; wx += 8) if (noise(wx * 3.1 + y) < 0.6) windows.push({ x: wx, y, dies: noise(wx + y * 1.7) * 100 });
        return { x, width, height, windows };
    });

    const open = $derived(0.12 + (darkness / 100) * 0.88);
</script>

<div class="city" aria-hidden="true">
    {#key shake}
        <svg viewBox="0 0 1000 300" preserveAspectRatio="xMidYMax slice" class:shake={shake > 0}>
            <g class="eye" style:opacity={0.15 + (darkness / 100) * 0.7}>
                <path d="M350 62Q500 {62 - 62 * open} 650 62Q500 {62 + 62 * open} 350 62Z" />
                <circle cx="500" cy="62" r={Math.min(26, 8 + darkness * 0.22) * Math.min(1, open * 2)} />
            </g>
            {#each TOWERS as tower (tower.x)}
                <rect class="tower" x={tower.x} y={300 - tower.height} width={tower.width} height={tower.height} />
                {#each tower.windows as w (`${w.x},${w.y}`)}
                    <rect class="window" class:out={w.dies < darkness} x={w.x} y={w.y} width="4" height="5" />
                {/each}
            {/each}
        </svg>
    {/key}
    <div class="dread" style:opacity={darkness / 100}></div>
</div>

<style>
    .city {
        position: absolute;
        inset: 0;
        overflow: hidden;
        background: linear-gradient(#0a0616, #160a1c 70%, #07040b);
    }
    svg {
        position: absolute;
        inset: auto 0 0;
        width: 100%;
        height: 100%;
        opacity: 0.55;
    }
    .eye path {
        fill: #23040a;
        stroke: #ff2a3c;
        stroke-width: 1.5;
    }
    .eye circle {
        fill: #ff2a3c;
        filter: drop-shadow(0 0 12px #ff2a3c);
    }
    .tower {
        fill: #0b0812;
    }
    .window {
        fill: #ffcf7a;
        transition: fill 0.6s;
    }
    .window.out {
        fill: #1b1524;
    }
    .dread {
        position: absolute;
        inset: 0;
        background: radial-gradient(transparent 35%, rgb(150 0 22 / 0.55));
    }
    .shake {
        animation: shake 0.45s;
    }
    @keyframes shake {
        20% {
            transform: translateX(-14px);
        }
        45% {
            transform: translateX(11px);
        }
        70% {
            transform: translateX(-6px);
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .shake {
            animation: none;
        }
    }
</style>
