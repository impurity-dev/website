<!-- Closing in on a thing as the typing grows sure of it. -->
<script lang="ts">
    import type { Visor } from '#lib/app/host/host';

    let { lock }: { lock: NonNullable<Visor['lock']> } = $props();
</script>

<div class="lock" style:left="{lock.x}%" style:top="{lock.y}%" style:--sure={lock.strength}>
    <span class="box"></span>
    <span class="name">{lock.label}</span>
</div>

<style>
    /* closing in on a thing as the typing grows sure of it */
    .lock {
        position: absolute;
        transform: translate(-50%, -50%);
        opacity: calc(0.25 + var(--sure) * 0.75);
    }
    .box {
        display: block;
        width: calc(6.5rem - var(--sure) * 3.5rem);
        height: calc(6.5rem - var(--sure) * 3.5rem);
        border: 1px solid #7ff6ff;
        clip-path: polygon(
            0 0,
            28% 0,
            28% 2px,
            2px 2px,
            2px 28%,
            0 28%,
            0 72%,
            2px 72%,
            2px calc(100% - 2px),
            28% calc(100% - 2px),
            28% 100%,
            72% 100%,
            72% calc(100% - 2px),
            calc(100% - 2px) calc(100% - 2px),
            calc(100% - 2px) 72%,
            100% 72%,
            100% 28%,
            calc(100% - 2px) 28%,
            calc(100% - 2px) 2px,
            72% 2px,
            72% 0,
            100% 0,
            100% 100%,
            0 100%
        );
        border-width: 2px;
        box-shadow: 0 0 14px rgb(127 246 255 / calc(var(--sure) * 0.6));
    }
    .name {
        position: absolute;
        top: 100%;
        left: 50%;
        transform: translate(-50%, 0.25rem);
        white-space: nowrap;
        padding: 0.05rem 0.4rem;
        background: rgb(4 10 12 / 0.8);
        font-size: 0.7rem;
        letter-spacing: 0.15em;
    }
</style>
