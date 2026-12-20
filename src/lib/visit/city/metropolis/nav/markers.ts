/**
 * What the city offers to be pointed at: the doors and plazas that can be made out from here
 * and the walk to each, the labels of the megaliths near, and the bay under a click.
 */
import { isSectionId } from '#lib/content/locations';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { worldToScreen, type ScreenPoint, type View } from '#lib/engine/scene/framing';
import type { Marker, Sight } from '#lib/engine/scene/realm';
import { BUILDINGS as SECTION_BUILDINGS } from '#lib/sims/topology';
import type { Avatar } from '#lib/visit/city/metropolis/life/avatar';
import type { CityView } from '#lib/visit/city/metropolis/life/cityrig';
import { EYE_HEIGHT, findLandmark, LANDMARKS, onFoot } from './nav';
import { wardsNear } from './near';
import { BUILDINGS, neighbours } from './plan';
import { DOORS, doorMouth } from './portals';
import type { District } from '#lib/visit/city/metropolis/build/district';

/** How near on screen a click must be to a bay (as a share of the screen's height). */
const PICK_RADIUS = 0.2;

export type CityMarkersProps = {
    districts: readonly District[];
    body: Avatar;
    view: CityView;
};

export class CityMarkers {
    constructor(private readonly props: CityMarkersProps) {}

    /** Where something named at the prompt is: a door, or somewhere you can walk to. */
    locate = (what: string): Vec3Tuple | undefined => {
        const theirs = this.props.districts.map((d) => d.locate?.(what)).find((at) => at);
        if (theirs) return theirs;
        if (isSectionId(what) && DOORS.includes(what)) return doorMouth(what);
        const to = findLandmark(what);
        if (!to) return undefined;
        if (to.kind === 'door') return doorMouth(to.section!);
        const [x, y, z] = to.at;
        return to.id === this.props.body.node ? undefined : [x, y + EYE_HEIGHT + 6, z];
    };

    /** The doors and the plazas that can be made out from here, and the walk to each. */
    sights = (): Sight[] => {
        const theirs = this.props.districts.flatMap((d) => d.sights?.() ?? []);
        return theirs.length ? theirs : this.ownSights();
    };

    private ownSights = (): Sight[] =>
        LANDMARKS.filter(onFoot)
            .filter((l) => l.id !== this.props.body.node && wardsNear(this.props.view.here).has(l.ward))
            .map((l) => ({
                key: l.kind === 'door' ? `/${l.section}` : l.id,
                at: this.locate(l.names[0])!,
                label: l.names[0],
                command: `go ${l.names[0]}`
            }));

    /** Labels only for the megaliths of this ward and the next: a whole city of names is noise. */
    markers = (): Marker[] => {
        const { view } = this.props;
        return Object.entries(SECTION_BUILDINGS)
            .filter(([, b]) => {
                const ward = BUILDINGS.find((x) => x.machine === b.machine)!.ward;
                return ward === view.here || neighbours(view.here, true).includes(ward);
            })
            .map(([section, b]) => {
                const bay = BUILDINGS.find((x) => x.machine === b.machine)!;
                return {
                    path: `/${section}`,
                    at: [bay.at[0] - 2, bay.at[1] + 14, bay.at[2]],
                    kind: 'dir',
                    label: `${section}/`,
                    note: b.name,
                    hidden: false,
                    state: view.aimed?.to === section ? 'focused' : 'idle',
                    listOnly: false
                };
            });
    };

    /** The section whose bay is under a point on screen. */
    pick = (view: View, at: ScreenPoint): string | undefined => {
        let best: { section: string; d: number } | undefined;
        for (const [section, b] of Object.entries(SECTION_BUILDINGS)) {
            const bay = BUILDINGS.find((x) => x.machine === b.machine)!;
            const there = worldToScreen(view, bay.at);
            if (there.depth <= 0) continue;
            const d = Math.hypot((there.at[0] - at[0]) * view.aspect, there.at[1] - at[1]);
            if (d < PICK_RADIUS * 2 && (!best || d < best.d)) best = { section, d };
        }
        return best?.section;
    };
}
