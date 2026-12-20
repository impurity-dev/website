<script lang="ts">
    import type { PlacedMarker } from '#lib/engine/scene/realm';

    type Props = {
        markers: PlacedMarker[];
        /** Do what typing the command would do. */
        onrun: (command: string) => void;
        /** The colour of the place. */
        tone: string;
    };
    let { markers, onrun, tone }: Props = $props();

    /** The directory you are standing in: its label is the way back out. */
    const here = ({ kind, state, listOnly }: PlacedMarker) => kind === 'dir' && state === 'focused' && !listOnly;
    const command = (marker: PlacedMarker) => {
        if (here(marker)) return 'cd ..';
        return `${marker.kind === 'dir' ? 'cd' : 'cat'} ${marker.path}`;
    };
</script>

<!-- the system's own names for what you are looking at; clicking one types the command -->
<nav class="labels" style:--tone={tone} aria-label="things here">
    {#each markers as marker (marker.path)}
        <button
            type="button"
            class="{marker.kind} {marker.state}"
            disabled={marker.kind === 'tag'}
            class:hidden-thing={marker.hidden}
            class:back={here(marker)}
            class:out-of-shot={!marker.shown || marker.listOnly}
            style:left="{marker.x}%"
            style:top="{marker.y}%"
            title={marker.kind === 'tag' ? undefined : command(marker)}
            onclick={() => marker.kind !== 'tag' && onrun(command(marker))}
        >
            <span class="name">{here(marker) ? `‹ back from ${marker.label}` : marker.label}</span>
            {#if marker.note}<span class="note">{marker.note}</span>{/if}
        </button>
    {/each}
</nav>

<style>
    .labels {
        position: absolute;
        inset: 0;
        overflow: clip;
        pointer-events: none;
    }
    button {
        position: absolute;
        display: flex;
        flex-direction: column;
        align-items: center;
        transform: translate(-50%, -100%);
        margin-top: -0.6rem;
        padding: 0.18rem 0.55rem;
        border: 1px solid color-mix(in srgb, var(--tone) 55%, transparent);
        background: rgb(6 6 8 / 0.82);
        color: #f2eef0;
        font-family: var(--font-mono);
        font-size: 0.76rem;
        line-height: 1.35;
        white-space: nowrap;
        cursor: pointer;
        pointer-events: auto;
        animation: surface 0.25s ease-out;
    }
    /* a stem down to the thing it names */
    button::after {
        content: '';
        position: absolute;
        left: 50%;
        top: 100%;
        width: 1px;
        height: 0.6rem;
        background: var(--tone);
        opacity: 0.7;
    }
    button:hover,
    button:focus-visible,
    .pinged,
    .focused {
        border-color: var(--tone);
        background: color-mix(in srgb, var(--tone) 24%, rgb(6 6 8 / 0.9));
        color: #fff;
        z-index: 1;
    }
    .pinged {
        box-shadow: 0 0 14px var(--tone);
    }
    .dir .name {
        color: var(--tone);
        font-weight: 700;
    }
    .focused.dir .name,
    .pinged.dir .name {
        color: #fff;
    }
    .hidden-thing {
        --tone: #ff4b52;
        border-style: dashed;
    }
    .out-of-shot {
        display: none;
    }
    .tag {
        pointer-events: none;
        cursor: default;
        letter-spacing: 0.18em;
        font-weight: 700;
    }
    /* the way back stays in one place, whatever the camera is doing */
    .back {
        left: 50% !important;
        top: 4.2rem !important;
        transform: translateX(-50%);
        margin: 0;
    }
    .back::after {
        display: none;
    }
    .note {
        font-size: 0.64rem;
        letter-spacing: 0.08em;
        color: #a9a5ad;
    }
    @keyframes surface {
        from {
            opacity: 0;
            filter: blur(4px);
        }
    }
    /* an upright screen cannot hold the whole scene, so list everything instead: nothing
	   may be out of reach because it is out of shot */
    @media (max-width: 640px) {
        .labels {
            display: flex;
            flex-direction: column;
            justify-content: flex-end;
            align-items: flex-start;
            gap: 0.3rem;
            padding: 0 0.75rem 8.4rem;
        }
        .out-of-shot {
            display: flex;
        }
        button {
            position: static;
            flex-direction: row;
            gap: 0.6rem;
            transform: none;
            margin: 0;
            padding: 0.4rem 0.65rem;
            font-size: 0.72rem;
        }
        button::after {
            display: none;
        }
        /* names stay over heads even here */
        button.tag {
            position: absolute;
            transform: translate(-50%, -100%);
            flex-direction: column;
            gap: 0;
        }
        /* in the list with everything else */
        button.back {
            transform: none;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        button {
            animation: none;
        }
    }
</style>
