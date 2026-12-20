import { flushSync } from 'svelte';
import { writable } from 'svelte/store';
import { describe, expect, it, vi } from 'vitest';
import { press, screens } from '#lib/_test/mount';
import { SOUND } from '#lib/kit/audio';
import { REWARDS } from '#lib/kit/rewards';
import type { Snapshot } from '#lib/visit/blackout/blackout-game';
import { WAVES } from '#lib/visit/blackout/waves/waves';

const audio = { play: vi.fn() };
const view = (over: Partial<Snapshot> = {}): Snapshot => ({
    phase: 'door',
    wave: 0,
    darkness: 20,
    news: '',
    mistake: false,
    gauges: [{ label: 'latency', value: '900ms', tone: 'bad' }],
    nodes: [{ id: 'api', label: 'API', tone: 'good' }],
    choices: [
        { id: 'a', label: 'Restart', detail: 'turn it off and on', hinted: false },
        { id: 'b', label: 'Roll back', detail: undefined, hinted: true }
    ],
    held: [],
    losses: 0,
    canAsk: false,
    log: [],
    ...over
});
const store = writable(view());
vi.mock('#lib/core/lifecycle/scope-context', () => ({ getScope: () => ({ get: (token: unknown) => (token === SOUND ? audio : store) }) }));
const { default: Blackout } = await import('./Blackout.svelte');

const { show } = screens();
const set = (over: Partial<Snapshot>) => {
    store.set(view(over));
    flushSync();
};
const mountBlackout = (over: Partial<Snapshot> = {}) => {
    store.set(view(over));
    audio.play.mockClear();
    const commands = { dispatch: vi.fn() };
    const onleave = vi.fn();
    return { target: show(Blackout, { commands, onleave }), commands, onleave };
};
const ALL = REWARDS.map((r) => r.id);

describe('Blackout, the door', () => {
    it('says the platform is failing, and that a skipped trip here is bold, when nothing was brought', () => {
        const { target } = mountBlackout();

        expect(target.querySelector('h2')!.textContent).toContain('failing');
        expect(target.querySelector('.jibe')).not.toBeNull();
        expect(target.querySelectorAll('.jibes li')).toHaveLength(REWARDS.length);
        expect(target.textContent).toContain('take');
    });

    it('jibes only at what is missing, and lists what is carried', () => {
        const { target } = mountBlackout({ held: ALL.slice(0, 2) });

        expect(target.querySelectorAll('.jibes li')).toHaveLength(REWARDS.length - 2);
        expect(target.querySelector('.carrying')!.textContent).toContain(REWARDS[0].name);
        expect(target.querySelector('.jibe')).toBeNull();
    });

    it('congratulates the one who brought everything', () => {
        expect(mountBlackout({ held: ALL }).target.querySelector('.good')!.textContent).toContain('homework');
    });

    it('takes the incident when asked, and leaves when told to', () => {
        const { target, commands, onleave } = mountBlackout();
        press(target.querySelector('.go'));
        press(target.querySelector('.leave'));

        expect(commands.dispatch).toHaveBeenCalledWith('fight.proceed', {});
        expect(onleave).toHaveBeenCalledOnce();
    });
});

describe('Blackout, between the waves', () => {
    it('briefs the wave: its title and what is going wrong', () => {
        const { target, commands } = mountBlackout({ phase: 'briefing', wave: 1 });

        expect(target.querySelector('h2')!.textContent).toBe(WAVES[1].title);
        expect(target.textContent).toContain(WAVES[1].alarm);
        expect(target.querySelector('header')!.textContent).toContain(`wave 2 of ${WAVES.length}`);
        press(target.querySelector('.go'));
        expect(commands.dispatch).toHaveBeenCalledWith('fight.proceed', {});
    });

    it('says when the city went dark, and the crew steps in after two losses', () => {
        expect(mountBlackout({ phase: 'lost', losses: 1 }).target.textContent).toContain('different move');
        expect(mountBlackout({ phase: 'lost', losses: 2 }).target.textContent).toContain('crew is on the channel');
    });

    it('shows what was contained, its lesson and the related work, then on to the next wave', () => {
        const { target } = mountBlackout({ phase: 'cleared', wave: 0, news: 'Held.' });

        expect(target.textContent).toContain('contained');
        expect(target.querySelector('.lesson')!.textContent).toBe(WAVES[0].lesson);
        expect(target.querySelectorAll('li').length).toBeGreaterThan(0);
        expect(target.querySelector('.go')!.textContent).toContain('next wave');
    });

    it('offers the incident review after the last wave', () => {
        const last = WAVES.length - 1;

        expect(mountBlackout({ phase: 'cleared', wave: last }).target.querySelector('.go')!.textContent).toContain('incident review');
    });

    it('is the review at the end: the decisions, the costly ones, what was missed, how to reach the owner', () => {
        const log = [
            { wave: 'a', action: 'x', label: 'Restart', say: 'It came back.', mistake: false },
            { wave: 'a', action: 'y', label: 'Panic', say: 'It did not.', mistake: true }
        ];
        const { target } = mountBlackout({ phase: 'review', log, held: ALL.slice(0, 1) });

        expect(target.querySelector('.blackout')!.className).toContain('saved');
        expect(target.textContent).toContain('2 decisions, 1 of them costly');
        expect(target.querySelectorAll('details li')).toHaveLength(2);
        expect(target.querySelector('details li.bad')).not.toBeNull();
        expect(target.querySelector('.jibe')!.textContent).toContain('never visited');
        expect(target.querySelector('.contacts')).not.toBeNull();
    });

    it('calls a clean incident rare, and a bare one a root cause', () => {
        expect(mountBlackout({ phase: 'review', held: ALL }).target.textContent).toContain('A clean incident');
        expect(mountBlackout({ phase: 'review' }).target.textContent).toContain('nobody read the résumé');
    });
});

describe('Blackout, the fight', () => {
    it('shows the services, the news, and the darkness, with a button for each choice', () => {
        const { target, commands } = mountBlackout({ phase: 'fight', darkness: 42 });

        expect(target.querySelector('.services')).not.toBeNull();
        expect(target.querySelector('.news')!.textContent).toContain(WAVES[0].alarm);
        expect(target.querySelector('.darkness span')!.textContent).toBe('city dark 42%');
        expect(target.querySelectorAll('.actions button')).toHaveLength(2);
        press(target.querySelectorAll('.actions button')[0]);
        expect(commands.dispatch).toHaveBeenCalledWith('fight.choose', { id: 'a' });
    });

    it('marks the choice the crew points to', () => {
        const { target } = mountBlackout({ phase: 'fight' });

        expect(target.querySelectorAll('.actions button')[1].textContent).toContain('the crew says: this one');
    });

    it('reads the gauges only with the Lens, and says PROBABLY FINE without', () => {
        expect(mountBlackout({ phase: 'fight' }).target.querySelector('.fine')!.textContent).toContain('PROBABLY FINE');
        const { target } = mountBlackout({ phase: 'fight', held: ['lens'] });

        expect(target.querySelector('dl')!.textContent).toContain('latency');
        expect(target.querySelector('.fine')).toBeNull();
    });

    it('asks the Line for help when it can, and searches a forum without it', () => {
        const ask = mountBlackout({ phase: 'fight', canAsk: true });
        press(ask.target.querySelector('.help'));
        expect(ask.commands.dispatch).toHaveBeenCalledWith('fight.ask', {});
        const { target } = mountBlackout({ phase: 'fight' });
        press(target.querySelector('.help'));

        expect(target.textContent).toContain('nvm, fixed it');
    });

    it('offers no search to one who has the Line, or has lost twice', () => {
        expect(mountBlackout({ phase: 'fight', held: ['line'] }).target.querySelector('.help')).toBeNull();
        expect(mountBlackout({ phase: 'fight', losses: 2 }).target.querySelector('.help')).toBeNull();
    });

    it('shows a mistake in the news', () => {
        expect(mountBlackout({ phase: 'fight', mistake: true, news: 'Oops.' }).target.querySelector('.news')!.className).toContain('bad');
    });
});

describe('Blackout, what is heard', () => {
    it('plays a comm for news, a warning for a mistake, and a sound for each phase it moves to', () => {
        mountBlackout({ phase: 'door' });
        set({ phase: 'briefing', news: 'a' });
        expect(audio.play).toHaveBeenCalledWith('intercept');
        expect(audio.play).toHaveBeenCalledWith('comm');
        set({ phase: 'fight', news: 'b', mistake: true });
        expect(audio.play).toHaveBeenCalledWith('seen');
        set({ phase: 'lost' });
        expect(audio.play).toHaveBeenCalledWith('traced');
        set({ phase: 'cleared' });
        set({ phase: 'review' });

        expect(audio.play).toHaveBeenCalledWith('evaded');
    });
});
