<!--
  The visor's frame: chamfered corner brackets, the rail along the top, and (when there is one) the menu button set into the
  top left corner, which pulls up the arm to the menu. The only part of the visor that takes a click.
-->
<script lang="ts">
    let { onmenu, menuUp = false }: { onmenu?: () => void; menuUp?: boolean } = $props();
</script>

{#if !onmenu}<i class="corner tl"></i>{/if}
<i class="corner bl"></i>
<i class="corner br"></i>
<!-- the rail runs from the compass tape to the status, which hangs from its end -->
<i class="rail"></i>

{#if onmenu}
    <button type="button" class="menu" class:up={menuUp} aria-pressed={menuUp} aria-label="menu" onclick={onmenu}>
        <svg viewBox="0 0 16 12" aria-hidden="true"><path d="M1 1.5h14M1 6h14M1 10.5h9" /></svg>
        <span>MENU</span>
    </button>
{/if}

<style>
    .corner {
        --cut: 1rem;
        --line: color-mix(in srgb, var(--visor, #7ff6ff) 55%, transparent);
        --inner: color-mix(in srgb, var(--visor, #7ff6ff) 28%, transparent);
        position: absolute;
        width: calc(clamp(2rem, 5vw, 3.6rem) * var(--m-corner, 1));
        height: calc(clamp(2rem, 5vw, 3.6rem) * var(--m-corner, 1));
        transition:
            width 0.35s ease,
            height 0.35s ease,
            top 0.35s ease,
            left 0.35s ease,
            right 0.35s ease,
            bottom 0.35s ease;
        border: 1px solid var(--line);
        filter: drop-shadow(0 0 3px color-mix(in srgb, var(--visor, #7ff6ff) 40%, transparent));
    }
    /* the outer corner is cut across, and the cut is drawn */
    .corner::before {
        content: '';
        position: absolute;
        width: calc(var(--cut) * 1.414);
        height: 1px;
        background: var(--line);
    }
    .tl {
        top: calc(0.35rem + var(--m-inset, 0rem));
        left: calc(0.35rem + var(--m-inset, 0rem));
        border-bottom: 0;
        border-right: 0;
        clip-path: polygon(var(--cut) 0, 100% 0, 100% 100%, 0 100%, 0 var(--cut));
        /* a shorter line inside it, and a notch part way along each arm */
        background:
            linear-gradient(var(--inner) 0 0) left 0.4rem top 0.4rem / 55% 1px no-repeat,
            linear-gradient(var(--inner) 0 0) left 0.4rem top 0.4rem / 1px 55% no-repeat;
    }
    .tl::before {
        left: -1px;
        top: calc(var(--cut) - 1px);
        transform-origin: 0 0;
        rotate: -45deg;
    }
    .bl {
        bottom: calc(var(--dock-height, 3.25rem) + 0.35rem + var(--m-inset, 0rem));
        left: calc(0.35rem + var(--m-inset, 0rem));
        border-top: 0;
        border-right: 0;
        clip-path: polygon(0 0, 100% 0, 100% 100%, var(--cut) 100%, 0 calc(100% - var(--cut)));
        background:
            linear-gradient(var(--inner) 0 0) left 0.4rem bottom 0.4rem / 55% 1px no-repeat,
            linear-gradient(var(--inner) 0 0) left 0.4rem bottom 0.4rem / 1px 55% no-repeat;
    }
    .bl::before {
        left: -1px;
        bottom: calc(var(--cut) - 1px);
        transform-origin: 0 100%;
        rotate: 45deg;
    }
    .br {
        bottom: calc(var(--dock-height, 3.25rem) + 0.35rem + var(--m-inset, 0rem));
        right: calc(0.35rem + var(--m-inset, 0rem));
        border-top: 0;
        border-left: 0;
        clip-path: polygon(0 0, 100% 0, 100% calc(100% - var(--cut)), calc(100% - var(--cut)) 100%, 0 100%);
        background:
            linear-gradient(var(--inner) 0 0) right 0.4rem bottom 0.4rem / 55% 1px no-repeat,
            linear-gradient(var(--inner) 0 0) right 0.4rem bottom 0.4rem / 1px 55% no-repeat;
    }
    .br::before {
        right: -1px;
        bottom: calc(var(--cut) - 1px);
        transform-origin: 100% 100%;
        rotate: -45deg;
    }
    .rail {
        position: absolute;
        top: 0.35rem;
        left: calc(50% + min(10rem, 17vw));
        right: 0.35rem;
        height: 1px;
        background: linear-gradient(90deg, color-mix(in srgb, var(--visor, #7ff6ff) 50%, transparent), color-mix(in srgb, var(--visor, #7ff6ff) 15%, transparent));
    }
    /* the menu: a tab cut into the top left corner, drawn as part of the frame, its lower right corner cut across like the rest */
    .menu {
        --cut: 0.7rem;
        position: absolute;
        top: 0.35rem;
        left: 0.35rem;
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.5rem 1.3rem 0.5rem 0.8rem;
        border: 1px solid color-mix(in srgb, var(--visor, #7ff6ff) 60%, transparent);
        border-top: 0;
        border-left: 0;
        background:
            repeating-linear-gradient(0deg, color-mix(in srgb, var(--visor, #7ff6ff) 8%, transparent) 0 1px, transparent 1px 3px),
            linear-gradient(135deg, rgb(4 12 16 / 0.85), rgb(4 12 16 / 0.45));
        color: var(--visor, #7ff6ff);
        font: inherit;
        font-size: 0.65rem;
        letter-spacing: 0.3em;
        text-shadow: 0 0 6px color-mix(in srgb, var(--visor, #7ff6ff) 60%, transparent);
        clip-path: polygon(0 0, 100% 0, 100% calc(100% - var(--cut)), calc(100% - var(--cut)) 100%, 0 100%);
        cursor: pointer;
        pointer-events: auto;
        transition:
            background 0.2s,
            color 0.2s;
    }
    .menu svg {
        width: 0.95rem;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.4;
        stroke-linecap: round;
    }
    .menu:hover,
    .menu:focus-visible,
    .menu.up {
        background: linear-gradient(135deg, color-mix(in srgb, var(--visor, #7ff6ff) 32%, transparent), rgb(4 12 16 / 0.6));
        color: #fff;
        outline: none;
    }
    .menu.up span {
        animation: blink 1s steps(1) infinite;
    }
    @keyframes blink {
        50% {
            opacity: 0.4;
        }
    }
    @media (max-width: 640px) {
        .tl,
        .rail {
            display: none;
        }
        /* just above the terminal, as the page's own button was */
        .menu {
            top: auto;
            bottom: calc(var(--dock-height, 4.5rem) + 0.5rem);
            left: 0.5rem;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .menu.up span {
            animation: none;
        }
    }
</style>
