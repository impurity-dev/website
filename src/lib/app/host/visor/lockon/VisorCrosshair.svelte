<!-- What a scan's lock becomes once it has hold: a crosshair, turning, its ticks breathing (`VisorLockOn`, which has set `--lock` and `--tone`). -->
<span class="cross"><i class="h"></i><i class="v"></i><i class="hub"></i></span>

<style>
    /* with nothing found it stops and dims */
    :global(.null) .cross {
        animation: none;
        opacity: 0.25;
    }
    /* with nothing found it stops and dims */
    :global(.null) .cross {
        animation: none;
        opacity: 0.25;
    }
    /* the crosshair the lock becomes: it appears as the scan ends, then turns, its ticks breathing */
    .cross {
        inset: -22%;
        left: -22%;
        top: -22%;
        width: 144%;
        height: 144%;
        translate: 0 0;
        opacity: 0;
        animation:
            cross-in 0.3s ease-out var(--lock) forwards,
            turn 7s linear var(--lock) infinite;
    }
    .cross i {
        position: absolute;
        left: 50%;
        top: 50%;
        translate: -50% -50%;
    }
    .cross .h,
    .cross .v {
        background: var(--tone);
        box-shadow: 0 0 6px var(--tone);
        -webkit-mask-image: linear-gradient(90deg, #000 0 30%, transparent 30% 70%, #000 70%);
        mask-image: linear-gradient(90deg, #000 0 30%, transparent 30% 70%, #000 70%);
        animation: breathe 0.9s ease-in-out infinite alternate;
    }
    .cross .h {
        width: 100%;
        height: 2px;
    }
    .cross .v {
        width: 2px;
        height: 100%;
        -webkit-mask-image: linear-gradient(0deg, #000 0 30%, transparent 30% 70%, #000 70%);
        mask-image: linear-gradient(0deg, #000 0 30%, transparent 30% 70%, #000 70%);
    }
    .cross .hub {
        width: 0.9rem;
        height: 0.9rem;
        border: 1px solid var(--tone);
        border-radius: 50%;
    }
    @keyframes turn {
        to {
            rotate: 360deg;
        }
    }
    @keyframes cross-in {
        from {
            opacity: 0;
            scale: 1.5;
        }
        to {
            opacity: 1;
            scale: 1;
        }
    }
    @keyframes breathe {
        to {
            scale: 1.12;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .cross,
        .cross i {
            animation: none;
            opacity: 1;
        }
    }
</style>
