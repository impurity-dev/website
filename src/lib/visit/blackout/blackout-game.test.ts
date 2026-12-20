import { describe, expect, it } from 'vitest';
import { RESUME } from '#lib/content/resume';
import { Blackout, MERCY_LOSSES } from './blackout-game';
import { evidenceFor, REWARDS } from '#lib/kit/rewards/rewards';
import { capacity, FLOOD, WAVES } from '#lib/visit/blackout/waves/waves';

const fighting = (wave = 0, held: Parameters<Blackout['enter']>[0] = []) => {
    const game = new Blackout({ waves: WAVES.slice(wave) });
    game.enter(held);
    game.proceed();
    game.proceed();
    return game;
};
const pass = (game: Blackout, seconds: number) => {
    for (let i = 0; i < seconds * 10; i++) game.tick(0.1);
};
/** Follow the hints as someone reading them would, a few seconds apart. */
const follow = (game: Blackout, pause = 4) => {
    for (let turn = 0; turn < 40 && game.snapshot().phase === 'fight'; turn++) {
        const hint = game.spec.hint((game as unknown as { state: unknown }).state);
        game.choose(hint);
        pass(game, pause);
    }
    return game.snapshot();
};
const play = (game: Blackout, ...actions: string[]) => actions.forEach((id) => expect(game.choose(id), id).toBe(true));

describe.each(WAVES.map((wave, i) => [wave.id, i] as const))('wave %s', (_, i) => {
    it('can be won by someone who thinks for a few seconds between moves', () => {
        for (const pause of [2, 6, 9]) {
            const end = follow(fighting(i), pause);
            expect(end.phase, `pause ${pause}`).toBe('cleared');
        }
    });

    it('is lost if left alone, but not in a rush', () => {
        const game = fighting(i);
        pass(game, 30);
        expect(game.snapshot().phase).toBe('fight');
        pass(game, 150);
        expect(game.snapshot().phase).toBe('lost');
    });

    it('always offers a way on, whatever has been done so far', () => {
        // every sequence of two choices, then the hints: no choice leads to a dead end
        const ids = WAVES[i].actions.map((a) => a.id);
        for (const first of ids) {
            for (const second of ids) {
                const game = fighting(i);
                game.choose(first);
                game.choose(second);
                const end = follow(game, 1);
                // a run of mistakes may lose the wave, but never strands it
                expect(['cleared', 'lost'], `${first}, ${second}`).toContain(end.phase);
            }
        }
    });

    it('only hints at things that can be done', () => {
        const game = fighting(i);
        for (let turn = 0; turn < 20 && game.snapshot().phase === 'fight'; turn++) {
            const hint = game.spec.hint((game as unknown as { state: unknown }).state);
            if (hint !== 'wait') expect(game.snapshot().choices.map((c) => c.id)).toContain(hint);
            game.choose(hint);
            pass(game, 3);
        }
        expect(game.snapshot().phase).toBe('cleared');
    });
});

describe('the lessons the waves teach', () => {
    it('restarting everything starts a retry storm', () => {
        const game = fighting(0);
        play(game, 'restart-all');
        expect(game.snapshot().darkness).toBeGreaterThanOrEqual(18);
        expect(game.snapshot().gauges.find((g) => g.label === 'retry flood')!.value).toBe('SURGING');
    });

    it('a rollback does not hold while callers keep retrying', () => {
        const game = fighting(0);
        play(game, 'trace', 'rollback');
        pass(game, 25);
        expect(game.snapshot().phase).toBe('fight');
        play(game, 'breaker');
        pass(game, 10);
        expect(game.snapshot().phase).toBe('cleared');
    });

    it('consumers beyond the partition count do nothing', () => {
        expect(capacity({ consumers: FLOOD.partitions + 4 })).toBe(capacity({ consumers: FLOOD.partitions }));
    });

    it('needs both more consumers and less traffic to beat the flood', () => {
        const scaled = fighting(1);
        play(scaled, 'scale', 'scale', 'scale', 'scale');
        pass(scaled, 20);
        expect(scaled.snapshot().phase).toBe('fight');
        const shed = fighting(1);
        play(shed, 'shed-analytics');
        pass(shed, 20);
        expect(shed.snapshot().phase).toBe('fight');
    });

    it('does not count an emptied or refused queue as a win', () => {
        const game = fighting(1);
        play(game, 'purge');
        expect(game.snapshot().phase).toBe('fight');
        const refused = fighting(1);
        play(refused, 'refuse', 'shed-analytics', 'scale', 'scale');
        pass(refused, 12);
        expect(refused.snapshot().phase).toBe('fight');
    });

    it('merging without a rule corrupts records until they are rebuilt from the log', () => {
        const game = fighting(2);
        play(game, 'independent');
        pass(game, 5);
        play(game, 'reconnect', 'verify');
        expect(game.snapshot().phase).toBe('fight');
        play(game, 'order', 'rebuild', 'verify');
        expect(game.snapshot().phase).toBe('cleared');
    });

    it('never calls newest-wins safe: it says that a change is dropped', () => {
        const game = fighting(2);
        play(game, 'order');
        expect(game.snapshot().news).toContain('dropped');
        expect(game.spec.lesson).toContain('drops one of two simultaneous changes');
        const words = [game.spec.lesson, ...game.spec.actions.map((a) => `${a.label} ${a.detail}`)];
        expect(words.join(' ')).not.toMatch(/safe merge|lose nothing/i);
    });

    it('replaying before the fix parks the messages again, and deleted ones must come back', () => {
        const game = fighting(3);
        play(game, 'aside', 'replay');
        expect(game.snapshot().gauges.find((g) => g.label === 'parked')!.value).not.toBe('0');
        const deleted = fighting(3);
        play(deleted, 'delete', 'fix');
        pass(deleted, 8);
        expect(deleted.snapshot().phase).toBe('fight');
        play(deleted, 'recover');
        pass(deleted, 8);
        expect(deleted.snapshot().phase).toBe('cleared');
    });
});

describe('the fight as a whole', () => {
    it('runs from the door through every wave to the review', () => {
        const game = new Blackout();
        game.enter([]);
        expect(game.snapshot().phase).toBe('door');
        game.proceed();
        for (let i = 0; i < WAVES.length; i++) {
            expect(game.snapshot()).toMatchObject({ phase: 'briefing', wave: i });
            game.proceed();
            expect(follow(game).phase).toBe('cleared');
            game.proceed();
        }
        expect(game.snapshot().phase).toBe('review');
        expect(game.snapshot().log.length).toBeGreaterThan(WAVES.length);
    });

    it('restarts only the lost wave, then points the way and slows down', () => {
        const game = fighting(0);
        for (let loss = 1; loss <= MERCY_LOSSES; loss++) {
            expect(game.snapshot().choices.some((c) => c.hinted)).toBe(false);
            pass(game, 200);
            expect(game.snapshot()).toMatchObject({ phase: 'lost', losses: loss });
            game.proceed();
            expect(game.snapshot()).toMatchObject({ phase: 'briefing', wave: 0, darkness: 0 });
            game.proceed();
        }
        expect(game.snapshot().choices.find((c) => c.hinted)?.id).toBe('trace');
    });

    it('gives hints on request only to someone holding the Line', () => {
        const without = fighting(0);
        without.ask();
        expect(without.snapshot().choices.some((c) => c.hinted)).toBe(false);
        const with_ = fighting(0, ['line']);
        with_.ask();
        expect(with_.snapshot().choices.find((c) => c.hinted)?.id).toBe('trace');
    });

    it('hides what the actions do from someone without the Kit, but not the actions', () => {
        const bare = fighting(0).snapshot().choices;
        const kitted = fighting(0, ['kit']).snapshot().choices;
        expect(bare.map((c) => c.label)).toEqual(kitted.map((c) => c.label));
        expect(bare.every((c) => !c.detail)).toBe(true);
        expect(kitted.every((c) => c.detail)).toBe(true);
    });

    it('does nothing once closed, and cannot be lost in one long frame', () => {
        const game = fighting(0);
        game.tick(1000);
        expect(game.snapshot().darkness).toBeLessThan(2);
        game.close();
        expect(game.choose('trace')).toBe(false);
        expect(game.open).toBe(false);
    });
});

describe('rewards', () => {
    it('each show real résumé lines, one per district', () => {
        expect(new Set(REWARDS.map((r) => r.realm)).size).toBe(REWARDS.length);
        for (const reward of REWARDS) expect(evidenceFor(reward, RESUME).length, reward.id).toBeGreaterThan(0);
    });
});
