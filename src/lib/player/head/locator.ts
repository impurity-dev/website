import type { Realm } from '#lib/engine/scene/realm';
import type { Vec3Tuple } from '#lib/engine/shared/math';
import { isChaseWay, LOOK_AT, WAY_AIMS, type Regard } from '#lib/visit/street';

/** How a way on offer is named to the head (`street:way:<word>`). */
export const WAY = 'street:way:';
/** How something in the street is named to the head. */
const STREET = 'street:';

/** Where a named thing is: the street's ways and sights, or what the realm shown says. */
export class Locator {
    private realm: Pick<Realm, 'locate'> | undefined;

    /** The realm now shown, where other things are looked for. */
    shown = (realm: Pick<Realm, 'locate'>) => {
        this.realm = realm;
    };

    locate = (what: string): Vec3Tuple | undefined => {
        if (what.startsWith(WAY)) {
            const word = what.slice(WAY.length);
            return isChaseWay(word) ? WAY_AIMS[word] : undefined;
        }
        if (what.startsWith(STREET)) return LOOK_AT[what.slice(STREET.length) as Regard];
        return this.realm?.locate?.(what);
    };
}
