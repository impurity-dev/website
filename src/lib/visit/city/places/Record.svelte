<script lang="ts">
    import { external } from '#lib/kit/link';
    import { linkParts } from '#lib/kit/shell';
    import { lookup } from '#lib/content/fs';

    type Props = {
        /** The file being read. */
        path: string;
        onclose: () => void;
        /** The colour of the place. */
        tone: string;
    };
    let { path, onclose, tone }: Props = $props();

    const file = $derived.by(() => {
        const node = lookup(path);
        return node?.kind === 'file' ? node : undefined;
    });
    /** `+ ` and `- ` lines read as a list. */
    const bullet = /^[+-] /;
</script>

{#if file}
    <section class="record" style:--tone={tone} aria-label="open record">
        <header>
            <span class="path">{path}</span>
            <button type="button" onclick={onclose} aria-label="close record">✕</button>
        </header>
        {#key path}
            <div class="body">
                {#each file.lines as line, i (i)}
                    <p class:item={bullet.test(line)} style:--i={i}>
                        {#each linkParts(line.replace(bullet, '')) as part, k (k)}{#if part.href}<a {...external(part.href)}>
                                    {part.text}
                                </a>{:else}{part.text}{/if}{/each}
                    </p>
                {/each}
            </div>
        {/key}
    </section>
{/if}

<style>
    .record {
        position: absolute;
        top: 9.2rem;
        right: 0.75rem;
        z-index: 6;
        display: flex;
        flex-direction: column;
        width: min(30rem, calc(100% - 1.5rem));
        /* clear of the terminal, opened or not */
        max-height: calc(100% - 9.2rem - 5.5rem);
        border: 1px solid var(--tone);
        background: rgb(7 7 9 / 0.93);
        color: #f0eef2;
        font-family: var(--font-mono);
        font-size: 0.84rem;
        line-height: 1.65;
        box-shadow: 0 0 30px color-mix(in srgb, var(--tone) 20%, transparent);
        animation: unfold 0.28s ease-out;
    }
    header {
        display: flex;
        justify-content: space-between;
        gap: 0.75rem;
        padding: 0.4rem 0.8rem;
        border-bottom: 1px solid color-mix(in srgb, var(--tone) 40%, transparent);
        color: var(--tone);
        font-size: 0.74rem;
        letter-spacing: 0.06em;
    }
    .path {
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
    }
    button {
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        cursor: pointer;
    }
    .body {
        overflow-y: auto;
        padding: 0.7rem 0.9rem 0.9rem;
    }
    p {
        margin: 0;
        min-height: 0.9em;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        /* lines come in one after another, as though being decrypted */
        animation: line 0.3s ease-out backwards;
        animation-delay: calc(var(--i) * 45ms);
    }
    .item {
        position: relative;
        padding-left: 1.3rem;
        margin-top: 0.35rem;
    }
    .item::before {
        content: '+';
        position: absolute;
        left: 0.15rem;
        color: var(--tone);
        font-weight: 700;
    }
    a {
        color: color-mix(in srgb, var(--tone) 70%, #fff);
        text-decoration: underline;
    }
    @keyframes unfold {
        from {
            opacity: 0;
            transform: translateX(14px);
        }
    }
    @keyframes line {
        from {
            opacity: 0;
            transform: translateX(-6px);
        }
    }
    @media (max-width: 640px) {
        .record {
            top: auto;
            /* above the corner buttons */
            bottom: 8.4rem;
            max-height: 40%;
            font-size: 0.76rem;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .record,
        p {
            animation: none;
        }
    }
</style>
