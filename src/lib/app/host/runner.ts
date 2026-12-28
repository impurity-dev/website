import { arcadeThingAt } from '#lib/player/feet';
import { disposeEngine, disposeScene, onBeforeRender, registerScene, resizeEngine, startEngine, stopEngine, type EngineContext, type SceneContext } from '@babylonjs/lite';
import type { WorldHost, Stand } from './host';
import type { Place, Station } from '#lib/visit/story';
import type { Regard } from '#lib/visit/street';
import { WORLD_MOOD, type Atmosphere } from '#lib/app/audio/atmosphere';
import type { Messaging } from '#lib/app/stage/messages';
import { ViewportMachine } from './host-lifecycle';
import { Lifecycle } from '#lib/core/lifecycle/lifecycle';

export type WorldRunnerProps = {
    scene: SceneContext;
    engine: EngineContext;
    messages: Messaging;
    host: WorldHost;
    /** The mood of the visit now: the world is built in it, and follows `atmosphere.changed`. */
    atmosphere?: Atmosphere;
};

export class WorldRunner extends Lifecycle {
    private readonly engine: EngineContext;
    private readonly scene: SceneContext;
    private readonly host: WorldHost;
    /** Loading until it is running; disposed is for good. */
    private readonly life = new ViewportMachine();

    /** Stand where the opening says: at a spot of the arcade, or a stand of the street or approach. */
    private stand = ({ place, station }: { place: Place; station: Station | undefined }) => {
        if (place === 'arcade') this.host.setStation(`arcade:${station ?? 'door'}` as Stand);
        else this.host.setStation(station as Stand | undefined);
    };

    /** Turn the head to what the opening says is looked at. */
    private regard = ({ place, thing }: { place: Place; thing: string | undefined }) => {
        // in a place of its own (the safehouse), the place turns the head itself
        if (place === 'safehouse') this.host.glanceWithin(thing, place);
        else if (place === 'arcade') this.host.direct(thing ? arcadeThingAt(thing) : undefined);
        else this.host.direct(thing as Regard | undefined);
    };

    constructor(props: WorldRunnerProps) {
        super();
        this.life.start();
        const { engine, scene, messages, host, atmosphere = 'angry' } = props;
        this.engine = engine;
        this.scene = scene;
        this.host = host;
        const { events, commands } = messages;
        host.setMood(WORLD_MOOD[atmosphere]);
        // built after the opening began: stand where it has got to
        const where = commands.ask('opening.where', {});
        if (where) {
            host.beat(where.beat);
            this.stand(where);
            this.regard({ place: where.place, thing: where.regard });
            host.husks(where.husks);
            host.pursued(where.pursued);
        }
        for (const release of [
            commands.handle('world.travel', (move) => this.host.goTo(move)),
            commands.handle('world.reset', ({ realm }) => this.host.reset(realm)),
            commands.handle('world.warpIn', () => this.host.warpIn()),
            commands.handle('world.step', ({ way }) => void this.host.step(way)),
            commands.handle('world.turn', ({ way }) => this.host.turn(way)),
            events.on('shell.facing', (facing) => this.host.face(facing)),
            // WINSLOW's line in the first walk (the street says it; the story puts it on the channel)
            events.on('walk.spoke', ({ who, text }) => commands.dispatch('opening.remark', { who, text })),
            // the opening says where you stand and what you look at; the world follows
            events.on('opening.stood', (stood) => this.stand(stood)),
            events.on('opening.regarded', (regarded) => this.regard(regarded)),
            // in the chase: the ways on offer are aimed at, and the world slows while you choose
            events.on('opening.offered', ({ ways, tones }) => this.host.offer(ways, tones)),
            events.on('opening.paced', ({ rate }) => this.host.paced(rate)),
            events.on('opening.threatened', ({ attack }) => this.host.threatened(attack)),
            events.on('opening.husks', ({ list }) => this.host.husks(list)),
            events.on('opening.shot', (shot) => this.host.shotted(shot)),
            events.on('alert.raised', (alert) => this.host.alerted(alert)),
            events.on('alert.tracked', ({ at, status }) => this.host.tracked(at, status)),
            events.on('opening.incoming', (incoming) => this.host.comes(incoming)),
            events.on('opening.hurled', (hurled) => this.host.hurled(hurled)),
            events.on('opening.pursued', (pursued) => this.host.pursued(pursued)),
            events.on('opening.acted', ({ gesture, deed }) => {
                if (gesture) this.host.gesture(gesture);
                if (deed) this.host.acted(deed);
            }),
            events.on('wrist.changed', ({ raised, page }) => this.host.wrist(raised, page === 'menu')),
            events.on('arcade.glimpsed', ({ tell }) => this.host.glimpsed(tell)),
            // what the opening has done to a place by now (the street's doors, its camera, its signs)
            events.on('story.beat', ({ beat }) => this.host.beat(beat)),
            // calm until the eye notices you, then turning from the tower out
            events.on('atmosphere.changed', ({ to }) => this.host.setMood(WORLD_MOOD[to])),
            // with no body to be seen but the arms, the head is how a typed thing is seen to be done
            commands.handle('world.gesture', ({ name }) => this.host.gesture(name)),
            events.on('shell.aimed', (aim) => this.host.aim(aim)),
            events.on('shell.viewed', (view) => this.host.lookAt(view)),
            events.on('shell.pinged', (ping) => this.host.ping(ping)),
            events.on('city.signalled', ({ way }) => this.host.setSignal(way?.from, way?.to)),
            events.on('city.viewed', ({ ward, looking }) => this.host.cityView(looking ? ward : undefined))
        ]) {
            this.ownSubscriber(release);
        }
    }

    resize = () => resizeEngine(this.engine);

    run = async () => {
        await this.host.onEnter();
        onBeforeRender(this.scene, (deltaMs) => {
            if (this.life.is('disposed')) return;
            this.host.onUpdate(deltaMs / 1_000);
        });
        await registerScene(this.scene);
        if (this.life.is('disposed')) return;
        this.host.onRegistered();
        await startEngine(this.engine);
        this.life.send({ type: 'loaded' });
    };

    dispose = async () => {
        if (this.life.is('disposed')) return;
        this.life.send({ type: 'dispose' });
        stopEngine(this.engine);
        this.disposeOwned();
        await this.host.onExit();
        disposeScene(this.scene);
        disposeEngine(this.engine);
    };
}
