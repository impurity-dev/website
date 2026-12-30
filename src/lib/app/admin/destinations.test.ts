import { gameParts } from '#lib/_test/game-parts';
import { inventoryRepository, watcherRepository } from '#lib/_test/repositories';
import { describe, expect, it, vi } from 'vitest';
import { Blackout } from '#lib/visit/blackout/blackout-game';
import { Inventory } from '#lib/kit/rewards/inventory';
import { Story } from '#lib/visit/story/story';
import { Watcher } from '#lib/kit/watcher/watcher';
import { Intrusion } from '#lib/visit/breakin';
import { BEATS } from '#lib/visit/story';
import { Scans } from '#lib/kit/identity';
import { Game } from '#lib/app/game/game';
import { ALL, here, keys, LINKS, type Destination } from './destinations';

vi.mock('#lib/core/runtime/logging');

const build = ({ ready = true } = {}) => {
    const parts = {
        story: new Story(),
        blackout: new Blackout(),
        watcher: new Watcher({ repository: watcherRepository(), dice: { next: () => 0.5 } }),
        inventory: new Inventory({ repository: inventoryRepository() })
    };
    const scans = new Scans();
    const game = new Game(
        gameParts({
            ...parts,
            scans
        })
    );
    const { events, commands } = game.messages;
    const reset = vi.fn();
    commands.handle('world.reset', reset);
    commands.handle('world.travel', vi.fn());
    const up = () => events.emit('world.ready', {});
    game.choose();
    game.booted();
    game.grant('neo');
    if (ready) up();
    const jump = (to: Destination['to']) => commands.dispatch('stage.jump', { to });
    const where = (realm = 'hub') => {
        const { app, stage, breakin } = game.snapshot();
        const { beat, cwd } = parts.story.snapshot();
        return here({
            app,
            stage,
            breakin,
            beat,
            cwd,
            realm,
            node: game.avatar.node,
            fight: parts.blackout.snapshot()
        });
    };
    return { ...parts, game, scans, jump, where, up, reset };
};

/** The node a jump should light: a lesson and a journey's chapter light where they put you. */
const lands = ({ id, to }: Destination) => {
    if (to.at === 'city') return keys.city(to.node);
    if (to.at === 'beat' && to.lesson) return keys.spot('arcade', 'door');
    if (to.at === 'beat' && !to.spot && to.beat === 'roam') return keys.spot('roam', 'mouth');
    if (to.at === 'beat' && !to.spot && to.beat === 'arcade') return keys.spot('arcade', 'door');
    return id;
};

const check = (world: ReturnType<typeof build>, destination: Destination) => {
    world.jump(destination.to);
    const realm = destination.to.at === 'section' ? destination.to.section : 'hub';
    expect(world.where(realm), destination.id).toBe(lands(destination));
    // and it goes on living there
    for (let i = 0; i < 20; i++) world.game.tick(0.05);
};

describe('the admin map', () => {
    it('goes to every destination, forwards then backwards', () => {
        const world = build();
        for (const destination of ALL) check(world, destination);
        for (const destination of [...ALL].reverse()) check(world, destination);
    });

    it('names each destination once, and has every beat', () => {
        const ids = ALL.map((d) => d.id);
        expect(new Set(ids).size).toBe(ids.length);
        for (const beat of BEATS) expect(ids).toContain(keys.beat(beat.id));
    });

    it('draws every move between chains from one real node to another', () => {
        const ids = ALL.map((d) => d.id);
        for (const { from, to } of LINKS) expect(ids, `${from} -> ${to}`).toEqual(expect.arrayContaining([from, to]));
        // into each stretch of the opening, and out of it into the city
        expect(LINKS).toContainEqual(expect.objectContaining({ from: keys.scan, to: keys.beat('ride') }));
        expect(LINKS.map((l) => l.from)).toContain(keys.beat('arrived'));
    });

    it('waits for the 3D world if it is not up yet', () => {
        const { game, jump, story, up } = build({ ready: false });
        jump({ at: 'beat', beat: 'safe' });
        expect(game.snapshot().stage).toBe('waiting');
        expect(story.snapshot().beat).toBeUndefined();
        up();
        expect(story.snapshot().beat).toBe('safe');
    });

    it('drops an identity scan under way, so nothing waits on it', () => {
        const { jump, scans } = build();
        void scans.verify();
        jump({ at: 'city', node: 'plaza:harbour' });
        expect(scans.state).toBe('idle');
    });

    it('leaves a fight behind, and arms the next one fully', () => {
        const { jump, blackout, inventory, game } = build();
        jump({ at: 'blackout', wave: 1 });
        expect(blackout.snapshot()).toMatchObject({ phase: 'briefing', wave: 1 });
        expect(blackout.snapshot().held).toEqual(inventory.held());
        expect(inventory.held().length).toBeGreaterThan(0);
        jump({ at: 'beat', beat: 'ride' });
        expect(blackout.open).toBe(false);
        expect(inventory.held()).toEqual([]);
        expect(game.snapshot().stage).toBe('opening');
    });

    it('opens every way behind a place in the city, and no further', () => {
        const { jump, game } = build();
        const go = (ward: string) => game.messages.commands.ask('city.go', { ward });
        jump({ at: 'city', node: 'plaza:derived-yards' });
        expect(game.avatar.node).toBe('plaza:derived-yards');
        expect(go('harbour')).toMatchObject({ moved: true });
        jump({ at: 'city', node: 'plaza:edge' });
        expect(go('derived-yards')).toMatchObject({ refused: true });
        expect(go('harbour')).toMatchObject({ moved: true });
    });

    it('jumps out of a challenge from the Watcher', () => {
        const { jump, watcher } = build();
        jump({ at: 'city', node: 'plaza:harbour' });
        // past the quiet spell a jump leaves behind it
        for (let i = 0; i < 700; i++) watcher.tick(0.1);
        watcher.ambush({ source: 'eye', phrases: ['hold still'] });
        for (let i = 0; i < 100 && !watcher.snapshot().encounter; i++) watcher.tick(0.05);
        expect(watcher.snapshot().encounter).toBeTruthy();
        jump({ at: 'beat', beat: 'ride' });
        expect(watcher.snapshot().encounter).toBeFalsy();
    });

    it('stands where the chase had run to, and offers the ways on', () => {
        const { jump, story } = build();
        jump({ at: 'beat', beat: 'chase3' });
        expect(story.where().station).toMatch(/^run:/);
        // what is on you comes first (the leg's fights are required); then its ways
        for (let i = 0; i < 300 && !story.snapshot().choices; i++) {
            const { command } = story.snapshot();
            if (command) story.command(command);
            story.tick(0.1);
        }
        expect(story.snapshot().choices).toBeTruthy();
    });

    it('does the arcade lessons before the one jumped to', () => {
        const { jump, story } = build();
        jump({ at: 'beat', beat: 'arcade', lesson: 'aisle' });
        expect(story.arcade.lessons.state).toBe('aisle');
        expect(story.snapshot().arcade).toMatchObject({ learned: 2, tickets: 2 });
    });

    it('mood follows the jump, back as well as forward', () => {
        const { jump, game } = build();
        jump({ at: 'beat', beat: 'chase1' });
        expect(game.atmosphere.state).toBe('angry');
        jump({ at: 'beat', beat: 'arcade' });
        expect(game.atmosphere.state).toBe('calm');
        expect(game.atmosphere.where.state).toBe('arcade');
        jump({ at: 'city', node: 'plaza:harbour' });
        expect(game.atmosphere.state).toBe('hunted');
    });

    it('tells the world which realm to stand in', () => {
        const { jump, reset } = build();
        jump({ at: 'beat', beat: 'crew' });
        expect(reset).toHaveBeenLastCalledWith({ realm: 'safehouse' });
        jump({ at: 'section', section: 'skills' });
        expect(reset).toHaveBeenLastCalledWith({ realm: 'skills' });
    });

    it('begins the break-in part way', () => {
        const intrusion = new Intrusion({ at: 'password' });
        expect(intrusion.snapshot()).toMatchObject({ stage: 'password', secret: true });
    });
});

describe('where the visitor is, read from a snapshot alone', () => {
    const now = (over: Partial<Parameters<typeof here>[0]> = {}) => ({
        app: 'world',
        stage: undefined,
        breakin: 'biometric',
        beat: undefined,
        cwd: undefined,
        realm: 'hub',
        node: undefined,
        fight: { phase: 'door', wave: 0 },
        ...over
    });

    it('is the scan while the break-in is at its biometric, in boot or loading', () => {
        expect(here(now({ app: 'scan' }))).toBe(keys.scan);
        expect(here(now({ app: 'boot', breakin: 'biometric' }))).toBe(keys.scan);
        expect(here(now({ app: 'loadingScan', breakin: 'biometric' }))).toBe(keys.scan);
    });

    it('is the break-in’s step once past the biometric', () => {
        expect(here(now({ app: 'boot', breakin: 'step' }))).toBe(keys.step('step'));
    });

    it('is nowhere before the world, nor in an app part with no place', () => {
        expect(here(now({ app: 'chooser' }))).toBeUndefined();
    });

    it('tells the blackout’s door, review and waves apart', () => {
        expect(here(now({ stage: 'blackout', fight: { phase: 'door', wave: 0 } }))).toBe(keys.door);
        expect(here(now({ stage: 'blackout', fight: { phase: 'review', wave: 0 } }))).toBe(keys.review);
        expect(here(now({ stage: 'blackout', fight: { phase: 'fight', wave: 2 } }))).toBe(keys.wave(2));
        expect(here(now({ stage: 'cinematic' }))).toBe(keys.cinematic);
    });
});
