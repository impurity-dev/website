<script lang="ts">
    import { SOUND } from '#lib/kit/audio';
    import { RESUME } from '#lib/content/resume';
    import { BLACKOUT } from '#lib/visit/blackout/blackout-game';
    import type { Sends } from '#lib/core/messaging/channels';
    import type { FightCommands, FightReplies } from '#lib/visit/blackout/messages';
    import City from './City.svelte';
    import Services from './Services.svelte';
    import { evidenceFor, REWARDS } from '#lib/kit/rewards';
    import { WAVES } from '#lib/visit/blackout/waves/waves';
    import { getScope } from '#lib/core/lifecycle/scope-context';

    const scope = getScope();
    const audio = scope.get(SOUND);
    const blackout = scope.get(BLACKOUT);

    let {
        onleave,
        commands
    }: {
        /** Walk away from the fight. */
        onleave: () => void;
        /** For making the moves. */
        commands: Sends<FightCommands, FightReplies>;
    } = $props();
    const proceed = () => commands.dispatch('fight.proceed', {});

    // what happens is heard as well as read
    let phase = '';
    let news = '';
    $effect(() => {
        const next = $blackout;
        if (next.news !== news) {
            news = next.news;
            if (news) audio.play(next.mistake ? 'seen' : 'comm');
        }
        if (next.phase !== phase) {
            phase = next.phase;
            if (phase === 'briefing') audio.play('intercept');
            if (phase === 'lost') audio.play('traced');
            if (phase === 'cleared' || phase === 'review') audio.play('evaded');
        }
    });

    const wave = $derived(WAVES[$blackout.wave]);
    const missing = $derived(REWARDS.filter((r) => !$blackout.held.includes(r.id)));
    const held = $derived(REWARDS.filter((r) => $blackout.held.includes(r.id)));
    const mistakes = $derived($blackout.log.filter((e) => e.mistake).length);
    const related = $derived(REWARDS.find((r) => r.id === wave.relates)!);
    const has = (id: string) => $blackout.held.includes(id as never);
    /** The forum has been consulted, for those without the Line. */
    let forum = $state(false);
    $effect(() => {
        void $blackout.wave;
        forum = false;
    });

    /** How dark the city is drawn: whole once saved. */
    const darkness = $derived($blackout.phase === 'review' || $blackout.phase === 'cleared' ? 0 : $blackout.phase === 'door' ? 35 : $blackout.darkness);
</script>

<section class="blackout" class:saved={$blackout.phase === 'review'} aria-label="the blackout">
    <City {darkness} shake={$blackout.mistake ? $blackout.log.length : 0} />

    <header>
        <span class="name">THE BLACKOUT</span>
        {#if $blackout.phase !== 'door' && $blackout.phase !== 'review'}
            <span>wave {$blackout.wave + 1} of {WAVES.length}: <b>{wave.title}</b></span>
        {/if}
        <button type="button" class="leave" onclick={onleave}>leave ✕</button>
    </header>

    <div class="stage">
        {#if $blackout.phase === 'door'}
            <div class="panel">
                <h2>The platform that keeps this city alive is failing.</h2>
                <p>You are running the incident. Nothing here is typed: choose what to do, and watch what it does. The city and its platform are invented.</p>
                {#if missing.length === REWARDS.length}
                    <p class="jibe">You skipped straight to the production outage. Bold. We have all worked with someone like you.</p>
                {/if}
                {#if missing.length}
                    <ul class="jibes">
                        {#each missing as reward (reward.id)}
                            <li>{reward.jibe}</li>
                        {/each}
                    </ul>
                    <p class="small">It can still be won. 'cd' into a section, then 'take', fetches what is missing.</p>
                {:else}
                    <p class="good">You brought everything. Someone did their homework.</p>
                {/if}
                <button type="button" class="go" onclick={proceed}>take the incident ▸</button>
            </div>
        {:else if $blackout.phase === 'briefing'}
            <div class="panel">
                <span class="kicker">WAVE {$blackout.wave + 1}</span>
                <h2>{wave.title}</h2>
                <p>{wave.alarm}</p>
                <p class="small">There is no countdown, but the city goes on darkening while you think. Lose it and only this wave starts again.</p>
                <button type="button" class="go" onclick={proceed}>start ▸</button>
            </div>
        {:else if $blackout.phase === 'lost'}
            <div class="panel">
                <h2 class="bad">The city went dark.</h2>
                <p>
                    {$blackout.losses >= 2
                        ? 'The crew is on the channel now: the next move will be marked, and the dark will spread more slowly.'
                        : 'Wind it back and try a different move.'}
                </p>
                <button type="button" class="go" onclick={proceed}>retry this wave ▸</button>
            </div>
        {:else if $blackout.phase === 'cleared'}
            <div class="panel">
                <h2 class="good">{wave.title} contained.</h2>
                <p>{$blackout.news}</p>
                <p class="lesson">{wave.lesson}</p>
                <h3>Related work on the résumé</h3>
                <ul>
                    {#each evidenceFor(related) as line (line)}
                        <li>{line}</li>
                    {/each}
                </ul>
                <button type="button" class="go" onclick={proceed}>
                    {$blackout.wave === WAVES.length - 1 ? 'see the incident review' : 'next wave'} ▸
                </button>
            </div>
        {:else if $blackout.phase === 'review'}
            <div class="panel wide">
                <span class="kicker">INCIDENT REVIEW</span>
                <h2 class="good">The lights are back on.</h2>
                <p>
                    {$blackout.log.length} decisions, {mistakes} of them costly.
                    {mistakes ? 'Real incidents have wrong turns too: what matters is recovering.' : 'A clean incident. Those are rare.'}
                </p>
                {#if missing.length}
                    <p class="jibe">
                        Contributing factor: {missing.length} of {REWARDS.length} districts were never visited.
                        {missing.length === REWARDS.length ? 'Root cause of a difficult afternoon: nobody read the résumé.' : ''}
                    </p>
                {/if}
                <details>
                    <summary>what you did</summary>
                    <ol>
                        {#each $blackout.log as entry, i (i)}
                            <li class:bad={entry.mistake}><b>{entry.label}.</b> {entry.say}</li>
                        {/each}
                    </ol>
                </details>
                <h3>The experience behind the person you would want in this room</h3>
                <ul>
                    {#each RESUME.distributed as claim (claim.title)}
                        <li><b>{claim.title}</b> ({claim.org}): {claim.detail}</li>
                    {/each}
                </ul>
                <p class="offer">{RESUME.profile.name}, {RESUME.profile.focus}.</p>
                <div class="contacts">
                    {#each RESUME.contact as contact (contact.label)}
                        {#if contact.href}
                            <a class="go" href={contact.href} target="_blank" rel="noopener noreferrer external">
                                open a channel: {contact.label} ↗
                            </a>
                        {:else}
                            <span>{contact.label}: {contact.value}</span>
                        {/if}
                    {/each}
                </div>
            </div>
        {:else}
            <div class="fight">
                <div class="dash">
                    {#if has('lens')}
                        <dl>
                            {#each $blackout.gauges as gauge (gauge.label)}
                                <div class={gauge.tone}>
                                    <dt>{gauge.label}</dt>
                                    <dd>{gauge.value}</dd>
                                </div>
                            {/each}
                        </dl>
                    {:else}
                        <div class="fine"><i></i> PROBABLY FINE</div>
                    {/if}
                    <Services nodes={$blackout.nodes} wired={has('map')} prioritised={has('objective')} watched={has('lens')} />
                </div>
                <p class="news" class:bad={$blackout.mistake} role="status">
                    {$blackout.news || wave.alarm}
                </p>
                <div class="actions">
                    {#each $blackout.choices as choice (choice.id)}
                        <button type="button" class:hinted={choice.hinted} onclick={() => commands.dispatch('fight.choose', { id: choice.id })}>
                            <b>{choice.label}</b>
                            {#if choice.detail}<span>{choice.detail}</span>{/if}
                            {#if choice.hinted}<em>the crew says: this one</em>{/if}
                        </button>
                    {/each}
                </div>
                {#if $blackout.canAsk}
                    <button type="button" class="help" onclick={() => commands.dispatch('fight.ask', {})}> use the Line: ask for help </button>
                {:else if !has('line') && $blackout.losses < 2}
                    <button type="button" class="help" onclick={() => (forum = true)}> search for help </button>
                    {#if forum}
                        <p class="small">Top result, 2011: "same problem here". Last reply: "nvm, fixed it".</p>
                    {/if}
                {/if}
            </div>
        {/if}
    </div>

    {#if $blackout.phase === 'fight'}
        <div class="darkness" aria-label="share of the city gone dark">
            <span>city dark {Math.round($blackout.darkness)}%</span>
            <div><i style:width="{$blackout.darkness}%"></i></div>
        </div>
    {/if}
    {#if held.length && $blackout.phase === 'door'}
        <p class="carrying">carrying: {held.map((r) => r.name).join(' · ')}</p>
    {/if}
</section>

<style>
    /* below the terminal, which stays usable; the prompt's room is left clear */
    .blackout {
        position: absolute;
        inset: 0;
        z-index: 9;
        display: flex;
        flex-direction: column;
        padding: 3.4rem 0.75rem 6rem;
        background: #05030a;
        color: #ece6ee;
        font-family: var(--font-mono);
        font-size: 0.84rem;
        line-height: 1.6;
    }
    header,
    .stage,
    .darkness,
    .carrying {
        position: relative;
        width: min(60rem, 100%);
        margin: 0 auto;
    }
    header {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 0.25rem 1.25rem;
    }
    .name {
        color: #ff4552;
        font-weight: 700;
        letter-spacing: 0.35em;
    }
    .leave {
        margin-left: auto;
    }
    .stage {
        flex: 1;
        min-height: 0;
        overflow: auto;
        display: flex;
        flex-direction: column;
    }
    button,
    a.go {
        border: 1px solid rgb(255 255 255 / 0.28);
        background: rgb(10 6 14 / 0.9);
        color: inherit;
        font: inherit;
        padding: 0.35rem 0.75rem;
        cursor: pointer;
    }
    button:hover,
    button:focus-visible,
    a.go:hover {
        border-color: #fff;
    }
    .panel {
        margin: auto;
        width: min(40rem, 100%);
        padding: 1.25rem 1.5rem;
        border: 1px solid rgb(255 69 82 / 0.6);
        background: rgb(8 5 12 / 0.93);
    }
    .panel.wide {
        width: min(52rem, 100%);
    }
    .panel > p,
    .panel ul,
    .panel ol {
        margin: 0.5rem 0;
    }
    .panel ul,
    .panel ol {
        padding-left: 1.2rem;
        list-style: square;
    }
    h2 {
        font-size: 1.25rem;
        letter-spacing: 0.08em;
    }
    h3 {
        margin-top: 0.9rem;
        color: #a596ad;
    }
    .kicker {
        font-size: 0.7rem;
        letter-spacing: 0.4em;
        color: #ff7a83;
    }
    .go {
        display: inline-block;
        margin-top: 0.75rem;
        border-color: #ff4552;
        letter-spacing: 0.1em;
    }
    .jibe,
    .jibes {
        color: #ffb454;
    }
    .lesson {
        border-left: 3px solid #4af2a1;
        padding-left: 0.75rem;
    }
    .offer {
        font-size: 1rem;
        font-weight: 700;
    }
    .contacts {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
    }
    .good {
        color: #4af2a1;
    }
    .bad {
        color: #ff6b73;
    }
    .small,
    .carrying {
        font-size: 0.74rem;
        color: #a596ad;
    }
    .fight {
        margin-top: auto;
        display: flex;
        flex-direction: column;
        gap: 0.6rem;
    }
    .dash {
        border: 1px solid rgb(255 255 255 / 0.14);
        background: rgb(8 5 12 / 0.9);
        padding: 0.6rem;
    }
    dl {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr));
        gap: 0.5rem;
    }
    dt {
        font-size: 0.68rem;
        color: #a596ad;
    }
    dd {
        font-size: 1.2rem;
        font-weight: 700;
    }
    dl .good dd {
        color: #4af2a1;
    }
    dl .warn dd {
        color: #ffb454;
    }
    dl .bad dd {
        color: #ff6b73;
    }
    .fine {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        color: #4af2a1;
    }
    .fine i {
        width: 0.8rem;
        height: 0.8rem;
        border-radius: 50%;
        background: #4af2a1;
        box-shadow: 0 0 10px #4af2a1;
    }
    .news {
        min-height: 3.2em;
        padding: 0.4rem 0.75rem;
        border-left: 3px solid #8be0ff;
        background: rgb(8 5 12 / 0.93);
    }
    .news.bad {
        border-color: #ff4552;
    }
    .actions {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
        gap: 0.5rem;
    }
    .actions button {
        display: flex;
        flex-direction: column;
        text-align: left;
        padding: 0.55rem 0.75rem;
    }
    .actions span {
        font-size: 0.72rem;
        color: #a596ad;
    }
    .actions .hinted {
        border-color: #4af2a1;
        box-shadow: 0 0 12px rgb(74 242 161 / 0.5);
    }
    .actions em {
        font-size: 0.7rem;
        color: #4af2a1;
    }
    .help {
        align-self: flex-start;
        font-size: 0.72rem;
    }
    .darkness {
        margin-top: 0.5rem;
        font-size: 0.72rem;
        color: #ff7a83;
    }
    .darkness div {
        height: 0.5rem;
        border: 1px solid rgb(255 69 82 / 0.6);
    }
    .darkness i {
        display: block;
        height: 100%;
        background: #ff4552;
    }
    /* a phone must fit every choice at once: nothing to act on may be out of sight */
    @media (max-width: 640px) {
        .blackout {
            font-size: 0.7rem;
            line-height: 1.4;
            padding: 0.5rem 0.5rem 5.5rem;
        }
        .fight {
            gap: 0.35rem;
        }
        .dash {
            padding: 0.4rem;
        }
        .actions {
            grid-template-columns: 1fr 1fr;
            gap: 0.35rem;
        }
        .actions button {
            padding: 0.35rem 0.45rem;
        }
        .actions span {
            font-size: 0.62rem;
        }
        dl {
            grid-template-columns: repeat(3, 1fr);
            gap: 0.25rem;
        }
        dt {
            font-size: 0.58rem;
        }
        dd {
            font-size: 0.85rem;
        }
        .news {
            padding: 0.3rem 0.5rem;
        }
        .help {
            padding: 0.2rem 0.5rem;
        }
    }
</style>
