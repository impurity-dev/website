<script lang="ts">
    import type { GpuStatus } from '#lib/app/screens/chooser/gpu/gpu';

    /** What the machine can draw; none while it is still being checked. */
    let { gpu }: { gpu: GpuStatus | undefined } = $props();
</script>

<span class="warnings">
    <span class="status warn"><b><i aria-hidden="true"></i>Flashing</b>Lights and glitches.</span>
    <span class="status warn"><b><i aria-hidden="true"></i>Sound</b>On once you connect.</span>
    <span class="status {gpu?.level}">
        <b><i aria-hidden="true"></i>GPU</b>{gpu?.text ?? 'Checking…'}
    </span>
    <!-- decided by CSS, so it is right from the first paint -->
    <span class="status screen">
        <b><i aria-hidden="true"></i>Screen</b>
        <span class="roomy">Good fit.</span>
        <span class="cramped">Best on a computer.</span>
    </span>
</span>

<style>
    .warnings {
        align-self: stretch;
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
        padding-top: 0.75rem;
        border-top: 1px solid rgb(var(--ripple) / 0.25);
        font-size: 0.75rem;
        line-height: 1.45;
    }
    .warnings > span {
        display: grid;
        grid-template-columns: 6rem 1fr;
    }
    .warnings b {
        letter-spacing: 0.08em;
        text-transform: uppercase;
    }
    .status {
        --status: #8b8f94;
        color: var(--status);
    }
    .status.ok,
    .screen {
        --status: #4ade80;
    }
    .status.warn {
        --status: #ffc23a;
    }
    .status.bad {
        --status: #ff5b66;
    }
    .status i {
        display: inline-block;
        width: 0.5rem;
        height: 0.5rem;
        margin-right: 0.4rem;
        border-radius: 50%;
        background: var(--status);
        box-shadow: 0 0 8px var(--status);
    }
    .cramped {
        display: none;
    }
    @media (pointer: coarse), (max-width: 760px) {
        .screen {
            --status: #ffc23a;
        }
        .roomy {
            display: none;
        }
        .cramped {
            display: inline;
        }
    }
</style>
