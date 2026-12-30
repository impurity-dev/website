/**
 * The app's machine (`AppMachine`): loading → chooser → boot → loadingScan → scan → world. Its states
 * are classes; the two loading ones wait on `LoadableMachine`s and hand what they loaded on as the
 * next state's params (the chooser gets the GPU's answer, the scan and the world get the code and the
 * assets the 3D world is made of). The game gives each state what it must do to the visit (`AppHooks`).
 */
import type { LoadableMachine, Loaded } from '#lib/core/machine/loadable';
import { LoadableState } from '#lib/core/machine/loadable-state';
import { State, StateMachine, type Part } from '#lib/core/machine/state-machine';
import type { RewardId } from '#lib/kit/rewards';
import type { AppLoads } from '#lib/app/game/loading';
import type { GpuStatus } from '#lib/app/screens/chooser/gpu/gpu';

export type AppStatus = 'loading' | 'chooser' | 'boot' | 'loadingScan' | 'scan' | 'world';

export type GameEvent =
    | { type: 'tick'; dt: number }
    | { type: 'patience' }
    | { type: 'choose' }
    | { type: 'booted' }
    | { type: 'granted'; alias: string }
    | { type: 'reset' }
    | { type: 'ready' }
    | { type: 'blackout'; held: readonly RewardId[] }
    | { type: 'leave' }
    | { type: 'depart' }
    | { type: 'cinematic' }
    | { type: 'cinematicEnd' }
    // a stage's own machine saying it has come to its end
    | { type: 'storyOver' }
    | { type: 'fightOver' };

/** What the game's code is: the viewport's module. */
type ViewportCode = typeof import('#lib/app/host/Viewport.svelte');

/**
 * The code that draws the world: handed from the loading state to the scan, then the world. What the world is built
 * from (the street's cubes, the city's scenery and stone) is not carried here: it asks for it (`load.*`, `app/game/loading.ts`).
 */
export type WorldLoads = {
    code: ViewportCode;
};

/** What each state of the app is entered with. */
export type AppParams = {
    loading: void;
    /** The GPU's answer, a loadable that may still be on its way if patience ran out. */
    chooser: { gpu: LoadableMachine<GpuStatus> };
    boot: void;
    loadingScan: void;
    scan: Partial<WorldLoads>;
    world: Partial<WorldLoads>;
};

type AppStateOf<K extends AppStatus, Next extends AppStatus> = State<AppStatus, GameEvent, AppParams, K, Next>;

/** What the states must do to the visit; the game gives them. */
export type AppHooks = {
    /** The break-in begins: a new visit, from the very top (`from` is where it came from, none if jumped to). */
    beginVisit: (from: AppStatus | undefined) => void;
    /** The scan granted an alias, or a burned one was replaced. */
    grant: (alias: string) => void;
    /** What the 3D world is made of arrived (or went with the visit). */
    assets: (loads: Partial<WorldLoads> | undefined) => void;
    /** The chooser has the GPU's answer on its way. */
    chooser: (gpu: LoadableMachine<GpuStatus>) => void;
};

export type AppMachineProps = { loads: AppLoads; hooks: AppHooks; stages: Part };

/** What the scan waits on, named once: the chooser's state warms these (and the sign face) while it idles. */
const SCAN_WAITS = ['code', 'cubes', 'scenery', 'stone'] as const;
type ScanWaits = Pick<AppLoads, (typeof SCAN_WAITS)[number]>;

const pickLoads = <K extends keyof AppLoads>(loads: AppLoads, keys: readonly K[]) => Object.fromEntries(keys.map((key) => [key, loads[key]])) as Pick<AppLoads, K>;

type ChooserLoadableStateProps = { loads: AppLoads };

class ChooserLoadableState
    extends LoadableState<AppStatus, GameEvent, AppParams, 'loading', 'chooser', Pick<AppLoads, 'fonts' | 'gpu'>>
    implements AppStateOf<'loading', 'chooser'>
{
    readonly to = ['chooser', 'boot'] as const;
    readonly next = 'chooser' as const;
    readonly loads: Pick<AppLoads, 'fonts' | 'gpu'>;
    override readonly warm: readonly LoadableMachine<unknown>[];

    constructor(props: ChooserLoadableStateProps) {
        // the plain résumé's way in never shows the chooser: `choose` works while it is still loading
        super({ also: { choose: () => 'boot' as const } });
        this.loads = { fonts: props.loads.fonts, gpu: props.loads.gpu };
        this.warm = [...Object.values(pickLoads(props.loads, SCAN_WAITS)), props.loads.face];
    }

    protected override handOn() {
        return { gpu: this.loads.gpu };
    }
}

type ChooserStateProps = { hooks: AppHooks };

class ChooserState extends State<AppStatus, GameEvent, AppParams, 'chooser', 'boot'> {
    readonly to = ['boot'] as const;
    override readonly on = { choose: () => 'boot' as const };

    constructor(private readonly props: ChooserStateProps) {
        super();
    }

    override enter(_from: AppStatus | undefined, params: AppParams['chooser']) {
        // coming back by a reset brings nothing new: it still has the answer it was given
        if (params?.gpu) this.props.hooks.chooser(params.gpu);
    }
}

type BootStateProps = { hooks: AppHooks };

class BootState extends State<AppStatus, GameEvent, AppParams, 'boot', 'loadingScan' | 'chooser'> {
    readonly to = ['loadingScan', 'chooser'] as const;
    override readonly on = { booted: () => 'loadingScan' as const, reset: () => 'chooser' as const };

    constructor(private readonly props: BootStateProps) {
        super();
    }

    override enter(from: AppStatus | undefined) {
        this.props.hooks.beginVisit(from);
    }
}

type ScanLoadableStateProps = { loads: AppLoads };

/** Waits for the game's code and the world's assets while the break-in's last frames play, then hands them to the scan. */
class ScanLoadableState extends LoadableState<AppStatus, GameEvent, AppParams, 'loadingScan', 'scan', ScanWaits> implements AppStateOf<'loadingScan', 'scan'> {
    readonly to = ['scan', 'chooser'] as const;
    readonly next = 'scan' as const;
    readonly loads: ScanWaits;

    constructor(props: ScanLoadableStateProps) {
        super({ also: { reset: () => 'chooser' as const } });
        this.loads = pickLoads(props.loads, SCAN_WAITS);
    }

    /** All four are waited on, so the world has what it asks for ready; only the code is handed on. */
    protected override handOn(have: Partial<Loaded<ScanWaits>>) {
        return have.code ? { code: have.code } : {};
    }
}

type ScanStateProps = { hooks: AppHooks };

class ScanState extends State<AppStatus, GameEvent, AppParams, 'scan', 'world' | 'chooser'> {
    readonly to = ['world', 'chooser'] as const;
    private loads: Partial<WorldLoads> | undefined;

    constructor(private readonly props: ScanStateProps) {
        super();
    }

    override readonly on = {
        granted: ({ alias }: { alias: string }) => {
            this.props.hooks.grant(alias);
            return 'world' as const;
        },
        reset: () => 'chooser' as const
    };

    override enter(_from: AppStatus | undefined, params: AppParams['scan']) {
        this.loads = params;
        this.props.hooks.assets(params);
    }

    /** The world gets what the scan was given. */
    override exit(to: AppStatus | undefined) {
        return to === 'world' ? this.loads : undefined;
    }
}

type WorldStateProps = { hooks: AppHooks; stages: Part };

class WorldState extends State<AppStatus, GameEvent, AppParams, 'world', 'chooser'> {
    readonly to = ['chooser'] as const;
    readonly child: Part;

    constructor(private readonly props: WorldStateProps) {
        super();
        this.child = props.stages;
    }

    override readonly on = {
        // a burned alias has been replaced
        granted: ({ alias }: { alias: string }) => {
            this.props.hooks.grant(alias);
        },
        reset: () => 'chooser' as const
    };

    override enter(_from: AppStatus | undefined, params: AppParams['world']) {
        this.props.hooks.assets(params);
    }
}

export class AppMachine extends StateMachine<AppStatus, GameEvent, AppParams> {
    /** The loading state of the chooser: the game arms it once the page is in a browser. */
    private readonly firstLoading: ChooserLoadableState;
    private readonly scanLoading: ScanLoadableState;

    constructor(props: AppMachineProps) {
        const { loads, hooks, stages } = props;
        const [firstLoading, scanLoading] = [new ChooserLoadableState({ loads }), new ScanLoadableState({ loads })];
        super({
            id: 'app',
            initial: 'loading',
            states: {
                loading: firstLoading,
                chooser: new ChooserState({ hooks }),
                boot: new BootState({ hooks }),
                loadingScan: scanLoading,
                scan: new ScanState({ hooks }),
                world: new WorldState({ hooks, stages })
            }
        });
        [this.firstLoading, this.scanLoading] = [firstLoading, scanLoading];
    }

    /** From here on loading may fetch (the page, once it is in a browser: a render on the server fetches nothing). */
    arm = () => {
        this.firstLoading.arm();
        this.scanLoading.arm();
    };
}
