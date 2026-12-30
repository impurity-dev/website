/**
 * One visit, end to end: from "Hack in" through the opening, every crossing and every section's
 * reward, to the summit. Played once by working for everything, and once by skipping and `cd`.
 */
import { Dice } from '#lib/core/data/rng';
import { gameParts } from '#lib/_test/game-parts';
import { inventoryRepository, watcherRepository } from '#lib/_test/repositories';
import { expect, vi } from 'vitest';
import { describeIntegration, integration } from '#lib/_test/integration';
import { Blackout } from '#lib/visit/blackout/blackout-game';
import { Story } from '#lib/visit/story/story';
import { Inventory } from '#lib/kit/rewards/inventory';
import { errandFor } from '#lib/kit/rewards/errands';
import { REWARDS } from '#lib/kit/rewards/rewards';
import { Watcher } from '#lib/kit/watcher/watcher';
import { Game } from './game';
import type { Commands, Replies } from '#lib/app/stage/messages';

vi.mock('#lib/core/runtime/logging');

const visit = () => {
    const story = new Story();
    const watcher = new Watcher({ repository: watcherRepository(), dice: new Dice({ seed: 11 }) });
    const inventory = new Inventory({ repository: inventoryRepository() });
    inventory.reset();
    const game = new Game(
        gameParts({
            story,
            watcher,
            inventory: inventory,
            blackout: new Blackout()
        })
    );
    const { events, commands } = game.messages;
    const heard: string[] = [];
    events.on('hub.said', ({ lines }) => heard.push(...lines));
    events.on('rewards.said', ({ lines }) => heard.push(...lines));
    /** Challenges met on the way, by what raised them. */
    const met: string[] = [];
    events.on('ambush.struck', ({ by }) => met.push(by));
    commands.handle('world.travel', () => {});

    game.choose();
    game.booted();
    game.grant('neo');
    events.emit('world.ready', {});

    const ask = <K extends keyof Replies>(name: K, payload: Commands[K]) => commands.ask(name as never, payload as never) as Replies[K] | undefined;
    const wait = (seconds: number) => {
        for (let t = 0; t < seconds; t += 0.05) {
            game.avatar.step(0.05);
            game.tick(0.05);
            const challenge = watcher.snapshot().encounter;
            if (challenge) ask('watcher.answer', { text: challenge.phrase });
        }
    };
    /** Walk (or climb) until there. */
    const go = (place: string) => {
        const reply = place === 'summit' ? ask('city.climb', {}) : ask('city.go', { ward: place });
        expect(reply, `${place}: ${reply?.said}`).toMatchObject({ moved: true });
        for (let i = 0; i < 400 && !game.avatar.node; i++) wait(0.5);
        expect(game.avatar.node, `on the way to ${place}`).toBeDefined();
    };
    const work = (line: string) => {
        const [name, ...args] = line.split(' ');
        const reply = ask('hub.exec', { name, args });
        expect(reply?.error, line).toBeUndefined();
    };
    /** In at a section, and out again; `get` gets the reward while inside. */
    const section = (realm: string, get: () => void) => {
        events.emit('world.arrived', { to: realm });
        get();
        expect(inventory.held(), realm).toContain(REWARDS.find((r) => r.realm === realm)!.id);
        events.emit('world.arrived', { to: 'hub' });
    };
    const earn = (realm: string) =>
        section(realm, () => {
            expect(ask('rewards.take', { realm })?.todo, realm).toBeDefined();
            events.emit('shell.read', { paths: errandFor(realm)!.files });
            ask('rewards.take', { realm });
        });
    return {
        story,
        watcher,
        inventory,
        game,
        ask,
        wait,
        go,
        work,
        section,
        earn,
        heard,
        met
    };
};

describeIntegration('a first visit', () => {
    integration('can be worked through from Hack in to the summit, with every section’s reward', () => {
        const t = visit();
        // the opening, as asked
        t.wait(6);
        for (let i = 0; i < 480 && t.story.active; i++) {
            const { command, suggest, beat, choices } = t.story.snapshot();
            // wander the street, go into the arcade, and come back out: that is what wakes it
            if (beat === 'roam') t.ask('opening.input', { line: suggest!, unseen: false });
            if (beat === 'arcade') t.ask('opening.input', { line: 'exit', unseen: false });
            // in the chase, the first way offered
            if (choices) t.ask('opening.input', { line: choices[0], unseen: false });
            if (command) t.ask('opening.input', { line: command, unseen: false });
            t.wait(1);
        }
        expect(t.game.snapshot().stage).toBe('explore');
        expect(t.game.avatar.node).toBe('plaza:harbour');
        expect(t.heard.join(' ')).toMatch(/causeway is not up/);
        // long enough for the quiet spell after the opening to be over
        t.wait(61);

        t.work('mount /mnt/causeway');
        t.go('edge');
        t.go('about');
        expect(t.ask('city.enter', {})).toMatchObject({ ok: true, section: 'about' });
        t.earn('about');

        t.work('systemctl start power');
        t.work('systemctl start lift');
        t.go('service-row');
        t.go('skills');
        t.earn('skills');

        t.work('curl localhost:9443');
        t.go('cache-market');
        t.work('systemctl start ledger@a');
        t.work('systemctl start ledger@b');
        t.go('ledger-quarter');
        t.go('experience');
        t.earn('experience');

        t.work('systemctl stop producer');
        t.work('systemctl restart consumer');
        t.wait(60);
        t.go('canals');
        t.go('bridgehead');
        t.go('contact');
        t.earn('contact');

        t.work('replay orders');
        t.go('derived-yards');
        t.go('projects');
        t.earn('projects');

        t.work('chmod 600 /home/visitor/.ssh/id_tower');
        t.work('ssh -i /home/visitor/.ssh/id_tower tower');
        t.go('tower');
        t.go('summit');

        expect(t.inventory.held()).toHaveLength(REWARDS.length);
        const said = t.heard.join('\n');
        expect(said).toMatch(/The summit/);
        expect(said).toMatch(/All five/);
        // the way was not empty
        expect(new Set(t.met)).toEqual(new Set(['eye', 'drone']));
        expect(t.watcher.snapshot().traced).toBe(false);
    });

    integration('can be skipped through at every step, and the sections walked straight into', () => {
        const t = visit();
        t.story.skip();
        const skip = () => expect(t.ask('hub.skip', {})?.lines.join(' ')).toMatch(/skipped/);
        const take = (realm: string) => t.section(realm, () => t.ask('rewards.skip', { realm }));
        // `cd` into any section from the very start, before anything is solved
        for (const reward of REWARDS) take(reward.realm);
        for (const place of ['edge', 'service-row', 'cache-market', 'ledger-quarter', 'canals', 'derived-yards']) {
            skip();
            t.go(place);
        }
        skip();
        t.go('tower');
        t.go('summit');
        expect(t.heard.join(' ')).toMatch(/The summit/);
        expect(t.inventory.held()).toHaveLength(REWARDS.length);
    });
});
