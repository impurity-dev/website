<script lang="ts">
    import { BUTLER } from '#lib/kit/butler';
    import { ButlerIcon } from '#lib/kit/butler/ui';
</script>

<div class="chin" aria-hidden="true">
    <span class="badge">
        <ButlerIcon size="1.3em" />
        {BUTLER.name} <i>{BUTLER.version}</i>
    </span>
    <span class="knobs"><i></i><i></i></span>
    <span class="led"></span>
</div>

<style>
    .chin {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        height: clamp(26px, 5vw, 44px);
        padding: 0 clamp(14px, 3.8vw, 44px);
        border-radius: 0 0 10px 10px;
        background: linear-gradient(180deg, #24211d, #171512);
        font-size: 0.62rem;
        letter-spacing: 0.3em;
        color: #77706a;
    }
    .badge i {
        font-style: normal;
        color: #5a544e;
    }
    .knobs {
        margin-left: auto;
        display: flex;
        gap: 0.5rem;
    }
    .knobs i {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: radial-gradient(circle at 35% 30%, #4a4540, #141210);
    }
    .led {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        /* off (a dead lens) until the tube is: it comes on with it */
        background: #1d2a24;
        animation: led-on 0.5s ease-out var(--dark-power) both;
    }
    @keyframes led-on {
        0% {
            background: #1d2a24;
            box-shadow: none;
        }
        12% {
            background: #b8ffd9;
            box-shadow: 0 0 14px #4af2a1;
        }
        100% {
            background: #4af2a1;
            box-shadow: 0 0 8px #4af2a1;
        }
    }
    .badge {
        display: inline-flex;
        align-items: center;
        gap: 0.5em;
        --butler: #8a8178;
    }
    @media (max-width: 640px) {
        .knobs {
            display: none;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .led {
            animation: none;
        }
    }
</style>
