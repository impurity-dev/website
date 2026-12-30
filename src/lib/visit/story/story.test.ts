import { watcherRepository } from '#lib/_test/repositories';
import { describe, expect, it, vi } from 'vitest';
import { HUB_ID } from '#lib/content/locations';
import { publish } from '#lib/app/game/publish';
import { EventBus } from '#lib/core/messaging/bus';
import { CommandBus } from '#lib/core/messaging/command-bus';
import type { WorldCommands, WorldEvents } from '#lib/engine/messages';
import { serveWatcher, type WatcherCommands, type WatcherEvents, type WatcherReplies } from '#lib/kit/watcher';
import type { OpeningEvents, StoryEvents } from './messages';
import { Chase, Chases, EVENT_GAP } from '#lib/visit/story/chase/story-chase';
import { ChaseDodges } from '#lib/visit/story/chase/chase-hurls';
import { Watcher } from '#lib/kit/watcher/watcher';
import { directStory } from './direct';
import { BEATS, TIPS, SPEAKERS } from '#lib/visit/story/script/story-script';
import {
    blockOf,
    FALL_SECONDS,
    FIRST_HURL,
    HURL,
    hurlSlot,
    hurlsOf,
    HUSKS,
    isChaser,
    LEG_SECONDS,
    LEGS,
    PACE,
    QUICK,
    RIDE_SECONDS,
    RIFT,
    runSeconds,
    secondsTo,
    STRUCK_SECONDS
} from '#lib/visit/street';
import { FIGHT_SECONDS } from '#lib/visit/story/chase/chase-fight';
import { BARE_KILL, BLOCK_PACE, Story, type StoryFact } from './story';
import { ESPRESSO_FACTS, NOODLE_FACTS } from '#lib/visit/street';
import type { ArcadeState as Floor } from '#lib/visit/arcade';

/** Nothing thrown in the chase: for the tests of its legs' timing (what is thrown has its own, below). */
class Unthrown extends ChaseDodges {
    override start = () => undefined;
}
class UnthrownChases extends Chases {
    override start = (props: ConstructorParameters<typeof Chase>[0]) => new Chase({ ...props, dodges: new Unthrown() });
}
const unthrown = () => new Story({ chases: new UnthrownChases() });

/** Type a line, and hear what the opening told the world about it. */
const type = (story: Story, line: string, unseen = false) => {
    const facts: StoryFact[] = [];
    const off = story.onFact((fact) => facts.push(fact));
    const reply = story.command(line, unseen);
    off();
    const said = facts.flatMap((f) => (f.type === 'said' ? [f] : []));
    return {
        reply,
        facts,
        lines: said.flatMap((f) => f.lines),
        error: said.find((f) => f.error)?.error,
        shown: said.some((f) => f.show)
    };
};

/** Off the train and down to the street, where the tutorial's exploring begins. */
const inStreet = (story: Story) => upTo(story, 'roam');

/** Seconds into the beat being played (the story's own count). */
const elapsedIn = (story: Story) => (story as unknown as { elapsed: number }).elapsed;

const wait = (story: Story, seconds: number) => {
    for (let t = 0; t < seconds; t += 0.1) story.tick(0.1);
};

/** Run on to the next leg, killing whatever stands in the way. */
const finish = (story: Story) => {
    const { beat } = story.snapshot();
    for (let t = 0; story.snapshot().beat === beat && t < 90; t += 0.1) {
        const word = story.snapshot().quick?.word ?? story.snapshot().command;
        if (word) story.command(word);
        story.tick(0.1);
    }
};

/** Seconds a whole shot takes, from the word to the deck ready again. */
const SHOT_ALL = 4.6;

/** Put down whatever is on you in the leg, until its ways are offered (a leg's fights come first). */
const ready = (story: Story) => {
    const { beat } = story.snapshot();
    for (let i = 0; i < 1200 && story.snapshot().beat === beat && !story.snapshot().choices; i++) {
        const { command } = story.snapshot();
        if (command) story.command(command);
        story.tick(0.1);
    }
};

/** Play to the beat named, typing what each asks for, and (in the chase) its ways offered. */
const upTo = (story: Story, id: string) => {
    upToStart(story, id);
    if (id.startsWith('chase')) ready(story);
};

/** Play to the start of the beat named, before anything in it has happened. */
const upToStart = (story: Story, id: string) => {
    story.begin();
    for (let i = 0; story.snapshot().beat !== id && i < 2400; i++) {
        const { command, beat, choices } = story.snapshot();
        if (command) {
            story.command(command);
            // a word typed while the deck is still on its target waits: time goes on
            if (beat?.startsWith('chase')) story.tick(0.1);
        }
        // in the chase, the first way offered, then run it
        // (a way typed while the deck is still on its target waits for it: time goes on)
        else if (choices) {
            story.command(choices[0]);
            story.tick(0.1);
        }
        // out on the water, do what is suggested; elsewhere, wait
        else if (beat === 'roam') story.command(story.snapshot().suggest!);
        // in the arcade, and straight back out
        else if (beat === 'arcade') story.command('exit');
        else wait(story, 0.5);
    }
};

describe('the opening', () => {
    it('begins on the train coming in, then the platform, then down to the street', () => {
        const story = new Story();
        const facts: StoryFact[] = [];
        story.onFact((f) => facts.push(f));
        story.begin();
        expect(story.snapshot()).toMatchObject({ beat: 'ride', place: 'hub', command: undefined });
        expect(story.where().station).toBe('carriage');
        // harmless words still work on the train; nothing else takes you off it
        expect(story.command('theme nord')).toEqual({ handled: false });
        wait(story, RIDE_SECONDS - 0.5);
        expect(story.snapshot().beat).toBe('ride');
        wait(story, 1.5);
        expect(story.snapshot()).toMatchObject({ beat: 'platform', command: 'cd street' });
        expect(story.where().station).toBe('doorway');
        expect(type(story, 'dance').error).toContain("waiting for 'cd street'");
        story.command('cd street');
        expect(story.snapshot().beat).toBe('roam');
        expect(story.where().station).toBe('mouth');
        const stood = facts.flatMap((f) => (f.type === 'stood' ? [f.station] : []));
        expect(stood).toEqual(['carriage', 'doorway', 'mouth']);
    });

    it('skips the ride, or the platform, straight down to the street', () => {
        for (const beat of ['ride', 'platform'] as const) {
            const story = new Story();
            upTo(story, beat);
            story.command('skip');
            expect(story.snapshot().beat).toBe('roam');
        }
    });

    it('never keeps you on the platform: the doors close on you being down in the street', () => {
        const story = new Story();
        upTo(story, 'platform');
        wait(story, 46);
        expect(story.snapshot().beat).toBe('roam');
    });

    it('starts with you free in the street outside, nothing looking, nothing asked', () => {
        const story = new Story();
        inStreet(story);
        expect(story.snapshot()).toMatchObject({
            beat: 'roam',
            command: undefined,
            sight: undefined,
            suggest: 'ls'
        });
        expect(story.where()).toMatchObject({ place: 'hub', station: 'mouth' });
        expect(story.steps.path()).toEqual(['story:roam', 'street:mouth']);
        expect(type(story, 'ls')).toMatchObject({ reply: { handled: true }, shown: true });
        // walking is told, and so is where the eyes go
        const walked = type(story, 'cd stall');
        expect(walked.facts).toContainEqual({ type: 'stood', place: 'hub', station: 'stall' });
        expect(story.where().station).toBe('stall');
        const refused = type(story, 'cd harbour');
        expect(refused.error).toMatch(/no route/);
        expect(refused.facts).toContainEqual({ type: 'regarded', place: 'hub', thing: 'shutter' });
        expect(story.where().regard).toBe('shutter');
        expect(type(story, 'theme nord').reply).toEqual({ handled: false });
        expect(type(story, 'mount /dev/x').error).toMatch(/not yet|hold on/);
    });

    it('lets you into the arcade at its door, walk about inside, and back out', () => {
        const story = new Story();
        inStreet(story);
        story.command('cd arcade');
        expect(story.snapshot().beat).toBe('roam');
        expect(story.where().station).toBe('door');
        const inside = type(story, 'cd arcade');
        expect(story.snapshot()).toMatchObject({ beat: 'arcade', place: 'arcade' });
        // a building of the city: walked into, never jumped to
        expect(inside.facts.filter((f) => f.type === 'travelled')).toEqual([]);
        expect(inside.facts).toContainEqual({ type: 'stood', place: 'arcade', station: 'door' });
        expect(story.steps.path()).toEqual(['story:arcade', 'arcade:door', 'lessons:look', 'puzzle:list']);
        story.command('cd claw');
        expect(story.where()).toMatchObject({ place: 'arcade', station: 'claw' });
        // nothing stirs while you are inside
        wait(story, 120);
        expect(story.snapshot().beat).toBe('arcade');
        story.command('cd ..');
        expect(story.where()).toMatchObject({ place: 'arcade', station: 'door' });
        const out = type(story, 'cd ..');
        expect(story.snapshot()).toMatchObject({ beat: 'leave', place: 'hub' });
        expect(story.where()).toMatchObject({ station: 'out', regard: 'arcade', beat: 'leave' });
        expect(out.facts.filter((f) => f.type === 'travelled')).toEqual([]);
        // the street's tell, noticed on the way out: said once, in the log
        const aside = out.facts.find((f) => f.type === 'said' && f.lines.length === 2);
        expect(aside).toMatchObject({ type: 'said', show: true });
    });

    it('publishes the words each place answers to, and none once you are out of it', () => {
        const story = new Story();
        inStreet(story);
        expect(story.snapshot().words).toEqual(expect.arrayContaining(['cd', 'ls', 'eat', 'drink']));
        expect(story.snapshot().words).not.toContain('play');
        story.command('cd arcade');
        story.command('cd arcade');
        expect(story.snapshot().beat).toBe('arcade');
        expect(story.snapshot().words).toEqual(expect.arrayContaining(['use', 'play', 'take', 'cd']));
        expect(story.snapshot().words).not.toContain('eat');
        story.command('cd ..');
        story.command('cd ..');
        // out of it: no place's words, and nothing left over to suggest
        expect(story.snapshot()).toMatchObject({
            beat: 'leave',
            words: undefined,
            suggest: undefined
        });
    });

    it('refuses cd into the owner’s home anywhere in the opening, as Linux does', () => {
        for (const [where, line] of [
            ['roam', 'cd /home/tyler/about'],
            ['arcade', 'cd ~tyler/skills'],
            ['leave', 'cd /home/tyler'],
            ['chase2', 'cd /home/tyler/projects'],
            ['safe', 'cd ../tyler/experience']
        ] as const) {
            const story = new Story();
            upTo(story, where);
            const refused = type(story, line);
            expect(refused.reply, line).toEqual({ handled: true });
            expect(refused.error).toBe(`bash: cd: ${line.slice(3)}: Permission denied`);
            expect(refused.lines.join(' ')).toMatch(/'skip tutorial' goes straight there/);
            // nothing has moved
            expect(story.snapshot().beat).toBe(where);
            expect(story.active).toBe(true);
        }
    });

    it('turns the head to the way being typed in the chase, and slows the world while you choose', () => {
        const story = new Story();
        const facts: StoryFact[] = [];
        story.onFact((f) => facts.push(f));
        upTo(story, 'chase1');
        expect(facts).toContainEqual({ type: 'paced', rate: PACE.choosing });
        // (the leg's last kill may still be on its target: the head stays on it till it is gone)
        wait(story, SHOT_ALL);
        // what can only be one way turns to it, surer the more is typed
        const some = story.facing('cd cr');
        expect(some).toMatchObject({ what: 'street:way:crossing' });
        expect(story.facing('cd crossing')!.strength).toBeGreaterThan(some!.strength);
        // nothing yet, or what could be two
        expect(story.facing('cd ')).toBeUndefined();
        expect(story.facing('cd x')).toBeUndefined();
        // off and running: the world as it was, and nothing to aim at
        expect(type(story, 'cd crossing').facts).toContainEqual({ type: 'paced', rate: 1 });
        expect(story.facing('cd wi')).toBeUndefined();
    });

    it('keeps the head on what the deck is on while a way is typed, and turns to the way once the body is gone', () => {
        const story = new Story();
        upTo(story, 'chase1');
        const pid = story.husks.list().find((h) => h.state === 'running')!.pid;
        type(story, `sudo kill ${pid}`);
        expect(story.facing('cd cr')).toBeUndefined();
        wait(story, SHOT_ALL);

        expect(story.facing('cd cr')).toMatchObject({ what: 'street:way:crossing' });
    });

    it('never slows the world under reduced motion', () => {
        const story = new Story();
        story.motion(true);
        const facts: StoryFact[] = [];
        story.onFact((f) => facts.push(f));
        upTo(story, 'chase1');
        expect(story.snapshot().choices).toBeDefined();
        expect(facts.filter((f) => f.type === 'paced')).toEqual([]);
        story.motion(false);
    });

    it('takes no bare section name for a way in, and leaves other cds alone', () => {
        const story = new Story();
        upTo(story, 'roam');
        // the street's own spots are the street's; a section's bare name is nothing to it
        expect(type(story, 'cd skills').error).toBeDefined();
        expect(story.snapshot().beat).toBe('roam');
        // once the opening is over, the shell has it
        story.command('skip tutorial');
        expect(story.command('cd /home/tyler/skills')).toEqual({ handled: false });
    });

    it('plays the turn quickly on skip in the tutorial, then goes off the edge', () => {
        for (const where of ['roam', 'arcade', 'leave'] as const) {
            const story = new Story();
            upTo(story, where);
            story.command('skip');
            expect(story.snapshot().beat).toBe('stir');
            // about three seconds of the turn in all, then off the edge: no chase to play
            wait(story, 2.4);
            expect(story.snapshot().beat).toBe('seen');
            wait(story, 0.8);
            expect(story.snapshot().beat).toBe('through');
        }
    });

    it('ends the tutorial on skip tutorial even while QUORUM waits for a vote', () => {
        const story = new Story();
        upTo(story, 'arcade');
        story.command('cd row');
        story.command('play quorum');
        expect(story.snapshot().arcade?.vote).toBeDefined();
        story.command('skip tutorial');
        expect(story.active).toBe(false);
    });

    it('goes straight off the edge on skip during the turn or the chase', () => {
        for (const where of ['stir', 'notice', 'seen', 'chase1', 'chase3', 'cliff'] as const) {
            const story = new Story();
            upTo(story, where);
            story.command('skip');
            expect(story.snapshot().beat).toBe('through');
            expect(story.where().station).toBe('falling');
        }
    });

    it('plays the turn at its own pace again on a fresh visit after a skip', () => {
        const story = new Story();
        upTo(story, 'roam');
        story.command('skip');
        story.reset();
        upTo(story, 'stir');
        wait(story, 3.5);
        expect(story.snapshot().beat).toBe('stir');
    });

    it('has VESPER speak at the cliff in the attendant’s own words, and own up to them after', () => {
        const cliff = BEATS.find((b) => b.id === 'cliff')!;
        const safe = BEATS.find((b) => b.id === 'safe')!;
        expect(cliff.who).toBe('vesper');
        expect(cliff.text).toMatch(/^Can I help\? Free play/);
        expect(safe.text).toMatch(/over the speakers/);
        // and what the attendant says at the bell is the same
        const story = new Story();
        inStreet(story);
        story.command('cd arcade');
        story.command('cd arcade');
        story.command('cd counter');
        story.command('use bell');
        expect(story.snapshot().message).toMatchObject({
            who: 'attendant',
            text: expect.stringMatching(/^Can I help\?/)
        });
    });

    it('runs QUORUM’s clock on the story’s time, shows the vote on the visor, and none under reduced motion', () => {
        const story = new Story();
        inStreet(story);
        story.command('cd arcade');
        story.command('cd arcade');
        story.command('cd row');
        story.command('play quorum');
        expect(story.snapshot().arcade?.vote?.left).toBe(20);
        wait(story, 5);
        expect(story.snapshot().arcade?.vote?.left).toBeCloseTo(15, 0);
        wait(story, 20);
        expect(story.snapshot().arcade?.vote).toBeUndefined();
        const calm = new Story();
        calm.motion(true);
        inStreet(calm);
        calm.command('cd arcade');
        calm.command('cd arcade');
        calm.command('cd row');
        calm.command('play quorum');
        wait(calm, 60);
        expect(calm.snapshot().arcade?.vote).toEqual({
            phrase: expect.any(String),
            left: undefined
        });
    });

    it('tells the world of the arcade’s tells and what is noticed there, and knows the alias', () => {
        const story = new Story();
        story.call('void_saint.e1');
        inStreet(story);
        story.command('cd arcade');
        story.command('cd arcade');
        story.command('skip lesson');
        story.command('cd wall');
        const board = type(story, 'cat scores');
        expect(board.facts).toContainEqual({ type: 'glimpsed', tell: 'scores' });
        expect(board.lines.join(' ')).toContain('VOID_SAINT.E1');
        story.command('look scores');
        const twice = type(story, 'look scores');
        expect(twice.facts).toContainEqual({ type: 'noticed', hidden: 'scores-initials' });
        // on the bus as the arcade's own events
        const events = new EventBus<Record<string, unknown>>();
        const heard: unknown[] = [];
        events.on('arcade.noticed', (e) => heard.push(e));
        const off = publish(events as never, { story });
        story.command('cd claw');
        story.command('look claw');
        story.command('look claw');
        off();
        expect(heard).toEqual([{ hidden: 'claw-pile' }]);
    });

    it('has the attendant teach in the arcade, a ticket at a time, and the visor shows it', () => {
        const story = new Story();
        inStreet(story);
        story.command('cd arcade');
        story.command('cd arcade');
        expect(story.snapshot().message).toMatchObject({ who: 'attendant' });
        expect(story.snapshot().arcade).toEqual({ tickets: 0, learned: 0, of: 6, carried: [] });
        const looked = type(story, 'look doors');
        expect(story.snapshot().arcade?.tickets).toBe(1);
        expect(looked.facts).toContainEqual({
            type: 'acted',
            deed: { verb: 'clear', thing: 'look', detail: 1 }
        });
        expect(story.snapshot().arcade).toMatchObject({ tickets: 1, learned: 1 });
        expect(story.snapshot().message?.who).toBe('attendant');
        story.command('cd change');
        story.command('use changer');
        story.command('take token');
        expect(story.snapshot().arcade?.carried).toEqual(['token ×1']);
        // Tab's help reaches the lessons
        story.command('cd row');
        story.command('play packet-run', false, 'tab');
        expect(story.snapshot().arcade?.learned).toBe(2);
        // out of the arcade, nothing on the visor
        story.command('exit');
        expect(story.snapshot().arcade).toBeUndefined();
    });

    it('then something stirs, turns to you, and sees you where you had got to', () => {
        const story = new Story();
        inStreet(story);
        for (const line of ['cd stall', 'cd arcade', 'cd arcade', 'exit']) story.command(line);
        expect(story.snapshot()).toMatchObject({ beat: 'leave', sight: undefined });
        wait(story, 5.2);
        // you turn round: the whole street is looking at you
        expect(story.snapshot()).toMatchObject({ beat: 'stare', sight: undefined });
        expect(story.where()).toMatchObject({ station: 'out', regard: 'folk' });
        wait(story, 5.2);
        // a few paces down the street from the doors
        expect(story.snapshot()).toMatchObject({ beat: 'stir', sight: undefined });
        expect(story.where()).toMatchObject({ station: 'out', regard: 'eye' });
        wait(story, 4.2);
        expect(story.snapshot()).toMatchObject({ beat: 'notice', sight: 'turning' });
        wait(story, 3.7);
        expect(story.snapshot()).toMatchObject({ beat: 'seen', sight: 'sweeping' });
        // the city wakes behind you at FOUR NINES, and you turn to see it
        expect(story.where()).toMatchObject({ station: 'out', regard: 'arcade' });
        wait(story, 3.6);
        // and then you see what the people have become
        expect(story.snapshot()).toMatchObject({ beat: 'turned', sight: 'sweeping' });
        expect(story.where()).toMatchObject({ station: 'out', regard: 'folk' });
        wait(story, 4.6);
        ready(story);
        expect(story.snapshot()).toMatchObject({
            beat: 'chase1',
            choices: ['cd awnings', 'cd crossing', 'cd wires']
        });
    });

    it('runs the chase a leg at a time, down the way you choose, to the edge and off it', () => {
        const story = unthrown();
        upTo(story, 'chase1');
        const stood: unknown[] = [];
        story.onFact((f) => {
            if (f.type === 'stood') stood.push(f.station);
        });
        // a wrong word says where you can go from here
        const wrong = type(story, 'cd arcade');
        expect(wrong.error).toMatch(/no way to arcade/);
        expect(wrong.lines.join(' ')).toMatch(/cd awnings · cd crossing · cd wires/);
        expect(story.snapshot().beat).toBe('chase1');
        // Tab completes the ways
        expect(story.complete('cd cr')).toEqual({ line: 'cd crossing', options: [] });
        expect(story.complete('cd ')?.options).toEqual(['cd awnings', 'cd crossing', 'cd wires']);
        // off down the crossing: the buttons go while you run, and the next leg comes once there
        wait(story, SHOT_ALL);
        type(story, 'cd crossing');
        expect(stood).toEqual(['run:crossing']);
        expect(story.snapshot().choices).toBeUndefined();
        expect(type(story, 'cd wires').lines).toEqual(['you are already running.']);
        wait(story, runSeconds('crossing') - 0.2);
        expect(story.snapshot().beat).toBe('chase1');
        wait(story, 0.3);
        ready(story);
        expect(story.snapshot()).toMatchObject({
            beat: 'chase2',
            choices: ['cd stall', 'cd lanterns', 'cd club']
        });
        // you stay where the crossing came out
        expect(story.where().station).toBe('run:crossing');
        type(story, 'cd stall');
        finish(story);
        ready(story);
        // off the street, through the buildings
        expect(story.snapshot()).toMatchObject({
            beat: 'chase3',
            choices: ['cd shotengai', 'cd arches']
        });
        type(story, 'cd shotengai');
        wait(story, runSeconds('shotengai') + 0.1);
        ready(story);
        // out in the alley: up onto the roofs, and across them
        expect(story.snapshot()).toMatchObject({
            beat: 'chase4',
            choices: ['cd escape', 'cd pipe']
        });
        type(story, 'cd escape');
        finish(story);
        ready(story);
        expect(story.snapshot()).toMatchObject({ beat: 'chase5', choices: ['cd gap', 'cd ledge'] });
        wait(story, SHOT_ALL);
        type(story, 'cd gap');
        wait(story, runSeconds('gap') + 0.1);
        // the train comes out over the arches under the roof: its ways as it starts to come down
        expect(story.snapshot()).toMatchObject({ beat: 'chase6', choices: undefined });
        expect(story.where().regard).toBe('wreck');
        expect(type(story, 'cd train').lines).toEqual(['not yet.']);
        const landed: StoryFact[] = [];
        const off1 = story.onFact((f) => landed.push(f));
        wait(story, LEGS.find((l) => l.id === 'chase6')!.waits!);
        off1();
        expect(story.snapshot().choices).toEqual(['cd train', 'cd gantry']);
        expect(JSON.stringify(landed)).toMatch(/flat/);
        // the ways are aimed at, and the world slows while you choose
        expect(landed).toContainEqual({
            type: 'offered',
            ways: ['train', 'gantry'],
            tones: { train: ['#5ccfe6'] }
        });
        expect(landed).toContainEqual({ type: 'paced', rate: PACE.choosing });
        // up the car as it comes down: slowed, so the run takes longer on the wall's clock
        const up = type(story, 'cd train');
        expect(up.facts).toContainEqual({ type: 'paced', rate: PACE.wreck });
        expect(up.facts).toContainEqual({ type: 'offered', ways: undefined, tones: {} });
        wait(story, runSeconds('train') + 0.1);
        expect(story.snapshot().beat).toBe('chase6');
        finish(story);
        ready(story);
        expect(story.snapshot()).toMatchObject({
            beat: 'chase7',
            choices: ['cd stairs', 'cd fence']
        });
        wait(story, SHOT_ALL);
        type(story, 'cd stairs');
        wait(story, runSeconds('stairs') + 0.1);
        // the shutter gives way; VESPER, and over
        expect(story.snapshot()).toMatchObject({ beat: 'cliff', command: 'cd shutter' });
        expect(story.where()).toMatchObject({ station: 'run:stairs', regard: 'shutter' });
        const off = type(story, 'cd shutter');
        expect(story.snapshot().beat).toBe('fall');
        expect(off.facts).toContainEqual({ type: 'stood', place: 'hub', station: 'falling' });
        expect(off.facts).toContainEqual({ type: 'acted', gesture: 'jolt' });
        // typed in time, each time: down, through the portal, and into the safehouse
        for (const quick of QUICK) {
            wait(story, quick.at + 0.2 - elapsedIn(story));
            expect(story.snapshot().quick?.word).toBe(quick.word);
            type(story, quick.word);
        }
        wait(story, FALL_SECONDS - elapsedIn(story) + 0.1);
        expect(story.snapshot()).toMatchObject({ beat: 'through' });
        expect(story.where().station).toBe('falling');
        wait(story, RIFT.reached + 0.4);
        expect(story.snapshot()).toMatchObject({ beat: 'safe', place: 'safehouse' });
    });

    it('catches you if you dawdle in a leg: they grab you, and you are thrown on', () => {
        const story = new Story();
        upTo(story, 'chase2');
        const facts: StoryFact[] = [];
        story.onFact((f) => facts.push(f));
        // (the leg's fight has had you by then: only the catch counts here)
        const caught = () => facts.filter((f) => f.type === 'acted' && f.deed?.verb === 'strike' && f.deed.thing === 'grab');
        wait(story, LEG_SECONDS - 0.6);
        expect(caught()).toHaveLength(0);
        const lost = facts.filter((f) => f.type === 'advanced').length;
        wait(story, 0.7);
        expect(facts).toContainEqual({
            type: 'acted',
            gesture: 'jolt',
            deed: { verb: 'strike', thing: 'grab' }
        });
        // it strikes once, costing signal; you stand struck a moment, then are thrown on down the first way
        expect(facts.filter((f) => f.type === 'advanced')).toHaveLength(lost + 1);
        expect(facts.some((f) => f.type === 'stood')).toBe(false);
        wait(story, STRUCK_SECONDS);
        expect(caught()).toHaveLength(1);
        expect(facts).toContainEqual({ type: 'stood', place: 'hub', station: 'run:stall' });
        finish(story);
        expect(story.snapshot().beat).toBe('chase3');
    });

    it('looks back over your shoulder at the second leg’s first choices, unless less motion is wanted', () => {
        const looked = (beat: 'chase1' | 'chase2' | 'chase3', reduced = false) => {
            const story = unthrown();
            story.motion(reduced);
            const facts: StoryFact[] = [];
            upTo(story, beat === 'chase1' ? 'turned' : beat === 'chase2' ? 'chase1' : 'chase2');
            story.onFact((f) => facts.push(f));
            if (beat === 'chase1') wait(story, 4.6);
            else {
                type(story, beat === 'chase2' ? 'cd awnings' : 'cd stall');
                wait(story, 8);
            }
            ready(story);
            expect(story.snapshot().beat).toBe(beat);
            return facts.some((f) => f.type === 'acted' && f.deed?.verb === 'glance');
        };
        expect(looked('chase1')).toBe(false);
        expect(looked('chase2')).toBe(true);
        expect(looked('chase3')).toBe(false);
        expect(looked('chase2', true)).toBe(false);
    });

    it('opens ways of their own for the prizes you carry out of FOUR NINES', () => {
        const story = unthrown();
        upTo(story, 'arcade');
        for (const line of ['cd change', 'use changer', 'take token']) story.command(line);
        // prizes from the claw are luck: given here
        (story.arcade as unknown as { room: { adjust: (f: (s: Floor) => Floor) => void } }).room.adjust((s) => ({
            ...s,
            carried: [...s.carried, 'keychain', 'stickers', 'strip']
        }));
        story.command('exit');
        const said: string[] = [];
        story.onFact((f) => {
            if (f.type === 'said') said.push(...f.lines);
        });
        upTo(story, 'chase2');
        expect(story.snapshot().choices).toContain('cd swing');
        expect(said.join(' ')).toMatch(/keychain's neon ring would hook one/);
        type(story, 'cd swing');
        expect(said.join(' ')).toMatch(/swing, over the stall/);
        wait(story, runSeconds('swing') + 0.1);
        ready(story);
        expect(story.snapshot().choices).toContain('cd alley');
        type(story, 'cd alley');
        wait(story, runSeconds('alley') + 0.1);
        ready(story);
        type(story, 'cd escape');
        finish(story);
        ready(story);
        // the keychain again, on the roofs: a cable down over the next one
        expect(story.snapshot().choices).toEqual(['cd gap', 'cd ledge', 'cd cable']);
        expect(said.join(' ')).toMatch(/neon ring would ride it/);
        wait(story, SHOT_ALL);
        type(story, 'cd cable');
        wait(story, runSeconds('cable') + LEGS.find((l) => l.id === 'chase6')!.waits! + 0.1);
        ready(story);
        expect(story.snapshot().choices).toEqual(['cd train', 'cd gantry', 'cd door']);
        type(story, 'cd door');
        finish(story);
        ready(story);
        expect(story.snapshot().choices).toEqual(['cd stairs', 'cd fence', 'cd gates']);
    });

    it('offers no prize’s way without the prize', () => {
        const story = new Story();
        upTo(story, 'chase2');
        expect(story.snapshot().choices).not.toContain('cd swing');
        expect(type(story, 'cd swing').error).toMatch(/no way to swing/);
    });

    /** In leg 2, running the stall's way, up to where one stands in it. */
    const blocked = (reduced = false) => {
        const story = unthrown();
        story.motion(reduced);
        upTo(story, 'chase2');
        // the shot that put down the leg's first has recharged
        wait(story, 3.6);
        const facts: StoryFact[] = [];
        story.onFact((f) => facts.push(f));
        type(story, 'cd stall');
        wait(story, blockOf('stall')!.comes + 0.2);
        const did = (verb: string) => facts.filter((f) => f.type === 'acted' && f.deed?.verb === verb).length;
        const lost = () => facts.filter((f) => f.type === 'advanced' && f.what === 'struck').length;
        return { story, facts, did, lost };
    };

    it('puts one in your way partway through the run, and all but stops the world', () => {
        const { story, facts, did } = blocked();
        expect(did('block')).toBe(1);
        expect(facts).toContainEqual({ type: 'paced', rate: BLOCK_PACE });
        expect(story.snapshot().command).toMatch(/^sudo kill \d+$/);
        // the run stands still while it does
        wait(story, 1);
        expect(story.snapshot().beat).toBe('chase2');
    });

    it('lets you through once it is killed, by either hand, at the run’s pace again', () => {
        for (const word of ['sudo', 'bare', 'strike']) {
            const { story, did, lost, facts } = blocked();
            wait(story, FIGHT_SECONDS.block.coming);
            const asked = story.snapshot().command!;
            facts.length = 0;
            type(story, word === 'strike' ? 'strike' : word === 'bare' ? asked.slice(5) : asked);
            // the shot lands once the charge is full
            wait(story, 2);
            expect(facts, word).toContainEqual({ type: 'paced', rate: 1 });
            wait(story, runSeconds('stall') - blockOf('stall')!.comes);
            expect(story.snapshot().beat, word).toBe('chase3');
            expect(lost() + did('hit'), word).toBe(0);
        }
    });

    it('costs signal if you do nothing, and you still get through', () => {
        const { story, lost } = blocked();
        wait(story, FIGHT_SECONDS.block.coming + FIGHT_SECONDS.block.open);
        expect(lost()).toBe(1);
        wait(story, runSeconds('stall'));
        expect(story.snapshot().beat).toBe('chase3');
    });

    it('blocks nothing under reduced motion, nor in a leg with none', () => {
        const calm = blocked(true);
        expect(calm.did('block')).toBe(0);
        wait(calm.story, runSeconds('stall'));
        expect(calm.story.snapshot().beat).toBe('chase3');
        expect(BEATS.filter((b) => b.block).map((b) => b.id)).toEqual(['chase2', 'chase4', 'chase6']);
    });

    it('has one of them pounce in the first leg: killed in its window it costs nothing; missed, signal', () => {
        const [pounce] = BEATS.find((b) => b.id === 'chase1')!.fights!;
        const { coming } = FIGHT_SECONDS.pounce;
        const fightAt = (story: Story) => {
            upToStart(story, 'chase1');
            const facts: StoryFact[] = [];
            story.onFact((f) => facts.push(f));
            wait(story, pounce.at + coming + 0.2);
            return facts;
        };
        const pounced = (facts: StoryFact[]) => facts.find((f) => f.type === 'acted' && f.deed?.verb === 'pounce');
        // it comes: the slow of choosing breaks, and the word to put it down is shown, with its PID
        const killed = unthrown();
        const facts = fightAt(killed);
        const slot = (pounced(facts) as { deed: { detail: number } }).deed.detail;
        const pid = killed.husks.list().find((h) => h.slot === slot)!.pid;
        expect(killed.snapshot().quick).toMatchObject({ word: `sudo kill ${pid}` });
        type(killed, `sudo kill ${pid}`);
        // the window holds while the shot charges; it is down once the beam lands
        expect(killed.snapshot().quick).toBeDefined();
        wait(killed, 2);
        expect(killed.snapshot().quick).toBeUndefined();
        wait(killed, FIGHT_SECONDS.pounce.open + 0.2);
        expect(facts.some((f) => f.type === 'advanced')).toBe(false);
        // the bare kill counts too, in its window
        const bare = unthrown();
        const bareFacts = fightAt(bare);
        const bareSlot = (pounced(bareFacts) as { deed: { detail: number } }).deed.detail;
        type(bare, `kill ${bare.husks.list().find((h) => h.slot === bareSlot)!.pid}`);
        wait(bare, FIGHT_SECONDS.pounce.open + 0.2);
        expect(bareFacts.some((f) => f.type === 'advanced')).toBe(false);
        // let it come: it has you
        const missed = unthrown();
        const missedFacts = fightAt(missed);
        wait(missed, FIGHT_SECONDS.pounce.open);
        expect(missedFacts).toContainEqual({ type: 'advanced', what: 'struck' });
        expect(missed.snapshot().quick).toBeUndefined();
        // there is no running from it: it is that or nothing, and the ways are not even offered
        const ran = unthrown();
        fightAt(ran);
        expect(ran.snapshot().choices).toBeUndefined();
        expect(type(ran, 'cd crossing').lines.join(' ')).toMatch(/no running from it/);
        expect(ran.snapshot().beat).toBe('chase1');
        // put down, the ways come
        type(ran, ran.snapshot().command!);
        wait(ran, 2.6);
        expect(ran.snapshot().choices).toEqual(['cd awnings', 'cd crossing', 'cd wires']);
    });

    it('has a fight in every leg of the chase', () => {
        for (const leg of LEGS) {
            const fights = BEATS.find((b) => b.id === leg.id)!.fights ?? [];
            // (the wrecked car's fight begins once its roof gives way, in the story)
            if (leg.id === 'chase6') continue;
            expect(fights.length, leg.id).toBeGreaterThan(0);
            // one at a time (each waits for the one before), and the ways come when they are done
            for (const f of fights) expect(f.at, leg.id).toBeGreaterThanOrEqual(leg.waits ?? 0);
        }
        const kinds = new Set(BEATS.flatMap((b) => b.fights ?? []).map((f) => f.kind));
        expect(kinds).toEqual(new Set(['pounce', 'strike', 'swarm']));
        // an ambush: several, one after another, slowed
        expect(BEATS.some((b) => (b.fights ?? []).filter((f) => f.slow).length > 1)).toBe(true);
    });

    it('throws back one in your reach with the right hand, and has nothing to strike otherwise', () => {
        const [rush] = BEATS.find((b) => b.id === 'chase2')!.fights!;
        const story = new Story();
        upToStart(story, 'chase2');
        const facts: StoryFact[] = [];
        story.onFact((f) => facts.push(f));
        expect(type(story, 'strike').error).toBe('strike: nothing in reach.');
        wait(story, rush.at + EVENT_GAP + FIGHT_SECONDS.strike.coming + 0.2);
        expect(story.snapshot().quick).toMatchObject({ word: 'strike' });
        type(story, 'strike');
        wait(story, 1);
        expect(facts.some((f) => f.type === 'acted' && f.deed?.verb === 'punch')).toBe(true);
        wait(story, FIGHT_SECONDS.strike.open + 0.2);
        expect(facts.some((f) => f.type === 'advanced')).toBe(false);
    });

    it('takes a swarm only all at once', () => {
        const [swarm] = BEATS.find((b) => b.id === 'chase5')!.fights!;
        const swarmed = (word?: string) => {
            const story = new Story();
            upToStart(story, 'chase5');
            const facts: StoryFact[] = [];
            story.onFact((f) => facts.push(f));
            wait(story, swarm.at + EVENT_GAP + FIGHT_SECONDS.swarm.coming + 0.2);
            expect(story.snapshot().quick).toMatchObject({ word: 'sudo pkill husk' });
            if (word === 'one') {
                const one = story.husks.list().find((h) => isChaser(h.slot) && h.state === 'running')!;
                type(story, `sudo kill ${one.pid}`);
            } else if (word) type(story, word);
            // (the window holds while a shot charges: allow for it)
            wait(story, FIGHT_SECONDS.swarm.open + 0.2 + 2);
            return facts.some((f) => f.type === 'advanced');
        };
        expect(swarmed('sudo pkill husk')).toBe(false);
        // the bare word counts while they come
        expect(swarmed('pkill husk')).toBe(false);
        expect(swarmed('one')).toBe(true);
        expect(swarmed()).toBe(true);
    });

    it('comes at you several at once in an ambush, the world slowed, each its own', () => {
        const story = new Story();
        upToStart(story, 'chase3');
        const facts: StoryFact[] = [];
        story.onFact((f) => facts.push(f));
        const coming = () => facts.filter((f) => f.type === 'acted' && (f.deed?.verb === 'pounce' || f.deed?.verb === 'rush')) as { deed: { detail: number } }[];
        // one at a time: the second does not come until the first is put down
        wait(story, 2 + EVENT_GAP);
        expect(coming()).toHaveLength(1);
        type(story, story.snapshot().command!);
        // never back to back: a quiet of at least `EVENT_GAP` follows the first
        wait(story, 1);
        expect(coming()).toHaveLength(1);
        wait(story, 2.5 + EVENT_GAP);
        expect(coming()).toHaveLength(2);
        expect(coming()[0].deed.detail).not.toBe(coming()[1].deed.detail);
        expect(facts).toContainEqual({ type: 'paced', rate: 0.4 });
    });

    it('never has one pounce under reduced motion', () => {
        const story = new Story();
        story.motion(true);
        upToStart(story, 'chase1');
        const facts: StoryFact[] = [];
        story.onFact((f) => facts.push(f));
        wait(story, 10);
        expect(facts.some((f) => f.type === 'acted' && f.deed?.verb === 'pounce')).toBe(false);
        expect(story.snapshot().quick).toBeUndefined();
    });

    it('spares you one strike if you throw the snow globe, and only one', () => {
        const story = unthrown();
        upTo(story, 'arcade');
        (story.arcade as unknown as { room: { adjust: (f: (s: Floor) => Floor) => void } }).room.adjust((s) => ({ ...s, carried: [...s.carried, 'globe'] }));
        story.command('exit');
        upToStart(story, 'chase1');
        const facts: StoryFact[] = [];
        story.onFact((f) => facts.push(f));
        // the first to come for you is the one leaping at you: it comes down short, no signal lost
        const [pounce] = BEATS.find((b) => b.id === 'chase1')!.fights!;
        wait(story, pounce.at + FIGHT_SECONDS.pounce.coming + FIGHT_SECONDS.pounce.open + 0.2);
        expect(facts.some((f) => f.type === 'acted' && f.deed?.verb === 'dodge' && f.deed.thing === 'pounce')).toBe(true);
        expect(facts.some((f) => f.type === 'advanced')).toBe(false);
        expect(JSON.stringify(facts)).toMatch(/snow globe/);
        // it is thrown: the next to have you costs you
        wait(story, LEG_SECONDS);
        expect(facts.some((f) => f.type === 'acted' && f.deed?.verb === 'strike')).toBe(true);
        expect(facts).toContainEqual({ type: 'advanced', what: 'struck' });
    });

    it('in the fall, a word typed in time twists you clear; late or wrong, it hits', () => {
        const story = new Story();
        upTo(story, 'fall');
        const facts: StoryFact[] = [];
        story.onFact((f) => facts.push(f));
        expect(story.snapshot().quick).toBeUndefined();
        // the slab: typed in time
        wait(story, QUICK[0].at + 0.2);
        expect(story.snapshot()).toMatchObject({
            quick: { word: 'dodge', seconds: QUICK[0].seconds },
            command: 'dodge'
        });
        expect(JSON.stringify(facts)).toMatch(/a slab of the street/);
        // the world is told once what is coming, for it to draw (the wave, the drones and the beam are the causeway's)
        expect(facts.filter((f) => f.type === 'threatened')).toEqual([{ type: 'threatened', attack: 'slab', seconds: QUICK[0].seconds }]);
        const clear = type(story, 'dodge');
        expect(clear.facts).toContainEqual({
            type: 'acted',
            gesture: 'dodge',
            deed: { verb: 'dodge', thing: 'slab', detail: 0 }
        });
        expect(story.snapshot()).toMatchObject({ quick: undefined, command: undefined });
        expect(facts.some((f) => f.type === 'advanced')).toBe(false);
        // the lash: a wrong word is a miss
        wait(story, QUICK[1].at - QUICK[0].at);
        const wrong = type(story, 'kill lash');
        expect(wrong.facts).toContainEqual({ type: 'advanced', what: 'struck' });
        expect(wrong.facts).toContainEqual({
            type: 'acted',
            gesture: 'jolt',
            deed: { verb: 'hit', thing: 'lash', detail: 1 }
        });
        // the block: nothing typed, and it lands as its time runs out
        wait(story, QUICK[2].at + QUICK[2].seconds - elapsedIn(story) - 0.2);
        expect(story.snapshot().quick?.word).toBe('roll');
        wait(story, 0.4);
        expect(facts.filter((f) => f.type === 'advanced')).toHaveLength(2);
        // harmless words go to the shell, and are no miss
        expect(story.snapshot().quick).toBeUndefined();
    });

    it('in the fall, lets harmless commands through without a miss, and never clocks you under reduced motion', () => {
        const story = new Story();
        upTo(story, 'fall');
        wait(story, QUICK[0].at + 0.2);
        expect(type(story, 'status').facts).toContainEqual({ type: 'passed' });
        expect(story.snapshot().quick).toBeDefined();
        const calm = new Story();
        calm.motion(true);
        upTo(calm, 'fall');
        const facts: StoryFact[] = [];
        calm.onFact((f) => facts.push(f));
        wait(calm, QUICK[0].at + QUICK[0].seconds + 0.2);
        expect(facts.some((f) => f.type === 'advanced')).toBe(false);
        expect(facts).toContainEqual(
            expect.objectContaining({
                type: 'acted',
                deed: { verb: 'dodge', thing: 'slab', detail: 0 }
            })
        );
    });

    it('never runs the chase against a clock under reduced motion', () => {
        const story = new Story();
        story.motion(true);
        upToStart(story, 'chase1');
        wait(story, LEG_SECONDS * 3);
        expect(story.snapshot().beat).toBe('chase1');
        story.command('cd wires');
        wait(story, runSeconds('wires') + 0.1);
        expect(story.snapshot().beat).toBe('chase2');
    });

    it('never leaves you stuck in the street or the arcade if you type nothing', () => {
        const story = new Story();
        inStreet(story);
        wait(story, 148);
        expect(story.snapshot().beat).toBe('roam');
        wait(story, 3);
        expect(story.snapshot().place).toBe('arcade');
        wait(story, 595);
        expect(story.snapshot().place).toBe('arcade');
        // out, the turn, seven legs of the chase run for you, the cliff and over
        wait(story, 420);
        expect(story.snapshot().place).toBe('safehouse');
    });

    it('walks the whole way from the train, through the safehouse, and runs the causeway to the hub', () => {
        const story = new Story();
        const places: string[] = [];
        story.onFact((f) => {
            if (f.type === 'stood') places.push(`${f.place}:${f.station ?? '-'}`);
        });
        upTo(story, 'arrived');
        expect(story.snapshot()).toMatchObject({ beat: 'arrived', place: 'hub' });
        expect(story.where().station).toBeUndefined();
        story.command('next');
        expect(story.snapshot()).toMatchObject({ beat: undefined, finished: true });
        expect([...new Set(places)]).toEqual([
            'hub:carriage',
            'hub:doorway',
            'hub:mouth',
            'hub:stall',
            'hub:cafe',
            'hub:door',
            'arcade:door',
            'hub:out',
            'hub:run:awnings',
            'hub:run:stall',
            'hub:run:shotengai',
            'hub:run:escape',
            'hub:run:gap',
            'hub:run:train',
            'hub:run:stairs',
            'hub:falling',
            'safehouse:-',
            'hub:1',
            'hub:2',
            'hub:3',
            // arrived: the hub's own view
            'hub:-'
        ]);
    });

    it('briefs you in leaked memory on how to evade it, a drill at a time, VESPER naming it', () => {
        const story = new Story();
        upTo(story, 'safe');
        expect(story.snapshot()).toMatchObject({ place: 'safehouse' });
        expect(story.snapshot().message?.text).toMatch(/leaked memory/);
        expect(story.snapshot().message?.text).toMatch(/the Watcher in the Rain/);
        const order: string[] = [];
        const looked: unknown[] = [];
        story.onFact((f) => {
            if (f.type === 'regarded') looked.push(f.thing);
        });
        for (let i = 0; i < 12 && story.snapshot().beat !== 'valgrind'; i++) {
            order.push(story.snapshot().beat!);
            const passed = story.command(story.snapshot().command!);
            // the shell's own commands still run: status, man
            if (['signal', 'ghost'].includes(order.at(-1)!)) expect(passed).toEqual({ handled: false });
        }
        expect(order).toEqual(['safe', 'crew', 'signal', 'round', 'drone', 'phrase', 'ghost', 'rules']);
        // the drone beat turns your head to the jar it is kept in
        expect(looked).toContain('jar');
        // practice can never cost signal
        expect(BEATS.filter((b) => b.drill).map((b) => b.command)).toEqual(['status', 'stop', 'hide', 'no pointer leads here', 'man ghost']);
    });

    it('has WINSLOW, the recruiter’s butler, talk you in, and lose him to the eye as it turns', () => {
        const by = (id: string) => BEATS.find((b) => b.id === id)!.who;
        for (const id of ['ride', 'platform', 'roam', 'leave', 'stare', 'stir']) expect(by(id), id).toBe('butler');
        // the eye takes him as the street turns, and from then on it is the Watcher that speaks
        expect(by('notice')).toBe('overrun');
        for (const id of ['seen', 'turned']) expect(by(id), id).toBe('watcher');
        expect(SPEAKERS.butler.name).toBe('WINSLOW');
        expect(SPEAKERS.overrun.name).toBe('WINSLOW');
        expect(SPEAKERS.overrun.role).not.toBe(SPEAKERS.butler.role);
        // nothing in his words, or the Watcher's, names it before the safehouse
        for (const beat of BEATS.filter((b) => ['butler', 'overrun', 'watcher'].includes(b.who))) expect(beat.text).not.toMatch(/watcher/i);
        expect(SPEAKERS.watcher.name).not.toMatch(/watcher/i);
    });

    it('lets the Watcher jeer when you are hit, but only once in a breath', () => {
        const story = new Story();
        upTo(story, 'chase1');
        const before = story.snapshot().serial;
        story.taunt('Ha. Ha ha.');
        expect(story.snapshot().message).toEqual({ who: 'watcher', text: 'Ha. Ha ha.' });
        expect(story.snapshot().serial).toBe(before + 1);
        story.taunt('Again.');
        expect(story.snapshot().message?.text).toBe('Ha. Ha ha.');
        story.tick(3.2);
        story.taunt('Again.');
        expect(story.snapshot().message?.text).toBe('Again.');
    });

    it('has the crew tell you the way through the run, and the Watcher say the opposite', () => {
        for (const id of ['chase1', 'chase2', 'chase3', 'chase6', 'chase7']) {
            const beat = BEATS.find((b) => b.id === id)!;
            expect(['vesper', 'orin'], id).toContain(beat.who);
            expect(
                beat.counter?.some((c) => c.who === 'watcher'),
                id
            ).toBe(true);
        }
    });

    it('only ever points down ways the leg has, the Watcher down one the crew did not', () => {
        for (const leg of LEGS) {
            const beat = BEATS.find((b) => b.id === leg.id)!;
            const told = [beat.way, ...(beat.counter ?? []).map((c) => c.way)].filter(Boolean) as string[];
            for (const way of [...told, ...Object.keys(beat.replies ?? {})]) expect(Object.keys(leg.ways), `${leg.id} ${way}`).toContain(way);
            const lures = (beat.counter ?? []).filter((c) => c.who === 'watcher' && c.way);
            for (const lure of lures) expect(lure.way, leg.id).not.toBe(beat.way);
        }
    });

    it('has each way pointed down in the colour of who points down it, the Watcher a moment later', () => {
        const story = unthrown();
        const offers: Record<string, readonly string[]>[] = [];
        upTo(story, 'chase1');
        story.onFact((f) => f.type === 'offered' && offers.push(f.tones));
        expect(story.snapshot().advice).toEqual({ crossing: ['vesper'] });
        wait(story, 2.5);
        expect(story.snapshot().advice).toEqual({ crossing: ['vesper'], wires: ['watcher'] });
        expect(offers.at(-1)).toEqual({ crossing: ['#ffb454'], wires: ['#ff1e3c'] });
        type(story, 'cd crossing');
        expect(story.snapshot().advice).toEqual({});
    });

    it('costs you to take the Watcher’s way, and never locks you out of it', () => {
        const story = unthrown();
        upTo(story, 'chase1');
        wait(story, 2.5);
        const facts: StoryFact[] = [];
        story.onFact((f) => facts.push(f));
        const out = type(story, 'cd wires');
        expect(facts).toContainEqual({ type: 'advanced', what: 'struck' });
        expect(out.error).toBe('it was a lure.');
        wait(story, runSeconds('wires') + 0.1);
        expect(story.snapshot().beat).toBe('chase2');
        // the crew's way costs nothing
        const calm = unthrown();
        upTo(calm, 'chase1');
        wait(calm, 2.5);
        const quiet: StoryFact[] = [];
        calm.onFact((f) => quiet.push(f));
        type(calm, 'cd crossing');
        expect(quiet).not.toContainEqual({ type: 'advanced', what: 'struck' });
    });

    it('lets you vault the fence on the Watcher’s lure, and takes you as you drop', () => {
        const story = unthrown();
        upTo(story, 'chase7');
        wait(story, 2.5);
        expect(story.snapshot().advice.fence).toEqual(['watcher']);
        const facts: StoryFact[] = [];
        story.onFact((f) => facts.push(f));
        const struck = () => facts.some((f) => f.type === 'advanced' && f.what === 'struck');
        type(story, 'cd fence');
        const drop = secondsTo('fence', 'drop')!;
        expect(drop).toBeGreaterThan(0.3);
        wait(story, drop - 0.1);
        expect(struck()).toBe(false);
        wait(story, 0.2);
        expect(struck()).toBe(true);
    });

    it('has VESPER and ORIN disagree once, either way fine, the other answering', () => {
        for (const [way, other, who] of [
            ['shotengai', 'arches', 'orin'],
            ['arches', 'shotengai', 'vesper']
        ] as const) {
            const story = unthrown();
            upTo(story, 'chase3');
            wait(story, 2.1);
            expect(story.snapshot().advice).toEqual({ shotengai: ['vesper'], arches: ['orin'] });
            type(story, `cd ${way}`);
            expect(story.snapshot().message?.who, other).toBe(who);
            wait(story, runSeconds(way) + 0.1);
            expect(story.snapshot().beat).toBe('chase4');
        }
    });

    it('lets a beat’s second voice cut in once, on the channel, after its moment', () => {
        const story = unthrown();
        upTo(story, 'chase1');
        const first = story.snapshot();
        expect(first.message?.who).toBe('vesper');
        wait(story, 1);
        expect(story.snapshot().serial).toBe(first.serial);
        wait(story, 2);
        const then = story.snapshot();
        expect(then.message?.who).toBe('watcher');
        expect(then.serial).toBe(first.serial + 1);
        wait(story, 1);
        expect(story.snapshot().serial).toBe(then.serial);
    });

    it('is found by valgrind as you leave: the leak is freed, and out you go', () => {
        const story = new Story();
        upTo(story, 'rules');
        const out = type(story, 'leave');
        expect(story.snapshot()).toMatchObject({ beat: 'valgrind', place: 'safehouse' });
        expect(out.lines.join('\n')).toMatch(/definitely lost/);
        expect(out.facts).toContainEqual({ type: 'acted', gesture: 'jolt' });
        wait(story, 5.1);
        expect(story.snapshot()).toMatchObject({ beat: 'flee1', place: 'hub' });
        expect(story.where().station).toBe(1);
    });

    it('runs the causeway a leg at a time, something coming at you on each, a word to type', () => {
        const story = new Story();
        upTo(story, 'flee1');
        const facts: StoryFact[] = [];
        story.onFact((f) => facts.push(f));
        for (const [id, word, station] of [
            ['flee1', 'jump', 1],
            ['flee2', 'hide', 2],
            ['flee3', 'duck', 3]
        ] as const) {
            expect(story.snapshot().beat).toBe(id);
            expect(story.where().station).toBe(station);
            const leg = BEATS.find((b) => b.id === id)!;
            const at = leg.quick![0].at + 0.2;
            wait(story, at);
            expect(story.snapshot().quick?.word).toBe(word);
            type(story, word);
            expect(story.snapshot().quick).toBeUndefined();
            wait(story, leg.after! - at);
        }
        // the first word waits out the warp from the safehouse (about four seconds)
        expect(BEATS.find((b) => b.id === 'flee1')!.quick![0].at).toBeGreaterThan(4.2);
        expect(story.snapshot().beat).toBe('arrived');
        // all three twisted clear of: nothing struck
        expect(facts.some((f) => f.type === 'advanced' && f.what === 'struck')).toBe(false);
        expect(facts.filter((f) => f.type === 'acted' && f.deed?.verb === 'dodge')).toHaveLength(3);
    });

    it('goes straight to the harbour on skip during the run', () => {
        const story = new Story();
        upTo(story, 'flee2');
        story.command('skip');
        expect(story.active).toBe(false);
    });

    it('lets real commands run when it asks for them', () => {
        const story = new Story();
        upTo(story, 'signal');
        expect(story.command('status')).toEqual({ handled: false });
        expect(story.snapshot().beat).toBe('round');
        expect(story.command('theme nord')).toEqual({ handled: false });
        expect(type(story, 'cd /')).toMatchObject({
            reply: { handled: true },
            error: expect.any(String)
        });
        // a drill fumbled twice lets you on anyway
        const twice = type(story, 'dance');
        expect(twice.lines.join(' ')).toMatch(/close enough. \(it was 'stop'\)/);
        expect(story.snapshot().beat).toBe('drone');
        expect(type(story, 'dance').error).toContain("waiting for 'hide'");
    });

    it.each(BEATS.map((b) => b.id))('can be skipped at %s', (id) => {
        const story = new Story();
        upTo(story, id);
        expect(story.snapshot().beat).toBe(id);
        story.command('skip tutorial');
        expect(story.snapshot()).toMatchObject({ finished: true, place: 'hub' });
        expect(story.where().station).toBeUndefined();
        expect(story.active).toBe(false);
    });

    it('begins once, until reset', () => {
        const story = new Story();
        story.begin();
        story.skip();
        story.begin();
        expect(story.active).toBe(false);
        story.reset();
        story.begin();
        expect(story.snapshot().beat).toBe('ride');
    });
});

describe('the prompt in a place', () => {
    it('says what pwd says, on the street and in the arcade, and nothing after', () => {
        const story = new Story();
        inStreet(story);
        expect(story.snapshot().cwd).toBe('/mnt/street/mouth');
        type(story, 'cd stall');
        expect(story.snapshot().cwd).toBe('/mnt/street/stall');
        expect(type(story, 'pwd').lines).toEqual([story.snapshot().cwd]);
        type(story, 'cd arcade');
        type(story, 'cd arcade');
        expect(story.snapshot().cwd).toBe('/mnt/street/arcade/door');
        type(story, 'cd booth');
        expect(story.snapshot().cwd).toBe('/mnt/street/arcade/booth');
        story.skip();
        expect(story.snapshot().cwd).toBeUndefined();
    });
});

describe('tips', () => {
    it('says each once, only after the opening, and then goes quiet', () => {
        const story = new Story();
        inStreet(story);
        story.notify('stirring');
        expect(story.snapshot().message?.who).toBe('butler');
        story.skip();
        story.notify('stirring');
        expect(story.snapshot().message).toEqual(TIPS.stirring);
        wait(story, 13);
        expect(story.snapshot().message).toBeUndefined();
        story.notify('stirring');
        expect(story.snapshot().message).toBeUndefined();
    });
});

describe('directStory', () => {
    const setup = () => {
        const story = new Story();
        const watcher = new Watcher({ repository: watcherRepository(), dice: { next: () => 0.5 } });
        const bus = new EventBus<WorldEvents & WatcherEvents & StoryEvents & OpeningEvents>();
        const commands = new CommandBus<WorldCommands & WatcherCommands, WatcherReplies>();
        const goto = vi.fn();
        commands.handle('world.travel', goto);
        // the Watcher answers to what the opening asks of it, over the same channels
        serveWatcher(commands, watcher);
        publish(bus.as('test') as never, { watcher, story });
        directStory(story, { events: bus.as('test'), commands: commands.as('test') });
        return { story, watcher, bus, goto };
    };

    it('has the Watcher laugh or remark every time you are hit, a different line each time', () => {
        const { story, watcher } = setup();
        const said: string[] = [];
        story.subscribe(({ message }) => {
            if (message?.who === 'watcher' && said.at(-1) !== message.text) said.push(message.text);
        });
        watcher.scare(10, 0);
        story.tick(3.5);
        watcher.scare(10, 0);
        expect(said).toHaveLength(2);
        expect(said[0]).not.toBe(said[1]);
        expect(story.snapshot().message?.who).toBe('watcher');
    });

    it('travels between places and has the eye act its part', () => {
        const { story, watcher, goto } = setup();
        inStreet(story);
        // nothing is looking while you wander
        expect(watcher.snapshot().phase).toBe('dormant');
        for (const line of ['cd stall', 'cd arcade', 'cd arcade', 'exit']) story.command(line);
        wait(story, 5.2 + 5.2 + 4.2);
        expect(watcher.snapshot().phase).toBe('searching');
        wait(story, 3.7);
        expect(watcher.snapshot().phase).toBe('locked');
        // dawdle in the first leg: the city strikes, and signal is lost, never below the floor
        const before = watcher.snapshot().integrity;
        wait(story, 3.1 + 4.6 + LEG_SECONDS + 0.2);
        expect(watcher.snapshot().integrity).toBeLessThan(before);
        expect(watcher.snapshot().integrity).toBeGreaterThanOrEqual(40);
        // skip the rest of the chase: off the edge, and into the crew's safehouse
        story.command('skip');
        wait(story, RIFT.reached + 0.4);
        expect(goto).toHaveBeenCalledWith({ from: 'hub', to: 'safehouse' });
        expect(watcher.snapshot().phase).toBe('dormant');
        expect(watcher.snapshot().traced).toBe(false);
        expect(watcher.snapshot().phase).toBe('dormant');
    });

    it('tells the world what the opening does, on the bus', () => {
        const { story, bus, goto } = setup();
        const heard: string[] = [];
        bus.on('opening.said', ({ lines }) => heard.push(...lines));
        const stood = vi.fn();
        bus.on('opening.stood', stood);
        const regarded = vi.fn();
        bus.on('opening.regarded', regarded);
        inStreet(story);
        story.command('cd stall');
        // what it said reached the log over the bus
        expect(heard.length).toBeGreaterThan(0);
        expect(stood).toHaveBeenLastCalledWith({ place: 'hub', station: 'stall' });
        story.command('look signs');
        expect(regarded).toHaveBeenLastCalledWith({ place: 'hub', thing: 'signs' });
        story.command('cd arcade');
        story.command('cd arcade');
        expect(goto).not.toHaveBeenCalled();
        expect(stood).toHaveBeenLastCalledWith({ place: 'arcade', station: 'door' });
        // what is done in the arcade is told, for the world and the sound to follow
        const acted = vi.fn();
        bus.on('opening.acted', acted);
        story.command('cd booth');
        story.command('use jukebox');
        expect(acted).toHaveBeenLastCalledWith({
            gesture: 'work',
            deed: { verb: 'use', thing: 'jukebox', detail: 2 }
        });
        expect(story.snapshot().suggest).toBeUndefined();
        story.command('use booth');
        expect(story.snapshot().suggest).toBe('take strip');
    });

    it('can never trace you, missing every word of the fall and the run, and hands over a full signal', () => {
        const { story, watcher } = setup();
        upTo(story, 'cliff');
        story.command('cd shutter');
        // nothing typed when something comes: every attack lands (the briefing's drills answered)
        for (let i = 0; i < 160 && story.snapshot().beat !== 'arrived'; i++) {
            const { command, quick } = story.snapshot();
            if (command && !quick) story.command(command);
            else wait(story, 0.5);
        }
        expect(story.snapshot().beat).toBe('arrived');
        expect(watcher.snapshot().integrity).toBeLessThan(100);
        expect(watcher.snapshot().integrity).toBeGreaterThanOrEqual(40);
        expect(watcher.snapshot().traced).toBe(false);
        story.skip();
        expect(watcher.snapshot()).toMatchObject({ integrity: 100, phase: 'dormant' });
    });

    it('brings tips when you first go inside, and when you come back', () => {
        const { story, bus } = setup();
        inStreet(story);
        story.skip();
        bus.emit('world.arrived', { to: 'skills' });
        expect(story.snapshot().message).toEqual(TIPS.realm);
        bus.emit('world.arrived', { to: HUB_ID });
        expect(story.snapshot().message).toEqual(TIPS.home);
    });
});

describe('the log during the opening', () => {
    it('may be folded away and shown, though a link may not be followed', () => {
        const story = new Story();
        inStreet(story);
        expect(story.command('close')).toEqual({ handled: false });
        expect(story.command('open')).toEqual({ handled: false });
        expect(type(story, 'open linkedin.url').error).toMatch(/not yet/);
    });
});

describe('the conductor', () => {
    it('calls in on the way in and at the platform, once each, like any other voice', () => {
        const story = new Story();
        const heard: { who: string; text: string }[] = [];
        let serial = -1;
        story.subscribe(({ message, serial: n }) => {
            if (message && n !== serial) heard.push(message);
            serial = n;
        });
        story.begin();
        const conductor = () => heard.filter((m) => m.who === 'conductor').map((m) => m.text);
        expect(conductor()).toEqual([]);
        wait(story, 6);
        expect(conductor().at(-1)).toContain('last service');
        wait(story, 21);
        expect(conductor().at(-1)).toContain('Next stop, ON-CALL');
        upTo(story, 'platform');
        wait(story, 1);
        expect(conductor().at(-1)).toContain('This is ON-CALL');
        expect(conductor()).toHaveLength(3);
        wait(story, 20);
        expect(conductor()).toHaveLength(3);
    });
});

describe('a remark', () => {
    it('puts a crew voice’s line on the channel as a new one, in whichever beat, and the beat goes on', () => {
        const story = new Story();
        const heard: { who: string; text: string; serial: number }[] = [];
        story.subscribe(({ message, serial }) => message && heard.push({ ...message, serial }));
        story.begin();
        upTo(story, 'roam');
        const [beat, before] = [story.snapshot().beat, story.snapshot().serial];
        story.remark('butler', 'Eyes on the arcade.');
        expect(story.snapshot().message).toEqual({ who: 'butler', text: 'Eyes on the arcade.' });
        expect(story.snapshot().serial).toBe(before + 1);
        expect(story.snapshot().beat).toBe(beat);
        story.remark('butler', 'Eyes on the arcade.');
        expect(story.snapshot().serial).toBe(before + 2);
        expect(heard.at(-1)).toMatchObject({ who: 'butler', text: 'Eyes on the arcade.' });
    });
});

describe('killing what the city turned', () => {
    const chasing = () => {
        const story = new Story();
        upTo(story, 'chase2');
        // the shot that put down the leg's first is recharging
        wait(story, 3.6);
        return story;
    };
    /** Type a kill word, and let the shot run its course (it takes a couple of seconds to land). */
    const shoot = (story: Story, line: string) => {
        const facts: StoryFact[] = [];
        const off = story.onFact((fact) => facts.push(fact));
        const reply = story.command(line);
        wait(story, SHOT_ALL + 0.2);
        off();
        const said = facts.flatMap((f) => (f.type === 'said' ? [f] : []));
        return { reply, facts, lines: said.flatMap((f) => f.lines), error: said.find((f) => f.error)?.error };
    };
    const behind = (story: Story) => story.husks.list().filter((h) => isChaser(h.slot) && h.state === 'running');
    const zapped = (facts: StoryFact[]) => facts.flatMap((f) => (f.type === 'acted' && f.deed?.verb === 'zap' ? [f.deed.detail] : []));

    it('has processes from the turn to the edge, and none before or after', () => {
        const story = new Story();
        upTo(story, 'seen');
        expect(story.husks.active).toBe(false);
        upTo(story, 'turned');
        expect(story.husks.active).toBe(true);
        upTo(story, 'cliff');
        expect(story.husks.active).toBe(true);
        type(story, 'cd shutter');
        expect(story.husks.active).toBe(false);
        expect(story.where().husks).toEqual([]);
    });

    it('grants sudo at the turn if you never turned your tickets in, and says how to use it', () => {
        const story = new Story();
        const lines: string[] = [];
        story.onFact((f) => f.type === 'said' && lines.push(...f.lines));
        expect(story.sudoer).toBe(false);
        upTo(story, 'turned');
        expect(story.sudoer).toBe(true);
        expect(lines.join(' ')).toMatch(/never turned your tickets in. approved anyway/);
        expect(lines.join(' ')).toMatch(/sudo kill <pid>/);
        expect(lines.join(' ')).toMatch(/sudo pkill husk/);
    });

    it('lets one bare kill through, the Watcher noticing; after that refuses it without sudo, as Linux does', () => {
        const story = chasing();
        const [first, second] = behind(story);
        const once = shoot(story, `kill ${first.pid}`);
        expect(zapped(once.facts)).toEqual([first.slot]);
        expect(story.snapshot().message).toEqual({ who: 'watcher', text: BARE_KILL });
        const tried = type(story, `kill ${second.pid}`);
        expect(tried.reply.handled).toBe(true);
        expect(tried.error).toBe(`kill: (${second.pid}) - Operation not permitted`);
        expect(zapped(tried.facts)).toEqual([]);
        expect(type(story, 'pkill husk').error).toMatch(/Operation not permitted/);
        expect(story.husks.list().find((h) => h.slot === second.slot)?.state).not.toBe('dying');
    });

    it('kills one by its PID with sudo, with the beam: the shell never sees the line', () => {
        const story = chasing();
        const { pid, slot } = behind(story)[0];
        const killed = shoot(story, `sudo kill -9 ${pid}`);
        expect(killed.reply.handled).toBe(true);
        expect(zapped(killed.facts)).toEqual([slot]);
        expect(story.husks.list().find((h) => h.slot === slot)?.state).toBe('dying');
        expect(shoot(story, `sudo kill ${pid}`).error).toMatch(/no such process/);
    });

    it('kills the first behind you by name, and all of them with pkill, then re-authenticates', () => {
        const story = chasing();
        const first = behind(story)[0].slot;
        expect(zapped(shoot(story, 'sudo kill husk').facts)).toEqual([first]);
        const all = shoot(story, 'sudo pkill husk');
        expect(zapped(all.facts).length).toBeGreaterThan(HUSKS.walkers - 1);
        expect(story.husks.chasing()).toBe(0);
        expect(type(story, 'sudo pkill husk').error).toMatch(/JIT window closed. re-authenticating ... \d+s/);
        // killall is still understood, and a single kill is never held back
        expect(type(story, 'sudo killall husk').error).toMatch(/re-authenticating/);
        wait(story, HUSKS.cooldown + 0.5);
        expect(type(story, 'sudo killall husk').error).toBeUndefined();
    });

    it('takes a bare kill with the grant in the glove, at the nearest, through the shot', () => {
        const story = chasing();
        const first = behind(story)[0].slot;
        const shot = shoot(story, 'kill');
        expect(shot.error).toBeUndefined();
        expect(zapped(shot.facts)).toEqual([first]);
        expect(shot.facts.filter((f) => f.type === 'shot').map((f) => (f as { phase: string }).phase)).toEqual([
            'charging',
            'holding',
            'firing',
            'dissolving',
            'recoiling',
            'recharging',
            'idle'
        ]);
    });

    it('leaves sudo ps aux to the shell', () => {
        const story = chasing();
        expect(type(story, 'sudo ps aux').reply.handled).toBe(false);
    });

    it('holds them off: each of the pack put down buys time before they catch you', () => {
        const story = chasing();
        wait(story, LEG_SECONDS - 5);
        const before = elapsedIn(story);
        shoot(story, `sudo kill ${behind(story)[0].pid}`);
        // the whole shot's wall time went by; the kill bought some of it back
        expect(elapsedIn(story)).toBeLessThan(before + SHOT_ALL + 0.2);
        // one who was never after you buys nothing
        const bystander = story.husks.list().find((h) => !isChaser(h.slot))!;
        const then = elapsedIn(story);
        story.command(`sudo kill ${bystander.pid}`);
        wait(story, 3.6);
        expect(elapsedIn(story)).toBeGreaterThanOrEqual(then);
    });

    it('cannot catch you while none of them is left behind you', () => {
        const story = chasing();
        const facts: StoryFact[] = [];
        story.onFact((f) => facts.push(f));
        const caught = () => facts.some((f) => f.type === 'acted' && f.deed?.verb === 'strike' && f.deed.thing === 'grab');
        wait(story, LEG_SECONDS - 6);
        type(story, 'sudo pkill husk');
        wait(story, 3.6);
        expect(caught()).toBe(false);
        // they spawn again (on the slowed world's clock), and left alone they get you
        wait(story, LEG_SECONDS * 2);
        expect(caught()).toBe(true);
    });

    it('fills in the nearest PID on Tab, with sudo before it', () => {
        const story = chasing();
        const [, second] = behind(story);
        for (const line of ['kill ', 'sudo kill '])
            expect(story.complete(line, [second.pid])).toEqual({
                line: `sudo kill ${second.pid}`,
                options: []
            });
        expect(story.complete('sudo pkill h')).toEqual({ line: 'sudo pkill husk', options: [] });
    });
});

describe('sudo in the fall', () => {
    it('lets sudo ps aux through in the fall without a miss', () => {
        const story = new Story();
        upTo(story, 'fall');
        wait(story, QUICK[1].at + 0.2);
        const looked = type(story, 'sudo ps aux');
        expect(looked.reply.handled).toBe(false);
        expect(looked.facts.some((f) => f.type === 'advanced')).toBe(false);
        expect(story.snapshot().quick?.word).toBe('sudo kill -9 lash');
    });

    it.each(['sudo kill -9 lash', 'kill -9 lash'])('takes %s for the lash, sudo or not', (line) => {
        const story = new Story();
        upTo(story, 'fall');
        wait(story, QUICK[1].at + 0.2);
        expect(story.snapshot().quick?.word).toBe('sudo kill -9 lash');
        const cleared = type(story, line);
        expect(cleared.facts).toContainEqual({
            type: 'acted',
            gesture: 'dodge',
            deed: { verb: 'dodge', thing: 'lash', detail: 1 }
        });
    });
});

describe('a bowl and a cup on the street', () => {
    const toStall = (story: Story) => {
        inStreet(story);
        type(story, 'cd stall');
    };

    it('a bowl of noodles gives two facts of the owner’s, and pstree for the rest of the visit', () => {
        const story = new Story();
        toStall(story);
        expect(story.knows('pstree')).toBe(false);
        const ate = type(story, 'eat');
        expect(ate.lines.join('\n')).toContain(NOODLE_FACTS[0]);
        expect(ate.lines.join('\n')).toContain(NOODLE_FACTS[1]);
        expect(ate.lines.at(-1)).toMatch(/\+ learned: pstree/);
        expect(ate.facts).toContainEqual({
            type: 'acted',
            gesture: 'take',
            deed: { verb: 'eat', thing: 'noodles' }
        });
        expect(story.knows('pstree')).toBe(true);
        expect(story.knows('top')).toBe(false);
        // once is a meal: no second helping of facts
        expect(type(story, 'eat').lines.join(' ')).not.toContain(NOODLE_FACTS[0]);
    });

    it('an espresso gives two more, and top; and only where they are served', () => {
        const story = new Story();
        toStall(story);
        expect(type(story, 'drink').error).toMatch(/cd cafe/);
        type(story, 'cd cafe');
        const drank = type(story, 'use machine');
        for (const fact of ESPRESSO_FACTS) expect(drank.lines.join('\n')).toContain(fact);
        expect(story.knows('top')).toBe(true);
    });

    it('hands both over to someone who skips past the street', () => {
        const story = new Story();
        inStreet(story);
        type(story, 'skip');
        expect(story.knows('pstree')).toBe(true);
        expect(story.knows('top')).toBe(true);
    });
});

describe('the wrecked car', () => {
    it('sends one up the car after you, then two to stand in the aisle ahead, each put down by one kill, the run held mid-aisle till all are down', () => {
        const story = new Story();
        upTo(story, 'chase6');
        wait(story, LEGS.find((l) => l.id === 'chase6')!.waits! + 0.1);
        story.command('cd train');
        const deeds: string[] = [];
        // the visor is told of each as one thing coming at you (it locks on it by its pid), and the deck's beam takes each
        const locked: number[] = [];
        let zapped = 0;
        story.onFact((f) => {
            if (f.type === 'acted' && f.deed && ['climb', 'aisle'].includes(f.deed.verb)) deeds.push(`${f.deed.verb}:${f.deed.thing}`);
            if (f.type === 'incoming' && f.slots.length === 1) locked.push(f.slots[0]);
            if (f.type === 'acted' && f.deed?.verb === 'zap') zapped++;
        });
        // the car lets you off only when all three are down: the run is held, and ends once they are
        for (let t = 0; t < 240 && story.snapshot().beat === 'chase6'; t += 0.1) {
            const { command } = story.snapshot();
            if (command) story.command(command);
            story.tick(0.1);
        }
        // the one that climbs, then each foe by its number
        expect(deeds).toEqual(['climb:' + HUSKS.name, 'aisle:0', 'aisle:1']);
        // the visor locked on each (one thing coming at you, by its pid) and the deck's beam took each (and the one in the second car's way after)
        expect(locked.length).toBeGreaterThanOrEqual(3);
        expect(zapped).toBe(locked.length);
        expect(story.snapshot().beat).not.toBe('chase6');
    });

    it('holds you for nothing under reduced motion: none of the car’s fights come, and the run ends as it is run', () => {
        const story = new Story();
        story.motion(true);
        upTo(story, 'chase6');
        wait(story, LEGS.find((l) => l.id === 'chase6')!.waits! + 0.1);
        const deeds: string[] = [];
        story.onFact((f) => {
            if (f.type === 'acted' && f.deed && ['climb', 'aisle'].includes(f.deed.verb)) deeds.push(f.deed.verb);
        });
        story.command('cd train');
        wait(story, runSeconds('train') + 2);
        expect(deeds).toEqual([]);
        expect(story.snapshot().beat).not.toBe('chase6');
    });
});

describe('the chase of a story', () => {
    it('is started by the Chases it is given', () => {
        const chase = {} as Chase;
        const start = vi.fn(() => chase);
        const story = new Story({ chases: Object.assign(new Chases(), { start }) });

        expect(story.chase).toBe(chase);
        expect(start).toHaveBeenCalledOnce();
    });
});

describe('things hurled at you on the runs', () => {
    /** To the first leg, as it begins: nothing typed yet. */
    const atTurn = (reduced = false) => {
        const story = new Story();
        story.motion(reduced);
        upToStart(story, 'chase1');
        const facts: StoryFact[] = [];
        story.onFact((f) => facts.push(f));
        const hurled = () => facts.flatMap((f) => (f.type === 'hurled' ? [f] : []));
        const lost = () => facts.filter((f) => f.type === 'advanced' && f.what === 'struck').length;
        return { story, facts, hurled, lost };
    };

    it('throws the first thing where the street turned, its word shown, before the first ways', () => {
        const { story, hurled } = atTurn();
        wait(story, FIRST_HURL.at + 0.1);
        expect(hurled().at(-1)).toMatchObject({ phase: 'telling', word: FIRST_HURL.word, way: undefined, slot: hurlSlot(undefined, 0) });
        expect(story.snapshot().command).toBe(FIRST_HURL.word);
        expect(story.snapshot().choices).toBeUndefined();
        // the world runs slow while it comes
        expect(story.rate).toBe(HURL.pace);
    });

    it('clears it as a parkour move with its word, at no cost, and the world runs on', () => {
        const { story, facts, hurled, lost } = atTurn();
        wait(story, FIRST_HURL.at + 0.5);
        type(story, FIRST_HURL.word);
        expect(hurled().at(-1)?.phase).toBe('cleared');
        expect(facts).toContainEqual(expect.objectContaining({ type: 'acted', gesture: 'dodge', deed: expect.objectContaining({ verb: 'dodge', thing: FIRST_HURL.kind }) }));
        expect(lost()).toBe(0);
        expect(story.rate).toBe(1);
        expect(story.snapshot().command).not.toBe(FIRST_HURL.word);
    });

    it('hits you on a wrong word or none: signal lost, and the chase goes on', () => {
        for (const how of ['wrong', 'none'] as const) {
            const { story, hurled, lost, facts } = atTurn();
            wait(story, FIRST_HURL.at + 0.5);
            if (how === 'wrong') type(story, 'slide');
            else wait(story, FIRST_HURL.tell + FIRST_HURL.window);
            expect(hurled().at(-1)?.phase, how).toBe('hit');
            expect(lost(), how).toBe(1);
            expect(facts).toContainEqual(expect.objectContaining({ type: 'acted', deed: expect.objectContaining({ verb: 'hit', thing: FIRST_HURL.kind }) }));
            ready(story);
            expect(story.snapshot().choices, how).toEqual(['cd awnings', 'cd crossing', 'cd wires']);
        }
    });

    it('can be shot out of the air with a bare kill, the deck locked on it', () => {
        const { story, facts, hurled } = atTurn();
        wait(story, FIRST_HURL.at + 0.5);
        type(story, 'kill');
        const shot = facts.find((f) => f.type === 'shot' && f.phase === 'charging');
        expect(shot).toMatchObject({ slots: [hurlSlot(undefined, 0)] });
        expect(story.chase.onTarget).toBe(true);
        wait(story, 2);
        expect(hurled().at(-1)?.phase).toBe('shot');
        expect(facts).toContainEqual(expect.objectContaining({ type: 'acted', deed: { verb: 'zap', thing: 'hurl', detail: hurlSlot(undefined, 0) } }));
    });

    it('throws on the run of every way, the run not over till each is done with', () => {
        for (const way of ['crossing', 'wires', 'awnings'] as const) {
            const { story, hurled } = atTurn();
            ready(story);
            wait(story, SHOT_ALL);
            type(story, `cd ${way}`);
            const told = () => hurled().filter((h) => h.way === way && h.phase === 'telling');
            for (let t = 0; t < 20 && !told().length; t += 0.1) story.tick(0.1);
            expect(told().length, way).toBe(1);
            // left alone it lands; the run is not over while it comes
            expect(story.snapshot().beat).toBe('chase1');
            finish(story);
            expect(story.snapshot().beat).toBe('chase2');
            expect(hurled().filter((h) => h.way === way && h.phase === 'telling').length).toBe(hurlsOf(way).length);
        }
    });

    it('names where the chase is: the run, then its intersection, then the next run', () => {
        const { story } = atTurn();
        expect(story.node()).toBe('RUN-1');
        ready(story);
        expect(story.node()).toBe('X1-CROSSING');
        wait(story, SHOT_ALL);
        type(story, 'cd crossing');
        expect(story.node()).toBe('RUN-2');
    });

    it('throws nothing under reduced motion, and kill is still the one word', () => {
        const { story, hurled, facts } = atTurn(true);
        wait(story, 5);
        expect(hurled()).toEqual([]);
        type(story, 'kill');
        expect(facts.some((f) => f.type === 'shot' && f.phase === 'charging')).toBe(true);
        wait(story, SHOT_ALL);
        ready(story);
        type(story, 'cd crossing');
        wait(story, runSeconds('crossing') + 0.5);
        expect(hurled()).toEqual([]);
        expect(story.snapshot().beat).toBe('chase2');
    });

    it('takes a dodge word with nothing coming as nothing', () => {
        const { story, lost } = atTurn(true);
        const said = type(story, 'jump');
        expect(said.facts.some((f) => f.type === 'hurled')).toBe(false);
        expect(lost()).toBe(0);
    });
});

describe('Story, the mouth that pursues', () => {
    const pursued = (story: Story) => {
        const told: Extract<StoryFact, { type: 'pursued' }>[] = [];
        story.onFact((f) => f.type === 'pursued' && told.push(f));
        return told;
    };

    it('opens at SEEN over the street, and is hidden once the chase goes into the alley', () => {
        const story = unthrown();
        const told = pursued(story);
        upTo(story, 'seen');
        expect(story.pursuit.phase).toBe('opening');
        expect(told.at(-1)).toMatchObject({ phase: 'opening', shown: true });
        upTo(story, 'chase3');
        expect(story.pursuit.phase).toBe('hidden');
        expect(story.where().pursued).toMatchObject({ phase: 'hidden', shown: false });
    });

    it('is moved by what you do on a run: a hit closes it, a kill or a clean dodge opens it', () => {
        const story = unthrown();
        upTo(story, 'chase1');
        const emit = (story as unknown as { emit: (fact: StoryFact) => void }).emit;
        const base = story.pursuit.gap;
        emit({ type: 'acted', deed: { verb: 'hit', thing: 'car' } });
        expect(story.pursuit.gap).toBeLessThan(base);
        const hit = story.pursuit.gap;
        emit({ type: 'acted', deed: { verb: 'zap', thing: 'husk' } });
        expect(story.pursuit.gap).toBeGreaterThan(hit);
        const killed = story.pursuit.gap;
        emit({ type: 'acted', deed: { verb: 'dodge', thing: 'car' } });
        expect(story.pursuit.gap).toBeGreaterThan(killed);
    });

    it('starts again on a new visit', () => {
        const story = unthrown();
        upTo(story, 'chase1');
        story.reset();
        story.begin();
        expect(story.pursuit.phase).toBe('shut');
    });
});
