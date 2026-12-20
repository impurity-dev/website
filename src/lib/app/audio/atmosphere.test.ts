import type { BeatId } from '#lib/visit/story';
import { describe, expect, it } from 'vitest';
import { atmosphereOf, AtmosphereMachine, whereOf, WORLD_MOOD, type AtmosphereEvent } from './atmosphere';

const run = (...events: AtmosphereEvent[]) => {
    const machine = new AtmosphereMachine();
    const seen: string[] = [];
    machine.onChange(({ to }) => seen.push(to));
    machine.start();
    for (const event of events) machine.send(event);
    return { machine, seen };
};
const beat = (b: BeatId | undefined): AtmosphereEvent => ({ type: 'beat', beat: b });

describe('the mood of the visit', () => {
    it('goes from hacking, through the dive, to calm, uneasy, turning and angry with the opening', () => {
        const { seen } = run({ type: 'dive' }, { type: 'entered' }, beat('roam'), beat('stir'), beat('notice'), beat('seen'), beat('chase3'), beat(undefined));
        expect(seen).toEqual(['diving', 'calm', 'uneasy', 'turning', 'angry', 'hunted']);
    });

    it('shelters in the safehouse, and is hunted once it is found', () => {
        const { seen } = run({ type: 'dive' }, beat('fall'), beat('through'), beat('rules'), beat('valgrind'), beat('flee1'), beat(undefined));
        expect(seen).toEqual(['diving', 'angry', 'sheltered', 'hunted']);
        expect((['safe', 'valgrind', 'flee1'] as const).map(atmosphereOf)).toEqual(['sheltered', 'hunted', 'hunted']);
        expect(WORLD_MOOD.sheltered).toBe('angry');
        expect(WORLD_MOOD.hunted).toBe('angry');
    });

    it('holds the dive until the opening has begun on the other side', () => {
        const { machine } = run({ type: 'dive' }, beat(undefined), { type: 'entered' });
        expect(machine.state).toBe('diving');
    });

    it('is hunted in a world entered without the dive: back from the résumé, say', () => {
        expect(run({ type: 'entered' }).machine.state).toBe('hunted');
    });

    it('never goes back within a visit, but may skip ahead (the opening skipped)', () => {
        const { machine, seen } = run({ type: 'dive' }, beat('roam'), beat('seen'), beat('roam'));
        expect(seen).toEqual(['diving', 'calm', 'angry']);
        expect(machine.state).toBe('angry');
    });

    it('starts again with a new visit', () => {
        const { machine } = run({ type: 'dive' }, beat('seen'), { type: 'hack' });
        expect(machine.state).toBe('hacking');
    });

    it('maps the opening’s beats, and keeps the world calm until it is noticed', () => {
        expect((['roam', 'stir', 'notice', 'seen', undefined] as const).map(atmosphereOf)).toEqual(['calm', 'uneasy', 'turning', 'angry', 'hunted']);
        expect(WORLD_MOOD).toMatchObject({
            diving: 'calm',
            uneasy: 'calm',
            turning: 'turning',
            angry: 'angry'
        });
    });

    it('knows, while calm, whether you are out in the street or inside the arcade', () => {
        const { machine } = run({ type: 'dive' }, beat('roam'));
        expect(machine.path()).toEqual(['atmosphere:calm', 'where:street']);
        machine.send({ type: 'where', where: whereOf('arcade') });
        expect(machine.path()).toEqual(['atmosphere:calm', 'where:arcade', 'jukebox:1']);
        // still calm in there: the same mood, somewhere else
        machine.send(beat('arcade'));
        expect(machine.state).toBe('calm');
        machine.send({ type: 'where', where: whereOf('stir') });
        machine.send(beat('stir'));
        expect(machine.path()).toEqual(['atmosphere:uneasy']);
    });

    it('holds the jukebox’s track while in the arcade, and starts it over on going back in', () => {
        const { machine } = run({ type: 'dive' }, beat('roam'));
        const mood = machine as AtmosphereMachine;
        expect(mood.track()).toBeUndefined();
        mood.send({ type: 'where', where: 'arcade' });
        expect(mood.track()).toBe(1);
        mood.send({ type: 'track', n: 4 });
        expect(mood.path()).toEqual(['atmosphere:calm', 'where:arcade', 'jukebox:4']);
        mood.send({ type: 'track', n: 9 });
        expect(mood.track()).toBe(4);
        mood.send({ type: 'where', where: 'street' });
        expect(mood.track()).toBeUndefined();
        mood.send({ type: 'where', where: 'arcade' });
        expect(mood.track()).toBe(1);
    });
});
