import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '#lib/core/messaging/bus';
import { CommandBus } from '#lib/core/messaging/command-bus';
import { Live } from '#lib/sims/system';
import { createAvatar } from '#lib/visit/city/metropolis/life/avatar';
import type { CityCommands, CityEvents, CityReplies } from './messages';
import { serveCity } from './serve';

type Journey = NonNullable<Parameters<typeof serveCity>[4]>;

const setup = (journey?: Partial<Journey>) => {
    const commands = new CommandBus<CityCommands, CityReplies>();
    const events = new EventBus<CityEvents>();
    const heard: [string, unknown][] = [];
    for (const name of ['city.viewed', 'city.signalled', 'city.step', 'city.waypoint', 'city.stood'] as const) events.on(name, (p) => void heard.push([name, p]));
    const engine = new Live({ seed: 1 });
    const body = createAvatar();
    const full = journey && ({ gate: () => undefined, departed: vi.fn(), arrived: vi.fn(), next: () => undefined, ...journey } as Journey);
    const stop = serveCity(commands, events.as('test'), engine, body, full);
    /** The answer to a command that has one (it always does here). */
    const ask = <K extends keyof CityReplies>(name: K, payload: CityCommands[K]) => commands.ask(name, payload as never) as CityReplies[K];
    const walk = (seconds: number) => {
        for (let t = 0; t < seconds; t += 1 / 30) body.step(1 / 30);
    };
    return { ask, commands, events, heard, engine, body, stop, walk, journey: full };
};

describe('serveCity, going about', () => {
    it('sets off for a place by name, saying about how long, and announces where it looks', () => {
        const { ask, heard, body } = setup();
        const said = ask('city.go', { ward: 'edge' });

        expect(said.moved).toBe(true);
        expect(said.said).toMatch(/^you set off for .* \(about \d+ s\)\.$/);
        expect(body.state).toBe('walking');
        expect(heard).toContainEqual(['city.viewed', { ward: 'edge', looking: false }]);
    });

    it('says which place is wrong when there is none, and that the west is only looked at', () => {
        const { ask } = setup();

        expect(ask('city.go', { ward: 'nowhere' })).toEqual({ moved: false, said: "go: no place called 'nowhere'" });
        expect(ask('city.go', { ward: 'west-bank' }).said).toContain('across the water');
    });

    it('is refused where the journey shuts the way, and the journey is not told it set off', () => {
        const { ask, body, journey } = setup({ gate: () => 'the way is shut.' });
        const reply = ask('city.go', { ward: 'edge' });

        expect(reply).toMatchObject({ moved: false, said: 'the way is shut.', refused: true });
        expect(body.state).toBe('idle');
        expect(journey!.departed).not.toHaveBeenCalled();
    });

    it('tells the journey when it sets off and when it gets there, and each waypoint and step on the way', () => {
        const { ask, walk, journey, heard } = setup({});
        ask('city.go', { ward: 'edge' });
        walk(200);

        expect(journey!.departed).toHaveBeenCalledWith('plaza:harbour');
        expect(journey!.arrived).toHaveBeenCalledWith('plaza:edge');
        expect(heard.some(([n, p]) => n === 'city.stood' && (p as { node: string }).node === 'plaza:edge')).toBe(true);
        expect(heard.some(([n]) => n === 'city.waypoint')).toBe(true);
        expect(heard.some(([n]) => n === 'city.step')).toBe(true);
    });

    it('stops where it stands, or says there is nowhere it is going', () => {
        const { ask, walk } = setup();
        expect(ask('city.stop', {}).said).toBe('you are not going anywhere.');
        ask('city.go', { ward: 'edge' });
        walk(2);

        expect(ask('city.stop', {}).said).toBe('you stop. type go to go on, or somewhere else.');
    });

    it('walks or runs, with or without somewhere to go', () => {
        const { ask, body } = setup();

        expect(ask('city.pace', { run: true })).toEqual({ ok: true, said: 'you break into a run.' });
        expect(body.running).toBe(true);
        expect(ask('city.pace', { run: false })).toEqual({ ok: true, said: 'you walk.' });
        expect(ask('city.pace', { run: true, to: 'edge' }).ok).toBe(true);
        expect(ask('city.pace', { run: true, to: 'nowhere' })).toEqual({ ok: false, said: "run: no place called 'nowhere'" });
    });

    it('holds the visitor still on request, and puts them back at the last safe place on a knockback', () => {
        const { ask, commands, body, journey } = setup({});
        ask('city.go', { ward: 'edge' });
        commands.dispatch('city.hold', { on: true });
        const here = [...body.at];
        for (let i = 0; i < 60; i++) body.step(1 / 30);
        expect(body.at).toEqual(here);
        const back = ask('city.knockback', {});

        expect(back.to).toBeTruthy();
        expect(body.node).toBe('plaza:harbour');
        expect(journey!.arrived).toHaveBeenCalledWith('plaza:harbour');
    });

    it('says a door is here only at a door', () => {
        const { ask, body } = setup();

        expect(ask('city.enter', {})).toEqual({ ok: false, said: 'enter: there is no door here.' });
        body.place('door:about');
        expect(ask('city.enter', {})).toMatchObject({ ok: true, section: 'about' });
    });

    it('looks at a ward, saying what it is, and says what it cannot find', () => {
        const { ask, heard } = setup();

        expect(ask('city.look', { ward: 'tower' }).looked).toBe(true);
        expect(heard).toContainEqual(['city.viewed', { ward: 'tower', looking: true }]);
        expect(ask('city.look', { ward: 'nowhere' })).toEqual({ looked: false, said: "look: no ward called 'nowhere'" });
    });

    it('climbs only from the foot of the tower', () => {
        const { ask, body } = setup();
        expect(ask('city.climb', {}).moved).toBe(false);
        body.place('plaza:tower');

        expect(ask('city.climb', {}).moved).toBe(true);
    });
});

describe('serveCity, listening for the signal', () => {
    it('points the way along the street toward where the journey leads, and sounds it', () => {
        const { ask, heard } = setup({ next: () => 'tower' });
        const reply = ask('city.listen', {});

        expect(reply.ok).toBe(true);
        expect(reply.said).toMatch(/^the signal pulses from the/);
        expect(heard.find(([n]) => n === 'city.signalled')![1]).toMatchObject({ way: { from: 'harbour' } });
    });

    it('is quiet when it leads nowhere more, and all round you when it is here', () => {
        expect(setup().ask('city.listen', {}).said).toBe('the signal is quiet: you have been everywhere it led.');
        const here = setup({ next: () => 'harbour' });

        expect(here.ask('city.listen', {}).said).toBe('the signal is all round you: what it wants is here.');
    });

    it('answers for a section named, or says there is none such', () => {
        const { ask } = setup();

        expect(ask('city.listen', { section: 'nothing' })).toEqual({ ok: false, said: "listen: no section called 'nothing'" });
        expect(ask('city.listen', { section: 'about' }).ok).toBe(true);
    });

    it('stops sounding once you have come to where it led', () => {
        const { ask, heard, walk } = setup({ next: () => 'edge' });
        ask('city.listen', {});
        ask('city.go', { ward: 'edge' });
        walk(200);

        expect(heard.filter(([n]) => n === 'city.signalled').at(-1)![1]).toEqual({ way: undefined });
    });
});

describe('serveCity, the machines under the city', () => {
    it('fails a machine, then repairs them all, and reports', () => {
        const { ask, commands, engine } = setup();
        engine.step(0.1);
        const failed = ask('city.fail', { target: 'nothing' });

        expect(failed.ok).toBe(false);
        expect(() => commands.dispatch('city.repair', {})).not.toThrow();
        expect(ask('city.report', { what: 'jobs' }).lines).toBeInstanceOf(Array);
        expect(ask('city.trace', {})).toBeTruthy();
    });

    it('cordons and rebalances through the engine, answering as it does', () => {
        const { ask, engine } = setup();
        engine.step(0.1);

        expect(ask('city.cordon', { machine: 'nothing', on: true }).ok).toBe(false);
        expect(ask('city.rebalance', {}).ok).toBeTypeOf('boolean');
    });

    it('lets go of everything it handled', () => {
        const { ask, stop, body } = setup();
        stop();
        ask('city.go', { ward: 'edge' });

        expect(body.state).toBe('idle');
    });
});
