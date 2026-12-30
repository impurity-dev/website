<!--
  The menu: the volume, the way out to the plain résumé and, where it is offered, the admin map.
  Its colours are those of whatever holds it.
-->
<script lang="ts">
    import { resolve } from '$app/paths';
    import type { MenuProps } from './items';

    let { volume, muted, onvolume, onmap, onmessages }: MenuProps = $props();
    const level = $derived(muted ? 0 : Math.round(volume * 100));
</script>

<label>
    <span>sound {level ? `${level}%` : 'off'}</span>
    <input type="range" min="0" max="100" step="5" value={level} aria-label="volume" oninput={(event) => onvolume(event.currentTarget.valueAsNumber / 100)} />
</label>
<a href={resolve('/resume')}>View plain résumé ↗</a>
{#if onmap}
    <button type="button" aria-haspopup="dialog" onclick={onmap}>State map</button>
{/if}
{#if onmessages}
    <button type="button" aria-haspopup="dialog" onclick={onmessages}>Messages</button>
{/if}

<style>
    button,
    a,
    label {
        padding: 0.4rem 0.75rem;
        border: 1px solid rgb(255 255 255 / 0.22);
        background: rgb(6 4 10 / 0.78);
        color: inherit;
        font: inherit;
        text-align: left;
    }
    button,
    a {
        cursor: pointer;
    }
    button:hover,
    button:focus-visible,
    a:hover,
    a:focus-visible {
        border-color: #fff;
        color: #fff;
    }
    label {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
    }
    input {
        width: 100%;
        accent-color: #9fe8bd;
        cursor: pointer;
    }
</style>
