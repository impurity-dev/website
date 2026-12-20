<!-- The live diagram, and the inspector beside it: choose a machine, see its state, inject a fault. -->
<script lang="ts">
    import { MACHINES } from '#lib/sims/topology';
    import type { PipelineState } from './pipeline-state';
    import type { LabSession } from '#lib/resume/viz/platform/platform-session';

    let {
        canvas = $bindable(),
        selected = $bindable(),
        view,
        session,
        act,
        pick
    }: {
        /** The element the diagram is drawn on. */
        canvas: HTMLCanvasElement;
        /** The machine selected. */
        selected: string | undefined;
        view: PipelineState;
        session: LabSession;
        /** Make a change to the city, and tell the view. */
        act: (change: () => void) => void;
        /** A click on the diagram: the machine under it. */
        pick: (event: MouseEvent) => void;
    } = $props();
    const MACHINE_KINDS = ['ledger', 'log', 'consumers', 'graph', 'search', 'batch', 'relay', 'mirror'];
    const chips = MACHINES.filter((m) => MACHINE_KINDS.includes(m.service));
    const pumps = $derived(selected && view.status ? MACHINES.find((m) => m.id === selected)?.service === 'consumers' : false);
</script>

<div class="stage">
    <!-- the same actions are on the terminal below: kill, restart, partition, slow -->
    <canvas
        bind:this={canvas}
        onclick={pick}
        aria-label="Live diagram: a three shard ledger, a three machine event log, consumers, graph and search stores, and a copy across the bridge in the west region"
    ></canvas>

    <div class="inspector">
        <div class="chips" role="group" aria-label="choose a machine">
            {#each chips as machine (machine.id)}
                <button type="button" aria-pressed={selected === machine.id} onclick={() => (selected = machine.id)}>
                    {machine.id}
                </button>
            {/each}
        </div>
        {#if selected && view.status}
            <h4>{selected}</h4>
            <dl>
                {#each view.facts as [name, value] (name)}
                    <dt>{name}</dt>
                    <dd>{value}</dd>
                {/each}
            </dl>
            <div class="faults">
                {#if view.status.up}
                    <button type="button" class="danger" onclick={() => act(() => session.city.world.kill(selected!))}> crash </button>
                {:else}
                    <button type="button" onclick={() => act(() => session.city.world.restart(selected!))}> restart </button>
                {/if}
                {#if pumps && view.status.up}
                    <button
                        type="button"
                        onclick={() =>
                            act(() => {
                                session.city.world.kill(selected!);
                                session.city.world.restart(selected!);
                            })}
                    >
                        bounce
                    </button>
                {/if}
                <button type="button" aria-pressed={view.status.slow} onclick={() => act(() => session.city.world.slow(selected!, !view.status!.slow))}> slow </button>
            </div>
        {:else}
            <p class="hint">
                Select a machine to see its state and inject a fault. Each shard of the ledger is three machines, one in each zone (a, b, c) of the east region; a ★ marks a leader.
            </p>
        {/if}
    </div>
</div>

<style>
    :global(.pipeline) canvas {
        height: 38rem;
    }
</style>
