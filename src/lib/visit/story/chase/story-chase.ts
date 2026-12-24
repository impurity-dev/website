/**
 * The chase and the fall, as time passes and as lines are typed: a run in hand, the fights
 * that come for you (`chase-fight.ts`), the quick-time events, and what each costs. The story
 * plays the beats; this plays what happens inside the ones that run. It reaches the story only
 * through its `ChaseHost`.
 */
import { MAX_STEP } from '#lib/core/data/time';
import { reauth } from '#lib/kit/shell';
import {
    blockOf,
    FIRST_HURL,
    HURL,
    hurlsOf,
    isHurlSlot,
    HUSKS,
    isChaseWay,
    isChaser,
    LEG_SECONDS,
    LEGS,
    legOf,
    PACE,
    quicknessOf,
    runSeconds,
    secondsTo,
    STRUCK_SECONDS,
    WRECK_WAY,
    type ChaseWay,
    type Processes,
    type Prize
} from '#lib/visit/street';
import { Shot, type ShotPhase, type ShotTarget } from './shot';
import { ChaseHurls, type ChaseDodges } from './chase-hurls';
import { ChaseFight, FIGHT_SECONDS, SLIDERS, type ChaseFightSpec, type ChaseFightState, type ChaseFightWorld } from './chase-fight';
import { BLOCK_PACE, BOUGHT, COMES, FIGHT_LINES, LOOKS_BACK, REPRIEVE, SLIDE_AFTER, SLIDER_GAP } from '#lib/visit/story/script/lines';
import type { Beat } from '#lib/visit/story/script/story-script';
import type { Step, StoryFact, StorySnapshot } from '#lib/visit/story/story';

/** What the chase asks of the story it plays inside. */
export type ChaseHost = {
    snapshot: () => StorySnapshot;
    set: (patch: Partial<StorySnapshot>) => void;
    emit: (fact: StoryFact) => void;
    /** Something to show in the log. */
    say: (lines: string[], error?: string) => void;
    /** The world runs at `rate` now (never slowed under reduced motion). */
    pace: (rate: number) => void;
    /** The processes as they are, told to whoever draws or lists them. */
    tell: () => void;
    /** Whether you carry a prize from FOUR NINES (a token: any left in your pocket). */
    holds: (prize: Prize) => boolean;
    /** The beat being played, if any. */
    beat: () => Beat | undefined;
    readonly husks: Processes;
    /** Seconds into the beat, on the wall's clock, and a way to set it: the chase buys some back. */
    elapsed: () => number;
    setElapsed: (seconds: number) => void;
    /** How fast the world runs now. */
    rate: () => number;
    /** Whether anything runs against a clock (not under reduced motion). */
    clocked: () => boolean;
};

/** Seconds (the wall's) of quiet that must pass after one thing is over (a fight, a thing thrown) before the next begins. */
export const EVENT_GAP = 3.5;

/** The least left of a run while a thing thrown on it is still coming: the run is not over till it is done with. */
const HURL_HOLD = 0.15;

export type ChaseProps = {
    host: ChaseHost;
    /** Starts the fights of the legs; a test hands in one that records. */
    fights?: ChaseFights;
    /** Throws what is thrown on a run; a test of the run's timing hands in one that throws nothing. */
    dodges?: ChaseDodges;
};

class ChaseFights {
    start = (props: ConstructorParameters<typeof ChaseFight>[0]) => new ChaseFight(props);
}

/** Starts the chase a story holds. */
export class Chases {
    start = (props: ConstructorParameters<typeof Chase>[0]) => new Chase(props);
}

export class Chase implements ChaseFightWorld {
    /** The last way run (it is where you stand in the chase). */
    ran: ChaseWay | undefined;
    /** How long the run in hand has left. */
    running: number | undefined;
    /** Seconds left of the run before the lure it was strikes (as its drop begins), if it was one. */
    private lured: number | undefined;
    private struck = false;
    fights: ChaseFight[] = [];
    /** Seconds since something last came at you. */
    private quiet = EVENT_GAP;
    /** What is thrown at you on this run (`RUN-HURL`). */
    private readonly hurls: ChaseHurls;
    /** On a run with one to stand in the way: it appears once the run has this long left. */
    private blocking: number | undefined;
    /** On the wrecked car's way: the one that follows slides in once the run has this long left (its roof has given way). */
    private sliding: number | undefined;
    /** How many of the car's sliders are down, and how long until the next comes (none: not coming). */
    private slain = 0;
    private nextSlider: number | undefined;
    /** The snow globe has been thrown (it spares you one strike). */
    private thrown = false;

    /** Whether the snow globe takes this one: it takes the first only. */
    spare = () => {
        const spared = this.host.holds('globe') && !this.thrown;
        this.thrown ||= spared;
        return spared;
    };
    /** In the fall: the quick-time event open now, and those over. */
    quickOpen: number | undefined;
    private readonly quickDone = new Set<number>();
    /** The deck's shot, and what it does where it lands (set as a kill word is typed). */
    private shot = new Shot();
    private landing: (() => void) | undefined;
    /** A `cd` typed while the deck was still on its target: it sets off once the body is gone. */
    private afterward: (() => void) | undefined;

    constructor(private readonly props: ChaseProps) {
        this.hurls = new ChaseHurls({ host: props.host, dodges: props.dodges, world: this });
    }

    private get host() {
        return this.props.host;
    }

    /** A new visit: nothing run yet, the snow globe still in hand. */
    begin = () => {
        this.thrown = false;
        this.clear();
    };

    /** Forget the run in hand. */
    clear = () => {
        this.ran = undefined;
        this.running = undefined;
        this.lured = undefined;
    };

    /** A beat begins: whatever was coming for you lands where you were, and this beat's fights are made. */
    arrive = (beat: Beat) => {
        this.armShot(beat.id);
        for (const fight of this.fights) fight.send({ type: 'left' });
        this.fights = (beat.fights ?? []).map((spec) => this.fight(spec, beat.id));
        // the run into the first intersection: the first thing comes at you where the street turned
        this.hurls.make(beat.id === 'chase1' ? [{ hurl: FIRST_HURL, way: undefined, due: (clock) => clock >= FIRST_HURL.at }] : []);
        this.running = undefined;
        this.lured = undefined;
        this.blocking = undefined;
        this.sliding = undefined;
        this.slain = 0;
        this.nextSlider = undefined;
        this.struck = false;
        this.quickOpen = undefined;
        this.quickDone.clear();
    };

    /**
     * A leg of the chase, as time passes: a run in hand goes on until you are there, and then
     * the next leg; dawdle past `LEG_SECONDS` (never under reduced motion) and the city catches
     * you: they take hold of you, signal is lost, and you are thrown on down the first way.
     */
    tick = (beat: Beat, next: Step, dt: number): Step | void => {
        this.shot.send({ type: 'tick', dt });
        // what it was charging at, or holding on, has gone (killed by another, or the husk is over)
        const at = this.shot.target;
        const gone = isHurlSlot(at?.slots[0] ?? -1) ? !this.dodges.some((d) => d.live) : !this.host.husks.list().some((h) => h.pid === at?.pid && h.state !== 'dying');
        if (at && this.shot.machine.is('charging', 'holding') && gone) this.shot.send({ type: 'lost' });
        // what is thrown at you comes first, on the wall's clock (held while the deck is on it)
        const aimed = this.shot.target && isHurlSlot(this.shot.target.slots[0] ?? -1) && this.shot.machine.is('charging', 'holding', 'firing');
        // never back to back (owner, 2026-12-24): nothing new begins until `EVENT_GAP` seconds after the last thing is over
        this.quiet = this.throwing || this.fights.some((f) => f.machine.is('coming', 'open')) ? 0 : this.quiet + dt;
        const calm = this.quiet >= EVENT_GAP;
        for (const dodge of this.dodges) dodge.send({ type: 'tick', wall: (aimed && dodge.live) || (!calm && dodge.machine.is('waiting')) ? 0 : dt });
        // one at a time: a fight waits its turn until the one before it is over (no overlaps), and while a thing is thrown or the gap runs
        let engaged = this.throwing;
        for (const fight of this.fights) {
            // the one the deck is aimed at holds its breath while the shot is away: the charge never costs the window
            const held = fight.live && this.shot.machine.is('charging', 'firing');
            if (!engaged && (calm || fight.live || fight.spec.kind === 'slide')) fight.send({ type: 'tick', dt: held ? 0 : dt * this.host.rate(), wall: held ? 0 : dt });
            engaged ||= fight.machine.is('waiting', 'coming', 'open');
        }
        // the city does not close in while there is something to do about it
        // (nor while the deck gathers a shot: the charge never costs the leg either)
        if (this.running === undefined && (engaged || this.shot.machine.is('charging', 'holding'))) this.host.setElapsed(Math.max(0, this.host.elapsed() - Math.min(MAX_STEP, dt)));
        this.windowed();
        if (this.nextSlider !== undefined && (this.nextSlider -= dt * this.host.rate()) <= 0) this.slide(beat);
        if (this.running !== undefined) {
            // the run is on the world's clock, which may be slowed; the car does not let you off
            // until all three that come up its aisle are down
            const held = this.nextSlider !== undefined || this.fights.some((f) => f.live && f.spec.kind === 'slide');
            // nor is the run over with a thing still coming at you on it
            const thrown = this.throwing && this.running <= HURL_HOLD;
            if (!thrown && (!held || this.running > 0.3)) this.running -= dt * this.host.rate();
            // a lure lets you set off, and takes you as you go over (down off the fence, say)
            if (this.lured !== undefined && (this.lured -= dt * this.host.rate()) <= 0) {
                this.lured = undefined;
                if (!this.struck) this.strike(true);
            }
            if (this.blocking !== undefined && this.running <= this.blocking) this.block(beat);
            if (this.sliding !== undefined && this.running <= this.sliding) this.slide(beat);
            return this.running <= 0 ? next : undefined;
        }
        const leg = legOf(beat.id)!;
        const waits = leg.waits ?? 0;
        if (this.host.elapsed() < waits) return;
        // with none of them left behind you, there is nobody to catch you
        if (!this.struck && !this.host.husks.chasing()) this.host.setElapsed(Math.min(this.host.elapsed(), waits + LEG_SECONDS - REPRIEVE));
        // what it waited for has happened: now its ways
        if (waits && !this.host.snapshot().choices && !this.struck) this.offer(beat);
        // a leg with fights offers its ways once they are done with
        if (!waits && !this.host.snapshot().choices && !this.struck && !engaged) this.offer(beat);
        if (!this.host.clocked() || this.host.elapsed() < waits + LEG_SECONDS) return;
        // they catch you: signal lost; a moment later you are thrown on
        if (!this.struck) this.strike();
        if (this.host.elapsed() >= waits + LEG_SECONDS + STRUCK_SECONDS) this.run(beat, beat.ways![0]);
    };

    /**
     * The city lays hold of you: signal lost (unless the snow globe takes the eye's attention
     * instead). `lured`: you went where the Watcher pointed, and it was waiting.
     */
    private strike = (lured = false) => {
        this.struck = true;
        this.host.pace(1);
        const spared = this.spare();
        if (!spared) this.host.emit({ type: 'advanced', what: 'struck' });
        this.host.emit({
            type: 'acted',
            gesture: 'jolt',
            deed: { verb: 'strike', thing: spared ? 'globe' : 'grab' }
        });
        if (spared) this.host.say(['you throw the snow globe. they stop to look into it, at a little street in the rain,', 'and the nearest hand closes a pace short.']);
        else if (lured) this.host.say(['you took its word. it was waiting there, and something long and wet flings you on.'], 'it was a lure.');
        else this.host.say(['they are on you. something long and wet coils round your ribs, squeezes, and hurls you on.'], 'they had you.');
    };

    /**
     * The fall, as time passes: each quick-time event opens at its moment (what is coming is
     * said, and the word to type shown), and runs out if nothing is typed: a hit, or under
     * reduced motion, where nothing runs against a clock, a dodge.
     */
    quickTick = () => {
        const i = this.quickOpen ?? this.quicks().findIndex((q, j) => !this.quickDone.has(j) && this.host.elapsed() >= q.at);
        if (i < 0) return;
        const quick = this.quicks()[i];
        if (this.quickOpen === undefined) {
            this.quickOpen = i;
            this.host.emit({ type: 'said', lines: [quick.coming], show: true });
            this.host.emit({ type: 'threatened', attack: quick.attack, seconds: quick.seconds });
            this.host.set({ command: quick.word });
        }
        const left = quick.at + quick.seconds - this.host.elapsed();
        if (left > 0) return this.host.set({ quick: { word: quick.word, left, seconds: quick.seconds } });
        this.resolve(i, this.host.clocked() ? 'hit' : 'dodge');
    };

    /** A quick-time event over: twisted clear, or hit (signal lost, unless the snow globe takes it). */
    resolve = (i: number, how: 'dodge' | 'hit') => {
        this.quickDone.add(i);
        this.quickOpen = undefined;
        this.host.set({ quick: undefined, command: undefined });
        const spared = how === 'hit' && this.spare();
        const landed = how === 'hit' && !spared;
        this.host.emit({
            type: 'acted',
            gesture: landed ? 'jolt' : 'dodge',
            deed: { verb: landed ? 'hit' : 'dodge', thing: this.quicks()[i].attack, detail: i }
        });
        if (landed) {
            this.host.emit({ type: 'advanced', what: 'struck' });
            return this.host.say(['it hits you. the world goes white, then red.'], 'it hit you.');
        }
        this.host.say([spared ? 'you throw the snow globe. the eye looks into it, and what was coming goes wide.' : 'you twist clear. it goes past close enough to feel.']);
    };

    /** One of them is in your way: a fight of its own, begun where the run has got to. */
    private block = (beat: Beat) => {
        this.blocking = undefined;
        this.sliding = undefined;
        this.fights.push(this.fight({ kind: 'block', at: 0, coming: beat.block!, slow: BLOCK_PACE }, beat.id));
    };

    /** The one that landed on the wrecked car's roof comes after you down its aisle: a fight of its own. */
    private slide = (beat: Beat) => {
        this.sliding = undefined;
        this.nextSlider = undefined;
        this.fights.push(
            this.fight(
                {
                    kind: 'slide',
                    at: 0,
                    coming: this.slain
                        ? 'another is coming up the aisle, sliding in on you.'
                        : 'the one that landed on the roof came through with it. it is sliding up the aisle at you, and back.'
                },
                beat.id
            )
        );
    };

    /** A fight of this leg, told to the world as it goes. */
    private fight = (spec: ChaseFightSpec, id: string): ChaseFight => {
        // later in the chase, quicker (as the pack is: `quicknessOf`)
        const leg = LEGS.findIndex((l) => l.id === id);
        const quickness = quicknessOf(leg < 0 ? 0 : leg / (LEGS.length - 1));
        const fight = (this.props.fights ?? new ChaseFights()).start({
            spec,
            world: this,
            quickness
        });
        fight.machine.onChange(({ from, to }) => this.fought(fight, from, to));
        return fight;
    };

    /**
     * The one to come for you: the first of those behind you (in view as the head comes round),
     * any of them else; never one already coming for you (an ambush is several).
     */
    /** Whether anything runs against a clock (not under reduced motion): the fights ask. */

    get clocked() {
        return this.host.clocked();
    }

    pick = () => {
        const taken = new Set(this.fights.filter((f) => f.live).map((f) => f.fighter?.slot));
        const running = this.host.husks.list().filter((h) => isChaser(h.slot) && h.state === 'running' && !taken.has(h.slot));
        const one = running.find((h) => h.slot === 0) ?? running[0];
        return one && { slot: one.slot, pid: one.pid };
    };

    /** A fight has moved on: what is seen, said and lost. */
    private fought = (fight: ChaseFight, from: ChaseFightState, to: ChaseFightState) => {
        const slot = fight.fighter?.slot;
        const { kind } = fight.spec;
        const lines = FIGHT_LINES[kind];
        if (to === 'coming') {
            this.host.emit({ type: 'said', lines: [fight.spec.coming], show: true });
            // the visor points at what is coming, and shrinks round it as it nears
            const all =
                kind === 'swarm'
                    ? this.host.husks
                          .list()
                          .filter((h) => isChaser(h.slot))
                          .map((h) => h.slot)
                    : [slot!];
            const usual = FIGHT_SECONDS[kind];
            this.host.emit({ type: 'incoming', slots: all, kind: 'attacking', seconds: (usual.coming + usual.open) * fight.quickness });
            // a block's deed names the way it stands in
            const thing = kind === 'block' ? this.ran! : HUSKS.name;
            this.host.emit({ type: 'acted', deed: { verb: COMES[kind], thing, detail: slot } });
            // all of them: a look back at what is coming
            if (kind === 'swarm') this.host.emit({ type: 'acted', deed: { verb: 'glance', thing: 'pack' } });
            // it is on you: the one thing to do is put it down (the ways come back when it is over)
            this.host.set({
                command: fight.word,
                choices: kind === 'block' || kind === 'slide' ? this.host.snapshot().choices : undefined
            });
            return this.paceFights();
        }
        if (to === 'open') return;
        const was = from === 'coming' || from === 'open';
        if (was) {
            this.host.emit({ type: 'incoming', slots: [], kind: 'attacking', seconds: 0 });
            this.host.emit({ type: 'acted', deed: { verb: 'over', thing: kind, detail: slot } });
            const other = this.fights.find((f) => f !== fight && f.live);
            this.host.set({ quick: undefined, command: other?.word });
            this.paceFights();
        }
        if (to === 'struck') {
            const spared = this.spare();
            this.host.emit({
                type: 'acted',
                gesture: spared ? 'dodge' : 'jolt',
                deed: { verb: spared ? 'dodge' : 'hit', thing: kind, detail: slot }
            });
            if (spared) return this.host.say([lines.spared]);
            this.host.emit({ type: 'advanced', what: 'struck' });
            return this.host.say([lines.struck], lines.error);
        }
        if (to === 'evaded' && was) {
            this.host.emit({ type: 'acted', deed: { verb: 'dodge', thing: kind, detail: slot } });
            this.host.say([lines.evaded]);
        }
        if (to === 'killed') this.host.say([lines.killed]);
        // the car sends three, one after another
        if (to === 'killed' && kind === 'slide' && ++this.slain < SLIDERS) this.nextSlider = SLIDER_GAP;
    };

    /**
     * How fast the world runs with fights on: as the one on wants (full speed; slowed, in an
     * ambush; all but stopped, blocked); with none on, the run's pace again, or if ways are still
     * offered, the slow of choosing.
     */
    paceFights = () => {
        const slows = [...this.fights.filter((f) => f.live).map((f) => f.spec.slow ?? 1), ...(this.throwing ? [HURL.pace] : [])];
        if (slows.length) return this.host.pace(Math.min(...slows));
        if (this.running !== undefined) this.host.pace(this.ran === WRECK_WAY ? PACE.wreck : 1);
        else if (this.host.snapshot().choices) this.host.pace(PACE.choosing);
        else this.host.pace(1);
    };

    /**
     * A new shot for a leg, quicker later in the chase. Each part of it is told (the visor draws the
     * charge, the arm and the street follow), and where it lands is where the kill takes effect.
     */
    private armShot = (id: string) => {
        const leg = LEGS.findIndex((l) => l.id === id);
        const quickness = quicknessOf(leg < 0 ? 0 : leg / (LEGS.length - 1));
        this.shot = new Shot({ quickness });
        this.landing = undefined;
        this.afterward = undefined;
        const shot = this.shot;
        shot.machine.onChange(({ to }) => this.shotMoved(shot, to));
    };

    private shotMoved = (shot: Shot, phase: ShotPhase) => {
        const seconds = phase === 'idle' ? 0 : shot.seconds(phase);
        const slots = shot.target?.slots ?? [];
        const punch = !!shot.target?.punch;
        if (phase === 'charging') this.host.pace(Math.min(this.host.rate(), shot.pace));
        // the deck arm pulls back and gathers the shot, and comes back to ready after it; a blow is the right arm's, from the start
        if (phase === 'charging') this.host.emit({ type: 'acted', deed: { verb: punch ? 'wind' : 'charge', thing: HUSKS.name, detail: slots[0] } });
        if (phase === 'recharging' && !punch) this.host.emit({ type: 'acted', deed: { verb: 'recharge', thing: HUSKS.name, detail: slots[0] } });
        this.host.emit({ type: 'shot', phase, seconds, slots, punch });
        // it lands as it fires: the beam leaves, the body is taken
        if (phase === 'firing') {
            const land = this.landing;
            this.landing = undefined;
            land?.();
        }
        if (phase === 'idle') this.landing = undefined;
        // the body is gone: now what was typed meanwhile may go
        if (phase === 'recoiling' || phase === 'idle') {
            const go = this.afterward;
            this.afterward = undefined;
            go?.();
        }
        if (phase === 'idle' || phase === 'firing') this.paceFights();
    };

    /** Whether the deck is on a lone target, from the charge to the end of its dissolve: the head stays on it (a way typed meanwhile does not turn it). */
    get onTarget() {
        const target = this.shot.target;
        return !!target && !target.punch && target.slots.length === 1 && this.shot.machine.is('charging', 'holding', 'firing', 'dissolving');
    }

    /** Set a shot going at `slots`; what it does on landing is `land`. A kill typed while it is busy is lost. */
    fire = (target: ShotTarget, land: () => void): boolean => {
        if (!this.shot.idle) {
            this.shot.send({ type: 'kill', target });
            this.host.say(['the deck is still charging.']);
            return false;
        }
        this.landing = land;
        this.shot.send({ type: 'kill', target });
        return true;
    };

    /** Whether something thrown at you is on its way now (told or open). */
    get throwing() {
        return this.hurls.throwing;
    }

    /** What is thrown at you on this run (`RUN-HURL`). */
    get dodges() {
        return this.hurls.dodges;
    }

    /** A dodge word typed: the thing coming at you is cleared by the right one, hit by any other. False: nothing is coming. */
    dodge = (word: string) => this.hurls.typed(word);

    /** `strike`: the right hand, at one in your reach. */
    striking = (beat: Beat) => {
        const fight = this.fights.find((f) => ['strike', 'block'].includes(f.spec.kind) && f.window && f.fighter);
        if (!fight?.fighter) return this.host.say([], 'strike: nothing in reach.');
        const { slot, pid } = fight.fighter;
        this.fire({ slots: [slot], pid, punch: true }, () => {
            this.host.husks.kill(pid);
            this.host.emit({ type: 'acted', deed: { verb: 'punch', thing: HUSKS.name, detail: slot } });
            fight.send({ type: 'smote', slot });
            if (beat.ways && !this.struck) this.host.setElapsed(Math.max(legOf(beat.id)!.waits ?? 0, this.host.elapsed() - BOUGHT));
            this.host.tell();
        });
    };

    /** The window of whatever is coming for you, for the screen: the word, and the time left to type it. */
    private windowed = () => {
        const thrown = this.dodges.find((d) => d.window);
        if (thrown?.window) return this.host.set({ quick: { word: thrown.hurl.word, ...thrown.window } });
        const open = this.fights.find((f) => f.window);
        const window = open?.window;
        if (open?.word && window)
            this.host.set({
                quick: { word: open.word, left: window.left, seconds: window.seconds }
            });
    };

    /** The quick-time events of the beat being played (the fall's, a leg of the run's). */
    quicks = () => this.host.beat()?.quick ?? [];

    /** The ways from this leg: its own, and any a prize you carry opens. */
    private offered = (beat: Beat): ChaseWay[] => {
        const tools = Object.entries(legOf(beat.id)?.tools ?? {});
        return [
            ...beat.ways!,
            ...tools
                .filter(([, t]) => this.host.holds(t.needs))
                .map(([word]) => word)
                .filter(isChaseWay)
        ];
    };

    /** Offer a leg's ways (after what it waited for): what was seen, and what a prize would open. */
    offer = (beat: Beat) => {
        const ways = this.offered(beat);
        const tools = legOf(beat.id)?.tools ?? {};
        const noticed = ways.flatMap((w) => (tools[w] ? [tools[w].offer] : []));
        const lines = [...(beat.landed ?? []), ...noticed];
        if (lines.length) this.host.emit({ type: 'said', lines, show: true });
        this.host.set({ choices: ways.map((way) => `cd ${way}`) });
        this.host.pace(PACE.choosing);
        // the first choices: a look over your shoulder at what is coming
        if (this.host.clocked() && LOOKS_BACK.includes(beat.id)) this.host.emit({ type: 'acted', deed: { verb: 'glance', thing: 'pack' } });
    };

    /**
     * `sudo kill <pid>` (or `kill husk`, the first behind you) and `sudo pkill husk` (or
     * `killall`), while the city's people are processes: the glove's beam takes it, and each of the
     * pack put down buys time before they can catch you. The line is the story's: the shell never
     * sees it.
     */
    killing = (beat: Beat, name: string, args: string[]) => {
        const typed = args.filter((a) => !a.startsWith('-')).join(' ');
        const threats = this.fights.filter((f) => f.live && f.fighter);
        // nothing else on you: a bare `kill` takes what is thrown at you, out of the air
        if (!threats.length && name === 'kill' && !args.length && this.hurls.shoot()) return;
        // a bare `kill` takes what is coming for you (all of them, in a swarm), else the first behind you
        const swarm = !typed && name === 'kill' && threats.some((f) => f.spec.kind === 'swarm');
        const many = name !== 'kill' || swarm;
        const target = typed || HUSKS.name;
        if (!typed && name !== 'kill') return this.host.say([`usage: sudo ${name} ${HUSKS.name}   (see sudo ps aux)`]);
        let pid: number | undefined;
        if (many) {
            if (target !== HUSKS.name) return this.host.say([], `${name}: ${target}: no process found`);
            if (this.host.husks.cooling > 0) {
                this.host.say([], reauth(this.host.husks.cooling));
                return this.host.say(['sudo kill <pid> still works, one at a time.']);
            }
        } else {
            const first = threats.find((f) => f.spec.kind !== 'swarm')?.fighter?.pid;
            pid = target === HUSKS.name ? (first ?? this.firstRunning()) : +target;
            // one sliding in the car is shot only in reach (one shot puts it down)
            const sliding = this.fights.find((f) => f.spec.kind === 'slide' && f.live && f.fighter?.pid === pid);
            if (sliding?.shoot() === 'miss') return this.host.say(['the shot goes wide: it is out of reach. wait for it to slide in.']);
            if (!this.host.husks.list().some((h) => h.pid === pid && (h.state === 'running' || h.state === 'spawning')))
                return this.host.say([], `kill: ${target}: no such process (see sudo ps aux)`);
        }
        const slots = many ? this.host.husks.list().map((h) => h.slot) : this.host.husks.list().flatMap((h) => (h.pid === pid ? [h.slot] : []));
        this.fire({ slots, pid: pid ?? swarmPid(this.host.husks.list()) }, () => this.land(beat, name, many, pid));
    };

    /** A bare `kill` with nothing coming: one of the pack after you before anyone else, and only one already running (one still spawning is not there to lock on). */
    private firstRunning = () => {
        const running = this.host.husks.list().filter((h) => h.state === 'running');
        return (running.find((h) => isChaser(h.slot)) ?? running[0])?.pid;
    };

    /** The shot lands: the glove's beam takes them, and each of the pack put down buys time before they can catch you. */
    private land = (beat: Beat, name: string, many: boolean, pid: number | undefined) => {
        const slots = many ? this.host.husks.killAll() : [pid === undefined ? undefined : this.host.husks.kill(pid)].filter((s) => s !== undefined);
        if (!slots?.length) return;
        // one is a beam locked on it; more are a single pulse from the glove
        const pulse = slots.length > 1;
        for (const slot of slots)
            this.host.emit({
                type: 'acted',
                deed: { verb: 'zap', thing: HUSKS.name, detail: slot, pulse }
            });
        this.host.say([many ? `${name}: ${slots.length} husks terminated.` : `${HUSKS.name} (${pid}) terminated.`]);
        // the one coming for you, if it was among them, is over
        for (const slot of slots) for (const fight of this.fights) fight.send({ type: 'killed', slot, many });
        const bought = slots.filter(isChaser).length * BOUGHT;
        if (beat.ways && bought && !this.struck) this.host.setElapsed(Math.max(legOf(beat.id)!.waits ?? 0, this.host.elapsed() - bought));
        this.host.tell();
    };

    /** `cd <way>` in the chase: off down that way, if it is one from here. */
    run = (beat: Beat, typed: string) => {
        if (this.running !== undefined) return this.host.say(['you are already running.']);
        // one on you: it is that or nothing (running only gets you hit)
        const on = this.fights.find((f) => f.live && f.spec.kind !== 'block' && f.spec.kind !== 'slide');
        if (on?.word) return this.host.say([`it is on you. there is no running from it: ${on.word}`]);
        const ways = this.host
            .snapshot()
            .choices?.map((c) => c.slice(3))
            .filter(isChaseWay);
        if (!ways) return this.host.say(['not yet.']);
        const way = ways.find((w) => w === typed);
        if (!way) return this.host.say([`from here: ${ways.map((w) => `cd ${w}`).join(' · ')}`], typed ? `no way to ${typed} from here.` : 'cd where?');
        // let it cook: the deck stays on its target till it is gone, and only then do you go
        if (this.shot.machine.is('firing', 'dissolving') && !this.shot.target?.punch) {
            this.afterward = () => this.run(beat, typed);
            return this.host.say(['the deck is still on it. wait for it to go.']);
        }
        // off before whatever was coming lands
        for (const fight of this.fights) fight.send({ type: 'left' });
        const tool = legOf(beat.id)?.tools?.[way];
        if (tool) this.host.emit({ type: 'said', lines: [tool.used], show: true });
        // the Watcher's way is a lure: it costs you (a leg that has struck already has cost you), as
        // you go down off what you went over, or at once on a way with no drop
        const lure = this.host.snapshot().advice[way]?.includes('watcher') && !this.struck;
        const fling = lure ? (secondsTo(way, 'drop') ?? 0) : undefined;
        if (fling === 0) this.strike(true);
        this.lured = fling || undefined;
        // the voice you did not follow has a word to say
        const reply = beat.replies?.[way];
        if (reply) this.host.set({ message: reply, serial: this.host.snapshot().serial + 1 });
        this.ran = way;
        this.running = runSeconds(way);
        const total = this.running;
        this.hurls.make(hurlsOf(way).map((hurl) => ({ hurl, way, due: () => this.running !== undefined && this.running <= total * (1 - hurl.share) })));
        const block = beat.block ? blockOf(way) : undefined;
        this.blocking = block && this.running - block.comes;
        // the car's roof gives way (its drop ends): the one that landed on it comes after you
        const gave = way === WRECK_WAY ? secondsTo(way, 'drop') : undefined;
        this.sliding = gave === undefined ? undefined : this.running - gave - SLIDE_AFTER;
        this.host.set({ choices: undefined, advice: {} });
        this.host.pace(way === WRECK_WAY ? PACE.wreck : 1);
        this.host.emit({ type: 'stood', place: 'hub', station: `run:${way}` });
        this.host.emit({ type: 'regarded', place: 'hub', thing: undefined });
    };
}

/** A swarm is aimed at the first of them (the visor locks on it); `0` when there are none. */
const swarmPid = (list: readonly { pid: number; state: string }[]) => list.find((h) => h.state !== 'dying')?.pid ?? 0;
